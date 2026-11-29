"""Presentation helpers. All API payloads are assembled here to keep routers small."""

from __future__ import annotations

from decimal import Decimal
from typing import Any

from app.core.timeutil import iso_date, iso_hk, to_float
from app.models import (
    Application,
    ApplicationStatusHistory,
    City,
    Company,
    Industry,
    Job,
    Notification,
    SeekerEducation,
    SeekerExperience,
    SeekerProfile,
    Skill,
    UserAccount,
)


def user_summary(user: UserAccount) -> dict[str, Any]:
    return {
        "id": user.id,
        "email": user.email,
        "phone": user.phone,
        "role": user.role,
        "status": user.status,
        "created_at": iso_hk(user.created_at),
        "updated_at": iso_hk(user.updated_at),
    }


def seeker_profile_data(
    profile: SeekerProfile,
    user: UserAccount,
    city: City | None = None,
) -> dict[str, Any]:
    return {
        "user_id": profile.user_id,
        "email": user.email,
        "account_phone": user.phone,
        "full_name": profile.full_name,
        "phone": profile.phone,
        "city_id": profile.city_id,
        "city_name": city.name if city else None,
        "education_level": profile.education_level,
        "work_years": to_float(profile.work_years),
        "expected_salary_min": profile.expected_salary_min,
        "expected_salary_max": profile.expected_salary_max,
        "self_intro": profile.self_intro,
        "created_at": iso_hk(profile.created_at),
        "updated_at": iso_hk(profile.updated_at),
    }


def education_data(education: SeekerEducation) -> dict[str, Any]:
    return {
        "id": education.id,
        "school": education.school,
        "major": education.major,
        "degree": education.degree,
        "start_date": iso_date(education.start_date),
        "end_date": iso_date(education.end_date),
        "description": education.description,
        "sort_order": education.sort_order,
    }


def experience_data(experience: SeekerExperience) -> dict[str, Any]:
    return {
        "id": experience.id,
        "company_name": experience.company_name,
        "position": experience.position,
        "start_date": iso_date(experience.start_date),
        "end_date": iso_date(experience.end_date),
        "description": experience.description,
        "is_internship": experience.is_internship,
        "sort_order": experience.sort_order,
    }


def skill_data(skill: Skill) -> dict[str, Any]:
    return {"skill_id": skill.id, "name": skill.name}


def company_summary(
    company: Company,
    industry: Industry | None = None,
    city: City | None = None,
    open_jobs: int | None = None,
) -> dict[str, Any]:
    return {
        "id": company.id,
        "name": company.name,
        "industry_id": company.industry_id,
        "industry_name": industry.name if industry else None,
        "city_id": company.city_id,
        "city_name": city.name if city else None,
        "size_code": company.size_code,
        "logo_url": company.logo_url,
        "status": company.status,
        "open_jobs": open_jobs,
    }


def company_detail(
    company: Company,
    industry: Industry | None,
    city: City | None,
    jobs: list[tuple[Job, City]],
    *,
    include_owner: bool = False,
    owner_email: str | None = None,
) -> dict[str, Any]:
    data = {
        "id": company.id,
        "name": company.name,
        "logo_url": company.logo_url,
        "industry_id": company.industry_id,
        "industry_name": industry.name if industry else None,
        "city_id": company.city_id,
        "city_name": city.name if city else None,
        "size_code": company.size_code,
        "website": company.website,
        "description": company.description,
        "status": company.status,
        "created_at": iso_hk(company.created_at),
        "updated_at": iso_hk(company.updated_at),
        "jobs": [job_summary(job, company, job_city) for job, job_city in jobs],
    }
    if include_owner:
        data["owner_user_id"] = company.owner_user_id
        data["owner_email"] = owner_email
    return data


def job_summary(job: Job, company: Company | None = None, city: City | None = None) -> dict[str, Any]:
    return {
        "id": job.id,
        "title": job.title,
        "company_id": job.company_id,
        "company_name": company.name if company else None,
        "city_id": job.city_id,
        "city_name": city.name if city else None,
        "salary_min": job.salary_min,
        "salary_max": job.salary_max,
        "job_type": job.job_type,
        "experience_level": job.experience_level,
        "education_level": job.education_level,
        "status": job.status,
        "published_at": iso_hk(job.published_at),
    }


def job_detail(
    job: Job,
    company: Company,
    city: City | None,
    industry: Industry | None,
    company_city: City | None,
) -> dict[str, Any]:
    return {
        "id": job.id,
        "title": job.title,
        "company_id": job.company_id,
        "city_id": job.city_id,
        "city_name": city.name if city else None,
        "salary_min": job.salary_min,
        "salary_max": job.salary_max,
        "job_type": job.job_type,
        "experience_level": job.experience_level,
        "education_level": job.education_level,
        "description": job.description,
        "requirements": job.requirements,
        "status": job.status,
        "published_at": iso_hk(job.published_at),
        "closed_at": iso_hk(job.closed_at),
        "created_at": iso_hk(job.created_at),
        "updated_at": iso_hk(job.updated_at),
        "company": {
            "id": company.id,
            "name": company.name,
            "logo_url": company.logo_url,
            "industry_id": company.industry_id,
            "industry_name": industry.name if industry else None,
            "city_id": company.city_id,
            "city_name": company_city.name if company_city else None,
            "size_code": company.size_code,
            "website": company.website,
            "description": company.description,
            "status": company.status,
        },
    }


def company_job_item(
    job: Job,
    company: Company | None,
    city: City | None,
    applications_count: int = 0,
) -> dict[str, Any]:
    data = job_summary(job, company, city)
    data.update(
        {
            "description": job.description,
            "requirements": job.requirements,
            "closed_at": iso_hk(job.closed_at),
            "created_at": iso_hk(job.created_at),
            "updated_at": iso_hk(job.updated_at),
            "applications_count": applications_count,
        }
    )
    return data


def application_history_data(history: ApplicationStatusHistory) -> dict[str, Any]:
    return {
        "id": history.id,
        "from_status": history.from_status,
        "to_status": history.to_status,
        "changed_by": history.changed_by,
        "note": history.note,
        "created_at": iso_hk(history.created_at),
    }


def seeker_application_item(
    application: Application,
    job: Job,
    company: Company,
) -> dict[str, Any]:
    return {
        "id": application.id,
        "job_id": application.job_id,
        "job_title": job.title,
        "company_id": company.id,
        "company_name": company.name,
        "status": application.status,
        "review_note": application.review_note,
        "applied_at": iso_hk(application.applied_at),
        "viewed_at": iso_hk(application.viewed_at),
        "reviewed_at": iso_hk(application.reviewed_at),
    }


def seeker_application_detail(
    application: Application,
    job: Job,
    company: Company,
    history: list[ApplicationStatusHistory],
) -> dict[str, Any]:
    return {
        "id": application.id,
        "job": {
            "id": job.id,
            "title": job.title,
            "company_id": company.id,
            "company_name": company.name,
            "city_id": job.city_id,
            "salary_min": job.salary_min,
            "salary_max": job.salary_max,
            "job_type": job.job_type,
            "status": job.status,
            "company_status": company.status,
        },
        "status": application.status,
        "review_note": application.review_note,
        "resume_snapshot": application.resume_snapshot,
        "applied_at": iso_hk(application.applied_at),
        "viewed_at": iso_hk(application.viewed_at),
        "reviewed_at": iso_hk(application.reviewed_at),
        "history": [application_history_data(item) for item in history],
    }


def _snapshot_profile(application: Application) -> dict[str, Any]:
    """Contact data shown to companies must come from the immutable snapshot."""

    snapshot = application.resume_snapshot or {}
    profile = snapshot.get("profile") or {}
    return profile if isinstance(profile, dict) else {}


def company_application_item(application: Application, job: Job) -> dict[str, Any]:
    profile = _snapshot_profile(application)
    return {
        "id": application.id,
        "job_id": application.job_id,
        "job_title": job.title,
        "seeker_id": application.seeker_id,
        "seeker_name": profile.get("full_name") or f"Seeker #{application.seeker_id}",
        "seeker_phone_masked": _mask_phone(profile.get("phone")),
        "status": application.status,
        "unread": application.viewed_at is None,
        "applied_at": iso_hk(application.applied_at),
        "viewed_at": iso_hk(application.viewed_at),
        "reviewed_at": iso_hk(application.reviewed_at),
    }


def company_application_detail(
    application: Application,
    job: Job,
    history: list[ApplicationStatusHistory],
) -> dict[str, Any]:
    # The snapshot is the only resume/contact source exposed to companies; the
    # live seeker_profile is intentionally not joined or returned here.
    return {
        "id": application.id,
        "job": {"id": job.id, "title": job.title, "company_id": job.company_id},
        "seeker_id": application.seeker_id,
        "status": application.status,
        "review_note": application.review_note,
        "resume_snapshot": application.resume_snapshot,
        "applied_at": iso_hk(application.applied_at),
        "viewed_at": iso_hk(application.viewed_at),
        "reviewed_at": iso_hk(application.reviewed_at),
        "history": [application_history_data(item) for item in history],
    }


def notification_data(notification: Notification) -> dict[str, Any]:
    return {
        "id": notification.id,
        "type": notification.type,
        "title": notification.title,
        "body": notification.body,
        "link_url": notification.link_url,
        "related_type": notification.related_type,
        "related_id": notification.related_id,
        "is_read": notification.is_read,
        "created_at": iso_hk(notification.created_at),
    }


def dictionary_item_industry(item: Industry) -> dict[str, Any]:
    return {"id": item.id, "name": item.name, "is_active": item.is_active}


def dictionary_item_city(item: City) -> dict[str, Any]:
    return {"id": item.id, "name": item.name, "code": item.code, "is_active": item.is_active}


def dictionary_item_skill(item: Skill) -> dict[str, Any]:
    return {"id": item.id, "name": item.name, "is_active": item.is_active}


def _mask_phone(phone: str | None) -> str | None:
    if not phone:
        return None
    if len(phone) <= 4:
        return "*" * len(phone)
    return phone[:3] + "*" * (len(phone) - 7) + phone[-4:]


def decimal_or_zero(value: Decimal | None) -> float:
    return to_float(value) or 0.0
