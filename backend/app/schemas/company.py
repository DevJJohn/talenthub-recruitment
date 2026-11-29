"""Company request schemas."""

from __future__ import annotations

from pydantic import Field

from app.schemas.common import ApiModel
from app.schemas.enums import CompanySize


class CompanyIn(ApiModel):
    name: str = Field(..., min_length=1, max_length=200)
    industry_id: int = Field(..., gt=0)
    city_id: int = Field(..., gt=0)
    size_code: CompanySize
    website: str | None = Field(None, max_length=255)
    description: str | None = Field(None, max_length=10000)
    logo_url: str | None = Field(None, max_length=2000)
