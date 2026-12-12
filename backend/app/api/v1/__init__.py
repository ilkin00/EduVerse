from fastapi import APIRouter, Depends
from app.api.plan_deps import require_ai
from app.api.v1.endpoints import auth, notes, rooms, files, ai, friends, chat, settings, storage, notifications, gamification, livekit, billing, admin_promo, labs

router = APIRouter()

router.include_router(auth.router, prefix="/auth", tags=["authentication"])
router.include_router(notes.router, prefix="/notes", tags=["notes"])
router.include_router(rooms.router, prefix="/rooms", tags=["rooms"])
router.include_router(files.router, prefix="/files", tags=["files"])
router.include_router(ai.router, prefix="/ai", tags=["ai"], dependencies=[Depends(require_ai)])
router.include_router(friends.router, prefix="/friends", tags=["friends"])
router.include_router(chat.router, prefix="/chats", tags=["chat"])
router.include_router(settings.router, prefix="/settings", tags=["settings"])
router.include_router(storage.router, prefix="/storage", tags=["storage"])
router.include_router(notifications.router, prefix="/notifications", tags=["notifications"])
router.include_router(gamification.router, prefix="/gamification", tags=["gamification"])
router.include_router(livekit.router, prefix="/livekit", tags=["livekit"])
router.include_router(billing.router, tags=["billing"])
router.include_router(admin_promo.router, prefix="/admin", tags=["admin"])
router.include_router(labs.router, prefix="/labs", tags=["labs"])
