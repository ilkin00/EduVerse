"""Expo Push API üzerinden push bildirimi gönderimi (best-effort)."""
import logging
import threading
from datetime import datetime
from typing import Optional

import httpx
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.push_token import PushToken
from app.models.settings import UserSettings

logger = logging.getLogger(__name__)

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"

# Bildirim tipi -> UserSettings alanı
_TYPE_TOGGLES = {
    "message": "notify_new_message",
    "friend_request": "notify_friend_request",
    "room_invite": "notify_room_invite",
    "ai_complete": "notify_ai_complete",
}


def _in_dnd(start: Optional[str], end: Optional[str]) -> bool:
    """'22:00' - '08:00' gibi (gece yarısını aşabilen) rahatsız etme aralığı."""
    if not start or not end:
        return False
    try:
        now = datetime.now().strftime("%H:%M")
        if start <= end:
            return start <= now < end
        return now >= start or now < end
    except Exception:
        return False


def _send(user_id: int, type_: str, title: str, body: str, data: dict) -> None:
    db: Session = SessionLocal()
    try:
        s = db.query(UserSettings).filter(UserSettings.user_id == user_id).first()
        if s:
            if not s.notifications_enabled:
                return
            toggle = _TYPE_TOGGLES.get(type_)
            if toggle and not getattr(s, toggle, True):
                return
            if _in_dnd(s.do_not_disturb_start, s.do_not_disturb_end):
                return

        tokens = [t.token for t in db.query(PushToken).filter(PushToken.user_id == user_id).all()]
        if not tokens:
            return

        messages = [
            {
                "to": tk,
                "title": title,
                "body": body,
                "data": {**(data or {}), "type": type_},
                "sound": "default" if (s is None or s.sound_enabled) else None,
            }
            for tk in tokens
        ]
        resp = httpx.post(EXPO_PUSH_URL, json=messages, timeout=5.0)
        resp.raise_for_status()

        # Geçersiz (kayıtlı olmayan) token'ları temizle
        for tk, ticket in zip(tokens, resp.json().get("data", [])):
            if ticket.get("status") == "error" and \
                    ticket.get("details", {}).get("error") == "DeviceNotRegistered":
                db.query(PushToken).filter(PushToken.token == tk).delete()
        db.commit()
    except Exception as e:  # push asla ana isteği bozmamalı
        logger.warning("Push gönderilemedi (user=%s): %s", user_id, e)
        db.rollback()
    finally:
        db.close()


def send_push_async(user_id: int, type_: str, title: str, body: str, data: Optional[dict] = None) -> None:
    """İstek akışını bloklamamak için ayrı thread'de gönderir."""
    threading.Thread(
        target=_send, args=(user_id, type_, title, body, data or {}), daemon=True
    ).start()
