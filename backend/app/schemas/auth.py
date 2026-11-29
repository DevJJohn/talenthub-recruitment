"""Authentication request schemas."""

from __future__ import annotations

import re

from pydantic import Field, field_validator, model_validator

from app.core.security import validate_password_strength
from app.schemas.common import ApiModel
from app.schemas.enums import RegisterRole

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_PHONE_RE = re.compile(r"^\+?\d{6,20}$")


def normalize_phone(value: str) -> str:
    return re.sub(r"[\s\-()]", "", value)


def _validate_email(value: str) -> str:
    value = value.strip().lower()
    if len(value) > 255 or not _EMAIL_RE.match(value):
        raise ValueError("Invalid email address")
    return value


def _validate_phone(value: str) -> str:
    value = normalize_phone(value)
    if not _PHONE_RE.match(value):
        raise ValueError("Invalid phone number")
    return value


def _validate_new_password(value: str) -> str:
    validate_password_strength(value)
    return value


class RegisterIn(ApiModel):
    email: str | None = Field(None, max_length=255)
    phone: str | None = Field(None, max_length=32)
    password: str
    role: RegisterRole
    full_name: str | None = Field(None, max_length=100)

    @field_validator("email")
    @classmethod
    def check_email(cls, value: str | None) -> str | None:
        return None if value in (None, "") else _validate_email(value)

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value: str | None) -> str | None:
        return None if value in (None, "") else _validate_phone(value)

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str) -> str:
        return _validate_new_password(value)

    @model_validator(mode="after")
    def require_contact(self) -> "RegisterIn":
        if not self.email and not self.phone:
            raise ValueError("Either email or phone is required")
        return self


class LoginIn(ApiModel):
    account: str = Field(..., min_length=1, max_length=255)
    password: str = Field(..., min_length=1, max_length=200)

    @field_validator("account")
    @classmethod
    def normalize_account(cls, value: str) -> str:
        value = value.strip()
        if "@" in value:
            return value.lower()
        return normalize_phone(value)


class ChangePasswordIn(ApiModel):
    old_password: str = Field(..., min_length=1, max_length=200)
    new_password: str

    @field_validator("new_password")
    @classmethod
    def check_new_password(cls, value: str) -> str:
        return _validate_new_password(value)

    @model_validator(mode="after")
    def ensure_changed(self) -> "ChangePasswordIn":
        if self.old_password == self.new_password:
            raise ValueError("New password must be different from the old password")
        return self
