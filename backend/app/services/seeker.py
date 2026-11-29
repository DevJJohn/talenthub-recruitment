"""Seeker profile helpers shared by seeker routes and application snapshots."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.models import SeekerProfile, UserAccount


def ensure_profile(db: Session, user: UserAccount) -> SeekerProfile:
    """Return the seeker's profile row, creating it if it is missing.

    Registration creates the row, but this keeps the API robust for legacy or
    manually-created seeker accounts.
    """

    profile = db.get(SeekerProfile, user.id)
    if profile is None:
        profile = SeekerProfile(
            user_id=user.id,
            full_name=None,
            # Initial resume contact defaults to the login phone for legacy
            # accounts that predate profile creation; later edits are independent.
            phone=user.phone,
            education_level="ANY",
            work_years=0,
        )
        db.add(profile)
        db.flush()
    return profile
