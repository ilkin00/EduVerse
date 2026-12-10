"""Ödeme sağlayıcı soyutlaması.

Şimdilik gerçek bir sağlayıcı bağlı değil (PAYMENT_PROVIDER=none). İleride ЮKassa eklenecek:
  1. YooKassaProvider.create_checkout içinde POST https://api.yookassa.ru/v3/payments
     (Basic auth: YOOKASSA_SHOP_ID / YOOKASSA_SECRET_KEY, Idempotence-Key = payment.id,
      amount.value = amount_minor/100, confirmation.type = "redirect", return_url = ödeme sayfası)
     çağrılır ve dönen confirmation.confirmation_url istemciye verilir; payment.provider_payment_id kaydedilir.
  2. /payments/webhook/yookassa uç noktası "payment.succeeded" bildirimini doğrulayıp
     BillingService.activate_payment(...) çağırır.
Geri kalan her şey (fiyat, promokod, abonelik süresi) hazırdır.
"""
from fastapi import HTTPException

from app.core.config import settings


class PaymentProvider:
    name = "none"

    def create_checkout(self, payment) -> str:
        """Kullanıcının ödeme yapacağı sağlayıcı adresini döndürür."""
        raise HTTPException(
            status_code=501,
            detail="Ödeme sağlayıcısı henüz yapılandırılmadı (ЮKassa yakında eklenecek)",
        )


class YooKassaProvider(PaymentProvider):
    name = "yookassa"

    def create_checkout(self, payment) -> str:
        if not (settings.YOOKASSA_SHOP_ID and settings.YOOKASSA_SECRET_KEY):
            raise HTTPException(status_code=501, detail="YOOKASSA_SHOP_ID / YOOKASSA_SECRET_KEY tanımlı değil")
        # TODO: ЮKassa API entegrasyonu (bkz. modül açıklaması)
        raise HTTPException(status_code=501, detail="ЮKassa entegrasyonu henüz yazılmadı")


def get_provider() -> PaymentProvider:
    if settings.PAYMENT_PROVIDER == "yookassa":
        return YooKassaProvider()
    return PaymentProvider()
