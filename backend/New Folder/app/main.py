import asyncio
import json
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import ORJSONResponse
from fastapi.staticfiles import StaticFiles
import os
from fastapi.staticfiles import StaticFiles
import os

from app.core.config import settings
from app.api.v1 import router as api_router
from app.core.database import async_engine, AsyncSessionLocal
from app.services.websocket_manager import websocket_manager
from app.services.presence import touch_last_seen

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup & shutdown events"""
    # Startup
    try:
        await websocket_manager.initialize()
        print("✅ WebSocketManager initialized (pub/sub)")
        logger.info("✅ WebSocketManager initialized (pub/sub)")
    except Exception as e:
        print(f"❌ WebSocketManager init error: {e}")
        logger.error(f"❌ WebSocketManager init error: {e}")

    yield

    # Shutdown
    try:
        await async_engine.dispose()
    except Exception:
        pass
    try:
        if websocket_manager.redis_client:
            await websocket_manager.redis_client.close()
    except Exception:
        pass


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    lifespan=lifespan,
    default_response_class=ORJSONResponse,
)

# Static files (uploads)
os.makedirs("uploads", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    max_age=600,
)

app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/health", include_in_schema=False)
async def health():
    """Docker/nginx/uptime kontrolü için hafif sağlık endpoint'i."""
    status = {"status": "ok", "redis": "unknown", "database": "unknown"}
    try:
        await websocket_manager.redis_client.ping()
        status["redis"] = "ok"
    except Exception:
        status["redis"] = "down"
    try:
        from sqlalchemy import text
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
        status["database"] = "ok"
    except Exception:
        status["database"] = "down"
    if "down" in (status["redis"], status["database"]):
        status["status"] = "degraded"
        return ORJSONResponse(status, status_code=503)
    return status


@app.websocket("/api/v1/ws/chat")
async def websocket_endpoint(websocket: WebSocket):
    token = websocket.query_params.get("token")
    from app.api.deps import decode_token
    user_id = decode_token(token)
    if not user_id:
        await websocket.close(code=1008)
        return

    print(f"🔌 WS CONNECT: user_id={user_id} (type={type(user_id).__name__})")

    try:
        await websocket_manager.connect(user_id, websocket)
        await asyncio.to_thread(touch_last_seen, user_id)
        while True:
            data = await asyncio.wait_for(websocket.receive_text(), timeout=3600.0)
            message = json.loads(data)

            if message["type"] == "private_message":
                print(f"📤 WS SEND: from={user_id} to={message['receiver_id']}")
                await websocket_manager.send_to_user(
                    str(message["receiver_id"]),
                    {
                        "type": "private_message",
                        "sender_id": int(user_id),
                        "content": message["content"][:1000],
                        "timestamp": message.get("timestamp"),
                    },
                )
            elif message["type"] == "typing":
                await websocket_manager.send_to_user(
                    str(message["receiver_id"]),
                    {
                        "type": "typing",
                        "sender_id": int(user_id),
                        "is_typing": message.get("is_typing", False),
                    },
                )

    except asyncio.TimeoutError:
        print(f"⏱️ WS timeout: user {user_id}")
        await websocket_manager.disconnect(user_id, websocket)
        await asyncio.to_thread(touch_last_seen, user_id)
    except WebSocketDisconnect:
        await websocket_manager.disconnect(user_id, websocket)
        await asyncio.to_thread(touch_last_seen, user_id)
    except Exception as e:
        print(f"❌ WS error: {e}")
        await websocket_manager.disconnect(user_id, websocket)
        await asyncio.to_thread(touch_last_seen, user_id)
