from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.sql import func
from app.core.database import Base


class PromoCode(Base):
    """Admin'in oluşturduğu indirim kodu. percent=100 → plan bedava."""
    __tablename__ = "promo_codes"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(64), unique=True, index=True, nullable=False)   # hep BÜYÜK harf saklanır
    percent = Column(Integer, nullable=False)                            # 1..100
    max_uses = Column(Integer, nullable=True)                            # None = sınırsız
    used_count = Column(Integer, default=0, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    plans = Column(String(200), nullable=True)                           # "pro,edu" ; None = tüm ücretli planlar
    active = Column(Boolean, default=True, nullable=False)
    note = Column(String(200), nullable=True)
    created_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class PromoRedemption(Base):
    """Bir kullanıcı aynı kodu bir kez kullanabilir."""
    __tablename__ = "promo_redemptions"
    __table_args__ = (UniqueConstraint("user_id", "promo_id", name="uq_promo_user"),)

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    promo_id = Column(Integer, ForeignKey("promo_codes.id", ondelete="CASCADE"), nullable=False, index=True)
    payment_id = Column(String(36), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Payment(Base):
    __tablename__ = "payments"

    id = Column(String(36), primary_key=True)                            # uuid4 (ödeme sayfası bağlantısında kullanılır)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    plan = Column(String(50), nullable=False)
    period = Column(String(20), nullable=False)                          # monthly | yearly
    currency = Column(String(8), default="RUB", nullable=False)
    original_minor = Column(Integer, nullable=False)                     # indirimsiz tutar (kuruş)
    amount_minor = Column(Integer, nullable=False)                       # ödenecek tutar (kuruş)
    discount_percent = Column(Integer, default=0, nullable=False)
    promo_id = Column(Integer, ForeignKey("promo_codes.id", ondelete="SET NULL"), nullable=True)
    status = Column(String(20), default="pending", nullable=False)       # pending | paid | canceled
    provider = Column(String(30), default="none", nullable=False)       # none | promo | yookassa | dev
    provider_payment_id = Column(String(100), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    paid_at = Column(DateTime(timezone=True), nullable=True)
