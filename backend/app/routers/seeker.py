"""Seeker profile, education, experience and skill routes."""

from __future__ import annotations

from decimal import Decimal

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import delete, insert, select
from sqlalchemy.orm import Session

from app.core.errors import forbidden, not_found, validation_error
from app.core.responses import created, ok
from app.db.session import get_db
from app.deps.auth import get_current_seeker
from app.models import (
    City,
    SeekerEducation,
    SeekerExperience,
    SeekerSkill,
    Skill,
    UserAccount,
)
from app.schemas.seeker import EducationIn, ExperienceIn, ProfileUpdateIn, SkillsIn
from app.services.dictionaries import require_city
from app.services.matching import recommend_jobs
from app.services.presenters import (
    education_data,
    experience_data,
    seeker_profile_data,
    skill_data,
)
from app.services.seeker import ensure_profile

router = APIRouter(prefix="/seeker", tags=["seeker"])


@router.get("/profile")
def get_profile(
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    profile = ensure_profile(db, user)
    # Persist the rare auto-created profile row so repeated reads are stable.
    db.commit()
    city = db.get(City, profile.city_id) if profile.city_id else None
    return ok(seeker_profile_data(profile, user, city))


@router.put("/profile")
def update_profile(
    payload: ProfileUpdateIn,
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    profile = ensure_profile(db, user)
    updates = payload.model_dump(exclude_unset=True)

    if updates.get("city_id") is not None:
        require_city(db, updates["city_id"])
    if updates.get("work_years") is not None:
        updates["work_years"] = Decimal(str(updates["work_years"]))

    for field, value in updates.items():
        if value is None and field in {"work_years", "education_level"}:
            continue
        setattr(profile, field, value)

    db.commit()
    db.refresh(profile)
    city = db.get(City, profile.city_id) if profile.city_id else None
    return ok(seeker_profile_data(profile, user, city), message="updated")


# ---------------------------------------------------------------------------
# Education
# ---------------------------------------------------------------------------


def _owned_education(db: Session, education_id: int, user: UserAccount) -> SeekerEducation:
    education = db.get(SeekerEducation, education_id)
    if education is None:
        raise not_found("Education record not found")
    if education.seeker_id != user.id:
        raise forbidden("You do not have permission to modify this education record")
    return education


@router.get("/educations")
def list_educations(
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    ensure_profile(db, user)
    items = (
        db.execute(
            select(SeekerEducation)
            .where(SeekerEducation.seeker_id == user.id)
            .order_by(SeekerEducation.sort_order, SeekerEducation.id)
        )
        .scalars()
        .all()
    )
    return ok([education_data(item) for item in items])


@router.post("/educations")
def create_education(
    payload: EducationIn,
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    ensure_profile(db, user)
    education = SeekerEducation(seeker_id=user.id, **payload.model_dump())
    db.add(education)
    db.commit()
    return created(education_data(education), message="created")


@router.put("/educations/{education_id}")
def update_education(
    education_id: int,
    payload: EducationIn,
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    education = _owned_education(db, education_id, user)
    for field, value in payload.model_dump().items():
        setattr(education, field, value)
    db.commit()
    return ok(education_data(education), message="updated")


@router.delete("/educations/{education_id}", status_code=204)
def delete_education(
    education_id: int,
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    education = _owned_education(db, education_id, user)
    db.delete(education)
    db.commit()
    return Response(status_code=204)


# ---------------------------------------------------------------------------
# Experience
# ---------------------------------------------------------------------------


def _owned_experience(db: Session, experience_id: int, user: UserAccount) -> SeekerExperience:
    experience = db.get(SeekerExperience, experience_id)
    if experience is None:
        raise not_found("Experience record not found")
    if experience.seeker_id != user.id:
        raise forbidden("You do not have permission to modify this experience record")
    return experience


@router.get("/experiences")
def list_experiences(
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    ensure_profile(db, user)
    items = (
        db.execute(
            select(SeekerExperience)
            .where(SeekerExperience.seeker_id == user.id)
            .order_by(SeekerExperience.sort_order, SeekerExperience.id)
        )
        .scalars()
        .all()
    )
    return ok([experience_data(item) for item in items])


@router.post("/experiences")
def create_experience(
    payload: ExperienceIn,
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    ensure_profile(db, user)
    experience = SeekerExperience(seeker_id=user.id, **payload.model_dump())
    db.add(experience)
    db.commit()
    return created(experience_data(experience), message="created")


@router.put("/experiences/{experience_id}")
def update_experience(
    experience_id: int,
    payload: ExperienceIn,
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    experience = _owned_experience(db, experience_id, user)
    for field, value in payload.model_dump().items():
        setattr(experience, field, value)
    db.commit()
    return ok(experience_data(experience), message="updated")


@router.delete("/experiences/{experience_id}", status_code=204)
def delete_experience(
    experience_id: int,
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    experience = _owned_experience(db, experience_id, user)
    db.delete(experience)
    db.commit()
    return Response(status_code=204)


# ---------------------------------------------------------------------------
# Skills (many-to-many replace)
# ---------------------------------------------------------------------------


def _skills_for(db: Session, seeker_id: int) -> list[dict]:
    skills = (
        db.execute(
            select(Skill)
            .join(SeekerSkill, SeekerSkill.skill_id == Skill.id)
            .where(SeekerSkill.seeker_id == seeker_id)
            .order_by(Skill.name)
        )
        .scalars()
        .all()
    )
    return [skill_data(item) for item in skills]


@router.get("/skills")
def list_skills(
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    ensure_profile(db, user)
    return ok(_skills_for(db, user.id))


@router.get("/recommended-jobs")
def recommended_jobs(
    limit: int = Query(6, ge=1, le=20),
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    """Rule-based explainable recommendations, newest as tie-breaker."""

    return ok(recommend_jobs(db, user, limit=limit))


@router.put("/skills")
def replace_skills(
    payload: SkillsIn,
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    ensure_profile(db, user)
    requested = set(payload.skill_ids)

    if requested:
        valid = set(
            db.scalars(
                select(Skill.id).where(Skill.id.in_(requested), Skill.is_active.is_(True))
            ).all()
        )
        invalid = sorted(requested - valid)
        if invalid:
            raise validation_error(
                "Some skills do not exist or are disabled",
                data={"invalid_skill_ids": invalid},
            )

    db.execute(delete(SeekerSkill).where(SeekerSkill.seeker_id == user.id))
    if requested:
        db.execute(
            insert(SeekerSkill),
            [{"seeker_id": user.id, "skill_id": skill_id} for skill_id in sorted(requested)],
        )
    db.commit()
    return ok(_skills_for(db, user.id), message="updated")
