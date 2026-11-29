"""Server-side resume snapshot generation.

The client never sends the snapshot; it is derived from the seeker's current
profile/education/experience/skills at submission time and then stored as
immutable JSONB on the application row.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.timeutil import iso_date, to_float
from app.models import (
    City,
    SeekerEducation,
    SeekerExperience,
    SeekerProfile,
    SeekerSkill,
    Skill,
    UserAccount,
)
from app.services.seeker import ensure_profile


def build_resume_snapshot(db: Session, user: UserAccount) -> dict[str, Any]:
    profile: SeekerProfile = ensure_profile(db, user)
    city = db.get(City, profile.city_id) if profile.city_id else None

    educations = (
        db.execute(
            select(SeekerEducation)
            .where(SeekerEducation.seeker_id == profile.user_id)
            .order_by(SeekerEducation.sort_order, SeekerEducation.id)
        )
        .scalars()
        .all()
    )
    experiences = (
        db.execute(
            select(SeekerExperience)
            .where(SeekerExperience.seeker_id == profile.user_id)
            .order_by(SeekerExperience.sort_order, SeekerExperience.id)
        )
        .scalars()
        .all()
    )
    skills = (
        db.execute(
            select(Skill)
            .join(SeekerSkill, SeekerSkill.skill_id == Skill.id)
            .where(SeekerSkill.seeker_id == profile.user_id)
            .order_by(Skill.name)
        )
        .scalars()
        .all()
    )

    return {
        "profile": {
            "full_name": profile.full_name,
            "phone": profile.phone,
            "city_id": profile.city_id,
            "city": city.name if city else None,
            "education_level": profile.education_level,
            "work_years": to_float(profile.work_years),
            "self_intro": profile.self_intro,
        },
        "education": [
            {
                "id": item.id,
                "school": item.school,
                "major": item.major,
                "degree": item.degree,
                "start_date": iso_date(item.start_date),
                "end_date": iso_date(item.end_date),
                "description": item.description,
                "sort_order": item.sort_order,
            }
            for item in educations
        ],
        "experience": [
            {
                "id": item.id,
                "company_name": item.company_name,
                "position": item.position,
                "start_date": iso_date(item.start_date),
                "end_date": iso_date(item.end_date),
                "description": item.description,
                "is_internship": item.is_internship,
                "sort_order": item.sort_order,
            }
            for item in experiences
        ],
        "skills": [{"skill_id": item.id, "name": item.name} for item in skills],
    }
