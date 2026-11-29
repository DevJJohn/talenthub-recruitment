"""Admin company management."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import conflict, not_found, validation_error
from app.core.responses import ok, page_data
from app.db.session import get_db
from app.models import City, Company, Industry, Job, UserAccount
from app.routers.admin_common import current_admin
from app.schemas.admin import AdminCompanyStatusIn
from app.schemas.common import PageParams
from app.schemas.company import CompanyIn
from app.schemas.enums import CompanyStatus
from app.services.presenters import company_detail, company_summary

router = APIRouter(prefix="/admin/companies", tags=["admin-companies"])


def _open_jobs_subquery():
    return (
        select(func.count(Job.id))
        .where(Job.company_id == Company.id, Job.status == "PUBLISHED")
        .correlate(Company)
        .scalar_subquery()
    )


@router.get("")
def list_companies(
    keyword: str | None = Query(None, max_length=200),
    industry_id: int | None = Query(None, gt=0),
    city_id: int | None = Query(None, gt=0),
    status: CompanyStatus | None = Query(None),
    pagination: PageParams = Depends(),
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    filters = []
    if keyword:
        filters.append(Company.name.ilike(f"%{keyword.strip()}%"))
    if industry_id:
        filters.append(Company.industry_id == industry_id)
    if city_id:
        filters.append(Company.city_id == city_id)
    if status:
        filters.append(Company.status == status)

    total = db.scalar(select(func.count(Company.id)).where(*filters)) or 0
    rows = db.execute(
        select(Company, Industry, City, _open_jobs_subquery().label("open_jobs"))
        .join(Industry, Industry.id == Company.industry_id)
        .join(City, City.id == Company.city_id)
        .where(*filters)
        .order_by(Company.created_at.desc(), Company.id.desc())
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
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    company = db.get(Company, company_id)
    if company is None:
        raise not_found("Company not found")
    industry = db.get(Industry, company.industry_id)
    city = db.get(City, company.city_id)
    jobs = (
        db.execute(
            select(Job, City)
            .join(City, City.id == Job.city_id)
            .where(Job.company_id == company.id)
            .order_by(Job.created_at.desc(), Job.id.desc())
        )
        .all()
    )
    owner = db.get(UserAccount, company.owner_user_id)
    return ok(
        company_detail(
            company,
            industry,
            city,
            list(jobs),
            include_owner=True,
            owner_email=owner.email if owner else None,
        )
    )


@router.put("/{company_id}")
def update_company(
    company_id: int,
    payload: CompanyIn,
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    company = db.get(Company, company_id)
    if company is None:
        raise not_found("Company not found")

    if db.get(Industry, payload.industry_id) is None:
        raise validation_error("industry_id does not reference an industry")
    if db.get(City, payload.city_id) is None:
        raise validation_error("city_id does not reference a city")

    duplicate = db.scalar(
        select(Company.id)
        .where(
            func.lower(Company.name) == payload.name.lower(),
            Company.city_id == payload.city_id,
            Company.id != company.id,
        )
        .limit(1)
    )
    if duplicate is not None:
        raise conflict("A company with this name already exists in the selected city")

    for field, value in payload.model_dump().items():
        setattr(company, field, value)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise conflict("A company with this name already exists in the selected city") from exc
    db.refresh(company)

    industry = db.get(Industry, company.industry_id)
    city = db.get(City, company.city_id)
    owner = db.get(UserAccount, company.owner_user_id)
    jobs = (
        db.execute(
            select(Job, City)
            .join(City, City.id == Job.city_id)
            .where(Job.company_id == company.id)
            .order_by(Job.created_at.desc(), Job.id.desc())
        )
        .all()
    )
    return ok(
        company_detail(
            company,
            industry,
            city,
            list(jobs),
            include_owner=True,
            owner_email=owner.email if owner else None,
        ),
        message="updated",
    )


@router.put("/{company_id}/status")
def set_company_status(
    company_id: int,
    payload: AdminCompanyStatusIn,
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    company = db.get(Company, company_id)
    if company is None:
        raise not_found("Company not found")
    company.status = payload.status
    db.commit()
    db.refresh(company)
    industry = db.get(Industry, company.industry_id)
    city = db.get(City, company.city_id)
    return ok(company_summary(company, industry, city), message="updated")
