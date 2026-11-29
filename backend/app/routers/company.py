"""Company owner routes: profile and job management."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import conflict, forbidden, not_found, validation_error
from app.core.responses import created, ok
from app.core.timeutil import now_utc
from app.db.session import get_db
from app.deps.auth import get_current_company, require_roles
from app.models import Application, City, Company, Industry, Job, UserAccount
from app.schemas.common import PageParams
from app.schemas.company import CompanyIn
from app.schemas.enums import JobStatus
from app.schemas.job import JobIn
from app.services.dictionaries import require_city, require_industry
from app.services.presenters import company_detail, company_job_item

router = APIRouter(prefix="/company", tags=["company"])
company_user = require_roles("COMPANY")


def _company_detail(
    db: Session, company: Company, jobs: list[tuple[Job, City]] | None = None
) -> dict:
    industry = db.get(Industry, company.industry_id)
    city = db.get(City, company.city_id)
    if jobs is None:
        jobs = (
            db.execute(
                select(Job, City)
                .join(City, City.id == Job.city_id)
                .where(Job.company_id == company.id)
                .order_by(Job.created_at.desc(), Job.id.desc())
            )
            .all()
        )
    return company_detail(company, industry, city, jobs)


def _ensure_unique_name(
    db: Session, name: str, city_id: int, *, exclude_company_id: int | None = None
) -> None:
    stmt = select(Company.id).where(
        func.lower(Company.name) == name.lower(), Company.city_id == city_id
    )
    if exclude_company_id is not None:
        stmt = stmt.where(Company.id != exclude_company_id)
    if db.scalar(stmt.limit(1)) is not None:
        raise conflict("A company with this name already exists in the selected city")


@router.get("")
def get_company(
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
):
    return ok(_company_detail(db, company))


@router.post("")
def create_company(
    payload: CompanyIn,
    user: UserAccount = Depends(company_user),
    db: Session = Depends(get_db),
):
    if db.scalar(select(Company.id).where(Company.owner_user_id == user.id)) is not None:
        raise conflict("This account already owns a company")
    require_industry(db, payload.industry_id)
    require_city(db, payload.city_id)
    _ensure_unique_name(db, payload.name, payload.city_id)

    company = Company(
        owner_user_id=user.id,
        status="ACTIVE",
        **payload.model_dump(),
    )
    db.add(company)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise conflict("This account already owns a company or the company name is taken") from exc
    db.refresh(company)
    return created(_company_detail(db, company, jobs=[]), message="created")


@router.put("")
def update_company(
    payload: CompanyIn,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
):
    require_industry(db, payload.industry_id)
    require_city(db, payload.city_id)
    _ensure_unique_name(
        db, payload.name, payload.city_id, exclude_company_id=company.id
    )
    for field, value in payload.model_dump().items():
        setattr(company, field, value)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise conflict("A company with this name already exists in the selected city") from exc
    db.refresh(company)
    return ok(_company_detail(db, company), message="updated")


# ---------------------------------------------------------------------------
# Company jobs
# ---------------------------------------------------------------------------


def _owned_job(db: Session, job_id: int, company: Company) -> Job:
    job = db.get(Job, job_id)
    if job is None:
        raise not_found("Job not found")
    if job.company_id != company.id:
        raise forbidden("You do not have permission to access this job")
    return job


def _application_count(db: Session, job_id: int) -> int:
    return db.scalar(select(func.count(Application.id)).where(Application.job_id == job_id)) or 0


@router.get("/jobs")
def list_company_jobs(
    status: JobStatus | None = Query(None),
    keyword: str | None = Query(None, max_length=200),
    pagination: PageParams = Depends(),
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
):
    filters = [Job.company_id == company.id]
    if status:
        filters.append(Job.status == status)
    if keyword:
        filters.append(Job.title.ilike(f"%{keyword.strip()}%"))

    total = db.scalar(select(func.count(Job.id)).where(*filters)) or 0
    rows = db.execute(
        select(Job, City)
        .join(City, City.id == Job.city_id)
        .where(*filters)
        .order_by(Job.created_at.desc(), Job.id.desc())
        .offset(pagination.offset)
        .limit(pagination.page_size)
    ).all()

    job_ids = [job.id for job, _ in rows]
    counts: dict[int, int] = {}
    if job_ids:
        counts = dict(
            db.execute(
                select(Application.job_id, func.count(Application.id))
                .where(Application.job_id.in_(job_ids))
                .group_by(Application.job_id)
            ).all()
        )

    items = [
        company_job_item(job, company, city, counts.get(job.id, 0))
        for job, city in rows
    ]
    return ok(
        {
            "items": items,
            "total": total,
            "page": pagination.page,
            "page_size": pagination.page_size,
        }
    )


@router.post("/jobs")
def create_job(
    payload: JobIn,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
):
    require_city(db, payload.city_id)
    job = Job(
        company_id=company.id,
        status="PUBLISHED",
        published_at=now_utc(),
        **payload.model_dump(),
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    city = db.get(City, job.city_id)
    return created(company_job_item(job, company, city, 0), message="created")


@router.get("/jobs/{job_id}")
def get_company_job(
    job_id: int,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
):
    job = _owned_job(db, job_id, company)
    city = db.get(City, job.city_id)
    return ok(company_job_item(job, company, city, _application_count(db, job.id)))


@router.put("/jobs/{job_id}")
def update_job(
    job_id: int,
    payload: JobIn,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
):
    job = _owned_job(db, job_id, company)
    if job.status != "PUBLISHED":
        raise validation_error("Only published jobs can be edited")
    require_city(db, payload.city_id)
    for field, value in payload.model_dump().items():
        setattr(job, field, value)
    db.commit()
    db.refresh(job)
    city = db.get(City, job.city_id)
    return ok(
        company_job_item(job, company, city, _application_count(db, job.id)),
        message="updated",
    )


@router.post("/jobs/{job_id}/close")
def close_job(
    job_id: int,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
):
    job = _owned_job(db, job_id, company)
    if job.status != "PUBLISHED":
        raise validation_error("Only published jobs can be closed")
    job.status = "CLOSED"
    job.closed_at = now_utc()
    db.commit()
    db.refresh(job)
    city = db.get(City, job.city_id)
    return ok(
        company_job_item(job, company, city, _application_count(db, job.id)),
        message="closed",
    )
