"""Time helpers. All API timestamps are emitted in Asia/Hong_Kong (+08:00)."""

from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any
from zoneinfo import ZoneInfo

HK_TZ = ZoneInfo("Asia/Hong_Kong")


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def iso_hk(value: datetime | None) -> str | None:
    if value is None:
        return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(HK_TZ).isoformat()


def iso_date(value: date | None) -> str | None:
    return None if value is None else value.isoformat()


def to_float(value: Decimal | float | int | None) -> float | None:
    if value is None:
        return None
    return float(value)


def clean_json(value: Any) -> Any:
    """Recursively convert Decimal/date/datetime to JSON-friendly scalars."""

    if isinstance(value, (datetime,)):
        return iso_hk(value)
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, dict):
        return {str(k): clean_json(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [clean_json(v) for v in value]
    return value
