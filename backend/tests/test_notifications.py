"""Notification inbox, unread count and read-state tests."""

from __future__ import annotations

from tests.helpers import apply_to_job, auth, login, register


def test_company_notification_unread_count_and_read_all(client, seeker, job, company_account):
    first_application = apply_to_job(client, seeker.token, job.id)
    assert first_application.status_code == 201

    register(client, "SEEKER", email="second@test.local")
    second_token = login(client, "second@test.local")
    assert apply_to_job(client, second_token, job.id).status_code == 201

    unread = client.get(
        "/api/notifications/unread-count", headers=auth(company_account.token)
    )
    assert unread.status_code == 200
    assert unread.json()["data"]["unread"] == 2

    unread_only = client.get(
        "/api/notifications",
        params={"unread_only": True, "page_size": 1},
        headers=auth(company_account.token),
    ).json()["data"]
    assert unread_only["total"] == 2
    assert len(unread_only["items"]) == 1
    assert unread_only["items"][0]["is_read"] is False

    notification_id = unread_only["items"][0]["id"]
    marked = client.put(
        f"/api/notifications/{notification_id}/read", headers=auth(company_account.token)
    )
    assert marked.status_code == 200
    assert marked.json()["data"]["is_read"] is True

    assert (
        client.get(
            "/api/notifications/unread-count", headers=auth(company_account.token)
        ).json()["data"]["unread"]
        == 1
    )

    all_read = client.put(
        "/api/notifications/read-all", headers=auth(company_account.token)
    )
    assert all_read.status_code == 200
    assert all_read.json()["data"]["updated"] == 1
    assert (
        client.get(
            "/api/notifications/unread-count", headers=auth(company_account.token)
        ).json()["data"]["unread"]
        == 0
    )


def test_notification_isolation_and_ownership(client, seeker, job, company_account):
    apply_to_job(client, seeker.token, job.id)

    company_notifications = client.get(
        "/api/notifications", headers=auth(company_account.token)
    ).json()["data"]["items"]
    notification_id = company_notifications[0]["id"]

    # A seeker cannot see or modify a company notification.
    assert (
        client.get("/api/notifications", headers=auth(seeker.token)).json()["data"]["total"]
        == 0
    )
    assert (
        client.put(
            f"/api/notifications/{notification_id}/read", headers=auth(seeker.token)
        ).status_code
        == 403
    )
    assert (
        client.put(
            "/api/notifications/read-all", headers=auth(seeker.token)
        ).json()["data"]["updated"]
        == 0
    )


def test_review_notification_reaches_seeker(client, seeker, job, company_account):
    application_id = apply_to_job(client, seeker.token, job.id).json()["data"]["application_id"]
    client.get(
        f"/api/company/applications/{application_id}",
        headers=auth(company_account.token),
    )
    review = client.put(
        f"/api/company/applications/{application_id}/status",
        json={"status": "PASSED", "review_note": "good"},
        headers=auth(company_account.token),
    )
    assert review.status_code == 200, review.text

    unread = client.get(
        "/api/notifications/unread-count", headers=auth(seeker.token)
    ).json()["data"]["unread"]
    assert unread == 1

    items = client.get(
        "/api/notifications", params={"unread_only": True}, headers=auth(seeker.token)
    ).json()["data"]["items"]
    assert len(items) == 1
    assert items[0]["related_type"] == "APPLICATION"
    assert items[0]["related_id"] == application_id
    assert items[0]["link_url"] == f"/seeker/applications/{application_id}"


def test_notifications_require_login(client):
    assert client.get("/api/notifications").status_code == 401
    assert client.get("/api/notifications/unread-count").status_code == 401
    assert client.put("/api/notifications/read-all").status_code == 401
    assert client.put("/api/notifications/1/read").status_code == 401


def test_unknown_notification_returns_404(client, seeker):
    assert (
        client.put("/api/notifications/999999/read", headers=auth(seeker.token)).status_code
        == 404
    )
