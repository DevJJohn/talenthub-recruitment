"""Shared helpers for admin routers."""

from __future__ import annotations

import secrets
import string

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.deps.auth import require_roles
from app.models import UserAccount

current_admin = require_roles("ADMIN")


def count_active_admins(db: Session, *, exclude_user_id: int | None = None) -> int:
    stmt = select(func.count(UserAccount.id)).where(
        UserAccount.role == "ADMIN", UserAccount.status == "ACTIVE"
    )
    if exclude_user_id is not None:
        stmt = stmt.where(UserAccount.id != exclude_user_id)
    return db.scalar(stmt) or 0


def generate_temp_password() -> str:
    alphabet = string.ascii_letters + string.digits
    body = "".join(secrets.choice(alphabet) for _ in range(8))
    # Guaranteed letters + digit, length 12, satisfies the MVP password policy.
    return f"Tmp{body}9"
