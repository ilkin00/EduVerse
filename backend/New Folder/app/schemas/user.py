from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime

class UserBase(BaseModel):
    email: EmailStr
    username: str = Field(..., min_length=3, max_length=50)
    full_name: Optional[str] = None

class UserCreate(UserBase):
    password: str = Field(..., min_length=6)
    # Paket seçimi (kayıt sırasında). free ise ödeme yok; ücretli ise ödeme sayfasına yönlendirilir.
    plan: str = "free"
    period: str = "monthly"            # monthly | yearly
    promo_code: Optional[str] = None

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    avatar: Optional[str] = None
    bio: Optional[str] = None

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=6, max_length=128)

class DeleteAccountRequest(BaseModel):
    password: str

class PublicProfileResponse(BaseModel):
    id: int
    username: str
    full_name: Optional[str] = None
    avatar: Optional[str] = None
    bio: Optional[str] = None
    created_at: Optional[datetime] = None
    is_online: Optional[bool] = None      # gizlilik ayarına göre None olabilir
    last_seen: Optional[datetime] = None  # gizlilik ayarına göre None olabilir
    friendship_status: str = "none"

class UserResponse(UserBase):
    id: int
    avatar: Optional[str] = None
    bio: Optional[str] = None
    is_active: bool
    role: str
    subscription_tier: str
    subscription_expires_at: Optional[datetime] = None
    last_seen: Optional[datetime] = None
    created_at: datetime
    
    class Config:
        from_attributes = True

class RegisterResponse(UserResponse):
    """Kayıt yanıtı: UserResponse + ödeme bilgisi (eski istemciler ek alanları yok sayar)."""
    plan: str = "free"                         # istenen paket
    payment_required: bool = False
    payment_id: Optional[str] = None
    payment_url: Optional[str] = None          # istemci kullanıcıyı buraya yönlendirir
    amount: Optional[float] = None             # ödenecek tutar (örn. 199.00)
    currency: Optional[str] = None
    discount_percent: int = 0


class Token(BaseModel):
    access_token: str
    refresh_token: Optional[str] = None
    token_type: str

class TokenData(BaseModel):
    username: Optional[str] = None
