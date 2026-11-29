"""Public job search and detail."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import not_found, validation_error
from app.core.responses import ok, page_data
from app.db.session import get_db
from app.deps.auth import AuthContext, get_optional_auth
from app.models import Application, City, Company, Industry, Job
from app.schemas.common import PageParams, SalaryRange
from app.schemas.enums import JobSort, JobType
from app.services.presenters import job_detail, job_summary

router = APIRouter(prefix="/jobs", tags=["public-jobs"])


@router.get("")
def search_jobs(
    keyword: str | None = Query(None, max_length=200),
    city_id: int | None = Query(None, gt=0),
    job_type: JobType | None = Query(None),
    sort: JobSort = Query("latest"),
    pagination: PageParams = Depends(),
    salary: SalaryRange = Depends(),
    db: Session = Depends(get_db),
):
    if (
        salary.salary_min is not None
        and salary.salary_max is not None
        and salary.salary_min > salary.salary_max
    ):
        raise validation_error("salary_min must be less than or equal to salary_max")

    filters = [Job.status == "PUBLISHED", Company.status == "ACTIVE"]
    if keyword:
        pattern = f"%{keyword.strip()}%"
        filters.append(or_(Job.search_text.ilike(pattern), Company.name.ilike(pattern)))
    if city_id:
        filters.append(Job.city_id == city_id)
    if job_type:
        filters.append(Job.job_type == job_type)
    # Range-overlap semantics: the job range must intersect the requested range.
    if salary.salary_min is not None:
        filters.append(Job.salary_max >= salary.salary_min)
    if salary.salary_max is not None:
        filters.append(Job.salary_min <= salary.salary_max)

    base = (
        select(Job)
        .join(Company, Company.id == Job.company_id)
        .where(*filters)
    )
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0

    if sort == "salary_desc":
        ordering = (Job.salary_max.desc(), Job.published_at.desc().nullslast(), Job.id.desc())
    else:
        ordering = (Job.published_at.desc().nullslast(), Job.id.desc())

    rows = db.execute(
        select(Job, Company, City)
        .join(Company, Company.id == Job.company_id)
        .join(City, City.id == Job.city_id)
        .where(*filters)
        .order_by(*ordering)
        .offset(pagination.offset)
        .limit(pagination.page_size)
    ).all()

    items = [job_summary(job, company, city) for job, company, city in rows]
    return ok(page_data(items, total, pagination.page, pagination.page_size))


@router.get("/{job_id}")
def get_job(
    job_id: int,
    auth: AuthContext | None = Depends(get_optional_auth),
    db: Session = Depends(get_db),
):
    job = db.get(Job, job_id)
    if job is None:
        raise not_found("Job not found")

    company = db.get(Company, job.company_id)
    if company is None:
        raise not_found("Job not found")

    is_admin = auth is not None and auth.user.role == "ADMIN"
    is_owner = auth is not None and company.owner_user_id == auth.user.id
    is_public = job.status == "PUBLISHED" and company.status == "ACTIVE"
    if not is_public and not (is_admin or is_owner):
        raise not_found("Job not found")

    city = db.get(City, job.city_id)
    industry = db.get(Industry, company.industry_id)
    company_city = db.get(City, company.city_id)
    data = job_detail(job, company, city, industry, company_city)

    application = None
    if auth is not None and auth.user.role == "SEEKER":
        application = db.scalar(
            select(Application).where(
                Application.job_id == job.id,
                Application.seeker_id == auth.user.id,
            )
        )
    is_seeker = auth is not None and auth.user.role == "SEEKER"
    data["can_apply"] = bool(
        is_seeker
        and company.status == "ACTIVE"
        and job.status == "PUBLISHED"
        and application is None
    )
    data["has_applied"] = application is not None
    data["application_id"] = application.id if application else None
    data["application_status"] = application.status if application else None

    return ok(data)
