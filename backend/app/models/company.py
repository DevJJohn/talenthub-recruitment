"""Company model."""

from __future__ import annotations

from typing import TYPE_CHECKING, Optional

from sqlalchemy import BigInteger, ForeignKey, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin
from app.models.enum_types import CompanySizeEnum, CompanyStatusEnum

if TYPE_CHECKING:  # pragma: no cover
    from app.models.dictionary import City, Industry
    from app.models.job import Job
    from app.models.user import UserAccount


class Company(Base, TimestampMixin):
    __tablename__ = "company"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    owner_user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("user_account.id", ondelete="RESTRICT"),
        nullable=False,
        unique=True,
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    logo_url: Mapped[Optional[str]] = mapped_column(Text)
    industry_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("industry.id", ondelete="RESTRICT"), nullable=False
    )
    city_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("city.id", ondelete="RESTRICT"), nullable=False
    )
    size_code: Mapped[str] = mapped_column(CompanySizeEnum, nullable=False)
    website: Mapped[Optional[str]] = mapped_column(String(255))
    description: Mapped[Optional[str]] = mapped_column(Text)
    status: Mapped[str] = mapped_column(
        CompanyStatusEnum, nullable=False, default="ACTIVE", server_default=text("'ACTIVE'")
    )

    owner: Mapped["UserAccount"] = relationship(back_populates="company")
    industry: Mapped["Industry"] = relationship()
    city: Mapped["City"] = relationship()
    jobs: Mapped[list["Job"]] = relationship(back_populates="company")
