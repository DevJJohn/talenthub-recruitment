"""Authentication, password policy, session version and logout tests."""

from __future__ import annotations

from tests.helpers import (
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    DEFAULT_PASSWORD,
    auth,
    login,
    register,
)


def test_register_login_and_me(client):
    data = register(
        client,
        "SEEKER",
        email="Alice@Example.com",
        password="Passw0rd123",
        full_name="Alice Chen",
    )
    assert data["role"] == "SEEKER"
    assert data["user_id"] > 0

    token = login(client, "alice@example.com")
    response = client.get("/api/auth/me", headers=auth(token))
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["code"] == 0
    assert body["data"]["role"] == "SEEKER"
    assert body["data"]["email"] == "alice@example.com"
    assert body["data"]["profile"]["full_name"] == "Alice Chen"


def test_company_registration_and_admin_registration_forbidden(client):
    data = register(client, "COMPANY", email="hr@example.com")
    assert data["role"] == "COMPANY"

    response = client.post(
        "/api/auth/register",
        json={
            "email": "fake-admin@example.com",
            "password": "Passw0rd123",
            "role": "ADMIN",
        },
    )
    assert response.status_code == 422
    assert response.json()["code"] == 422


def test_duplicate_email_and_phone_are_rejected(client):
    register(client, "SEEKER", email="dup@example.com", phone="13800000001")

    duplicate_email = client.post(
        "/api/auth/register",
        json={
            "email": "DUP@example.com",
            "phone": "13800000002",
            "password": "Passw0rd123",
            "role": "SEEKER",
        },
    )
    assert duplicate_email.status_code == 409

    duplicate_phone = client.post(
        "/api/auth/register",
        json={
            "email": "other@example.com",
            "phone": "13800000001",
            "password": "Passw0rd123",
            "role": "SEEKER",
        },
    )
    assert duplicate_phone.status_code == 409


def test_password_policy_and_missing_contact(client):
    weak = client.post(
        "/api/auth/register",
        json={
            "email": "weak@example.com",
            "password": "short1",
            "role": "SEEKER",
        },
    )
    assert weak.status_code == 422

    no_digit = client.post(
        "/api/auth/register",
        json={
            "email": "nodigit@example.com",
            "password": "onlyletters",
            "role": "SEEKER",
        },
    )
    assert no_digit.status_code == 422

    no_contact = client.post(
        "/api/auth/register",
        json={"password": "Passw0rd123", "role": "SEEKER"},
    )
    assert no_contact.status_code == 422


def test_wrong_password_and_disabled_login(client, admin_token):
    data = register(client, "SEEKER", email="disabled@example.com")
    token = login(client, "disabled@example.com")

    wrong = client.post(
        "/api/auth/login",
        json={"account": "disabled@example.com", "password": "WrongPass123"},
    )
    assert wrong.status_code == 401

    disable = client.put(
        f"/api/admin/users/{data['user_id']}/status",
        json={"status": "DISABLED"},
        headers=auth(admin_token),
    )
    assert disable.status_code == 200, disable.text

    blocked_login = client.post(
        "/api/auth/login",
        json={"account": "disabled@example.com", "password": DEFAULT_PASSWORD},
    )
    assert blocked_login.status_code == 401

    old_token = client.get("/api/auth/me", headers=auth(token))
    assert old_token.status_code == 401

    enable = client.put(
        f"/api/admin/users/{data['user_id']}/status",
        json={"status": "ACTIVE"},
        headers=auth(admin_token),
    )
    assert enable.status_code == 200
    # Disabling bumps session_version, so re-enabling must not revive old tokens.
    assert client.get("/api/auth/me", headers=auth(token)).status_code == 401
    fresh_token = login(client, "disabled@example.com")
    assert client.get("/api/auth/me", headers=auth(fresh_token)).status_code == 200


def test_change_password_invalidates_old_token_and_old_password(client):
    register(client, "SEEKER", email="change@example.com")
    token = login(client, "change@example.com")

    response = client.put(
        "/api/auth/password",
        json={"old_password": DEFAULT_PASSWORD, "new_password": "NewPassw0rd!"},
        headers=auth(token),
    )
    assert response.status_code == 200, response.text

    assert client.get("/api/auth/me", headers=auth(token)).status_code == 401

    old_login = client.post(
        "/api/auth/login",
        json={"account": "change@example.com", "password": DEFAULT_PASSWORD},
    )
    assert old_login.status_code == 401

    new_token = login(client, "change@example.com", "NewPassw0rd!")
    assert client.get("/api/auth/me", headers=auth(new_token)).status_code == 200


def test_change_password_requires_old_password(client):
    register(client, "SEEKER", email="oldpass@example.com")
    token = login(client, "oldpass@example.com")
    response = client.put(
        "/api/auth/password",
        json={"old_password": "WrongPass123", "new_password": "NewPassw0rd!"},
        headers=auth(token),
    )
    assert response.status_code == 401


def test_logout_revokes_token(client):
    register(client, "SEEKER", email="logout@example.com")
    token = login(client, "logout@example.com")

    assert client.get("/api/auth/me", headers=auth(token)).status_code == 200
    logout = client.post("/api/auth/logout", headers=auth(token))
    assert logout.status_code == 204
    assert client.get("/api/auth/me", headers=auth(token)).status_code == 401


def test_admin_reset_password_invalidates_existing_token(client, admin_token):
    data = register(client, "SEEKER", email="reset@example.com")
    old_token = login(client, "reset@example.com")

    response = client.post(
        f"/api/admin/users/{data['user_id']}/reset-password",
        headers=auth(admin_token),
    )
    assert response.status_code == 200, response.text
    temp_password = response.json()["data"]["temporary_password"]
    assert len(temp_password) >= 8

    assert client.get("/api/auth/me", headers=auth(old_token)).status_code == 401

    new_token = login(client, "reset@example.com", temp_password)
    assert client.get("/api/auth/me", headers=auth(new_token)).status_code == 200


def test_me_requires_authentication(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers=auth("not-a-jwt")).status_code == 401


def test_admin_can_login_with_seeded_password(client):
    token = login(client, ADMIN_EMAIL, ADMIN_PASSWORD)
    response = client.get("/api/auth/me", headers=auth(token))
    assert response.status_code == 200
    assert response.json()["data"]["role"] == "ADMIN"


def test_registration_creates_seeker_profile_and_keeps_phone_roles_separate(client):
    register(client, "SEEKER", email="phone@example.com", phone="13812345678")
    token = login(client, "phone@example.com")

    profile = client.get("/api/seeker/profile", headers=auth(token))
    assert profile.status_code == 200
    data = profile.json()["data"]
    assert data["account_phone"] == "13812345678"
    # API contract: registration phone is copied as the initial resume contact.
    assert data["phone"] == "13812345678"

    updated = client.put(
        "/api/seeker/profile",
        json={"phone": "13900001111"},
        headers=auth(token),
    )
    assert updated.status_code == 200, updated.text

    me = client.get("/api/auth/me", headers=auth(token)).json()["data"]
    assert me["phone"] == "13812345678"
    assert me["profile"]["phone"] == "13900001111"


def test_phone_only_registration_and_login(client):
    response = client.post(
        "/api/auth/register",
        json={"phone": "13700000000", "password": "Passw0rd123", "role": "SEEKER"},
    )
    assert response.status_code == 201, response.text

    token = login(client, "13700000000")
    me = client.get("/api/auth/me", headers=auth(token)).json()["data"]
    assert me["phone"] == "13700000000"
    assert me["email"] is None
    assert me["profile"] is not None
    assert me["profile"]["full_name"] is None
