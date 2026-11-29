"""Seeker profile/resume request schemas."""

from __future__ import annotations

import re
from datetime import date

from pydantic import Field, field_validator, model_validator

from app.schemas.common import ApiModel
from app.schemas.enums import EducationLevel


class ProfileUpdateIn(ApiModel):
    full_name: str | None = Field(None, max_length=100)
    phone: str | None = Field(None, max_length=32)
    city_id: int | None = Field(None, gt=0)
    education_level: EducationLevel | None = None
    work_years: float | None = Field(None, ge=0, le=99.9)
    expected_salary_min: int | None = Field(None, ge=0)
    expected_salary_max: int | None = Field(None, ge=0)
    self_intro: str | None = Field(None, max_length=5000)

    @model_validator(mode="after")
    def check_expected_salary(self) -> "ProfileUpdateIn":
        provided = {"expected_salary_min", "expected_salary_max"} & self.model_fields_set
        if not provided:
            return self
        if len(provided) != 2:
            raise ValueError(
                "expected_salary_min and expected_salary_max must be provided together"
            )
        min_value = self.expected_salary_min
        max_value = self.expected_salary_max
        if min_value is None and max_value is None:
            return self
        if min_value is None or max_value is None:
            raise ValueError(
                "expected_salary_min and expected_salary_max must both be set or both be null"
            )
        if max_value < min_value:
            raise ValueError("expected_salary_max must be greater than or equal to expected_salary_min")
        return self

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value: str | None) -> str | None:
        if value in (None, ""):
            return None
        value = re.sub(r"[\s\-()]", "", value)
        if not re.match(r"^\+?\d{6,20}$", value):
            raise ValueError("Invalid phone number")
        return value


class EducationIn(ApiModel):
    school: str = Field(..., min_length=1, max_length=200)
    major: str | None = Field(None, max_length=200)
    degree: EducationLevel = "BACHELOR"
    start_date: date
    end_date: date | None = None
    description: str | None = Field(None, max_length=5000)
    sort_order: int = Field(0, ge=0, le=999)

    @model_validator(mode="after")
    def check_dates(self) -> "EducationIn":
        if self.end_date is not None and self.end_date < self.start_date:
            raise ValueError("end_date must be greater than or equal to start_date")
        return self


class ExperienceIn(ApiModel):
    company_name: str = Field(..., min_length=1, max_length=200)
    position: str = Field(..., min_length=1, max_length=200)
    start_date: date
    end_date: date | None = None
    description: str | None = Field(None, max_length=5000)
    is_internship: bool = False
    sort_order: int = Field(0, ge=0, le=999)

    @model_validator(mode="after")
    def check_dates(self) -> "ExperienceIn":
        if self.end_date is not None and self.end_date < self.start_date:
            raise ValueError("end_date must be greater than or equal to start_date")
        return self


class SkillsIn(ApiModel):
    skill_ids: list[int] = Field(default_factory=list, max_length=50)

    @field_validator("skill_ids")
    @classmethod
    def unique_positive(cls, value: list[int]) -> list[int]:
        if len(set(value)) != len(value):
            raise ValueError("skill_ids must not contain duplicates")
        if any(item <= 0 for item in value):
            raise ValueError("skill_ids must be positive integers")
        return value
