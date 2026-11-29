"""In-app notification routes for every authenticated role."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.errors import forbidden, not_found
from app.core.responses import ok, page_data
from app.db.session import get_db
from app.deps.auth import get_current_user
from app.models import Notification, UserAccount
from app.schemas.common import PageParams
from app.services.presenters import notification_data

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("")
def list_notifications(
    unread_only: bool = Query(False),
    pagination: PageParams = Depends(),
    user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    filters = [Notification.user_id == user.id]
    if unread_only:
        filters.append(Notification.is_read.is_(False))

    total = db.scalar(select(func.count(Notification.id)).where(*filters)) or 0
    items = (
        db.execute(
            select(Notification)
            .where(*filters)
            .order_by(Notification.created_at.desc(), Notification.id.desc())
            .offset(pagination.offset)
            .limit(pagination.page_size)
        )
        .scalars()
        .all()
    )
    return ok(
        page_data(
            [notification_data(item) for item in items],
            total,
            pagination.page,
            pagination.page_size,
        )
    )


@router.get("/unread-count")
def unread_count(
    user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    count = (
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == user.id,
                Notification.is_read.is_(False),
            )
        )
        or 0
    )
    return ok({"unread": count})


@router.put("/read-all")
def mark_all_read(
    user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = db.execute(
        update(Notification)
        .where(Notification.user_id == user.id, Notification.is_read.is_(False))
        .values(is_read=True)
        .execution_options(synchronize_session=False)
    )
    db.commit()
    return ok({"updated": result.rowcount or 0}, message="updated")


@router.put("/{notification_id}/read")
def mark_read(
    notification_id: int,
    user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notification = db.get(Notification, notification_id)
    if notification is None:
        raise not_found("Notification not found")
    if notification.user_id != user.id:
        raise forbidden("You do not have permission to modify this notification")

    if not notification.is_read:
        notification.is_read = True
        db.commit()
    return ok(notification_data(notification), message="updated")
