"""Explainable rule-based job matching.

The MVP intentionally avoids ML/vector search. Every recommendation is scored
from 0-100 across five transparent dimensions and returns Chinese reasons so the
frontend can explain why a job was recommended.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import City, Company, Job, SeekerProfile, SeekerSkill, Skill, UserAccount
from app.services.presenters import job_summary
from app.services.seeker import ensure_profile

CITY_SCORE = 30
SKILL_SCORE = 30
SKILL_HIT_SCORE = 10
SALARY_SCORE = 20
EDUCATION_SCORE = 10
EXPERIENCE_SCORE = 10

EDUCATION_RANK: dict[str, int] = {
    "ANY": 0,
    "COLLEGE": 1,
    "BACHELOR": 2,
    "MASTER": 3,
    "PHD": 4,
}

EDUCATION_LABELS_ZH: dict[str, str] = {
    "ANY": "学历不限",
    "COLLEGE": "大专",
    "BACHELOR": "本科",
    "MASTER": "硕士",
    "PHD": "博士",
}

EXPERIENCE_LABELS_ZH: dict[str, str] = {
    "ANY": "经验不限",
    "FRESH_GRAD": "应届生",
    "LT_1": "1 年以内",
    "Y1_3": "1-3 年",
    "Y3_5": "3-5 年",
    "Y5_10": "5-10 年",
    "GT_10": "10 年以上",
}


def _money(value: int) -> str:
    if value >= 1000:
        return f"{value / 1000:g}K"
    return str(value)


def _salary_range(min_value: int, max_value: int) -> str:
    return f"¥{_money(min_value)}-{_money(max_value)}"


def _experience_matches(level: str, years: float) -> bool:
    if level == "ANY":
        return True
    if level == "FRESH_GRAD":
        return years < 1
    if level == "LT_1":
        return years < 1
    if level == "Y1_3":
        return years >= 1
    if level == "Y3_5":
        return years >= 3
    if level == "Y5_10":
        return years >= 5
    if level == "GT_10":
        return years >= 10
    return False


def score_job(
    profile: SeekerProfile,
    seeker_city: City | None,
    skill_names: list[str],
    job: Job,
    job_city: City | None,
) -> tuple[int, list[str]]:
    reasons: list[str] = []
    score = 0

    # City: 30
    if profile.city_id is None:
        reasons.append("城市未填写 +0：未设置所在城市")
    elif job.city_id == profile.city_id:
        score += CITY_SCORE
        reasons.append(f"城市匹配 +{CITY_SCORE}：职位位于{job_city.name if job_city else '目标城市'}")
    else:
        reasons.append(
            "城市不匹配 +0："
            f"职位位于{job_city.name if job_city else '其他城市'}"
            f"，你的所在城市为{seeker_city.name if seeker_city else '未填写'}"
        )

    # Skills: 10 per distinct hit, max 30
    haystack = f"{job.title}\n{job.description}\n{job.requirements or ''}".lower()
    hits = [name for name in skill_names if name.lower() in haystack]
    skill_points = min(SKILL_SCORE, len(hits) * SKILL_HIT_SCORE)
    score += skill_points
    if not skill_names:
        reasons.append("技能匹配 +0：尚未选择技能标签")
    elif hits:
        shown = "、".join(hits[:3])
        suffix = f" 等 {len(hits)} 项" if len(hits) > 3 else ""
        reasons.append(f"技能匹配 +{skill_points}：命中 {shown}{suffix}")
    else:
        reasons.append("技能匹配 +0：职位描述未命中你的技能标签")

    # Expected salary: 20 when both ends are filled and ranges overlap.
    expected_min = profile.expected_salary_min
    expected_max = profile.expected_salary_max
    job_range = _salary_range(job.salary_min, job.salary_max)
    if expected_min is None or expected_max is None:
        reasons.append("期望薪资 +0：未填写期望薪资区间")
    elif job.salary_max >= expected_min and job.salary_min <= expected_max:
        score += SALARY_SCORE
        reasons.append(
            f"期望薪资 +{SALARY_SCORE}：你的期望 {_salary_range(expected_min, expected_max)} "
            f"与职位 {job_range} 有重叠"
        )
    else:
        reasons.append(
            "期望薪资 +0："
            f"你的期望 {_salary_range(expected_min, expected_max)} 与职位 {job_range} 无重叠"
        )

    # Education: 10
    job_education = job.education_level
    seeker_education = profile.education_level
    if job_education == "ANY":
        score += EDUCATION_SCORE
        reasons.append(f"学历匹配 +{EDUCATION_SCORE}：职位学历不限")
    elif (
        seeker_education != "ANY"
        and EDUCATION_RANK.get(seeker_education, -1) >= EDUCATION_RANK.get(job_education, 99)
    ):
        score += EDUCATION_SCORE
        reasons.append(
            f"学历匹配 +{EDUCATION_SCORE}：职位要求{EDUCATION_LABELS_ZH.get(job_education, job_education)}，"
            f"你的最高学历为{EDUCATION_LABELS_ZH.get(seeker_education, seeker_education)}"
        )
    else:
        reasons.append(
            "学历不匹配 +0："
            f"职位要求{EDUCATION_LABELS_ZH.get(job_education, job_education)}，"
            f"你的最高学历为{EDUCATION_LABELS_ZH.get(seeker_education, seeker_education)}"
        )

    # Experience: 10
    years = float(profile.work_years or 0)
    if job.experience_level == "ANY":
        score += EXPERIENCE_SCORE
        reasons.append(f"经验匹配 +{EXPERIENCE_SCORE}：职位经验不限")
    elif _experience_matches(job.experience_level, years):
        score += EXPERIENCE_SCORE
        reasons.append(
            f"经验匹配 +{EXPERIENCE_SCORE}：你的 {years:g} 年经验满足"
            f"「{EXPERIENCE_LABELS_ZH.get(job.experience_level, job.experience_level)}」"
        )
    else:
        reasons.append(
            "经验不匹配 +0："
            f"职位要求「{EXPERIENCE_LABELS_ZH.get(job.experience_level, job.experience_level)}」，"
            f"你的工作年限为 {years:g} 年"
        )

    return score, reasons


def recommend_jobs(db: Session, user: UserAccount, limit: int = 6) -> list[dict[str, Any]]:
    profile = ensure_profile(db, user)
    seeker_city = db.get(City, profile.city_id) if profile.city_id else None
    skills = (
        db.execute(
            select(Skill)
            .join(SeekerSkill, SeekerSkill.skill_id == Skill.id)
            .where(SeekerSkill.seeker_id == user.id)
            .order_by(Skill.name)
        )
        .scalars()
        .all()
    )
    skill_names = [skill.name for skill in skills]

    rows = db.execute(
        select(Job, Company, City)
        .join(Company, Company.id == Job.company_id)
        .join(City, City.id == Job.city_id)
        .where(Job.status == "PUBLISHED", Company.status == "ACTIVE")
    ).all()

    scored: list[dict[str, Any]] = []
    for job, company, job_city in rows:
        score, reasons = score_job(profile, seeker_city, skill_names, job, job_city)
        item = job_summary(job, company, job_city)
        item["match_score"] = score
        item["match_reasons"] = reasons
        scored.append(
            {
                "item": item,
                "score": score,
                "published_ts": job.published_at.timestamp() if job.published_at else 0.0,
                "job_id": job.id,
            }
        )

    scored.sort(
        key=lambda entry: (
            -int(entry["score"]),
            -float(entry["published_ts"]),
            -int(entry["job_id"]),
        )
    )
    return [entry["item"] for entry in scored[:limit]]
