from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class PromoValidateRequest(BaseModel):
    code: str
    plan: str
    period: str = "monthly"


class CheckoutRequest(BaseModel):
    plan: str
    period: str = "monthly"
    promo_code: Optional[str] = None


class PromoCreate(BaseModel):
    code: Optional[str] = Field(None, min_length=3, max_length=64)   # boşsa otomatik üretilir
    percent: int = Field(..., ge=1, le=100)                          # 100 = bedava
    max_uses: Optional[int] = Field(None, ge=1)
    expires_at: Optional[datetime] = None
    plans: Optional[List[str]] = None                                # boş = tüm ücretli planlar
    note: Optional[str] = Field(None, max_length=200)


class PromoUpdate(BaseModel):
    percent: Optional[int] = Field(None, ge=1, le=100)
    max_uses: Optional[int] = Field(None, ge=1)
    expires_at: Optional[datetime] = None
    plans: Optional[List[str]] = None
    active: Optional[bool] = None
    note: Optional[str] = Field(None, max_length=200)


class PromoResponse(BaseModel):
    id: int
    code: str
    percent: int
    max_uses: Optional[int] = None
    used_count: int
    expires_at: Optional[datetime] = None
    plans: Optional[List[str]] = None
    active: bool
    note: Optional[str] = None
    created_at: Optional[datetime] = None
