"""Company profile and job state-machine tests."""

from __future__ import annotations

import time
from datetime import datetime

from tests.helpers import (
    auth,
    create_company,
    create_job,
    login,
    register,
)


def test_company_profile_get_create_update(client, company_account):
    response = client.get("/api/company", headers=auth(company_account.token))
    assert response.status_code == 200
    assert response.json()["data"]["id"] == company_account.company_id

    update_payload = {
        "name": "Acme Global",
        "industry_id": 2,
        "city_id": 2,
        "size_code": "S100_499",
        "website": "https://acme-global.example.com",
        "description": "Updated description",
    }
    updated = client.put(
        "/api/company", json=update_payload, headers=auth(company_account.token)
    )
    assert updated.status_code == 200, updated.text
    data = updated.json()["data"]
    assert data["name"] == "Acme Global"
    assert data["industry_name"] == "金融"
    assert data["city_name"] == "深圳"

    invalid_city = client.put(
        "/api/company",
        json={**update_payload, "city_id": 9999},
        headers=auth(company_account.token),
    )
    assert invalid_city.status_code == 422


def test_company_job_lifecycle(client, company_account):
    token = company_account.token
    job = create_job(client, token, "Data Engineer")
    assert job["status"] == "PUBLISHED"
    assert job["applications_count"] == 0
    assert job["published_at"] is not None

    listing = client.get("/api/company/jobs", headers=auth(token)).json()["data"]
    assert listing["total"] == 1
    assert listing["items"][0]["id"] == job["id"]
    assert listing["items"][0]["company_name"] == "Acme Ltd"
    assert listing["items"][0]["city_name"] == "香港"
    assert listing["items"][0]["applications_count"] == 0

    # The publish endpoint is removed: saving already publishes immediately.
    publish_route = client.post(
        f"/api/company/jobs/{job['id']}/publish", headers=auth(token)
    )
    assert publish_route.status_code in {404, 405}

    edit_payload = {
        "title": "Senior Data Engineer",
        "city_id": 1,
        "salary_min": 30000,
        "salary_max": 50000,
        "job_type": "FULL_TIME",
        "experience_level": "Y3_5",
        "education_level": "MASTER",
        "description": "Lead data pipelines",
        "requirements": "Python, SQL, 5 years",
    }
    edited = client.put(
        f"/api/company/jobs/{job['id']}", json=edit_payload, headers=auth(token)
    )
    assert edited.status_code == 200, edited.text
    assert edited.json()["data"]["title"] == "Senior Data Engineer"

    closed = client.post(f"/api/company/jobs/{job['id']}/close", headers=auth(token))
    assert closed.status_code == 200, closed.text
    assert closed.json()["data"]["status"] == "CLOSED"
    assert closed.json()["data"]["closed_at"] is not None

    edit_closed = client.put(
        f"/api/company/jobs/{job['id']}", json=edit_payload, headers=auth(token)
    )
    assert edit_closed.status_code == 422

    close_again = client.post(
        f"/api/company/jobs/{job['id']}/close", headers=auth(token)
    )
    assert close_again.status_code == 422

    public_detail = client.get(f"/api/jobs/{job['id']}")
    assert public_detail.status_code == 404


def test_job_validation(client, company_account):
    token = company_account.token
    bad_salary = client.post(
        "/api/company/jobs",
        json={
            "title": "Bad Salary",
            "city_id": 1,
            "salary_min": 30000,
            "salary_max": 20000,
            "job_type": "FULL_TIME",
            "description": "x",
        },
        headers=auth(token),
    )
    assert bad_salary.status_code == 422

    bad_enum = client.post(
        "/api/company/jobs",
        json={
            "title": "Bad Type",
            "city_id": 1,
            "salary_min": 10000,
            "salary_max": 20000,
            "job_type": "REMOTE",
            "description": "x",
        },
        headers=auth(token),
    )
    assert bad_enum.status_code == 422

    bad_city = client.post(
        "/api/company/jobs",
        json={
            "title": "Bad City",
            "city_id": 9999,
            "salary_min": 10000,
            "salary_max": 20000,
            "job_type": "FULL_TIME",
            "description": "x",
        },
        headers=auth(token),
    )
    assert bad_city.status_code == 422


def test_company_job_ownership_isolation(client, company_account):
    register(client, "COMPANY", email="other-company@test.local")
    other_token = login(client, "other-company@test.local")
    create_company(client, other_token, "Other Co")

    job = create_job(client, company_account.token, "Acme Only Job")

    assert (
        client.get(f"/api/company/jobs/{job['id']}", headers=auth(other_token)).status_code
        == 403
    )
    assert (
        client.put(
            f"/api/company/jobs/{job['id']}",
            json={
                "title": "Hijacked",
                "city_id": 1,
                "salary_min": 1,
                "salary_max": 2,
                "job_type": "FULL_TIME",
                "description": "x",
            },
            headers=auth(other_token),
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/company/jobs/{job['id']}/close", headers=auth(other_token)
        ).status_code
        == 403
    )

    listing = client.get("/api/company/jobs", headers=auth(other_token)).json()["data"]
    assert listing["total"] == 0

    # Company B creating a job without a company profile fails cleanly.
    register(client, "COMPANY", email="no-company@test.local")
    no_company_token = login(client, "no-company@test.local")
    assert client.get("/api/company", headers=auth(no_company_token)).status_code == 404
    assert (
        client.post(
            "/api/company/jobs",
            json={
                "title": "No company",
                "city_id": 1,
                "salary_min": 1,
                "salary_max": 2,
                "job_type": "FULL_TIME",
                "description": "x",
            },
            headers=auth(no_company_token),
        ).status_code
        == 404
    )


def test_closing_a_published_job_sets_closed_at(client, company_account):
    job = create_job(client, company_account.token, "Published To Close")
    assert job["published_at"] is not None
    closed = client.post(
        f"/api/company/jobs/{job['id']}/close", headers=auth(company_account.token)
    )
    assert closed.status_code == 200, closed.text
    data = closed.json()["data"]
    assert data["status"] == "CLOSED"
    assert data["closed_at"] is not None
    assert data["published_at"] is not None


def test_company_and_job_updated_at_refresh_after_update(client, company_account):
    token = company_account.token
    company_before = client.get("/api/company", headers=auth(token)).json()["data"]
    time.sleep(0.03)
    updated_company = client.put(
        "/api/company",
        json={
            "name": "Acme Updated",
            "industry_id": 1,
            "city_id": 1,
            "size_code": "S20_99",
            "website": "https://acme.example.com",
            "description": "Updated",
        },
        headers=auth(token),
    ).json()["data"]
    assert datetime.fromisoformat(updated_company["updated_at"]) > datetime.fromisoformat(
        company_before["updated_at"]
    )

    created_job = create_job(client, token, "Updated At Job")
    time.sleep(0.03)
    updated_job = client.put(
        f"/api/company/jobs/{created_job['id']}",
        json={
            "title": "Updated At Job v2",
            "city_id": 1,
            "salary_min": 20000,
            "salary_max": 30000,
            "job_type": "FULL_TIME",
            "experience_level": "Y1_3",
            "education_level": "BACHELOR",
            "description": "Updated job body",
            "requirements": "SQL",
        },
        headers=auth(token),
    ).json()["data"]
    assert datetime.fromisoformat(updated_job["updated_at"]) > datetime.fromisoformat(
        created_job["updated_at"]
    )


def test_draft_status_is_no_longer_a_valid_filter(client, company_account, admin_token):
    assert (
        client.get(
            "/api/company/jobs", params={"status": "DRAFT"}, headers=auth(company_account.token)
        ).status_code
        == 422
    )
    assert (
        client.get(
            "/api/admin/jobs", params={"status": "DRAFT"}, headers=auth(admin_token)
        ).status_code
        == 422
    )
