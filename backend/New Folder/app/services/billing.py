import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.plans import CURRENCY, DEFAULT_PLAN, PERIOD_DAYS, PLANS, is_paid
from app.models.billing import Payment, PromoCode, PromoRedemption
from app.models.user import User


def now() -> datetime:
    return datetime.now(timezone.utc)


def _aware(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is not None and dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


# ---------------------------------------------------------------- plan / limitler
def effective_tier(user: User) -> str:
    """Süresi dolmuş ücretli abonelik otomatik free sayılır. Admin hesabı Pro seviyesinde çalışır."""
    if getattr(user, "role", None) == "admin":
        return "pro"
    tier = user.subscription_tier or DEFAULT_PLAN
    if tier not in PLANS:
        return DEFAULT_PLAN
    if tier != DEFAULT_PLAN:
        exp = _aware(user.subscription_expires_at)
        if exp is not None and exp < now():
            return DEFAULT_PLAN
    return tier


def limits_of(user: User) -> dict:
    return PLANS[effective_tier(user)]["limits"]


# ---------------------------------------------------------------- promokod
def normalize_code(code: str) -> str:
    return (code or "").strip().upper()


def _plans_list(promo: PromoCode):
    return [p for p in (promo.plans or "").split(",") if p]


def check_period(period: str) -> None:
    if period not in PERIOD_DAYS:
        raise HTTPException(status_code=400, detail="Geçersiz süre (monthly veya yearly olmalı)")


def check_plan(plan: str) -> None:
    if not is_paid(plan):
        raise HTTPException(status_code=400, detail="Geçersiz paket")


def get_valid_promo(db: Session, code: str, plan: str, user: Optional[User] = None, lock: bool = False) -> PromoCode:
    q = db.query(PromoCode).filter(PromoCode.code == normalize_code(code))
    if lock:
        q = q.with_for_update()
    promo = q.first()
    if not promo or not promo.active:
        raise HTTPException(status_code=400, detail="Promokod geçersiz")
    exp = _aware(promo.expires_at)
    if exp is not None and exp < now():
        raise HTTPException(status_code=400, detail="Promokodun süresi dolmuş")
    if promo.max_uses is not None and promo.used_count >= promo.max_uses:
        raise HTTPException(status_code=400, detail="Promokodun kullanım hakkı bitti")
    allowed = _plans_list(promo)
    if allowed and plan not in allowed:
        raise HTTPException(status_code=400, detail="Bu promokod seçilen pakette geçerli değil")
    if user is not None:
        used = db.query(PromoRedemption).filter(
            PromoRedemption.user_id == user.id, PromoRedemption.promo_id == promo.id
        ).first()
        if used:
            raise HTTPException(status_code=400, detail="Bu promokodu zaten kullandınız")
    return promo


def price_with_discount(base: int, percent: int) -> int:
    if percent >= 100:
        return 0
    final = base * (100 - percent) // 100
    return max(final, 100)  # ödeme sağlayıcıları en az 1 birim ister (indirim %100 değilse)


def quote(db: Session, plan: str, period: str, code: Optional[str], user: Optional[User] = None
          ) -> Tuple[int, int, int, Optional[PromoCode]]:
    """(base, percent, final, promo)"""
    check_plan(plan)
    check_period(period)
    base = PLANS[plan]["price"][period]
    promo = None
    percent = 0
    if code and code.strip():
        promo = get_valid_promo(db, code, plan, user)
        percent = promo.percent
    return base, percent, price_with_discount(base, percent), promo


# ---------------------------------------------------------------- ödeme / abonelik
def payment_url(payment: Payment) -> str:
    return f"{settings.PUBLIC_BASE_URL.rstrip('/')}{settings.API_V1_STR}/payments/{payment.id}/page"


def create_payment(db: Session, user: User, plan: str, period: str, code: Optional[str]) -> Payment:
    base, percent, final, promo = quote(db, plan, period, code, user)
    # aynı kullanıcının eski bekleyen ödemeleri iptal
    db.query(Payment).filter(Payment.user_id == user.id, Payment.status == "pending").update({"status": "canceled"})
    payment = Payment(
        id=str(uuid.uuid4()),
        user_id=user.id,
        plan=plan,
        period=period,
        currency=CURRENCY,
        original_minor=base,
        amount_minor=final,
        discount_percent=percent,
        promo_id=promo.id if promo else None,
        status="pending",
        provider=settings.PAYMENT_PROVIDER,
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)
    if final == 0:                      # %100 indirim → ödeme gerekmez, hemen aktifle
        payment = activate_payment(db, payment, provider="promo")
    return payment


def apply_promo_to_payment(db: Session, payment: Payment, code: str) -> Payment:
    if payment.status != "pending":
        raise HTTPException(status_code=400, detail="Bu ödeme artık beklemede değil")
    user = db.query(User).filter(User.id == payment.user_id).first()
    base, percent, final, promo = quote(db, payment.plan, payment.period, code, user)
    payment.original_minor = base
    payment.discount_percent = percent
    payment.amount_minor = final
    payment.promo_id = promo.id if promo else None
    db.commit()
    db.refresh(payment)
    if final == 0:
        payment = activate_payment(db, payment, provider="promo")
    return payment


def activate_payment(db: Session, payment: Payment, provider: Optional[str] = None) -> Payment:
    """Ödemeyi 'paid' yap, promokod hakkını düş, kullanıcının planını ve bitiş tarihini ayarla."""
    if payment.status == "paid":
        return payment
    if payment.status != "pending":
        raise HTTPException(status_code=400, detail="Bu ödeme artık beklemede değil")
    try:
        user = db.query(User).filter(User.id == payment.user_id).with_for_update().first()
        if payment.promo_id:
            promo = db.query(PromoCode).filter(PromoCode.id == payment.promo_id).with_for_update().first()
            if not promo or not promo.active or (promo.max_uses is not None and promo.used_count >= promo.max_uses):
                raise HTTPException(status_code=409, detail="Promokod artık kullanılamıyor")
            promo.used_count += 1
            db.add(PromoRedemption(user_id=user.id, promo_id=promo.id, payment_id=payment.id))
        start = now()
        cur = _aware(user.subscription_expires_at)
        if user.subscription_tier == payment.plan and cur and cur > start:
            start = cur                  # aynı paket yenilemesi: süre üstüne eklenir
        user.subscription_tier = payment.plan
        user.subscription_expires_at = start + timedelta(days=PERIOD_DAYS[payment.period])
        payment.status = "paid"
        payment.paid_at = now()
        if provider:
            payment.provider = provider
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Promokod bu hesapta zaten kullanılmış")
    except HTTPException:
        db.rollback()
        raise
    db.refresh(payment)
    return payment


def generate_code(db: Session, prefix: str = "EDU") -> str:
    for _ in range(10):
        code = f"{prefix}-{secrets.token_hex(4).upper()}"
        if not db.query(PromoCode).filter(PromoCode.code == code).first():
            return code
    raise HTTPException(status_code=500, detail="Kod üretilemedi")
