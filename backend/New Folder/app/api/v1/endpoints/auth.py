from fastapi import APIRouter, Depends, HTTPException, status, Request, UploadFile, File
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from jose import JWTError, jwt
import os
import uuid
from app.core.database import get_db
from app.core.config import settings
from app.models.user import User
from app.schemas.user import (
    UserCreate, UserResponse, RegisterResponse, UserUpdate, Token, TokenData,
    ChangePasswordRequest, DeleteAccountRequest,
)
from app.services.auth import AuthService

router = APIRouter()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/v1/auth/login")


async def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
        token_data = TokenData(username=username)
    except JWTError:
        raise credentials_exception

    user = db.query(User).filter(User.username == token_data.username).first()
    if user is None:
        raise credentials_exception
    return user


@router.post("/register", response_model=RegisterResponse)
def register(user: UserCreate, db: Session = Depends(get_db)):
    """Yeni kullanıcı kaydı. Ücretli paket seçildiyse payment_url ile ödeme sayfasına yönlendirilir.

    Hesap her zaman 'free' olarak açılır; ödeme tamamlanınca (veya %100 promokod
    kullanılınca) paket aktif edilir."""
    from app.services import billing as bs
    from app.core.plans import is_paid
    from app.core.plans import PLANS
    if user.plan not in PLANS:
        raise HTTPException(status_code=400, detail="Geçersiz paket")
    bs.check_period(user.period)
    if is_paid(user.plan) and user.promo_code:
        bs.quote(db, user.plan, user.period, user.promo_code)  # geçersiz kod → kullanıcı oluşmadan hata
    db_user = db.query(User).filter(User.email == user.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    db_user = db.query(User).filter(User.username == user.username).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Username already taken")

    db_user = AuthService.create_user(db, user)
    out = RegisterResponse.model_validate(db_user).model_dump()
    out.update(plan=db_user.subscription_tier or "free", payment_required=False, payment_id=None,
               payment_url=None, amount=0, currency="RUB", discount_percent=0)
    if is_paid(user.plan):
        payment = bs.create_payment(db, db_user, user.plan, user.period, user.promo_code)
        db.refresh(db_user)
        out = RegisterResponse.model_validate(db_user).model_dump()
        pending = payment.status == "pending"
        out.update(plan=bs.effective_tier(db_user), payment_required=pending and payment.amount_minor > 0,
                   payment_id=payment.id, payment_url=bs.payment_url(payment) if pending else None,
                   amount=round(payment.amount_minor / 100, 2), currency=payment.currency,
                   discount_percent=payment.discount_percent)
    return out


@router.post("/login", response_model=Token)
def login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    """Kullanıcı girişi - Refresh token ile"""
    user = AuthService.authenticate_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = AuthService.create_access_token(data={"sub": user.username})

    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    refresh_token = AuthService.create_refresh_token(
        db=db,
        user_id=user.id,
        device_name=user_agent[:100] if user_agent else None,
        ip_address=client_ip
    )

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer"
    }


@router.post("/refresh")
def refresh_token(refresh_token: str, db: Session = Depends(get_db)):
    """Yeni access token al"""
    new_access_token = AuthService.refresh_access_token(db, refresh_token)
    if not new_access_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token"
        )
    return {"access_token": new_access_token, "token_type": "bearer"}


@router.post("/logout")
def logout(
    refresh_token: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Çıkış yap - refresh token'ı iptal et"""
    AuthService.revoke_refresh_token(db, refresh_token)
    return {"message": "Successfully logged out"}


@router.post("/logout/all")
def logout_all_devices(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Tüm cihazlardan çıkış yap"""
    AuthService.revoke_all_user_sessions(db, current_user.id)
    return {"message": "Logged out from all devices"}


@router.get("/me", response_model=UserResponse)
def read_users_me(current_user: User = Depends(get_current_user)):
    """Mevcut kullanıcı bilgilerini getir"""
    return current_user


@router.put("/me", response_model=UserResponse)
def update_users_me(
    user_update: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Kullanıcı profilini güncelle"""
    if user_update.full_name is not None:
        current_user.full_name = user_update.full_name
    if user_update.bio is not None:
        current_user.bio = user_update.bio
    if user_update.avatar is not None:
        current_user.avatar = user_update.avatar

    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Şifre değiştir. Mevcut şifre doğrulanır, diğer tüm oturumlar kapatılır."""
    if not AuthService.verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Mevcut şifre hatalı")

    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=400, detail="Yeni şifre mevcut şifreyle aynı olamaz")

    current_user.hashed_password = AuthService.get_password_hash(payload.new_password)
    db.commit()

    # Güvenlik: şifre değişince tüm refresh oturumlarını kapat
    # (mevcut access token süresi dolana kadar geçerli kalır)
    AuthService.revoke_all_user_sessions(db, current_user.id)

    return {"message": "Şifre değiştirildi. Lütfen yeniden giriş yapın."}


@router.delete("/me")
def delete_my_account(
    payload: DeleteAccountRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Hesabı ve tüm verileri kalıcı olarak sil (şifre doğrulaması gerekir)."""
    if not AuthService.verify_password(payload.password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Şifre hatalı")

    from sqlalchemy import or_
    from app.models.note import Note
    from app.models.file import File as FileModel
    from app.models.message import Message
    from app.models.friendship import Friendship
    from app.models.block import Block
    from app.models.notification import Notification
    from app.models.push_token import PushToken
    from app.models.room import Room, RoomParticipant
    from app.models.achievement import UserAchievement, UserStats
    from app.services.file_service import FileService

    uid = current_user.id

    # Fiziksel dosyaları sil (DB kayıtları aşağıda silinir)
    for f in db.query(FileModel).filter(FileModel.user_id == uid).all():
        try:
            FileService.delete_file(f.file_path)
        except Exception:
            pass

    # Sahibi olduğu odalar ve katılımları
    owned_ids = [r.id for r in db.query(Room.id).filter(Room.owner_id == uid).all()]
    if owned_ids:
        db.query(RoomParticipant).filter(RoomParticipant.room_id.in_(owned_ids)).delete(synchronize_session=False)
        db.query(Room).filter(Room.id.in_(owned_ids)).delete(synchronize_session=False)
    db.query(RoomParticipant).filter(RoomParticipant.user_id == uid).delete(synchronize_session=False)

    note_ids = [n.id for n in db.query(Note.id).filter(Note.user_id == uid).all()]
    if note_ids:
        db.query(FileModel).filter(FileModel.note_id.in_(note_ids)).delete(synchronize_session=False)
    db.query(FileModel).filter(FileModel.user_id == uid).delete(synchronize_session=False)
    db.query(Note).filter(Note.user_id == uid).delete(synchronize_session=False)

    db.query(Message).filter(or_(Message.sender_id == uid, Message.receiver_id == uid)).delete(synchronize_session=False)
    db.query(Friendship).filter(or_(Friendship.user_id == uid, Friendship.friend_id == uid, Friendship.requester_id == uid)).delete(synchronize_session=False)
    db.query(Block).filter(or_(Block.user_id == uid, Block.blocked_user_id == uid)).delete(synchronize_session=False)
    db.query(Notification).filter(Notification.user_id == uid).delete(synchronize_session=False)
    db.query(PushToken).filter(PushToken.user_id == uid).delete(synchronize_session=False)
    db.query(UserAchievement).filter(UserAchievement.user_id == uid).delete(synchronize_session=False)
    db.query(UserStats).filter(UserStats.user_id == uid).delete(synchronize_session=False)

    db.expire_all()
    db.delete(db.get(User, uid))  # settings ve sessions ORM cascade ile gider
    db.commit()
    return {"message": "Hesabınız ve tüm verileriniz silindi"}


@router.post("/upload-avatar", response_model=UserResponse)
async def upload_avatar(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Avatar yükle - base64 olarak kaydet (resim boyutu küçük tutulur)"""
    import base64

    # Dosya tipi kontrolü
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Sadece resim dosyalari kabul edilir")

    # Dosyayı oku
    content_bytes = await file.read()

    # Boyut kontrolü (max 1MB)
    if len(content_bytes) > 1024 * 1024:
        raise HTTPException(status_code=400, detail="Resim 1MB'dan kucuk olmali")

    # Base64'e çevir
    b64 = base64.b64encode(content_bytes).decode("utf-8")
    data_uri = f"data:{file.content_type};base64,{b64}"

    # Kullanıcıyı güncelle
    current_user.avatar = data_uri
    db.commit()
    db.refresh(current_user)
    return current_user


__all__ = ["get_current_user", "oauth2_scheme"]
