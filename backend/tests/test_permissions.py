"""Role and object-level permission tests."""

from __future__ import annotations

from tests.helpers import (
    apply_to_job,
    auth,
    create_published_job,
    login,
    register,
)


def test_protected_endpoints_require_token(client):
    assert client.get("/api/seeker/profile").status_code == 401
    assert client.get("/api/company").status_code == 401
    assert client.get("/api/company/jobs").status_code == 401
    assert client.get("/api/seeker/applications").status_code == 401
    assert client.get("/api/notifications").status_code == 401
    assert client.get("/api/admin/users").status_code == 401
    assert client.put("/api/notifications/read-all").status_code == 401
    assert client.post("/api/jobs/1/applications").status_code == 401


def test_role_boundaries(client, seeker, company_account, admin_token):
    # Seeker cannot use company/admin endpoints.
    assert client.get("/api/company", headers=auth(seeker.token)).status_code == 403
    assert client.get("/api/company/jobs", headers=auth(seeker.token)).status_code == 403
    assert client.get("/api/admin/users", headers=auth(seeker.token)).status_code == 403

    # Company cannot use seeker endpoints or admin endpoints.
    assert client.get("/api/seeker/profile", headers=auth(company_account.token)).status_code == 403
    assert client.get("/api/seeker/skills", headers=auth(company_account.token)).status_code == 403
    assert (
        client.get("/api/admin/companies", headers=auth(company_account.token)).status_code
        == 403
    )

    # Admin does not have seeker/company-owner access.
    assert client.get("/api/seeker/profile", headers=auth(admin_token)).status_code == 403
    assert client.get("/api/company", headers=auth(admin_token)).status_code == 403

    # Unknown/invisible resources are 404 rather than leaking existence.
    assert client.get("/api/companies/999999").status_code == 404
    assert client.get("/api/jobs/999999").status_code == 404


def test_company_object_level_isolation(client, company_account, make_company):
    other = make_company("permission-company@test.local", "Permission Co")
    job = create_published_job(client, company_account.token, "Owner Only")

    assert (
        client.get(f"/api/company/jobs/{job['id']}", headers=auth(other.token)).status_code
        == 403
    )
    assert (
        client.get(f"/api/company/jobs/{job['id']}/applications", headers=auth(other.token))
        .status_code
        == 403
    )
    assert (
        client.put(
            f"/api/company/jobs/{job['id']}",
            json={
                "title": "Hijack",
                "city_id": 1,
                "salary_min": 1,
                "salary_max": 2,
                "job_type": "FULL_TIME",
                "description": "x",
            },
            headers=auth(other.token),
        ).status_code
        == 403
    )
    # Company self-service cannot edit another company's profile: there is only
    # a single /company endpoint scoped to the token owner.
    other_company = client.get("/api/company", headers=auth(other.token)).json()["data"]
    assert other_company["name"] == "Permission Co"


def test_seeker_application_isolation(client, seeker, job):
    application_id = apply_to_job(client, seeker.token, job.id).json()["data"]["application_id"]

    register(client, "SEEKER", email="intruder@test.local")
    intruder_token = login(client, "intruder@test.local")

    assert (
        client.get(
            f"/api/seeker/applications/{application_id}", headers=auth(intruder_token)
        ).status_code
        == 403
    )
    listing = client.get("/api/seeker/applications", headers=auth(intruder_token)).json()["data"]
    assert listing["total"] == 0


def test_closed_jobs_hidden_from_public(client, company_account):
    published = create_published_job(client, company_account.token, "Published Visible")
    closed = create_published_job(client, company_account.token, "Closed Hidden")
    client.post(f"/api/company/jobs/{closed['id']}/close", headers=auth(company_account.token))

    search = client.get("/api/jobs").json()["data"]
    assert search["total"] == 1
    assert search["items"][0]["id"] == published["id"]

    assert client.get(f"/api/jobs/{closed['id']}").status_code == 404
    assert client.get(f"/api/jobs/{published['id']}").status_code == 200


def test_disabled_company_hides_its_jobs(client, company_account, admin_token):
    job = create_published_job(client, company_account.token, "Will Be Hidden")
    client.put(
        f"/api/admin/companies/{company_account.company_id}/status",
        json={"status": "DISABLED"},
        headers=auth(admin_token),
    )

    assert client.get("/api/jobs").json()["data"]["total"] == 0
    assert client.get(f"/api/jobs/{job['id']}").status_code == 404
    assert client.get("/api/companies").json()["data"]["total"] == 0
    assert client.get(f"/api/companies/{company_account.company_id}").status_code == 404

    # Owner can still see its own disabled company/job for management.
    assert (
        client.get(f"/api/jobs/{job['id']}", headers=auth(company_account.token)).status_code
        == 200
    )
