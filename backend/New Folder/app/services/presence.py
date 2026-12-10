"""Online durumu (Redis) ve last_seen yardımcıları.

websocket_manager bağlantı kurulunca `user:online:{id}` anahtarını yazar,
bağlantı kopunca siler. Senkron endpoint'ler bu anahtarları buradan okur.
"""
from datetime import datetime, timezone
from typing import Dict, Iterable, Optional

import redis

from app.core.config import settings

_client: Optional[redis.Redis] = None


def _redis() -> Optional[redis.Redis]:
    global _client
    if _client is None:
        try:
            _client = redis.Redis.from_url(
                settings.REDIS_URL, decode_responses=True, socket_timeout=1.0
            )
        except Exception:
            return None
    return _client


def online_map(user_ids: Iterable[int]) -> Dict[int, bool]:
    """Verilen kullanıcıların online durumunu tek MGET ile getirir."""
    ids = list(user_ids)
    if not ids:
        return {}
    client = _redis()
    if client is None:
        return {i: False for i in ids}
    try:
        values = client.mget([f"user:online:{i}" for i in ids])
        return {i: v is not None for i, v in zip(ids, values)}
    except Exception:
        return {i: False for i in ids}


def touch_last_seen(user_id: int) -> None:
    """users.last_seen alanını şimdiye çek (WS bağlanınca/kopunca)."""
    from app.core.database import SessionLocal
    from app.models.user import User

    db = SessionLocal()
    try:
        db.query(User).filter(User.id == int(user_id)).update(
            {"last_seen": datetime.now(timezone.utc)}
        )
        db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()
