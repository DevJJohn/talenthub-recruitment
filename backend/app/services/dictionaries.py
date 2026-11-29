"""Dictionary lookup/validation helpers."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import not_found, validation_error
from app.models import City, Industry, Skill


def require_industry(db: Session, industry_id: int, *, active_only: bool = True) -> Industry:
    item = db.get(Industry, industry_id)
    if item is None or (active_only and not item.is_active):
        raise validation_error("industry_id does not reference an active industry")
    return item


def require_city(db: Session, city_id: int, *, active_only: bool = True) -> City:
    item = db.get(City, city_id)
    if item is None or (active_only and not item.is_active):
        raise validation_error("city_id does not reference an active city")
    return item


def require_skill(db: Session, skill_id: int, *, active_only: bool = True) -> Skill:
    item = db.get(Skill, skill_id)
    if item is None or (active_only and not item.is_active):
        raise validation_error("skill_id does not reference an active skill")
    return item


def public_dictionaries(db: Session) -> dict[str, list[dict]]:
    industries = (
        db.execute(select(Industry).where(Industry.is_active.is_(True)).order_by(Industry.name))
        .scalars()
        .all()
    )
    cities = (
        db.execute(select(City).where(City.is_active.is_(True)).order_by(City.name))
        .scalars()
        .all()
    )
    skills = (
        db.execute(select(Skill).where(Skill.is_active.is_(True)).order_by(Skill.name))
        .scalars()
        .all()
    )
    return {
        "industries": [{"id": i.id, "name": i.name} for i in industries],
        "cities": [{"id": c.id, "name": c.name, "code": c.code} for c in cities],
        "skills": [{"id": s.id, "name": s.name} for s in skills],
    }


def ensure_dictionary_item(db: Session, model, item_id: int):
    item = db.get(model, item_id)
    if item is None:
        raise not_found("Dictionary item not found")
    return item
