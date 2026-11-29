"""Rule-based recommendation scoring tests."""

from __future__ import annotations

from tests.helpers import (
    auth,
    create_job,
    create_published_job,
    login,
    register,
    set_profile,
)


def prepare_seeker(client, seeker, *, expected_salary=True):
    fields = dict(
        full_name="Match Seeker",
        city_id=1,
        education_level="BACHELOR",
        work_years=2.5,
    )
    if expected_salary:
        fields.update(expected_salary_min=20000, expected_salary_max=30000)
    set_profile(client, seeker.token, **fields)
    response = client.put(
        "/api/seeker/skills",
        json={"skill_ids": [1, 2, 3]},
        headers=auth(seeker.token),
    )
    assert response.status_code == 200, response.text


def create_match_job(client, token: str, title: str, **overrides):
    payload = dict(
        city_id=1,
        salary_min=22000,
        salary_max=32000,
        job_type="FULL_TIME",
        experience_level="Y1_3",
        education_level="BACHELOR",
        description="Java Python SQL 后端平台开发，负责数据接口与业务服务。",
        requirements="熟悉 FastAPI、PostgreSQL 与 REST 设计。",
    )
    payload.update(overrides)
    return create_job(client, token, title, **payload)


def test_recommendation_scores_each_dimension_and_excludes_private_jobs(
    client, seeker, company_account, make_company, admin_token
):
    prepare_seeker(client, seeker)
    token = company_account.token

    create_match_job(client, token, "Full Match")
    create_match_job(client, token, "City Mismatch", city_id=2)
    create_match_job(client, token, "Salary Mismatch", salary_min=50000, salary_max=60000)
    create_match_job(client, token, "Education Mismatch", education_level="MASTER")
    create_match_job(client, token, "Experience Mismatch", experience_level="Y5_10")
    create_match_job(
        client,
        token,
        "Skill Miss",
        description="负责产品运营、客户沟通与活动策划。",
        requirements=None,
    )
    closed_job = create_match_job(client, token, "Closed Job")
    closed = client.post(
        f"/api/company/jobs/{closed_job['id']}/close", headers=auth(token)
    )
    assert closed.status_code == 200

    other_company = make_company("disabled-match@test.local", "Disabled Match Co")
    disabled_job = create_match_job(client, other_company.token, "Disabled Company Job")
    disabled = client.put(
        f"/api/admin/companies/{other_company.company_id}/status",
        json={"status": "DISABLED"},
        headers=auth(admin_token),
    )
    assert disabled.status_code == 200
    assert disabled_job["status"] == "PUBLISHED"

    response = client.get(
        "/api/seeker/recommended-jobs",
        params={"limit": 20},
        headers=auth(seeker.token),
    )
    assert response.status_code == 200, response.text
    items = response.json()["data"]

    by_title = {item["title"]: item for item in items}
    assert "Full Match" in by_title
    assert "Closed Job" not in by_title
    assert "Disabled Company Job" not in by_title

    expected = {
        "Full Match": 100,
        "Education Mismatch": 90,
        "Experience Mismatch": 90,
        "Salary Mismatch": 80,
        "City Mismatch": 70,
        "Skill Miss": 70,
    }
    assert {title: by_title[title]["match_score"] for title in expected} == expected

    scores = [item["match_score"] for item in items]
    assert scores == sorted(scores, reverse=True)
    assert {"match_score", "match_reasons", "title", "company_name"} <= set(items[0])

    full_reasons = " ".join(by_title["Full Match"]["match_reasons"])
    for keyword in ("城市匹配", "技能匹配", "期望薪资", "学历匹配", "经验匹配"):
        assert keyword in full_reasons
    assert "未填写期望薪资" not in full_reasons

    limited = client.get(
        "/api/seeker/recommended-jobs",
        params={"limit": 3},
        headers=auth(seeker.token),
    ).json()["data"]
    assert len(limited) == 3


def test_recommendation_missing_expected_salary_scores_zero_for_salary(
    client, seeker, company_account
):
    prepare_seeker(client, seeker, expected_salary=False)
    create_match_job(client, company_account.token, "No Salary Preference Job")

    items = client.get(
        "/api/seeker/recommended-jobs",
        headers=auth(seeker.token),
    ).json()["data"]
    assert len(items) == 1
    assert items[0]["match_score"] == 80
    assert "未填写期望薪资" in " ".join(items[0]["match_reasons"])


def test_recommendation_permissions(client, seeker, company_account, admin_token):
    assert client.get("/api/seeker/recommended-jobs").status_code == 401
    assert (
        client.get(
            "/api/seeker/recommended-jobs", headers=auth(company_account.token)
        ).status_code
        == 403
    )
    assert (
        client.get(
            "/api/seeker/recommended-jobs", headers=auth(admin_token)
        ).status_code
        == 403
    )


def test_recommendation_does_not_include_closed_or_disabled_jobs(
    client, seeker, company_account, make_company, admin_token
):
    prepare_seeker(client, seeker)
    create_match_job(client, company_account.token, "Open Recommendation")
    closed_job = create_match_job(client, company_account.token, "Hidden Closed")
    client.post(
        f"/api/company/jobs/{closed_job['id']}/close",
        headers=auth(company_account.token),
    )

    other = make_company("hidden-rec@test.local", "Hidden Rec Co")
    create_match_job(client, other.token, "Hidden Disabled Company")
    client.put(
        f"/api/admin/companies/{other.company_id}/status",
        json={"status": "DISABLED"},
        headers=auth(admin_token),
    )

    items = client.get(
        "/api/seeker/recommended-jobs",
        headers=auth(seeker.token),
    ).json()["data"]
    titles = [item["title"] for item in items]
    assert titles == ["Open Recommendation"]
