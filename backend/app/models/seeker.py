"""Seeker profile and resume child tables."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING, Optional

from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin
from app.models.enum_types import EducationLevelEnum

if TYPE_CHECKING:  # pragma: no cover
    from app.models.dictionary import City, Skill
    from app.models.user import UserAccount


class SeekerProfile(Base, TimestampMixin):
    __tablename__ = "seeker_profile"

    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("user_account.id", ondelete="CASCADE"), primary_key=True
    )
    full_name: Mapped[Optional[str]] = mapped_column(String(100))
    phone: Mapped[Optional[str]] = mapped_column(String(32))
    city_id: Mapped[Optional[int]] = mapped_column(
        BigInteger, ForeignKey("city.id", ondelete="RESTRICT")
    )
    education_level: Mapped[str] = mapped_column(
        EducationLevelEnum, nullable=False, default="ANY", server_default=text("'ANY'")
    )
    work_years: Mapped[Decimal] = mapped_column(
        Numeric(4, 1), nullable=False, default=0, server_default=text("0")
    )
    expected_salary_min: Mapped[Optional[int]] = mapped_column(Integer)
    expected_salary_max: Mapped[Optional[int]] = mapped_column(Integer)
    self_intro: Mapped[Optional[str]] = mapped_column(Text)

    user: Mapped["UserAccount"] = relationship(back_populates="seeker_profile")
    city: Mapped[Optional["City"]] = relationship()
    educations: Mapped[list["SeekerEducation"]] = relationship(
        back_populates="seeker", cascade="all, delete-orphan"
    )
    experiences: Mapped[list["SeekerExperience"]] = relationship(
        back_populates="seeker", cascade="all, delete-orphan"
    )


class SeekerEducation(Base):
    __tablename__ = "seeker_education"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    seeker_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("seeker_profile.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    school: Mapped[str] = mapped_column(String(200), nullable=False)
    major: Mapped[Optional[str]] = mapped_column(String(200))
    degree: Mapped[str] = mapped_column(
        EducationLevelEnum, nullable=False, default="BACHELOR", server_default=text("'BACHELOR'")
    )
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[Optional[date]] = mapped_column(Date)
    description: Mapped[Optional[str]] = mapped_column(Text)
    sort_order: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default=text("0")
    )

    seeker: Mapped["SeekerProfile"] = relationship(back_populates="educations")


class SeekerExperience(Base):
    __tablename__ = "seeker_experience"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    seeker_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("seeker_profile.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    company_name: Mapped[str] = mapped_column(String(200), nullable=False)
    position: Mapped[str] = mapped_column(String(200), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[Optional[date]] = mapped_column(Date)
    description: Mapped[Optional[str]] = mapped_column(Text)
    is_internship: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    sort_order: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default=text("0")
    )

    seeker: Mapped["SeekerProfile"] = relationship(back_populates="experiences")


class SeekerSkill(Base):
    __tablename__ = "seeker_skill"

    seeker_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("seeker_profile.user_id", ondelete="CASCADE"),
        primary_key=True,
    )
    skill_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("skill.id", ondelete="RESTRICT"),
        primary_key=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    skill: Mapped["Skill"] = relationship()
