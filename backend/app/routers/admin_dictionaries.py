"""Admin dictionary management for industries, cities and skills."""

from __future__ import annotations

from enum import Enum

from fastapi import APIRouter, Depends, Response
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.enums import (
    COMPANY_SIZES,
    EDUCATION_LEVELS,
    EXPERIENCE_LEVELS,
    JOB_TYPES,
)
from app.core.errors import conflict, not_found, validation_error
from app.core.responses import created, ok
from app.db.session import get_db
from app.models import (
    City,
    Company,
    Industry,
    Job,
    SeekerProfile,
    SeekerSkill,
    Skill,
    UserAccount,
)
from app.routers.admin_common import current_admin
from app.schemas.admin import DictionaryCreateIn, DictionaryUpdateIn
from app.services.presenters import (
    dictionary_item_city,
    dictionary_item_industry,
    dictionary_item_skill,
)

router = APIRouter(prefix="/admin/dictionaries", tags=["admin-dictionaries"])


class DictionaryKind(str, Enum):
    industries = "industries"
    cities = "cities"
    skills = "skills"


MODELS = {"industries": Industry, "cities": City, "skills": Skill}


def _serialize(kind: str, item) -> dict:
    if kind == "industries":
        return dictionary_item_industry(item)
    if kind == "cities":
        return dictionary_item_city(item)
    return dictionary_item_skill(item)


def _model(kind: DictionaryKind):
    return MODELS[kind.value]


@router.get("")
def get_all_dictionaries(
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    industries = (
        db.execute(select(Industry).order_by(Industry.id)).scalars().all()
    )
    cities = db.execute(select(City).order_by(City.id)).scalars().all()
    skills = db.execute(select(Skill).order_by(Skill.id)).scalars().all()
    return ok(
        {
            "industries": [_serialize("industries", item) for item in industries],
            "cities": [_serialize("cities", item) for item in cities],
            "skills": [_serialize("skills", item) for item in skills],
            "job_types": list(JOB_TYPES),
            "experience_levels": list(EXPERIENCE_LEVELS),
            "education_levels": list(EDUCATION_LEVELS),
            "company_sizes": list(COMPANY_SIZES),
        }
    )


@router.post("/{kind}")
def create_dictionary_item(
    kind: DictionaryKind,
    payload: DictionaryCreateIn,
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    model = _model(kind)
    exists = db.scalar(select(model.id).where(model.name == payload.name).limit(1))
    if exists is not None:
        raise conflict("A dictionary item with this name already exists")

    values: dict = {"name": payload.name, "is_active": payload.is_active}
    if kind == DictionaryKind.cities:
        if not payload.code:
            raise validation_error("code is required for cities")
        code_exists = db.scalar(
            select(City.id).where(City.code == payload.code).limit(1)
        )
        if code_exists is not None:
            raise conflict("A city with this code already exists")
        values["code"] = payload.code

    item = model(**values)
    db.add(item)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise conflict("A dictionary item with this name or code already exists") from exc
    return created(_serialize(kind.value, item), message="created")


@router.put("/{kind}/{item_id}")
def update_dictionary_item(
    kind: DictionaryKind,
    item_id: int,
    payload: DictionaryUpdateIn,
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    model = _model(kind)
    item = db.get(model, item_id)
    if item is None:
        raise not_found("Dictionary item not found")

    updates = payload.model_dump(exclude_unset=True)
    if "name" in updates and updates["name"] is not None:
        duplicate = db.scalar(
            select(model.id)
            .where(model.name == updates["name"], model.id != item_id)
            .limit(1)
        )
        if duplicate is not None:
            raise conflict("A dictionary item with this name already exists")
        item.name = updates["name"]

    if kind == DictionaryKind.cities:
        if updates.get("code") is not None:
            duplicate = db.scalar(
                select(City.id).where(City.code == updates["code"], City.id != item_id).limit(1)
            )
            if duplicate is not None:
                raise conflict("A city with this code already exists")
            item.code = updates["code"]

    if updates.get("is_active") is not None:
        item.is_active = updates["is_active"]

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise conflict("A dictionary item with this name or code already exists") from exc
    return ok(_serialize(kind.value, item), message="updated")


@router.delete("/{kind}/{item_id}", status_code=204)
def delete_dictionary_item(
    kind: DictionaryKind,
    item_id: int,
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    model = _model(kind)
    item = db.get(model, item_id)
    if item is None:
        raise not_found("Dictionary item not found")

    if kind == DictionaryKind.industries:
        used = db.scalar(
            select(func.count(Company.id)).where(Company.industry_id == item_id)
        )
    elif kind == DictionaryKind.cities:
        used = (
            db.scalar(select(func.count(Company.id)).where(Company.city_id == item_id))
            + db.scalar(select(func.count(Job.id)).where(Job.city_id == item_id))
            + db.scalar(
                select(func.count(SeekerProfile.user_id)).where(
                    SeekerProfile.city_id == item_id
                )
            )
        )
    else:
        used = db.scalar(
            select(func.count(SeekerSkill.skill_id)).where(SeekerSkill.skill_id == item_id)
        )

    if used:
        raise validation_error(
            "This dictionary item is referenced and cannot be deleted; disable it instead",
            data={"references": used},
        )

    db.delete(item)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise validation_error(
            "This dictionary item is referenced and cannot be deleted; disable it instead"
        ) from exc
    return Response(status_code=204)
