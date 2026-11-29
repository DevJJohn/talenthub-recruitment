"""Public dictionary, company search and job search tests."""

from __future__ import annotations

from tests.helpers import (
    auth,
    create_company,
    create_job,
    create_published_job,
    login,
    register,
)


def test_public_dictionaries_and_enum_lists(client):
    response = client.get("/api/dictionaries")
    assert response.status_code == 200
    data = response.json()["data"]
    assert {item["name"] for item in data["industries"]} == {"互联网", "金融", "教育"}
    assert {item["code"] for item in data["cities"]} == {"HKG", "SZX"}
    assert {item["name"] for item in data["skills"]} == {"Java", "Python", "SQL"}
    assert data["job_types"] == ["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT"]
    assert "PHD" in data["education_levels"]


def test_public_dictionaries_hide_disabled_items(client, admin_token):
    disabled = client.put(
        "/api/admin/dictionaries/skills/2",
        json={"is_active": False},
        headers=auth(admin_token),
    )
    assert disabled.status_code == 200, disabled.text

    public = client.get("/api/dictionaries").json()["data"]
    assert {item["name"] for item in public["skills"]} == {"Java", "SQL"}

    admin = client.get("/api/admin/dictionaries", headers=auth(admin_token)).json()["data"]
    python_item = next(item for item in admin["skills"] if item["id"] == 2)
    assert python_item["is_active"] is False


def test_company_search_filters_and_pagination(client, company_account, make_company):
    make_company("finance@test.local", "FinTech Ltd", industry_id=2, city_id=2)
    create_job(client, company_account.token, "Immediately Published Job")

    response = client.get("/api/companies")
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["total"] == 2
    assert data["page"] == 1
    assert data["page_size"] == 20
    by_name = {item["name"]: item for item in data["items"]}
    assert by_name["Acme Ltd"]["industry_name"] == "互联网"
    assert by_name["Acme Ltd"]["city_name"] == "香港"
    assert by_name["Acme Ltd"]["open_jobs"] == 1

    filtered = client.get("/api/companies", params={"industry_id": 2}).json()["data"]
    assert [item["name"] for item in filtered["items"]] == ["FinTech Ltd"]

    filtered = client.get("/api/companies", params={"city_id": 1, "keyword": "acme"}).json()["data"]
    assert [item["name"] for item in filtered["items"]] == ["Acme Ltd"]

    page = client.get("/api/companies", params={"page": 2, "page_size": 1}).json()["data"]
    assert page["total"] == 2
    assert len(page["items"]) == 1

    # Saving a job publishes it immediately, so it appears in the public page.
    detail = client.get(f"/api/companies/{company_account.company_id}").json()["data"]
    assert len(detail["jobs"]) == 1


def test_company_detail_visibility(client, company_account, admin_token):
    job = create_job(client, company_account.token, "Hidden After Close")
    closed = client.post(
        f"/api/company/jobs/{job['id']}/close", headers=auth(company_account.token)
    )
    assert closed.status_code == 200

    guest = client.get(f"/api/jobs/{job['id']}")
    assert guest.status_code == 404

    owner = client.get(f"/api/jobs/{job['id']}", headers=auth(company_account.token))
    assert owner.status_code == 200
    assert owner.json()["data"]["status"] == "CLOSED"

    admin = client.get(f"/api/jobs/{job['id']}", headers=auth(admin_token))
    assert admin.status_code == 200

    disabled = client.put(
        f"/api/admin/companies/{company_account.company_id}/status",
        json={"status": "DISABLED"},
        headers=auth(admin_token),
    )
    assert disabled.status_code == 200

    assert client.get(f"/api/companies/{company_account.company_id}").status_code == 404
    owner_view = client.get(
        f"/api/companies/{company_account.company_id}",
        headers=auth(company_account.token),
    )
    assert owner_view.status_code == 200
    assert owner_view.json()["data"]["status"] == "DISABLED"
    admin_view = client.get(
        f"/api/companies/{company_account.company_id}", headers=auth(admin_token)
    )
    assert admin_view.status_code == 200


def test_job_search_filters_sorting_and_pagination(client, company_account):
    token = company_account.token
    backend = create_published_job(
        client,
        token,
        "Backend Engineer",
        salary_min=20000,
        salary_max=30000,
        job_type="FULL_TIME",
        description="Python and SQL APIs",
    )
    data_job = create_published_job(
        client,
        token,
        "Data Analyst",
        salary_min=25000,
        salary_max=45000,
        job_type="FULL_TIME",
        city_id=2,
        description="Excel and SQL dashboards",
    )
    intern = create_published_job(
        client,
        token,
        "Frontend Intern",
        salary_min=8000,
        salary_max=12000,
        job_type="INTERNSHIP",
        requirements="React and TypeScript",
    )

    all_jobs = client.get("/api/jobs").json()["data"]
    assert all_jobs["total"] == 3
    assert len(all_jobs["items"]) == 3

    by_keyword = client.get("/api/jobs", params={"keyword": "SQL"}).json()["data"]
    assert {item["id"] for item in by_keyword["items"]} == {backend["id"], data_job["id"]}

    by_company = client.get("/api/jobs", params={"keyword": "Acme"}).json()["data"]
    assert by_company["total"] == 3

    by_city = client.get("/api/jobs", params={"city_id": 2}).json()["data"]
    assert [item["id"] for item in by_city["items"]] == [data_job["id"]]

    by_type = client.get("/api/jobs", params={"job_type": "INTERNSHIP"}).json()["data"]
    assert [item["id"] for item in by_type["items"]] == [intern["id"]]

    overlap_low = client.get("/api/jobs", params={"salary_min": 31000, "salary_max": 40000})
    assert [item["id"] for item in overlap_low.json()["data"]["items"]] == [data_job["id"]]

    overlap_high = client.get("/api/jobs", params={"salary_min": 46000})
    assert overlap_high.json()["data"]["total"] == 0

    salary_sorted = client.get("/api/jobs", params={"sort": "salary_desc"}).json()["data"]
    assert [item["id"] for item in salary_sorted["items"]] == [
        data_job["id"],
        backend["id"],
        intern["id"],
    ]

    page = client.get("/api/jobs", params={"page": 1, "page_size": 2}).json()["data"]
    assert page["total"] == 3
    assert len(page["items"]) == 2
    assert page["page_size"] == 2

    invalid = client.get("/api/jobs", params={"salary_min": 50000, "salary_max": 10000})
    assert invalid.status_code == 422

    too_large = client.get("/api/jobs", params={"page_size": 51})
    assert too_large.status_code == 422


def test_company_and_job_details_include_related_data(client, company_account, job, seeker):
    company = client.get(f"/api/companies/{company_account.company_id}").json()["data"]
    assert company["jobs"][0]["id"] == job.id
    assert company["jobs"][0]["company_name"] == "Acme Ltd"
    assert company["jobs"][0]["city_name"] == "香港"
    assert company["industry_name"] == "互联网"
    assert company["city_name"] == "香港"

    detail = client.get(f"/api/jobs/{job.id}").json()["data"]
    assert detail["title"] == "Backend Engineer"
    assert detail["company"]["name"] == "Acme Ltd"
    assert detail["company"]["industry_name"] == "互联网"
    # Public/guest requests must never see an apply-able action.
    assert detail["can_apply"] is False
    company_view = client.get(
        f"/api/jobs/{job.id}", headers=auth(company_account.token)
    ).json()["data"]
    assert company_view["can_apply"] is False

    before = client.get(f"/api/jobs/{job.id}", headers=auth(seeker.token)).json()["data"]
    assert before["has_applied"] is False
    assert before["can_apply"] is True

    applied = client.post(f"/api/jobs/{job.id}/applications", headers=auth(seeker.token))
    assert applied.status_code == 201, applied.text

    after = client.get(f"/api/jobs/{job.id}", headers=auth(seeker.token)).json()["data"]
    assert after["has_applied"] is True
    assert after["can_apply"] is False
    assert after["application_id"] == applied.json()["data"]["application_id"]
    assert after["application_status"] == "SUBMITTED"


def test_cross_city_company_and_job_details(client, company_account, admin_token):
    job = create_published_job(
        client, company_account.token, "Cross City Job", city_id=2
    )
    for path, headers in (
        (f"/api/jobs/{job['id']}", {}),
        (f"/api/admin/jobs/{job['id']}", auth(admin_token)),
    ):
        response = client.get(path, headers=headers)
        assert response.status_code == 200, response.text
        detail = response.json()["data"]
        assert detail["city_id"] == 2
        assert detail["city_name"] == "深圳"
        assert detail["company"]["city_id"] == 1
        assert detail["company"]["city_name"] == "香港"

    for path, headers in (
        (f"/api/companies/{company_account.company_id}", {}),
        ("/api/company", auth(company_account.token)),
        (f"/api/admin/companies/{company_account.company_id}", auth(admin_token)),
    ):
        response = client.get(path, headers=headers)
        assert response.status_code == 200, response.text
        company = response.json()["data"]
        assert company["city_id"] == 1
        assert company["city_name"] == "香港"
        job_item = next(item for item in company["jobs"] if item["id"] == job["id"])
        assert job_item["city_id"] == 2
        assert job_item["city_name"] == "深圳"


def test_company_name_unique_within_city_only(client, company_account, make_company):
    register(client, "COMPANY", email="dup-company@test.local")
    token = login(client, "dup-company@test.local")

    duplicate = client.post(
        "/api/company",
        json={
            "name": "Acme Ltd",
            "industry_id": 1,
            "city_id": 1,
            "size_code": "S20_99",
        },
        headers=auth(token),
    )
    assert duplicate.status_code == 409

    different_city = create_company(
        client, token, "Acme Ltd", city_id=2, industry_id=1
    )
    assert different_city["name"] == "Acme Ltd"

    second = client.post(
        "/api/company",
        json={
            "name": "Another Name",
            "industry_id": 1,
            "city_id": 1,
            "size_code": "S20_99",
        },
        headers=auth(token),
    )
    assert second.status_code == 409


def test_company_name_uniqueness_is_case_insensitive(client, company_account):
    register(client, "COMPANY", email="case-company@test.local")
    token = login(client, "case-company@test.local")

    duplicate = client.post(
        "/api/company",
        json={
            "name": "ACME LTD",
            "industry_id": 1,
            "city_id": 1,
            "size_code": "S20_99",
        },
        headers=auth(token),
    )
    assert duplicate.status_code == 409
