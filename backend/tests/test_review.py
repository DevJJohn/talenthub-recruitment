"""Application review state machine, history and notification tests."""

from __future__ import annotations

from tests.helpers import apply_to_job, auth, create_published_job, login, register


def _apply_and_view(client, seeker, job, company_account) -> int:
    application_id = apply_to_job(client, seeker.token, job.id).json()["data"]["application_id"]
    viewed = client.get(
        f"/api/company/applications/{application_id}",
        headers=auth(company_account.token),
    )
    assert viewed.status_code == 200, viewed.text
    return application_id


def test_review_requires_viewed_status(client, seeker, job, company_account):
    application_id = apply_to_job(client, seeker.token, job.id).json()["data"]["application_id"]

    response = client.put(
        f"/api/company/applications/{application_id}/status",
        json={"status": "PASSED", "review_note": "too early"},
        headers=auth(company_account.token),
    )
    assert response.status_code == 422


def test_pass_application_writes_history_and_notifies_seeker(client, seeker, job, company_account):
    application_id = _apply_and_view(client, seeker, job, company_account)

    response = client.put(
        f"/api/company/applications/{application_id}/status",
        json={"status": "PASSED", "review_note": "简历符合要求"},
        headers=auth(company_account.token),
    )
    assert response.status_code == 200, response.text
    data = response.json()["data"]
    assert data["status"] == "PASSED"
    assert data["review_note"] == "简历符合要求"
    assert data["reviewed_at"] is not None
    assert [item["to_status"] for item in data["history"]] == [
        "SUBMITTED",
        "VIEWED",
        "PASSED",
    ]
    assert data["history"][-1]["note"] == "简历符合要求"
    assert data["history"][-1]["changed_by"] == company_account.user_id

    seeker_detail = client.get(
        f"/api/seeker/applications/{application_id}", headers=auth(seeker.token)
    ).json()["data"]
    assert seeker_detail["status"] == "PASSED"
    assert seeker_detail["review_note"] == "简历符合要求"
    assert seeker_detail["reviewed_at"] is not None

    notifications = client.get(
        "/api/notifications", headers=auth(seeker.token)
    ).json()["data"]
    assert notifications["total"] == 1
    notification = notifications["items"][0]
    assert notification["type"] == "APPLICATION_STATUS_CHANGED"
    assert "Backend Engineer" in notification["body"]
    assert "初筛通过" in notification["body"]
    assert notification["link_url"] == f"/seeker/applications/{application_id}"
    assert notification["is_read"] is False


def test_rejected_flow_and_terminal_state(client, seeker, job, company_account):
    application_id = _apply_and_view(client, seeker, job, company_account)

    rejected = client.put(
        f"/api/company/applications/{application_id}/status",
        json={"status": "REJECTED", "review_note": "经验不匹配"},
        headers=auth(company_account.token),
    )
    assert rejected.status_code == 200, rejected.text
    assert rejected.json()["data"]["status"] == "REJECTED"

    again = client.put(
        f"/api/company/applications/{application_id}/status",
        json={"status": "PASSED"},
        headers=auth(company_account.token),
    )
    assert again.status_code == 422

    seeker_notifications = client.get(
        "/api/notifications", headers=auth(seeker.token)
    ).json()["data"]["items"]
    assert "初筛不通过" in seeker_notifications[0]["body"]


def test_review_permissions(client, seeker, job, company_account, make_company):
    application_id = _apply_and_view(client, seeker, job, company_account)

    # Seekers cannot call company review endpoints.
    assert (
        client.put(
            f"/api/company/applications/{application_id}/status",
            json={"status": "PASSED"},
            headers=auth(seeker.token),
        ).status_code
        == 403
    )

    other_company = make_company("other2@test.local", "Other Two")
    assert (
        client.put(
            f"/api/company/applications/{application_id}/status",
            json={"status": "PASSED"},
            headers=auth(other_company.token),
        ).status_code
        == 403
    )

    assert (
        client.put(
            "/api/company/applications/999999/status",
            json={"status": "PASSED"},
            headers=auth(company_account.token),
        ).status_code
        == 404
    )

    invalid = client.put(
        f"/api/company/applications/{application_id}/status",
        json={"status": "VIEWED"},
        headers=auth(company_account.token),
    )
    assert invalid.status_code == 422


def test_company_notified_on_new_application(client, seeker, job, company_account):
    application_id = apply_to_job(client, seeker.token, job.id).json()["data"]["application_id"]

    notifications = client.get(
        "/api/notifications", headers=auth(company_account.token)
    ).json()["data"]
    assert notifications["total"] == 1
    notification = notifications["items"][0]
    assert notification["type"] == "APPLICATION_RECEIVED"
    assert "Backend Engineer" in notification["body"]
    assert notification["link_url"] == f"/company/applications/{application_id}"


def test_company_can_review_after_job_closed(client, seeker, job, company_account):
    application_id = apply_to_job(client, seeker.token, job.id).json()["data"]["application_id"]
    client.get(
        f"/api/company/applications/{application_id}",
        headers=auth(company_account.token),
    )
    close = client.post(f"/api/company/jobs/{job.id}/close", headers=auth(company_account.token))
    assert close.status_code == 200

    review = client.put(
        f"/api/company/applications/{application_id}/status",
        json={"status": "PASSED"},
        headers=auth(company_account.token),
    )
    assert review.status_code == 200, review.text

    # Closed jobs cannot receive new applications; existing ones remain reviewable.
    register(client, "SEEKER", email="late-seeker@test.local")
    late_token = login(client, "late-seeker@test.local")
    assert apply_to_job(client, late_token, job.id).status_code == 422
