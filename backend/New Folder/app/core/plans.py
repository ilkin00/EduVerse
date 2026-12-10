"""Abonelik paketleri (pack) ve limitleri.

Tek doğruluk kaynağı burasıdır: limitleri değiştirmek için sadece bu dosyayı düzenle.
Fiyatlar kuruş (minor unit) cinsindendir ve YER TUTUCUDUR; gerçek fiyatları belirleyince
buradan ya da PLAN_PRICES_JSON ortam değişkeninden değiştir.
"""
import json
from typing import Any, Dict, Optional

MB = 1024 * 1024
GB = 1024 * MB

CURRENCY = "RUB"
PERIOD_DAYS = {"monthly": 30, "yearly": 365}

# None = sınırsız
PLANS: Dict[str, Dict[str, Any]] = {
    "free": {
        "name": "Free",
        "rank": 0,
        "price": {"monthly": 0, "yearly": 0},
        "limits": {
            "ai": False,
            "storage_bytes": 25 * MB,
            "max_file_bytes": 50 * MB,
            "notes": None,
            "room_participants": 3,
            "concurrent_rooms": 1,
            "call_minutes": None,
            "voice_note_seconds": None,
            "export_quality": "low",
            "rate_limit": 30,
        },
    },
    "premium": {
        "name": "Premium",
        "rank": 1,
        "price": {"monthly": 19900, "yearly": 199000},
        "limits": {
            "ai": False,
            "storage_bytes": 2 * GB,
            "max_file_bytes": 50 * MB,
            "notes": None,
            "room_participants": 10,
            "concurrent_rooms": 5,
            "call_minutes": None,
            "voice_note_seconds": None,
            "export_quality": "full",
            "rate_limit": 300,
        },
    },
    "pro": {
        "name": "Pro",
        "rank": 2,
        "price": {"monthly": 49900, "yearly": 499000},
        "limits": {
            "ai": True,
            "storage_bytes": 10 * GB,
            "max_file_bytes": 50 * MB,
            "notes": None,
            "room_participants": 50,
            "concurrent_rooms": 20,
            "call_minutes": None,
            "voice_note_seconds": None,
            "export_quality": "full",
            "rate_limit": 300,
        },
    },
    "edu": {
        "name": "Edu",
        "rank": 2,
        "price": {"monthly": 29900, "yearly": 299000},
        "limits": {
            "ai": True,
            "storage_bytes": 5 * GB,
            "max_file_bytes": 50 * MB,
            "notes": None,
            "room_participants": 100,
            "concurrent_rooms": 10,
            "call_minutes": None,
            "voice_note_seconds": None,
            "export_quality": "full",
            "rate_limit": 300,
        },
    },
}

DEFAULT_PLAN = "free"


def apply_price_overrides(raw: Optional[str]) -> None:
    """PLAN_PRICES_JSON='{"pro": {"monthly": 59900, "yearly": 599000}}' gibi (kuruş)."""
    if not raw:
        return
    try:
        data = json.loads(raw)
        for plan, prices in data.items():
            if plan in PLANS and plan != DEFAULT_PLAN:
                for period in ("monthly", "yearly"):
                    if period in prices:
                        PLANS[plan]["price"][period] = int(prices[period])
    except Exception as e:  # yanlış JSON uygulamayı düşürmesin
        print(f"⚠️ PLAN_PRICES_JSON okunamadı: {e}")


def is_paid(plan: str) -> bool:
    return plan in PLANS and plan != DEFAULT_PLAN
