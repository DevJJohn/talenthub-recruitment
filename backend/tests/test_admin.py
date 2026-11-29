"""Admin user/company/job/dictionary management tests."""

from __future__ import annotations

from tests.helpers import (
    apply_to_job,
    auth,
    create_job,
    create_published_job,
    login,
    register,
)


def test_admin_user_list_detail_and_self_protection(client, seeker, admin_token):
    me = client.get("/api/auth/me", headers=auth(admin_token)).json()["data"]
    admin_id = me["id"]

    users = client.get("/api/admin/users", headers=auth(admin_token)).json()["data"]
    assert users["total"] == 2

    seekers = client.get(
        "/api/admin/users", params={"role": "SEEKER"}, headers=auth(admin_token)
    ).json()["data"]
    assert seekers["total"] == 1
    assert seekers["items"][0]["id"] == seeker.user_id

    by_keyword = client.get(
        "/api/admin/users", params={"keyword": "seeker@"}, headers=auth(admin_token)
    ).json()["data"]
    assert by_keyword["total"] == 1

    detail = client.get(
        f"/api/admin/users/{seeker.user_id}", headers=auth(admin_token)
    ).json()["data"]
    assert detail["seeker_profile"]["user_id"] == seeker.user_id
    assert "resume_snapshot" not in detail
    assert "applications" not in detail

    cannot_disable_self = client.put(
        f"/api/admin/users/{admin_id}/status",
        json={"status": "DISABLED"},
        headers=auth(admin_token),
    )
    assert cannot_disable_self.status_code == 422

    disabled = client.put(
        f"/api/admin/users/{seeker.user_id}/status",
        json={"status": "DISABLED"},
        headers=auth(admin_token),
    )
    assert disabled.status_code == 200
    assert disabled.json()["data"]["status"] == "DISABLED"

    enabled = client.put(
        f"/api/admin/users/{seeker.user_id}/status",
        json={"status": "ACTIVE"},
        headers=auth(admin_token),
    )
    assert enabled.status_code == 200
    assert enabled.json()["data"]["status"] == "ACTIVE"


def test_admin_company_list_edit_and_status(client, company_account, admin_token):
    listing = client.get("/api/admin/companies", headers=auth(admin_token)).json()["data"]
    assert listing["total"] == 1
    assert listing["items"][0]["open_jobs"] == 0

    detail = client.get(
        f"/api/admin/companies/{company_account.company_id}", headers=auth(admin_token)
    ).json()["data"]
    assert detail["owner_email"] == company_account.email

    updated = client.put(
        f"/api/admin/companies/{company_account.company_id}",
        json={
            "name": "Acme Admin Edited",
            "industry_id": 2,
            "city_id": 2,
            "size_code": "S500_999",
            "website": "https://edited.example.com",
            "description": "Edited by admin",
        },
        headers=auth(admin_token),
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["data"]["name"] == "Acme Admin Edited"
    assert updated.json()["data"]["industry_name"] == "金融"

    invalid = client.put(
        f"/api/admin/companies/{company_account.company_id}",
        json={
            "name": "Invalid",
            "industry_id": 9999,
            "city_id": 1,
            "size_code": "S20_99",
        },
        headers=auth(admin_token),
    )
    assert invalid.status_code == 422

    disabled = client.put(
        f"/api/admin/companies/{company_account.company_id}/status",
        json={"status": "DISABLED"},
        headers=auth(admin_token),
    )
    assert disabled.status_code == 200

    assert client.get(f"/api/companies/{company_account.company_id}").status_code == 404
    admin_view = client.get(
        f"/api/admin/companies/{company_account.company_id}", headers=auth(admin_token)
    )
    assert admin_view.status_code == 200

    assert (
        client.post(
            "/api/admin/companies",
            json={},
            headers=auth(admin_token),
        ).status_code
        in {404, 405}
    )


def test_admin_job_list_edit_and_remove(client, company_account, admin_token):
    job = create_published_job(client, company_account.token, "Admin Managed Role")

    listing = client.get("/api/admin/jobs", headers=auth(admin_token)).json()["data"]
    assert listing["total"] == 1
    assert listing["items"][0]["company_name"] == "Acme Ltd"

    by_status = client.get(
        "/api/admin/jobs", params={"status": "PUBLISHED"}, headers=auth(admin_token)
    ).json()["data"]
    assert by_status["total"] == 1

    detail = client.get(f"/api/admin/jobs/{job['id']}", headers=auth(admin_token))
    assert detail.status_code == 200
    assert detail.json()["data"]["description"] == "Build and maintain REST APIs"

    edited = client.put(
        f"/api/admin/jobs/{job['id']}",
        json={
            "title": "Admin Edited Role",
            "city_id": 1,
            "salary_min": 40000,
            "salary_max": 60000,
            "job_type": "FULL_TIME",
            "experience_level": "Y5_10",
            "education_level": "MASTER",
            "description": "Edited by admin",
            "requirements": "SQL",
            # Must be ignored: admin content editing cannot change ownership/state.
            "company_id": 99999,
            "status": "CLOSED",
            "published_at": None,
            "closed_at": None,
        },
        headers=auth(admin_token),
    )
    assert edited.status_code == 200, edited.text
    assert edited.json()["data"]["title"] == "Admin Edited Role"
    assert edited.json()["data"]["status"] == "PUBLISHED"
    assert edited.json()["data"]["company_id"] == company_account.company_id

    removed = client.post(f"/api/admin/jobs/{job['id']}/remove", headers=auth(admin_token))
    assert removed.status_code == 200, removed.text
    assert removed.json()["data"]["status"] == "REMOVED"
    assert removed.json()["data"]["closed_at"] is not None

    assert client.get(f"/api/jobs/{job['id']}").status_code == 404
    assert client.get("/api/jobs").json()["data"]["total"] == 0

    again = client.post(f"/api/admin/jobs/{job['id']}/remove", headers=auth(admin_token))
    assert again.status_code == 422

    edit_removed = client.put(
        f"/api/admin/jobs/{job['id']}",
        json={
            "title": "Cannot edit removed",
            "city_id": 1,
            "salary_min": 1,
            "salary_max": 2,
            "job_type": "FULL_TIME",
            "description": "x",
        },
        headers=auth(admin_token),
    )
    assert edit_removed.status_code == 422

    assert (
        client.post("/api/admin/jobs", json={}, headers=auth(admin_token)).status_code
        in {404, 405}
    )


def test_admin_does_not_read_applications(client, seeker, job, company_account, admin_token):
    application_id = apply_to_job(client, seeker.token, job.id).json()["data"]["application_id"]
    assert (
        client.get(
            f"/api/admin/applications/{application_id}", headers=auth(admin_token)
        ).status_code
        == 404
    )
    user_detail = client.get(
        f"/api/admin/users/{seeker.user_id}", headers=auth(admin_token)
    ).json()["data"]
    assert "resume_snapshot" not in user_detail
    assert "applications" not in user_detail

    # Note: admin can see the application count via company job views? No such admin
    # route exists either; job detail intentionally omits applications.
    job_detail = client.get(
        f"/api/admin/jobs/{job.id}", headers=auth(admin_token)
    ).json()["data"]
    assert "resume_snapshot" not in job_detail


def test_admin_dictionary_crud_and_reference_protection(client, seeker, job, admin_token):
    created_industry = client.post(
        "/api/admin/dictionaries/industries",
        json={"name": "新能源"},
        headers=auth(admin_token),
    )
    assert created_industry.status_code == 201, created_industry.text
    industry_id = created_industry.json()["data"]["id"]

    duplicate = client.post(
        "/api/admin/dictionaries/industries",
        json={"name": "新能源"},
        headers=auth(admin_token),
    )
    assert duplicate.status_code == 409

    missing_code = client.post(
        "/api/admin/dictionaries/cities",
        json={"name": "珠海"},
        headers=auth(admin_token),
    )
    assert missing_code.status_code == 422

    created_city = client.post(
        "/api/admin/dictionaries/cities",
        json={"name": "珠海", "code": "ZUH"},
        headers=auth(admin_token),
    )
    assert created_city.status_code == 201, created_city.text
    city_id = created_city.json()["data"]["id"]

    created_skill = client.post(
        "/api/admin/dictionaries/skills",
        json={"name": "Rust", "is_active": False},
        headers=auth(admin_token),
    )
    assert created_skill.status_code == 201, created_skill.text
    skill_id = created_skill.json()["data"]["id"]

    public = client.get("/api/dictionaries").json()["data"]
    assert "Rust" not in {item["name"] for item in public["skills"]}
    admin_dict = client.get("/api/admin/dictionaries", headers=auth(admin_token)).json()["data"]
    assert "Rust" in {item["name"] for item in admin_dict["skills"]}

    renamed = client.put(
        f"/api/admin/dictionaries/industries/{industry_id}",
        json={"name": "新能源科技", "is_active": False},
        headers=auth(admin_token),
    )
    assert renamed.status_code == 200, renamed.text
    assert renamed.json()["data"]["name"] == "新能源科技"
    assert renamed.json()["data"]["is_active"] is False

    # Referenced dictionary rows cannot be deleted.
    referenced_industry = client.delete(
        "/api/admin/dictionaries/industries/1", headers=auth(admin_token)
    )
    assert referenced_industry.status_code == 422

    referenced_city = client.delete(
        "/api/admin/dictionaries/cities/1", headers=auth(admin_token)
    )
    assert referenced_city.status_code == 422

    client.put(
        "/api/seeker/skills", json={"skill_ids": [1]}, headers=auth(seeker.token)
    )
    referenced_skill = client.delete(
        "/api/admin/dictionaries/skills/1", headers=auth(admin_token)
    )
    assert referenced_skill.status_code == 422

    # Unreferenced rows can be deleted physically.
    assert (
        client.delete(
            f"/api/admin/dictionaries/cities/{city_id}", headers=auth(admin_token)
        ).status_code
        == 204
    )
    assert (
        client.delete(
            f"/api/admin/dictionaries/skills/{skill_id}", headers=auth(admin_token)
        ).status_code
        == 204
    )
    assert (
        client.delete(
            f"/api/admin/dictionaries/industries/{industry_id}", headers=auth(admin_token)
        ).status_code
        == 204
    )

    # Disabling a skill is allowed even when referenced.
    disabled = client.put(
        "/api/admin/dictionaries/skills/1",
        json={"is_active": False},
        headers=auth(admin_token),
    )
    assert disabled.status_code == 200
    assert disabled.json()["data"]["is_active"] is False

    no_fields = client.put(
        "/api/admin/dictionaries/skills/2", json={}, headers=auth(admin_token)
    )
    assert no_fields.status_code == 422


def test_admin_endpoints_require_admin_role(client, seeker, company_account):
    for token in (seeker.token, company_account.token):
        assert client.get("/api/admin/users", headers=auth(token)).status_code == 403
        assert client.get("/api/admin/companies", headers=auth(token)).status_code == 403
        assert client.get("/api/admin/jobs", headers=auth(token)).status_code == 403
        assert client.get("/api/admin/dictionaries", headers=auth(token)).status_code == 403

    assert client.get("/api/admin/users").status_code == 401

    # No admin job creation path.
    assert (
        client.post(
            "/api/admin/jobs",
            json={},
            headers=auth(login(client, "admin@example.com", "Admin@12345")),
        ).status_code
        in {404, 405}
    )


def test_admin_remove_published_job_sets_closed_at(client, company_account, admin_token):
    job = create_job(client, company_account.token, "Published Admin Remove")
    removed = client.post(
        f"/api/admin/jobs/{job['id']}/remove", headers=auth(admin_token)
    )
    assert removed.status_code == 200, removed.text
    data = removed.json()["data"]
    assert data["status"] == "REMOVED"
    assert data["closed_at"] is not None
    assert data["published_at"] is not None


def test_admin_cannot_remove_closed_job(client, company_account, admin_token):
    job = create_job(client, company_account.token, "Closed Admin Remove")
    closed = client.post(
        f"/api/company/jobs/{job['id']}/close", headers=auth(company_account.token)
    )
    assert closed.status_code == 200
    removed = client.post(
        f"/api/admin/jobs/{job['id']}/remove", headers=auth(admin_token)
    )
    assert removed.status_code == 422
