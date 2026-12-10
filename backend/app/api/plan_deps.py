"""Plan limitlerini uygulayan yardımcılar (endpoint bağımlılıkları)."""
import os
from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.plans import PLANS
from app.models.file import File as FileModel
from app.models.user import User
from app.api.v1.endpoints.auth import get_current_user
from app.services.billing import effective_tier, limits_of


def require_ai(current_user: User = Depends(get_current_user)) -> User:
    """Yapay zekâ yalnızca Pro ve üzeri (Pro, Edu)."""
    if not limits_of(current_user)["ai"]:
        raise HTTPException(
            status_code=403,
            detail=f"Yapay zekâ Pro ve üzeri planlarda kullanılabilir (planın: {PLANS[effective_tier(current_user)]['name']})",
        )
    return current_user


def storage_used(db: Session, user_id: int) -> int:
    files = db.query(FileModel).filter(FileModel.user_id == user_id).all()
    return sum(f.file_size for f in files if f.file_size)


def check_storage_before(db: Session, user: User) -> None:
    lim = limits_of(user)["storage_bytes"]
    if lim is not None and storage_used(db, user.id) >= lim:
        raise HTTPException(status_code=403, detail="Depolama alanın doldu. Planını yükselt veya dosya sil.")


def check_storage_after(db: Session, user: User, new_size: int, new_path: str) -> None:
    """Yükleme sonrası kontrol; limit aşılıyorsa dosyayı geri al."""
    lim = limits_of(user)["storage_bytes"]
    if lim is not None and storage_used(db, user.id) + (new_size or 0) > lim:
        try:
            if new_path and os.path.exists(new_path):
                os.remove(new_path)
        except OSError:
            pass
        raise HTTPException(status_code=403, detail="Depolama limitini aşıyor. Planını yükselt veya dosya sil.")
