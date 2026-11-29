"""Application submission, snapshot, inbox and auto-view tests."""

from __future__ import annotations

from tests.helpers import (
    add_education,
    add_experience,
    apply_to_job,
    auth,
    create_published_job,
    login,
    register,
    set_profile,
)


def prepare_resume(client, seeker) -> None:
    set_profile(
        client,
        seeker.token,
        full_name="Alice Chen",
        phone="13800000000",
        city_id=1,
        education_level="BACHELOR",
        work_years=2,
        self_intro="Backend developer",
    )
    add_education(client, seeker.token)
    add_experience(client, seeker.token)
    response = client.put(
        "/api/seeker/skills",
        json={"skill_ids": [1, 3]},
        headers=auth(seeker.token),
    )
    assert response.status_code == 200, response.text


def test_apply_creates_server_side_resume_snapshot(client, seeker, job):
    prepare_resume(client, seeker)

    response = apply_to_job(client, seeker.token, job.id)
    assert response.status_code == 201, response.text
    data = response.json()["data"]
    assert data["status"] == "SUBMITTED"
    application_id = data["application_id"]

    detail = client.get(
        f"/api/seeker/applications/{application_id}", headers=auth(seeker.token)
    )
    assert detail.status_code == 200, detail.text
    body = detail.json()["data"]
    assert body["status"] == "SUBMITTED"
    assert body["job"]["title"] == "Backend Engineer"
    assert body["job"]["company_name"] == "Acme Ltd"
    assert body["job"]["status"] == "PUBLISHED"
    assert body["job"]["company_status"] == "ACTIVE"

    snapshot = body["resume_snapshot"]
    assert snapshot["profile"]["full_name"] == "Alice Chen"
    assert snapshot["profile"]["city"] == "香港"
    assert snapshot["profile"]["work_years"] == 2.0
    assert len(snapshot["education"]) == 1
    assert snapshot["education"][0]["school"] == "City University of Hong Kong"
    assert len(snapshot["experience"]) == 1
    assert snapshot["experience"][0]["is_internship"] is True
    assert {item["name"] for item in snapshot["skills"]} == {"Java", "SQL"}

    assert len(body["history"]) == 1
    assert body["history"][0]["from_status"] is None
    assert body["history"][0]["to_status"] == "SUBMITTED"
    assert body["history"][0]["changed_by"] == seeker.user_id


def test_duplicate_application_returns_409(client, seeker, job):
    first = apply_to_job(client, seeker.token, job.id)
    assert first.status_code == 201

    second = apply_to_job(client, seeker.token, job.id)
    assert second.status_code == 409

    listing = client.get("/api/seeker/applications", headers=auth(seeker.token)).json()["data"]
    assert listing["total"] == 1


def test_cannot_apply_to_unavailable_jobs(client, seeker, company_account):
    closed_job = create_published_job(client, company_account.token, "Closed Role")
    close = client.post(
        f"/api/company/jobs/{closed_job['id']}/close",
        headers=auth(company_account.token),
    )
    assert close.status_code == 200
    assert apply_to_job(client, seeker.token, closed_job["id"]).status_code == 422

    assert apply_to_job(client, seeker.token, 999999).status_code == 404
    assert (
        client.post(
            f"/api/jobs/{closed_job['id']}/applications",
            headers=auth(company_account.token),
        ).status_code
        == 403
    )


def test_my_applications_list_filter_and_detail(client, seeker, company_account):
    first_job = create_published_job(client, company_account.token, "First Role")
    second_job = create_published_job(client, company_account.token, "Second Role")
    assert apply_to_job(client, seeker.token, first_job["id"]).status_code == 201
    assert apply_to_job(client, seeker.token, second_job["id"]).status_code == 201

    all_items = client.get("/api/seeker/applications", headers=auth(seeker.token)).json()["data"]
    assert all_items["total"] == 2
    assert {item["job_title"] for item in all_items["items"]} == {"First Role", "Second Role"}

    submitted = client.get(
        "/api/seeker/applications", params={"status": "SUBMITTED"}, headers=auth(seeker.token)
    ).json()["data"]
    assert submitted["total"] == 2

    passed = client.get(
        "/api/seeker/applications", params={"status": "PASSED"}, headers=auth(seeker.token)
    ).json()["data"]
    assert passed["total"] == 0


def test_company_inbox_auto_views_once(client, seeker, job, company_account):
    prepare_resume(client, seeker)
    application_id = apply_to_job(client, seeker.token, job.id).json()["data"]["application_id"]

    inbox = client.get(
        f"/api/company/jobs/{job.id}/applications", headers=auth(company_account.token)
    )
    assert inbox.status_code == 200, inbox.text
    data = inbox.json()["data"]
    assert data["total"] == 1
    item = data["items"][0]
    assert item["id"] == application_id
    assert item["seeker_name"] == "Alice Chen"
    assert item["status"] == "SUBMITTED"
    assert item["unread"] is True
    assert item["seeker_name"] == "Alice Chen"
    assert item["seeker_phone_masked"] == "138****0000"

    detail = client.get(
        f"/api/company/applications/{application_id}",
        headers=auth(company_account.token),
    )
    assert detail.status_code == 200, detail.text
    body = detail.json()["data"]
    assert body["status"] == "VIEWED"
    assert body["viewed_at"] is not None
    assert [item["to_status"] for item in body["history"]] == ["SUBMITTED", "VIEWED"]
    assert body["seeker_id"] == seeker.user_id
    assert "seeker" not in body
    assert body["resume_snapshot"]["profile"]["full_name"] == "Alice Chen"
    assert body["resume_snapshot"]["profile"]["phone"] == "13800000000"

    # Opening again does not append another VIEWED history row.
    again = client.get(
        f"/api/company/applications/{application_id}",
        headers=auth(company_account.token),
    ).json()["data"]
    assert again["status"] == "VIEWED"
    assert len(again["history"]) == 2

    seeker_view = client.get(
        f"/api/seeker/applications/{application_id}", headers=auth(seeker.token)
    ).json()["data"]
    assert seeker_view["status"] == "VIEWED"
    assert len(seeker_view["history"]) == 2


def test_snapshot_is_immutable_after_profile_edit(client, seeker, job, company_account):
    prepare_resume(client, seeker)
    application_id = apply_to_job(client, seeker.token, job.id).json()["data"]["application_id"]

    set_profile(
        client,
        seeker.token,
        full_name="Alice Updated",
        phone="13911112222",
    )
    client.put(
        "/api/seeker/skills",
        json={"skill_ids": [2]},
        headers=auth(seeker.token),
    )

    inbox = client.get(
        f"/api/company/jobs/{job.id}/applications",
        headers=auth(company_account.token),
    ).json()["data"]
    inbox_item = inbox["items"][0]
    assert inbox_item["seeker_name"] == "Alice Chen"
    assert inbox_item["seeker_phone_masked"] == "138****0000"

    detail = client.get(
        f"/api/company/applications/{application_id}",
        headers=auth(company_account.token),
    ).json()["data"]
    assert detail["resume_snapshot"]["profile"]["full_name"] == "Alice Chen"
    assert detail["resume_snapshot"]["profile"]["phone"] == "13800000000"
    assert "seeker" not in detail
    assert {item["name"] for item in detail["resume_snapshot"]["skills"]} == {"Java", "SQL"}


def test_application_ownership_isolation(client, seeker, job, company_account, make_company):
    application_id = apply_to_job(client, seeker.token, job.id).json()["data"]["application_id"]

    register(client, "SEEKER", email="second-seeker@test.local")
    second_token = login(client, "second-seeker@test.local")
    other_company = make_company("b-company@test.local", "Beta Ltd")

    # Other seekers cannot read someone else's application.
    assert (
        client.get(
            f"/api/seeker/applications/{application_id}", headers=auth(second_token)
        ).status_code
        == 403
    )
    # Other companies cannot read the inbox or application.
    assert (
        client.get(
            f"/api/company/jobs/{job.id}/applications", headers=auth(other_company.token)
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/company/applications/{application_id}", headers=auth(other_company.token)
        ).status_code
        == 403
    )
    # Admins have no application/resume routes.
    assert client.get(f"/api/admin/applications/{application_id}").status_code == 404


def test_company_can_filter_inbox_by_status(client, seeker, job, company_account):
    apply_to_job(client, seeker.token, job.id)
    submitted = client.get(
        f"/api/company/jobs/{job.id}/applications",
        params={"status": "SUBMITTED"},
        headers=auth(company_account.token),
    ).json()["data"]
    assert submitted["total"] == 1

    passed = client.get(
        f"/api/company/jobs/{job.id}/applications",
        params={"status": "PASSED"},
        headers=auth(company_account.token),
    ).json()["data"]
    assert passed["total"] == 0


def test_company_wide_application_inbox(client, seeker, job, company_account, make_company):
    second_job = create_published_job(client, company_account.token, "Second Inbox Role")
    first_application = apply_to_job(client, seeker.token, job.id).json()["data"]["application_id"]
    second_application = apply_to_job(client, seeker.token, second_job["id"]).json()["data"]["application_id"]

    inbox = client.get(
        "/api/company/applications", headers=auth(company_account.token)
    )
    assert inbox.status_code == 200, inbox.text
    data = inbox.json()["data"]
    assert data["total"] == 2
    assert data["page"] == 1
    assert data["page_size"] == 20
    assert {item["id"] for item in data["items"]} == {first_application, second_application}
    for item in data["items"]:
        for field in (
            "job_id",
            "job_title",
            "seeker_id",
            "seeker_name",
            "status",
            "applied_at",
            "viewed_at",
            "reviewed_at",
        ):
            assert field in item

    by_job = client.get(
        "/api/company/applications",
        params={"job_id": second_job["id"]},
        headers=auth(company_account.token),
    ).json()["data"]
    assert by_job["total"] == 1
    assert by_job["items"][0]["id"] == second_application

    by_status = client.get(
        "/api/company/applications",
        params={"status": "SUBMITTED"},
        headers=auth(company_account.token),
    ).json()["data"]
    assert by_status["total"] == 2

    pending = client.get(
        "/api/company/applications",
        params={"pending": "true"},
        headers=auth(company_account.token),
    ).json()["data"]
    assert pending["total"] == 2

    # Opening and reviewing one application must remove it from pending.
    client.get(
        f"/api/company/applications/{first_application}",
        headers=auth(company_account.token),
    )
    reviewed = client.put(
        f"/api/company/applications/{first_application}/status",
        json={"status": "PASSED"},
        headers=auth(company_account.token),
    )
    assert reviewed.status_code == 200, reviewed.text
    pending_after = client.get(
        "/api/company/applications",
        params={"pending": "true"},
        headers=auth(company_account.token),
    ).json()["data"]
    assert pending_after["total"] == 1
    assert pending_after["items"][0]["id"] == second_application

    other_company = make_company("inbox-other@test.local", "Inbox Other Co")
    assert (
        client.get(
            "/api/company/applications",
            params={"job_id": job.id},
            headers=auth(other_company.token),
        ).status_code
        == 403
    )
    assert (
        client.get(
            "/api/company/applications", headers=auth(other_company.token)
        ).json()["data"]["total"]
        == 0
    )
