"""Admin request schemas."""

from __future__ import annotations

from pydantic import Field, model_validator

from app.schemas.common import ApiModel
from app.schemas.enums import AccountStatus, CompanyStatus


class AccountStatusIn(ApiModel):
    status: AccountStatus


class AdminCompanyStatusIn(ApiModel):
    status: CompanyStatus


class DictionaryCreateIn(ApiModel):
    name: str = Field(..., min_length=1, max_length=100)
    code: str | None = Field(None, min_length=1, max_length=20)
    is_active: bool = True


class DictionaryUpdateIn(ApiModel):
    name: str | None = Field(None, min_length=1, max_length=100)
    code: str | None = Field(None, min_length=1, max_length=20)
    is_active: bool | None = None

    @model_validator(mode="after")
    def require_change(self) -> "DictionaryUpdateIn":
        if self.name is None and self.code is None and self.is_active is None:
            raise ValueError("At least one field must be provided")
        return self
