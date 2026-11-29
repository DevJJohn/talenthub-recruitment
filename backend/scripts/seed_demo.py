#!/usr/bin/env python3
"""Idempotent demo-data seeder for local development / frontend integration.

Run after db/schema.sql and db/seed.sql:

    cd backend
    .venv/bin/python scripts/seed_demo.py

All demo accounts use the password ``Demo@12345``. Re-running the script is
safe: existing users/companies/jobs/applications are reused, and only missing
rows are inserted.
"""

from __future__ import annotations

import sys
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import func, select  # noqa: E402

from app.core.security import hash_password, verify_password  # noqa: E402
from app.core.timeutil import now_utc  # noqa: E402
from app.db.session import SessionLocal  # noqa: E402
from app.models import (  # noqa: E402
    Application,
    ApplicationStatusHistory,
    City,
    Company,
    Industry,
    Job,
    SeekerEducation,
    SeekerExperience,
    SeekerProfile,
    SeekerSkill,
    Skill,
    UserAccount,
)
from app.services.notifications import create_notification  # noqa: E402
from app.services.resume_snapshot import build_resume_snapshot  # noqa: E402

DEMO_PASSWORD = "Demo@12345"


def get_or_create_named(db, model, name: str, **extra):
    item = db.scalar(select(model).where(model.name == name))
    if item is not None:
        return item
    item = model(name=name, **extra)
    db.add(item)
    db.flush()
    return item


def ensure_user(db, email: str, role: str, phone: str | None = None) -> tuple[UserAccount, bool]:
    user = db.scalar(
        select(UserAccount).where(func.lower(UserAccount.email) == email.lower())
    )
    if user is not None:
        if not verify_password(DEMO_PASSWORD, user.password_hash):
            user.password_hash = hash_password(DEMO_PASSWORD)
            user.session_version += 1
            print(f"  · reset demo password for {email}")
        return user, False

    user = UserAccount(
        email=email,
        phone=phone,
        password_hash=hash_password(DEMO_PASSWORD),
        role=role,
        status="ACTIVE",
        session_version=0,
    )
    db.add(user)
    db.flush()
    print(f"  + user {email} ({role})")
    return user, True


def ensure_seeker_profile(
    db,
    user: UserAccount,
    *,
    full_name: str,
    phone: str,
    city: City,
    education_level: str,
    work_years: float,
    self_intro: str,
    expected_salary_min: int | None = None,
    expected_salary_max: int | None = None,
) -> SeekerProfile:
    profile = db.get(SeekerProfile, user.id)
    if profile is None:
        profile = SeekerProfile(user_id=user.id)
        db.add(profile)
        db.flush()
    if profile.full_name is None:
        profile.full_name = full_name
        profile.phone = phone
        profile.city_id = city.id
        profile.education_level = education_level
        profile.work_years = Decimal(str(work_years))
        profile.self_intro = self_intro
    if profile.expected_salary_min is None and profile.expected_salary_max is None:
        profile.expected_salary_min = expected_salary_min
        profile.expected_salary_max = expected_salary_max
    return profile


def seed_resume(db, user: UserAccount, education: dict, experience: dict, skills: list[Skill]) -> None:
    if db.scalar(select(SeekerEducation.id).where(SeekerEducation.seeker_id == user.id).limit(1)) is None:
        db.add(SeekerEducation(seeker_id=user.id, **education))
        print(f"  + education for {user.email}")
    if db.scalar(select(SeekerExperience.id).where(SeekerExperience.seeker_id == user.id).limit(1)) is None:
        db.add(SeekerExperience(seeker_id=user.id, **experience))
        print(f"  + experience for {user.email}")
    for skill in skills:
        exists = db.get(SeekerSkill, (user.id, skill.id))
        if exists is None:
            db.add(SeekerSkill(seeker_id=user.id, skill_id=skill.id))


def ensure_company(db, owner: UserAccount, data: dict) -> tuple[Company, bool]:
    company = db.scalar(select(Company).where(Company.owner_user_id == owner.id))
    if company is not None:
        return company, False
    company = Company(owner_user_id=owner.id, status="ACTIVE", **data)
    db.add(company)
    db.flush()
    print(f"  + company {company.name}")
    return company, True


def ensure_job(
    db,
    company: Company,
    city: City,
    *,
    title: str,
    salary_min: int,
    salary_max: int,
    job_type: str,
    experience_level: str,
    education_level: str,
    description: str,
    requirements: str,
    status: str,
    published_days_ago: int | None = None,
    closed_days_ago: int | None = None,
) -> Job:
    job = db.scalar(
        select(Job).where(Job.company_id == company.id, Job.title == title)
    )
    if job is not None:
        return job

    now = now_utc()
    published_at = (
        now - timedelta(days=published_days_ago) if published_days_ago is not None else None
    )
    closed_at = now - timedelta(days=closed_days_ago) if closed_days_ago is not None else None
    job = Job(
        company_id=company.id,
        title=title,
        city_id=city.id,
        salary_min=salary_min,
        salary_max=salary_max,
        job_type=job_type,
        experience_level=experience_level,
        education_level=education_level,
        description=description,
        requirements=requirements,
        status=status,
        published_at=published_at,
        closed_at=closed_at,
    )
    db.add(job)
    db.flush()
    print(f"  + job [{status}] {title}")
    return job


def ensure_application(
    db,
    *,
    job: Job,
    seeker: UserAccount,
    company: Company,
    status: str,
    applied_days_ago: float,
    viewed_days_ago: float | None = None,
    reviewed_days_ago: float | None = None,
    review_note: str | None = None,
) -> None:
    existing = db.scalar(
        select(Application.id).where(
            Application.job_id == job.id, Application.seeker_id == seeker.id
        )
    )
    if existing is not None:
        return

    now = now_utc()
    applied_at = now - timedelta(days=applied_days_ago)
    viewed_at = now - timedelta(days=viewed_days_ago) if viewed_days_ago is not None else None
    reviewed_at = (
        now - timedelta(days=reviewed_days_ago) if reviewed_days_ago is not None else None
    )

    application = Application(
        job_id=job.id,
        seeker_id=seeker.id,
        resume_snapshot=build_resume_snapshot(db, seeker),
        status=status,
        review_note=review_note,
        applied_at=applied_at,
        viewed_at=viewed_at,
        reviewed_at=reviewed_at,
    )
    db.add(application)
    db.flush()

    db.add(
        ApplicationStatusHistory(
            application_id=application.id,
            from_status=None,
            to_status="SUBMITTED",
            changed_by=seeker.id,
            created_at=applied_at,
        )
    )
    if viewed_at is not None:
        db.add(
            ApplicationStatusHistory(
                application_id=application.id,
                from_status="SUBMITTED",
                to_status="VIEWED",
                changed_by=company.owner_user_id,
                created_at=viewed_at,
            )
        )
    if reviewed_at is not None:
        db.add(
            ApplicationStatusHistory(
                application_id=application.id,
                from_status="VIEWED",
                to_status=status,
                changed_by=company.owner_user_id,
                note=review_note,
                created_at=reviewed_at,
            )
        )

    profile = db.get(SeekerProfile, seeker.id)
    applicant_name = (profile.full_name if profile else None) or seeker.email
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
    if status in {"PASSED", "REJECTED"}:
        label = "初筛通过" if status == "PASSED" else "初筛不通过"
        create_notification(
            db,
            user_id=seeker.id,
            notification_type="APPLICATION_STATUS_CHANGED",
            title="投递审核结果",
            body=f"您的投递《{job.title}》审核结果为：{label}",
            link_url=f"/seeker/applications/{application.id}",
            related_type="APPLICATION",
            related_id=application.id,
        )
    print(f"  + application [{status}] {job.title} / {applicant_name}")


def main() -> None:
    now = now_utc()
    with SessionLocal() as db:
        try:
            print("Seeding demo data...")

            # --- dictionaries -------------------------------------------------
            industries = {
                name: get_or_create_named(db, Industry, name)
                for name in ("互联网", "金融", "教育", "医疗健康")
            }
            cities = {
                name: get_or_create_named(db, City, name, code=code)
                for name, code in (("香港", "HKG"), ("深圳", "SZX"), ("上海", "SHA"))
            }
            skills = {
                name: get_or_create_named(db, Skill, name)
                for name in (
                    "Java",
                    "Python",
                    "SQL",
                    "React",
                    "TypeScript",
                    "Excel",
                    "数据分析",
                    "项目管理",
                )
            }

            # --- admin (normally provided by db/seed.sql) ---------------------
            admin = db.scalar(
                select(UserAccount).where(func.lower(UserAccount.email) == "admin@example.com")
            )
            if admin is None:
                admin = UserAccount(
                    email="admin@example.com",
                    password_hash=hash_password("Admin@12345"),
                    role="ADMIN",
                    status="ACTIVE",
                    session_version=0,
                )
                db.add(admin)
                print("  + admin@example.com (ADMIN)")

            # --- seekers ------------------------------------------------------
            alice, _ = ensure_user(db, "alice@example.com", "SEEKER", "13800000001")
            bob, _ = ensure_user(db, "bob@example.com", "SEEKER", "13900000002")

            ensure_seeker_profile(
                db,
                alice,
                full_name="Alice Chen",
                phone="13800000001",
                city=cities["香港"],
                education_level="BACHELOR",
                work_years=2.5,
                self_intro="后端开发工程师，熟悉 Python / FastAPI / PostgreSQL，关注可维护的 API 与数据建模。",
                expected_salary_min=20000,
                expected_salary_max=32000,
            )
            seed_resume(
                db,
                alice,
                education={
                    "school": "City University of Hong Kong",
                    "major": "Computer Science",
                    "degree": "BACHELOR",
                    "start_date": "2020-09-01",
                    "end_date": "2024-06-30",
                    "description": "GPA 3.6/4.0，数据库系统课程助教。",
                    "sort_order": 0,
                },
                experience={
                    "company_name": "Acme 科技有限公司",
                    "position": "后端开发实习生",
                    "start_date": "2023-07-01",
                    "end_date": "2023-09-30",
                    "description": "使用 FastAPI 与 PostgreSQL 开发内部数据接口。",
                    "is_internship": True,
                    "sort_order": 0,
                },
                skills=[skills["Python"], skills["SQL"], skills["Java"]],
            )

            ensure_seeker_profile(
                db,
                bob,
                full_name="Bob Wong",
                phone="13900000002",
                city=cities["深圳"],
                education_level="MASTER",
                work_years=4,
                self_intro="数据分析师，擅长 SQL、Excel 与可视化，希望转向金融科技数据岗位。",
                expected_salary_min=30000,
                expected_salary_max=45000,
            )
            seed_resume(
                db,
                bob,
                education={
                    "school": "Shenzhen University",
                    "major": "Software Engineering",
                    "degree": "MASTER",
                    "start_date": "2018-09-01",
                    "end_date": "2021-06-30",
                    "description": "研究方向：数据挖掘。",
                    "sort_order": 0,
                },
                experience={
                    "company_name": "恒信金融科技",
                    "position": "数据分析师",
                    "start_date": "2021-07-01",
                    "end_date": None,
                    "description": "负责风控指标体系建设与月度经营分析。",
                    "is_internship": False,
                    "sort_order": 0,
                },
                skills=[skills["SQL"], skills["Python"], skills["Excel"], skills["数据分析"]],
            )

            # --- companies ----------------------------------------------------
            acme_user, _ = ensure_user(db, "hr@acme.example.com", "COMPANY", "13600000001")
            fintech_user, _ = ensure_user(db, "jobs@fintech.example.com", "COMPANY", "13600000002")
            edu_user, _ = ensure_user(db, "talent@greenedu.example.com", "COMPANY", "13600000003")

            acme, _ = ensure_company(
                db,
                acme_user,
                {
                    "name": "Acme 科技有限公司",
                    "industry_id": industries["互联网"].id,
                    "city_id": cities["香港"].id,
                    "size_code": "S100_499",
                    "website": "https://acme.example.com",
                    "description": "专注企业级 SaaS 与云原生平台研发，团队分布香港与深圳。",
                },
            )
            fintech, _ = ensure_company(
                db,
                fintech_user,
                {
                    "name": "恒信金融科技",
                    "industry_id": industries["金融"].id,
                    "city_id": cities["深圳"].id,
                    "size_code": "S500_999",
                    "website": "https://fintech.example.com",
                    "description": "为金融机构提供风控、反欺诈与数据智能解决方案。",
                },
            )
            greenedu, _ = ensure_company(
                db,
                edu_user,
                {
                    "name": "青禾教育",
                    "industry_id": industries["教育"].id,
                    "city_id": cities["上海"].id,
                    "size_code": "S20_99",
                    "website": "https://greenedu.example.com",
                    "description": "面向 K12 与成人教育的在线学习平台，重视教学质量与学习体验。",
                },
            )

            # --- jobs ---------------------------------------------------------
            acme_backend = ensure_job(
                db, acme, cities["香港"],
                title="后端开发工程师（Python）",
                salary_min=20000, salary_max=32000,
                job_type="FULL_TIME", experience_level="Y1_3", education_level="BACHELOR",
                description="负责招聘平台核心 API 的设计与开发，参与数据库建模、性能优化与接口治理。",
                requirements="熟悉 Python / FastAPI，掌握 SQL 与 PostgreSQL，了解 REST 设计；有 SaaS 项目经验优先。",
                status="PUBLISHED", published_days_ago=1,
            )
            acme_frontend = ensure_job(
                db, acme, cities["香港"],
                title="前端开发工程师（React）",
                salary_min=18000, salary_max=28000,
                job_type="FULL_TIME", experience_level="Y1_3", education_level="BACHELOR",
                description="负责招聘平台 Web 前端的页面开发、组件沉淀与体验优化。",
                requirements="熟悉 React / TypeScript，理解 REST API 与状态管理；有设计系统经验优先。",
                status="PUBLISHED", published_days_ago=2,
            )
            ensure_job(
                db, acme, cities["香港"],
                title="数据平台实习生",
                salary_min=8000, salary_max=12000,
                job_type="INTERNSHIP", experience_level="FRESH_GRAD", education_level="COLLEGE",
                description="参与数据看板与 ETL 脚本开发，协助维护指标体系。",
                requirements="会 SQL，了解 Python 数据处理；每周可实习 3 天以上。",
                status="PUBLISHED", published_days_ago=3,
            )
            fintech_analyst = ensure_job(
                db, fintech, cities["深圳"],
                title="数据分析师",
                salary_min=25000, salary_max=40000,
                job_type="FULL_TIME", experience_level="Y3_5", education_level="BACHELOR",
                description="面向信贷风控场景搭建指标体系和经营分析看板，输出可执行的数据洞察。",
                requirements="3 年以上数据分析经验，精通 SQL / Excel，熟悉 Python 或 BI 工具。",
                status="PUBLISHED", published_days_ago=4,
            )
            ensure_job(
                db, fintech, cities["深圳"],
                title="风控算法工程师",
                salary_min=35000, salary_max=55000,
                job_type="FULL_TIME", experience_level="Y3_5", education_level="MASTER",
                description="负责反欺诈与信用风险模型的研发、评估和线上监控。",
                requirements="熟悉机器学习常用算法，掌握 Python / SQL；有金融风控建模经验优先。",
                status="PUBLISHED", published_days_ago=5,
            )
            ensure_job(
                db, fintech, cities["深圳"],
                title="产品经理（金融科技）",
                salary_min=28000, salary_max=45000,
                job_type="FULL_TIME", experience_level="Y3_5", education_level="BACHELOR",
                description="负责金融科技产品的需求分析、方案设计与跨团队推进。",
                requirements="3 年以上 B 端产品经验，理解风控或信贷业务。",
                status="PUBLISHED",
                published_days_ago=6,
            )
            edu_consultant = ensure_job(
                db, greenedu, cities["上海"],
                title="课程顾问",
                salary_min=12000, salary_max=20000,
                job_type="FULL_TIME", experience_level="LT_1", education_level="COLLEGE",
                description="负责课程咨询、学员需求分析与转化跟进，维护良好的学员关系。",
                requirements="沟通表达清晰，有教育行业销售或顾问经验优先。",
                status="PUBLISHED", published_days_ago=6,
            )
            ensure_job(
                db, greenedu, cities["上海"],
                title="英语教师（兼职）",
                salary_min=15000, salary_max=25000,
                job_type="PART_TIME", experience_level="ANY", education_level="BACHELOR",
                description="负责成人英语课程授课与学习反馈。",
                requirements="英语相关专业，发音标准，有教学经验优先。",
                status="CLOSED", published_days_ago=10, closed_days_ago=1,
            )

            # --- applications + history + notifications ----------------------
            ensure_application(
                db, job=acme_backend, seeker=alice, company=acme,
                status="SUBMITTED", applied_days_ago=0.1,
            )
            ensure_application(
                db, job=fintech_analyst, seeker=bob, company=fintech,
                status="VIEWED", applied_days_ago=1, viewed_days_ago=0.8,
            )
            ensure_application(
                db, job=acme_frontend, seeker=alice, company=acme,
                status="PASSED", applied_days_ago=3, viewed_days_ago=2,
                reviewed_days_ago=1, review_note="简历符合要求，欢迎进一步沟通。",
            )
            ensure_application(
                db, job=edu_consultant, seeker=bob, company=greenedu,
                status="REJECTED", applied_days_ago=4, viewed_days_ago=3,
                reviewed_days_ago=2, review_note="岗位更倾向有教育行业销售经验的候选人。",
            )

            db.commit()

            company_count = db.scalar(select(func.count(Company.id))) or 0
            job_count = db.scalar(select(func.count(Job.id))) or 0
            published_count = (
                db.scalar(select(func.count(Job.id)).where(Job.status == "PUBLISHED")) or 0
            )
            seeker_count = (
                db.scalar(select(func.count(UserAccount.id)).where(UserAccount.role == "SEEKER"))
                or 0
            )
            application_count = db.scalar(select(func.count(Application.id))) or 0

            print()
            print("Demo data ready.")
            print(
                f"  Companies: {company_count}  Jobs: {job_count} "
                f"({published_count} published)  Seekers: {seeker_count}  "
                f"Applications: {application_count}"
            )
            print("  Demo password for all demo accounts: Demo@12345")
            print("  Seekers: alice@example.com / bob@example.com")
            print("  Companies: hr@acme.example.com / jobs@fintech.example.com / talent@greenedu.example.com")
            print("  Admin: admin@example.com / Admin@12345 (from db/seed.sql)")
            print(f"  Seeded at: {now.isoformat()}")
        except Exception:
            db.rollback()
            raise


if __name__ == "__main__":
    main()
