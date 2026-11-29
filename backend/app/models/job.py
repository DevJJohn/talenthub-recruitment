"""Job model. ``search_text`` is a PostgreSQL generated column (read-only)."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING, Optional

from sqlalchemy import BigInteger, Computed, DateTime, ForeignKey, Integer, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin
from app.models.enum_types import (
    EducationLevelEnum,
    ExperienceLevelEnum,
    JobStatusEnum,
    JobTypeEnum,
)

if TYPE_CHECKING:  # pragma: no cover
    from app.models.company import Company
    from app.models.dictionary import City


class Job(Base, TimestampMixin):
    __tablename__ = "job"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    company_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("company.id", ondelete="RESTRICT"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    city_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("city.id", ondelete="RESTRICT"), nullable=False
    )
    salary_min: Mapped[int] = mapped_column(Integer, nullable=False)
    salary_max: Mapped[int] = mapped_column(Integer, nullable=False)
    job_type: Mapped[str] = mapped_column(JobTypeEnum, nullable=False)
    experience_level: Mapped[str] = mapped_column(
        ExperienceLevelEnum, nullable=False, default="ANY", server_default=text("'ANY'")
    )
    education_level: Mapped[str] = mapped_column(
        EducationLevelEnum, nullable=False, default="ANY", server_default=text("'ANY'")
    )
    description: Mapped[str] = mapped_column(Text, nullable=False)
    requirements: Mapped[Optional[str]] = mapped_column(Text)
    status: Mapped[str] = mapped_column(
        JobStatusEnum, nullable=False, default="PUBLISHED", server_default=text("'PUBLISHED'")
    )
    published_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    closed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    search_text: Mapped[Optional[str]] = mapped_column(
        Text,
        Computed(
            "coalesce(title, '') || ' ' || "
            "coalesce(description, '') || ' ' || "
            "coalesce(requirements, '')",
            persisted=True,
        ),
    )

    company: Mapped["Company"] = relationship(back_populates="jobs")
    city: Mapped["City"] = relationship()
