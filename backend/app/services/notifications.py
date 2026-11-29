"""In-app notification creation (participates in the caller's transaction)."""

from __future__ import annotations

from typing import Any

from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import Notification


def create_notification(
    db: Session,
    *,
    user_id: int,
    notification_type: str,
    title: str,
    body: str | None,
    link_url: str | None,
    related_type: str | None = "APPLICATION",
    related_id: int | None = None,
) -> None:
    """Insert a notification once.

    ``uq_notification_user_post`` is a partial unique index on
    (user_id, related_type, related_id, type), so ``ON CONFLICT DO NOTHING``
    protects retries from creating duplicate notifications inside a business
    transaction.
    """

    values: dict[str, Any] = {
        "user_id": user_id,
        "type": notification_type,
        "title": title,
        "body": body,
        "link_url": link_url,
        "related_type": related_type,
        "related_id": related_id,
    }
    db.execute(insert(Notification).values(**values).on_conflict_do_nothing())
