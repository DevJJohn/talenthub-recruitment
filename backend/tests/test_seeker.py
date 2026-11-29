"""Seeker profile, education, experience and skill CRUD tests."""

from __future__ import annotations

import time
from datetime import datetime

from tests.helpers import (
    add_education,
    add_experience,
    auth,
    login,
    register,
    set_profile,
)


def test_profile_get_and_update(client, seeker):
    initial = client.get("/api/seeker/profile", headers=auth(seeker.token))
    assert initial.status_code == 200
    assert initial.json()["data"]["email"] == "seeker@test.local"
    assert initial.json()["data"]["education_level"] == "ANY"

    updated = set_profile(
        client,
        seeker.token,
        full_name="Alice Chen",
        phone="13800000000",
        city_id=1,
        education_level="MASTER",
        work_years=2.5,
        self_intro="Backend developer",
    )
    assert updated["full_name"] == "Alice Chen"
    assert updated["city_name"] == "香港"
    assert updated["work_years"] == 2.5

    # Partial update keeps untouched fields.
    partial = client.put(
        "/api/seeker/profile",
        json={"self_intro": "Updated intro"},
        headers=auth(seeker.token),
    )
    assert partial.status_code == 200
    assert partial.json()["data"]["self_intro"] == "Updated intro"
    assert partial.json()["data"]["full_name"] == "Alice Chen"

    invalid_city = client.put(
        "/api/seeker/profile",
        json={"city_id": 9999},
        headers=auth(seeker.token),
    )
    assert invalid_city.status_code == 422


def test_education_crud_and_ownership(client, seeker):
    created = add_education(client, seeker.token)
    assert created["school"] == "City University of Hong Kong"
    assert created["start_date"] == "2020-09-01"

    listing = client.get("/api/seeker/educations", headers=auth(seeker.token)).json()["data"]
    assert len(listing) == 1

    update_payload = {
        "school": "HKU",
        "major": "Data Science",
        "degree": "MASTER",
        "start_date": "2024-09-01",
        "end_date": None,
        "description": "Ongoing",
        "sort_order": 1,
    }
    updated = client.put(
        f"/api/seeker/educations/{created['id']}",
        json=update_payload,
        headers=auth(seeker.token),
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["data"]["school"] == "HKU"
    assert updated.json()["data"]["end_date"] is None

    bad_dates = client.post(
        "/api/seeker/educations",
        json={
            "school": "Bad School",
            "start_date": "2025-01-01",
            "end_date": "2024-01-01",
        },
        headers=auth(seeker.token),
    )
    assert bad_dates.status_code == 422

    register(client, "SEEKER", email="other-seeker@test.local")
    other_token = login(client, "other-seeker@test.local")
    forbidden = client.put(
        f"/api/seeker/educations/{created['id']}",
        json=update_payload,
        headers=auth(other_token),
    )
    assert forbidden.status_code == 403
    forbidden_delete = client.delete(
        f"/api/seeker/educations/{created['id']}", headers=auth(other_token)
    )
    assert forbidden_delete.status_code == 403

    deleted = client.delete(
        f"/api/seeker/educations/{created['id']}", headers=auth(seeker.token)
    )
    assert deleted.status_code == 204
    assert client.get("/api/seeker/educations", headers=auth(seeker.token)).json()["data"] == []


def test_experience_crud(client, seeker):
    created = add_experience(client, seeker.token)
    assert created["is_internship"] is True

    update_payload = {
        "company_name": "Beta Ltd",
        "position": "Backend Engineer",
        "start_date": "2024-07-01",
        "end_date": None,
        "description": "Full-time role",
        "is_internship": False,
        "sort_order": 0,
    }
    updated = client.put(
        f"/api/seeker/experiences/{created['id']}",
        json=update_payload,
        headers=auth(seeker.token),
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["data"]["is_internship"] is False

    bad_dates = client.post(
        "/api/seeker/experiences",
        json={
            "company_name": "Bad Ltd",
            "position": "Role",
            "start_date": "2025-01-01",
            "end_date": "2024-01-01",
        },
        headers=auth(seeker.token),
    )
    assert bad_dates.status_code == 422

    deleted = client.delete(
        f"/api/seeker/experiences/{created['id']}", headers=auth(seeker.token)
    )
    assert deleted.status_code == 204


def test_skill_replace_many_to_many(client, seeker):
    response = client.put(
        "/api/seeker/skills",
        json={"skill_ids": [1, 3]},
        headers=auth(seeker.token),
    )
    assert response.status_code == 200, response.text
    assert {item["name"] for item in response.json()["data"]} == {"Java", "SQL"}

    # PUT replaces, it does not append.
    replaced = client.put(
        "/api/seeker/skills",
        json={"skill_ids": [2]},
        headers=auth(seeker.token),
    )
    assert replaced.status_code == 200
    assert [item["name"] for item in replaced.json()["data"]] == ["Python"]

    listed = client.get("/api/seeker/skills", headers=auth(seeker.token)).json()["data"]
    assert [item["skill_id"] for item in listed] == [2]

    invalid = client.put(
        "/api/seeker/skills",
        json={"skill_ids": [9999]},
        headers=auth(seeker.token),
    )
    assert invalid.status_code == 422

    duplicate = client.put(
        "/api/seeker/skills",
        json={"skill_ids": [1, 1]},
        headers=auth(seeker.token),
    )
    assert duplicate.status_code == 422


def test_seeker_endpoints_reject_other_roles_and_guests(client, company_account):
    assert client.get("/api/seeker/profile").status_code == 401
    assert (
        client.get("/api/seeker/profile", headers=auth(company_account.token)).status_code
        == 403
    )


def test_profile_updated_at_refreshes_after_update(client, seeker):
    before = client.get("/api/seeker/profile", headers=auth(seeker.token)).json()["data"]
    time.sleep(0.03)
    updated = set_profile(client, seeker.token, self_intro="new intro")
    assert datetime.fromisoformat(updated["updated_at"]) > datetime.fromisoformat(
        before["updated_at"]
    )


def test_expected_salary_range_validation(client, seeker):
    updated = set_profile(
        client,
        seeker.token,
        expected_salary_min=20000,
        expected_salary_max=30000,
    )
    assert updated["expected_salary_min"] == 20000
    assert updated["expected_salary_max"] == 30000

    inverted = client.put(
        "/api/seeker/profile",
        json={"expected_salary_min": 30000, "expected_salary_max": 20000},
        headers=auth(seeker.token),
    )
    assert inverted.status_code == 422

    partial = client.put(
        "/api/seeker/profile",
        json={"expected_salary_min": 25000},
        headers=auth(seeker.token),
    )
    assert partial.status_code == 422

    cleared = client.put(
        "/api/seeker/profile",
        json={"expected_salary_min": None, "expected_salary_max": None},
        headers=auth(seeker.token),
    )
    assert cleared.status_code == 200, cleared.text
    assert cleared.json()["data"]["expected_salary_min"] is None
    assert cleared.json()["data"]["expected_salary_max"] is None
