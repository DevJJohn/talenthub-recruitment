"""Shared schema helpers."""

from __future__ import annotations

from fastapi import Query
from pydantic import BaseModel, ConfigDict


class ApiModel(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)


class PageParams:
    """Pagination query parameters: default 20, maximum 50 (NFR-04)."""

    def __init__(
        self,
        page: int = Query(1, ge=1, description="Page number, starting from 1"),
        page_size: int = Query(20, ge=1, le=50, description="Items per page (max 50)"),
    ) -> None:
        self.page = page
        self.page_size = page_size

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


class SalaryRange:
    """Optional salary filter with overlap semantics."""

    def __init__(
        self,
        salary_min: int | None = Query(None, ge=0),
        salary_max: int | None = Query(None, ge=0),
    ) -> None:
        self.salary_min = salary_min
        self.salary_max = salary_max
