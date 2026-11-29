"""Seeker application submission and personal application views."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import conflict, forbidden, not_found, validation_error
from app.core.responses import created, ok, page_data
from app.db.session import get_db
from app.deps.auth import get_current_seeker
from app.models import (
    Application,
    ApplicationStatusHistory,
    Company,
    Job,
    UserAccount,
)
from app.schemas.common import PageParams
from app.schemas.enums import ApplicationStatus
from app.services.notifications import create_notification
from app.services.presenters import seeker_application_detail, seeker_application_item
from app.services.resume_snapshot import build_resume_snapshot
from app.services.seeker import ensure_profile

router = APIRouter(tags=["applications"])


@router.post("/jobs/{job_id}/applications")
def apply_to_job(
    job_id: int,
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    job = db.get(Job, job_id)
    if job is None:
        raise not_found("Job not found")
    company = db.get(Company, job.company_id)
    if company is None:
        raise not_found("Job not found")
    if job.status != "PUBLISHED":
        raise validation_error("This job is not open for applications")
    if company.status != "ACTIVE":
        raise validation_error("This company is not currently accepting applications")

    existing = db.scalar(
        select(Application.id).where(
            Application.job_id == job.id,
            Application.seeker_id == user.id,
        )
    )
    if existing is not None:
        raise conflict("You have already applied to this job")

    profile = ensure_profile(db, user)
    snapshot = build_resume_snapshot(db, user)

    application = Application(
        job_id=job.id,
        seeker_id=user.id,
        resume_snapshot=snapshot,
        status="SUBMITTED",
    )
    db.add(application)
    try:
        db.flush()
        db.add(
            ApplicationStatusHistory(
                application_id=application.id,
                from_status=None,
                to_status="SUBMITTED",
                changed_by=user.id,
                note=None,
            )
        )
        applicant_name = profile.full_name or user.email or user.phone or f"求职者 #{user.id}"
        create_notification(
            db,
            user_id=company.owner_user_id,
            notification_type="APPLICATION_RECEIVED",
            title="收到新的投递",
            body=f"收到新的投递：{job.title} / {applicant_name}",
            link_url=f"/company/applications/{application.id}",
            related_type="APPLICATION",
            related_id=application.id,
        )
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise conflict("You have already applied to this job") from exc

    return created(
        {"application_id": application.id, "status": application.status},
        message="created",
    )


@router.get("/seeker/applications")
def list_my_applications(
    status: ApplicationStatus | None = Query(None),
    pagination: PageParams = Depends(),
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    filters = [Application.seeker_id == user.id]
    if status:
        filters.append(Application.status == status)

    total = db.scalar(select(func.count(Application.id)).where(*filters)) or 0
    rows = db.execute(
        select(Application, Job, Company)
        .join(Job, Job.id == Application.job_id)
        .join(Company, Company.id == Job.company_id)
        .where(*filters)
        .order_by(Application.applied_at.desc(), Application.id.desc())
        .offset(pagination.offset)
        .limit(pagination.page_size)
    ).all()

    items = [
        seeker_application_item(application, job, company)
        for application, job, company in rows
    ]
    return ok(page_data(items, total, pagination.page, pagination.page_size))


@router.get("/seeker/applications/{application_id}")
def get_my_application(
    application_id: int,
    user: UserAccount = Depends(get_current_seeker),
    db: Session = Depends(get_db),
):
    application = db.get(Application, application_id)
    if application is None:
        raise not_found("Application not found")
    if application.seeker_id != user.id:
        raise forbidden("You do not have permission to view this application")

    job = db.get(Job, application.job_id)
    company = db.get(Company, job.company_id) if job else None
    if job is None or company is None:
        raise not_found("Application not found")

    history = (
        db.execute(
            select(ApplicationStatusHistory)
            .where(ApplicationStatusHistory.application_id == application.id)
            .order_by(
                ApplicationStatusHistory.created_at,
                ApplicationStatusHistory.id,
            )
        )
        .scalars()
        .all()
    )
    return ok(seeker_application_detail(application, job, company, list(history)))
