"""Company application inbox, resume snapshot view and review actions."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.errors import forbidden, not_found, validation_error
from app.core.responses import ok, page_data
from app.db.session import get_db
from app.deps.auth import get_current_company
from app.models import (
    Application,
    ApplicationStatusHistory,
    Company,
    Job,
)
from app.schemas.common import PageParams
from app.schemas.enums import ApplicationStatus
from app.schemas.job import ReviewIn
from app.services.notifications import create_notification
from app.services.presenters import company_application_detail, company_application_item

router = APIRouter(prefix="/company", tags=["company-applications"])


def _company_job(db: Session, job_id: int, company: Company) -> Job:
    job = db.get(Job, job_id)
    if job is None:
        raise not_found("Job not found")
    if job.company_id != company.id:
        raise forbidden("You do not have permission to access this job")
    return job


def _owned_application(
    db: Session, application_id: int, company: Company
) -> tuple[Application, Job]:
    application = db.get(Application, application_id)
    if application is None:
        raise not_found("Application not found")
    job = db.get(Job, application.job_id)
    if job is None:
        raise not_found("Application not found")
    if job.company_id != company.id:
        raise forbidden("You do not have permission to access this application")
    return application, job


def _history(db: Session, application_id: int) -> list[ApplicationStatusHistory]:
    return list(
        db.execute(
            select(ApplicationStatusHistory)
            .where(ApplicationStatusHistory.application_id == application_id)
            .order_by(
                ApplicationStatusHistory.created_at,
                ApplicationStatusHistory.id,
            )
        )
        .scalars()
        .all()
    )


@router.get("/applications")
def list_company_applications(
    job_id: int | None = Query(None, gt=0),
    status: ApplicationStatus | None = Query(None),
    pending: bool = Query(False, description="Only SUBMITTED/VIEWED applications awaiting review"),
    pagination: PageParams = Depends(),
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
):
    """All applications received by this company, optionally filtered by job."""

    filters = [Job.company_id == company.id]
    if job_id is not None:
        _company_job(db, job_id, company)
        filters.append(Application.job_id == job_id)
    if status:
        filters.append(Application.status == status)
    if pending:
        filters.append(Application.status.in_(("SUBMITTED", "VIEWED")))

    total = (
        db.scalar(
            select(func.count(Application.id))
            .select_from(Application)
            .join(Job, Job.id == Application.job_id)
            .where(*filters)
        )
        or 0
    )
    rows = db.execute(
        select(Application, Job)
        .join(Job, Job.id == Application.job_id)
        .where(*filters)
        .order_by(Application.applied_at.desc(), Application.id.desc())
        .offset(pagination.offset)
        .limit(pagination.page_size)
    ).all()

    items = [company_application_item(application, job) for application, job in rows]
    return ok(page_data(items, total, pagination.page, pagination.page_size))


@router.get("/jobs/{job_id}/applications")
def list_job_applications(
    job_id: int,
    status: ApplicationStatus | None = Query(None),
    pagination: PageParams = Depends(),
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
):
    job = _company_job(db, job_id, company)

    filters = [Application.job_id == job.id]
    if status:
        filters.append(Application.status == status)

    total = db.scalar(select(func.count(Application.id)).where(*filters)) or 0
    rows = db.execute(
        select(Application)
        .where(*filters)
        .order_by(Application.applied_at.desc(), Application.id.desc())
        .offset(pagination.offset)
        .limit(pagination.page_size)
    ).scalars().all()

    items = [company_application_item(application, job) for application in rows]
    return ok(page_data(items, total, pagination.page, pagination.page_size))


@router.get("/applications/{application_id}")
def get_application(
    application_id: int,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
):
    application, job = _owned_application(db, application_id, company)

    # Conditional UPDATE is the concurrency guard: exactly one concurrent open
    # can move SUBMITTED -> VIEWED, and only that winner writes history.
    if application.status == "SUBMITTED":
        # Use the database clock so viewed_at always satisfies
        # application_time_order_chk relative to applied_at.
        viewed_at = func.now()
        result = db.execute(
            update(Application)
            .where(
                Application.id == application.id,
                Application.status == "SUBMITTED",
            )
            .values(status="VIEWED", viewed_at=viewed_at)
            .execution_options(synchronize_session=False)
        )
        if result.rowcount == 1:
            db.add(
                ApplicationStatusHistory(
                    application_id=application.id,
                    from_status="SUBMITTED",
                    to_status="VIEWED",
                    changed_by=company.owner_user_id,
                    note=None,
                    created_at=viewed_at,
                )
            )
            db.commit()
        db.refresh(application)

    return ok(
        company_application_detail(
            application,
            job,
            _history(db, application.id),
        )
    )


@router.put("/applications/{application_id}/status")
def review_application(
    application_id: int,
    payload: ReviewIn,
    company: Company = Depends(get_current_company),
    db: Session = Depends(get_db),
):
    application, job = _owned_application(db, application_id, company)
    if application.status != "VIEWED":
        raise validation_error(
            "Only VIEWED applications can be reviewed; open the application first"
        )

    # Use the database clock so reviewed_at always satisfies
    # application_time_order_chk relative to viewed_at.
    reviewed_at = func.now()
    # Conditional UPDATE prevents two concurrent reviews from both writing
    # history and notifications.
    result = db.execute(
        update(Application)
        .where(
            Application.id == application.id,
            Application.status == "VIEWED",
        )
        .values(
            status=payload.status,
            review_note=payload.review_note,
            reviewed_at=reviewed_at,
        )
        .execution_options(synchronize_session=False)
    )
    if result.rowcount != 1:
        db.rollback()
        raise validation_error("Application status changed; please refresh and retry")

    db.add(
        ApplicationStatusHistory(
            application_id=application.id,
            from_status="VIEWED",
            to_status=payload.status,
            changed_by=company.owner_user_id,
            note=payload.review_note,
            created_at=reviewed_at,
        )
    )

    result_label = "初筛通过" if payload.status == "PASSED" else "初筛不通过"
    create_notification(
        db,
        user_id=application.seeker_id,
        notification_type="APPLICATION_STATUS_CHANGED",
        title="投递审核结果",
        body=f"您的投递《{job.title}》审核结果为：{result_label}",
        link_url=f"/seeker/applications/{application.id}",
        related_type="APPLICATION",
        related_id=application.id,
    )
    db.commit()
    db.refresh(application)

    return ok(
        company_application_detail(
            application,
            job,
            _history(db, application.id),
        ),
        message="reviewed",
    )
