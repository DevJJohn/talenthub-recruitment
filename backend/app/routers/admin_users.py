"""Admin user management."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import not_found, validation_error
from app.core.responses import ok, page_data
from app.core.security import hash_password
from app.db.session import get_db
from app.models import City, Company, Industry, SeekerProfile, UserAccount
from app.routers.admin_common import count_active_admins, current_admin, generate_temp_password
from app.schemas.admin import AccountStatusIn
from app.schemas.common import PageParams
from app.schemas.enums import AccountStatus, UserRole
from app.services.presenters import seeker_profile_data, user_summary

router = APIRouter(prefix="/admin/users", tags=["admin-users"])


@router.get("")
def list_users(
    role: UserRole | None = Query(None),
    status: AccountStatus | None = Query(None),
    keyword: str | None = Query(None, max_length=200),
    pagination: PageParams = Depends(),
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    filters = []
    if role:
        filters.append(UserAccount.role == role)
    if status:
        filters.append(UserAccount.status == status)
    if keyword:
        pattern = f"%{keyword.strip()}%"
        filters.append(
            or_(UserAccount.email.ilike(pattern), UserAccount.phone.ilike(pattern))
        )

    total = db.scalar(select(func.count(UserAccount.id)).where(*filters)) or 0
    users = (
        db.execute(
            select(UserAccount)
            .where(*filters)
            .order_by(UserAccount.created_at.desc(), UserAccount.id.desc())
            .offset(pagination.offset)
            .limit(pagination.page_size)
        )
        .scalars()
        .all()
    )
    return ok(
        page_data(
            [user_summary(item) for item in users],
            total,
            pagination.page,
            pagination.page_size,
        )
    )


@router.get("/{user_id}")
def get_user(
    user_id: int,
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    user = db.get(UserAccount, user_id)
    if user is None:
        raise not_found("User not found")

    data = user_summary(user)
    if user.role == "SEEKER":
        profile = db.get(SeekerProfile, user.id)
        if profile is not None:
            city = db.get(City, profile.city_id) if profile.city_id else None
            data["seeker_profile"] = seeker_profile_data(profile, user, city)
    elif user.role == "COMPANY":
        company = db.scalar(select(Company).where(Company.owner_user_id == user.id))
        if company is not None:
            industry = db.get(Industry, company.industry_id)
            city = db.get(City, company.city_id)
            data["company"] = {
                "id": company.id,
                "name": company.name,
                "status": company.status,
                "industry_name": industry.name if industry else None,
                "city_name": city.name if city else None,
            }
    # Applications and resumes are intentionally NOT exposed to admins.
    return ok(data)


@router.put("/{user_id}/status")
def set_user_status(
    user_id: int,
    payload: AccountStatusIn,
    admin: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    user = db.get(UserAccount, user_id)
    if user is None:
        raise not_found("User not found")

    if user.id == admin.id and payload.status == "DISABLED":
        raise validation_error("Administrators cannot disable their own account")
    if user.role == "ADMIN" and payload.status == "DISABLED":
        if count_active_admins(db, exclude_user_id=user.id) == 0:
            raise validation_error("At least one active administrator must remain")

    if payload.status == "DISABLED" and user.status != "DISABLED":
        # Invalidate every existing token so re-enabling cannot resurrect old
        # sessions.
        user.session_version += 1
    user.status = payload.status
    db.commit()
    db.refresh(user)
    return ok(user_summary(user), message="updated")


@router.post("/{user_id}/reset-password")
def reset_user_password(
    user_id: int,
    _: UserAccount = Depends(current_admin),
    db: Session = Depends(get_db),
):
    user = db.get(UserAccount, user_id)
    if user is None:
        raise not_found("User not found")

    temporary_password = generate_temp_password()
    user.password_hash = hash_password(temporary_password)
    user.session_version += 1
    db.commit()
    db.refresh(user)
    return ok(
        {
            "user_id": user.id,
            "temporary_password": temporary_password,
            "session_version": user.session_version,
        },
        message="password reset",
    )
