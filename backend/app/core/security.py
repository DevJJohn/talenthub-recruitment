"""Password hashing, password policy, JWT creation/decoding and token revocation."""

from __future__ import annotations

import hashlib
import re
import threading
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
import jwt

from app.core.config import settings
from app.core.errors import unauthorized

PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_BYTES = 72  # bcrypt input limit
_LETTER_RE = re.compile(r"[A-Za-z]")
_DIGIT_RE = re.compile(r"\d")


def validate_password_strength(password: str) -> None:
    """Raise ``ValueError`` when the password does not satisfy MVP rules."""

    if len(password) < PASSWORD_MIN_LENGTH:
        raise ValueError(f"Password must be at least {PASSWORD_MIN_LENGTH} characters long")
    if len(password.encode("utf-8")) > PASSWORD_MAX_BYTES:
        raise ValueError(f"Password must be at most {PASSWORD_MAX_BYTES} bytes long")
    if not _LETTER_RE.search(password) or not _DIGIT_RE.search(password):
        raise ValueError("Password must contain at least one letter and one digit")


def hash_password(password: str) -> str:
    validate_password_strength(password)
    salt = bcrypt.gensalt(rounds=settings.bcrypt_rounds)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def hash_token_fingerprint(token: str) -> str:
    """Only used for logging/diagnostics; raw tokens are never logged or stored."""

    return hashlib.sha256(token.encode("utf-8")).hexdigest()[:16]


def create_access_token(user_id: int, role: str, session_version: int) -> tuple[str, dict[str, Any]]:
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=settings.access_token_expire_minutes)
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "role": role,
        "sv": session_version,
        "jti": uuid.uuid4().hex,
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
        "typ": "access",
    }
    token = jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)
    return token, payload


def decode_access_token(token: str) -> dict[str, Any]:
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
            options={"require": ["exp", "sub", "jti"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise unauthorized("Token has expired") from exc
    except jwt.PyJWTError as exc:
        raise unauthorized("Invalid authentication token") from exc

    if payload.get("typ") != "access":
        raise unauthorized("Invalid authentication token")
    if not str(payload.get("sub", "")).isdigit():
        raise unauthorized("Invalid authentication token")
    if not isinstance(payload.get("sv"), int):
        raise unauthorized("Invalid authentication token")
    if not payload.get("jti"):
        raise unauthorized("Invalid authentication token")
    return payload


# ---------------------------------------------------------------------------
# In-process logout blocklist
# ---------------------------------------------------------------------------
# The MVP has no extra table for revoked tokens. Logging out adds the JWT id to
# this TTL map, so the token is rejected by this process until it expires. The
# map is cleaned lazily. With multiple workers each worker keeps its own map;
# this limitation is documented in backend/README.md.

_revoked_tokens: dict[str, float] = {}
_revoked_lock = threading.Lock()


def revoke_token(jti: str, exp: int | float | None) -> None:
    if not jti:
        return
    expires_at = float(exp) if exp else time.time() + settings.access_token_expire_minutes * 60
    with _revoked_lock:
        _revoked_tokens[jti] = expires_at
        now = time.time()
        for key in [k for k, v in _revoked_tokens.items() if v <= now]:
            _revoked_tokens.pop(key, None)


def is_token_revoked(jti: str) -> bool:
    if not jti:
        return False
    with _revoked_lock:
        expires_at = _revoked_tokens.get(jti)
        if expires_at is None:
            return False
        if expires_at <= time.time():
            _revoked_tokens.pop(jti, None)
            return False
        return True
