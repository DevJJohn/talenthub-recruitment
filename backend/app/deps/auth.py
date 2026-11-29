"""Authentication and role dependencies."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import forbidden, not_found, unauthorized
from app.core.security import decode_access_token, is_token_revoked
from app.db.session import get_db
from app.models import Company, UserAccount

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass
class AuthContext:
    user: UserAccount
    payload: dict[str, Any]


def _resolve_context(
    credentials: HTTPAuthorizationCredentials | None,
    db: Session,
    *,
    required: bool,
) -> AuthContext | None:
    if credentials is None or not credentials.credentials:
        if required:
            raise unauthorized("Authentication required")
        return None

    payload = decode_access_token(credentials.credentials)
    if is_token_revoked(str(payload.get("jti"))):
        raise unauthorized("Token has been revoked")

    try:
        user_id = int(payload["sub"])
    except (KeyError, TypeError, ValueError) as exc:
        raise unauthorized("Invalid authentication token") from exc

    user = db.get(UserAccount, user_id)
    if user is None:
        raise unauthorized("Account no longer exists")
    if user.status != "ACTIVE":
        raise unauthorized("Account is disabled")
    if user.session_version != payload.get("sv"):
        raise unauthorized("Token is no longer valid; please sign in again")
    return AuthContext(user=user, payload=payload)


def get_auth_context(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> AuthContext:
    context = _resolve_context(credentials, db, required=True)
    assert context is not None
    return context


def get_optional_auth(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> AuthContext | None:
    """Public endpoints accept an optional token (used for owner/admin views)."""

    return _resolve_context(credentials, db, required=False)


def get_current_user(context: AuthContext = Depends(get_auth_context)) -> UserAccount:
    return context.user


def require_roles(*roles: str):
    def dependency(user: UserAccount = Depends(get_current_user)) -> UserAccount:
        if user.role not in roles:
            raise forbidden("Your role is not allowed to access this resource")
        return user

    return dependency


get_current_seeker = require_roles("SEEKER")
get_current_admin = require_roles("ADMIN")


def get_current_company(
    user: UserAccount = Depends(require_roles("COMPANY")),
    db: Session = Depends(get_db),
) -> Company:
    company = db.execute(
        select(Company).where(Company.owner_user_id == user.id)
    ).scalar_one_or_none()
    if company is None:
        raise not_found("Company profile not found; create one first")
    return company
