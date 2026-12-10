import asyncio
import json
import logging
from typing import Dict, Set
from fastapi import WebSocket
import redis.asyncio as redis
from app.core.config import settings

logger = logging.getLogger(__name__)


class WebSocketManager:
    CHANNEL_USER = "websocket:user"
    CHANNEL_GLOBAL = "websocket:global"

    def __init__(self):
        self.redis_client = None
        self._local_connections: Dict[str, Set[WebSocket]] = {}
        self._listener_task = None
        self._running = False

    async def initialize(self):
        self._running = True
        self.redis_client = redis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
            max_connections=200,
        )
        self._listener_task = asyncio.create_task(self._listener_loop())
        await asyncio.sleep(0.1)
        print("✅ WebSocketManager initialized")
        logger.info("✅ WebSocketManager initialized")

    async def _listener_loop(self):
        print("🔄 LISTENER: starting")
        while self._running:
            pubsub_client = None
            pubsub = None
            try:
                pubsub_client = redis.from_url(
                    settings.REDIS_URL,
                    encoding="utf-8",
                    decode_responses=True,
                )
                pubsub = pubsub_client.pubsub()
                print("🔄 LISTENER: subscribing...")
                await pubsub.subscribe(self.CHANNEL_USER)
                await pubsub.subscribe(self.CHANNEL_GLOBAL)
                print(f"✅ LISTENER: SUBSCRIBED to {self.CHANNEL_USER}, {self.CHANNEL_GLOBAL}")

                async for message in pubsub.listen():
                    if message.get("type") != "message":
                        continue
                    try:
                        payload = json.loads(message["data"])
                    except Exception:
                        continue
                    channel = message["channel"]
                    if channel == self.CHANNEL_USER:
                        target = str(payload.get("target_user_id"))
                        data = payload.get("data")
                        print(f"📨 REDIS GOT: target={target} local={target in self._local_connections}")
                        if target in self._local_connections:
                            sent = 0
                            for ws in list(self._local_connections[target]):
                                try:
                                    await ws.send_json(data)
                                    sent += 1
                                except Exception as e:
                                    print(f"❌ WS send: {e}")
                            print(f"📨 REDIS_DELIVER: target={target} sent={sent}")

            except asyncio.CancelledError:
                break
            except Exception as e:
                print(f"❌ LISTENER ERROR: {type(e).__name__}: {e}")
                await asyncio.sleep(2)
            finally:
                if pubsub:
                    try:
                        await pubsub.unsubscribe()
                        await pubsub.close()
                    except Exception:
                        pass
                if pubsub_client:
                    try:
                        await pubsub_client.close()
                    except Exception:
                        pass

    async def connect(self, user_id: str, websocket: WebSocket):
        await websocket.accept()
        uid = str(user_id)
        if uid not in self._local_connections:
            self._local_connections[uid] = set()
        self._local_connections[uid].add(websocket)
        try:
            await self.redis_client.setex(f"user:online:{uid}", 300, "1")
        except Exception:
            pass
        print(f"🔌 USER CONNECTED: {uid} (local={len(self._local_connections[uid])})")

    async def disconnect(self, user_id: str, websocket: WebSocket):
        uid = str(user_id)
        if uid in self._local_connections:
            self._local_connections[uid].discard(websocket)
            if not self._local_connections[uid]:
                del self._local_connections[uid]
                try:
                    await self.redis_client.delete(f"user:online:{uid}")
                except Exception:
                    pass

    async def send_to_user(self, user_id: str, data: dict):
        uid = str(user_id)
        local_count = 0
        if uid in self._local_connections:
            for ws in list(self._local_connections[uid]):
                try:
                    await ws.send_json(data)
                    local_count += 1
                except Exception:
                    pass
        try:
            await self.redis_client.publish(
                self.CHANNEL_USER,
                json.dumps({"target_user_id": uid, "data": data}),
            )
            print(f"📤 SEND_TO_USER: {uid} (local={local_count})")
        except Exception as e:
            print(f"❌ PUBLISH ERROR: {e}")


websocket_manager = WebSocketManager()
