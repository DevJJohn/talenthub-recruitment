"""Public company search and detail."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import not_found
from app.core.responses import ok, page_data
from app.db.session import get_db
from app.deps.auth import AuthContext, get_optional_auth
from app.models import City, Company, Industry, Job, UserAccount
from app.schemas.common import PageParams
from app.services.presenters import company_detail, company_summary

router = APIRouter(prefix="/companies", tags=["public-companies"])


def _open_jobs_subquery():
    return (
        select(func.count(Job.id))
        .where(Job.company_id == Company.id, Job.status == "PUBLISHED")
        .correlate(Company)
        .scalar_subquery()
    )


@router.get("")
def search_companies(
    keyword: str | None = Query(None, max_length=200),
    industry_id: int | None = Query(None, gt=0),
    city_id: int | None = Query(None, gt=0),
    pagination: PageParams = Depends(),
    db: Session = Depends(get_db),
):
    filters = [Company.status == "ACTIVE"]
    if keyword:
        filters.append(Company.name.ilike(f"%{keyword.strip()}%"))
    if industry_id:
        filters.append(Company.industry_id == industry_id)
    if city_id:
        filters.append(Company.city_id == city_id)

    total = db.scalar(select(func.count(Company.id)).where(*filters)) or 0
    rows = db.execute(
        select(Company, Industry, City, _open_jobs_subquery().label("open_jobs"))
        .join(Industry, Industry.id == Company.industry_id)
        .join(City, City.id == Company.city_id)
        .where(*filters)
        .order_by(Company.name, Company.id.desc())
        .offset(pagination.offset)
        .limit(pagination.page_size)
    ).all()

    items = [
        company_summary(company, industry, city, open_jobs)
        for company, industry, city, open_jobs in rows
    ]
    return ok(page_data(items, total, pagination.page, pagination.page_size))


@router.get("/{company_id}")
def get_company(
    company_id: int,
    auth: AuthContext | None = Depends(get_optional_auth),
    db: Session = Depends(get_db),
):
    company = db.get(Company, company_id)
    if company is None:
        raise not_found("Company not found")

    is_owner = auth is not None and company.owner_user_id == auth.user.id
    is_admin = auth is not None and auth.user.role == "ADMIN"
    if company.status != "ACTIVE" and not (is_owner or is_admin):
        raise not_found("Company not found")

    industry = db.get(Industry, company.industry_id)
    city = db.get(City, company.city_id)
    jobs = (
        db.execute(
            select(Job, City)
            .join(City, City.id == Job.city_id)
            .where(Job.company_id == company.id, Job.status == "PUBLISHED")
            .order_by(Job.published_at.desc().nullslast(), Job.id.desc())
        )
        .all()
    )
    owner_email = None
    if is_owner or is_admin:
        owner = db.get(UserAccount, company.owner_user_id)
        owner_email = owner.email if owner else None

    return ok(
        company_detail(
            company,
            industry,
            city,
            jobs,
            include_owner=is_owner or is_admin,
            owner_email=owner_email,
        )
    )
