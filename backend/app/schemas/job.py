"""Job and review request schemas."""

from __future__ import annotations

from pydantic import Field, model_validator

from app.schemas.common import ApiModel
from app.schemas.enums import EducationLevel, ExperienceLevel, JobType, ReviewStatus


class JobIn(ApiModel):
    title: str = Field(..., min_length=1, max_length=200)
    city_id: int = Field(..., gt=0)
    salary_min: int = Field(..., ge=0)
    salary_max: int = Field(..., ge=0)
    job_type: JobType
    experience_level: ExperienceLevel = "ANY"
    education_level: EducationLevel = "ANY"
    description: str = Field(..., min_length=1, max_length=20000)
    requirements: str | None = Field(None, max_length=20000)

    @model_validator(mode="after")
    def check_salary(self) -> "JobIn":
        if self.salary_max < self.salary_min:
            raise ValueError("salary_max must be greater than or equal to salary_min")
        return self


class ReviewIn(ApiModel):
    status: ReviewStatus
    review_note: str | None = Field(None, max_length=2000)
