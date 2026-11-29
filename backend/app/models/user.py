"""Account model."""

from __future__ import annotations

from typing import TYPE_CHECKING, Optional

from sqlalchemy import BigInteger, Integer, String, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin
from app.models.enum_types import UserRoleEnum, UserStatusEnum

if TYPE_CHECKING:  # pragma: no cover
    from app.models.company import Company
    from app.models.seeker import SeekerProfile


class UserAccount(Base, TimestampMixin):
    __tablename__ = "user_account"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    email: Mapped[Optional[str]] = mapped_column(String(255))
    phone: Mapped[Optional[str]] = mapped_column(String(32))
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(UserRoleEnum, nullable=False)
    status: Mapped[str] = mapped_column(
        UserStatusEnum, nullable=False, default="ACTIVE", server_default=text("'ACTIVE'")
    )
    session_version: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default=text("0")
    )

    seeker_profile: Mapped[Optional["SeekerProfile"]] = relationship(
        back_populates="user", uselist=False
    )
    company: Mapped[Optional["Company"]] = relationship(back_populates="owner", uselist=False)

    @property
    def display_name(self) -> str:
        if self.seeker_profile and self.seeker_profile.full_name:
            return self.seeker_profile.full_name
        if self.email:
            return self.email
        return self.phone or f"user-{self.id}"
