"""Admin job management (no creation, no application/resume access)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import not_found, validation_error
from app.core.responses import ok, page_data
from app.core.timeutil import now_utc
from app.db.session import get_db
from app.models import City, Company, Industry, Job, UserAccount
from app.routers.admin_common import current_admin
from app.schemas.common import PageParams
from app.schemas.enums import JobStatus
from app.schemas.job import JobIn
from app.services.dictionaries import require_city
from app.services.presenters import job_detail, job_summary

router = APIRouter(prefix="/admin/jobs", tags=["admin-jobs"])


def _detail(db: Session, job: Job) -> dict:
    company = db.get(Company, job.company_id)
    city = db.get(City, job.city_id)
    industry = db.get(Industry, company.industry_id) if company else None
    if company is None:
        raise not_found("Job company not found")
    company_city = db.get(City, company.city_id)
    return job_detail(job, company, city, industry, company_city)


@router.get("")
def list_jobs(
    company_id: int | None = Query(None, gt=0),
    status: JobStatus | None = Query(None),
    keyword: str | None = Query(None, max_length=200),
    pagination: PageParams = Depends(),
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    filters = []
    if company_id:
        filters.append(Job.company_id == company_id)
    if status:
        filters.append(Job.status == status)
    if keyword:
        pattern = f"%{keyword.strip()}%"
        filters.append(
            (Job.title.ilike(pattern)) | (Company.name.ilike(pattern))
        )

    base = select(Job).join(Company, Company.id == Job.company_id).where(*filters)
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows = db.execute(
        select(Job, Company, City)
        .join(Company, Company.id == Job.company_id)
        .join(City, City.id == Job.city_id)
        .where(*filters)
        .order_by(Job.created_at.desc(), Job.id.desc())
        .offset(pagination.offset)
        .limit(pagination.page_size)
    ).all()
    return ok(
        page_data(
            [job_summary(job, company, city) for job, company, city in rows],
            total,
            pagination.page,
            pagination.page_size,
        )
    )


@router.get("/{job_id}")
def get_job(
    job_id: int,
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    job = db.get(Job, job_id)
    if job is None:
        raise not_found("Job not found")
    return ok(_detail(db, job))


@router.put("/{job_id}")
def update_job(
    job_id: int,
    payload: JobIn,
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    job = db.get(Job, job_id)
    if job is None:
        raise not_found("Job not found")
    if job.status != "PUBLISHED":
        raise validation_error("Only published jobs can be edited")
    if db.get(City, payload.city_id) is None:
        raise validation_error("city_id does not reference a city")

    for field, value in payload.model_dump().items():
        setattr(job, field, value)
    db.commit()
    db.refresh(job)
    return ok(_detail(db, job), message="updated")


@router.post("/{job_id}/remove")
def remove_job(
    job_id: int,
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    job = db.get(Job, job_id)
    if job is None:
        raise not_found("Job not found")
    if job.status != "PUBLISHED":
        raise validation_error("Only published jobs can be removed")

    job.status = "REMOVED"
    job.closed_at = now_utc()
    db.commit()
    db.refresh(job)
    return ok(_detail(db, job), message="removed")
