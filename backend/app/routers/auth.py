"""Authentication and account routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Response
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import conflict, unauthorized
from app.core.responses import created, ok
from app.core.security import (
    create_access_token,
    hash_password,
    revoke_token,
    verify_password,
)
from app.db.session import get_db
from app.deps.auth import AuthContext, get_auth_context, get_current_user
from app.models import City, Company, Industry, SeekerProfile, UserAccount
from app.schemas.auth import ChangePasswordIn, LoginIn, RegisterIn
from app.services.presenters import user_summary


router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register")
def register(payload: RegisterIn, db: Session = Depends(get_db)):
    if payload.email:
        existing = db.scalar(
            select(UserAccount.id).where(func.lower(UserAccount.email) == payload.email)
        )
        if existing:
            raise conflict("Email is already registered")
    if payload.phone:
        existing = db.scalar(select(UserAccount.id).where(UserAccount.phone == payload.phone))
        if existing:
            raise conflict("Phone number is already registered")

    user = UserAccount(
        email=payload.email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=payload.role,
        status="ACTIVE",
        session_version=0,
    )
    db.add(user)
    try:
        db.flush()
        if payload.role == "SEEKER":
            db.add(
                SeekerProfile(
                    user_id=user.id,
                    full_name=payload.full_name,
                    # API contract: the registration phone is the initial
                    # resume contact. It can be changed independently later via
                    # PUT /seeker/profile without touching user_account.phone.
                    phone=payload.phone,
                    education_level="ANY",
                    work_years=0,
                )
            )
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise conflict("Email or phone number is already registered") from exc

    return created({"user_id": user.id, "role": user.role}, message="created")


@router.post("/login")
def login(payload: LoginIn, db: Session = Depends(get_db)):
    if "@" in payload.account:
        user = db.scalar(
            select(UserAccount).where(func.lower(UserAccount.email) == payload.account)
        )
    else:
        user = db.scalar(select(UserAccount).where(UserAccount.phone == payload.account))

    if user is None or not verify_password(payload.password, user.password_hash):
        raise unauthorized("Invalid account or password")
    if user.status != "ACTIVE":
        raise unauthorized("Account is disabled")

    token, claims = create_access_token(user.id, user.role, user.session_version)
    expires_in = int(claims["exp"] - claims["iat"])
    return ok(
        {
            "access_token": token,
            "token_type": "Bearer",
            "expires_in": expires_in,
            "user": {
                "id": user.id,
                "email": user.email,
                "phone": user.phone,
                "role": user.role,
                "status": user.status,
            },
        }
    )


@router.post("/logout", status_code=204)
def logout(context: AuthContext = Depends(get_auth_context)):
    """Invalidate the presented token for this process and return 204."""

    revoke_token(str(context.payload.get("jti")), context.payload.get("exp"))
    return Response(status_code=204)


@router.put("/password")
def change_password(
    payload: ChangePasswordIn,
    context: AuthContext = Depends(get_auth_context),
    db: Session = Depends(get_db),
):
    user = context.user
    if not verify_password(payload.old_password, user.password_hash):
        raise unauthorized("Old password is incorrect")

    user.password_hash = hash_password(payload.new_password)
    user.session_version += 1
    revoke_token(str(context.payload.get("jti")), context.payload.get("exp"))
    db.commit()
    return ok({"session_version": user.session_version}, message="password changed")


@router.get("/me")
def me(
    user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = user_summary(user)
    if user.role == "SEEKER":
        profile = db.get(SeekerProfile, user.id)
        if profile is not None:
            city = db.get(City, profile.city_id) if profile.city_id else None
            data["profile"] = {
                "full_name": profile.full_name,
                "phone": profile.phone,
                "city_id": profile.city_id,
                "city_name": city.name if city else None,
                "education_level": profile.education_level,
                "work_years": float(profile.work_years),
                "expected_salary_min": profile.expected_salary_min,
                "expected_salary_max": profile.expected_salary_max,
                "self_intro": profile.self_intro,
            }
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
    return ok(data)

