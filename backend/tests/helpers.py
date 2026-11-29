"""Shared API helpers for the pytest suite."""

from __future__ import annotations

from typing import Any

DEFAULT_PASSWORD = "Passw0rd123"
ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "Admin@12345"


def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register(
    client,
    role: str = "SEEKER",
    *,
    email: str | None = None,
    phone: str | None = None,
    password: str = DEFAULT_PASSWORD,
    full_name: str | None = None,
) -> dict[str, Any]:
    if email is None and phone is None:
        email = f"{role.lower()}@test.local"
    payload: dict[str, Any] = {
        "email": email,
        "phone": phone,
        "password": password,
        "role": role,
    }
    if full_name is not None:
        payload["full_name"] = full_name
    response = client.post("/api/auth/register", json=payload)
    assert response.status_code == 201, response.text
    return response.json()["data"]


def login(
    client, account: str, password: str = DEFAULT_PASSWORD
) -> str:
    response = client.post(
        "/api/auth/login", json={"account": account, "password": password}
    )
    assert response.status_code == 200, response.text
    return response.json()["data"]["access_token"]


def company_payload(
    name: str = "Acme Ltd",
    *,
    industry_id: int = 1,
    city_id: int = 1,
    size_code: str = "S20_99",
    website: str | None = "https://acme.example.com",
    description: str | None = "A demo company",
) -> dict[str, Any]:
    return {
        "name": name,
        "industry_id": industry_id,
        "city_id": city_id,
        "size_code": size_code,
        "website": website,
        "description": description,
    }


def create_company(
    client,
    token: str,
    name: str = "Acme Ltd",
    **overrides: Any,
) -> dict[str, Any]:
    payload = company_payload(name, **overrides)
    response = client.post("/api/company", json=payload, headers=auth(token))
    assert response.status_code == 201, response.text
    return response.json()["data"]


def job_payload(
    title: str = "Backend Engineer",
    *,
    city_id: int = 1,
    salary_min: int = 20000,
    salary_max: int = 30000,
    job_type: str = "FULL_TIME",
    experience_level: str = "Y1_3",
    education_level: str = "BACHELOR",
    description: str = "Build and maintain REST APIs",
    requirements: str = "Python, SQL, 2+ years experience",
) -> dict[str, Any]:
    return {
        "title": title,
        "city_id": city_id,
        "salary_min": salary_min,
        "salary_max": salary_max,
        "job_type": job_type,
        "experience_level": experience_level,
        "education_level": education_level,
        "description": description,
        "requirements": requirements,
    }


def create_job(client, token: str, title: str = "Backend Engineer", **overrides: Any) -> dict[str, Any]:
    """Create a job via the API. A saved job is immediately PUBLISHED."""

    payload = job_payload(title, **overrides)
    response = client.post("/api/company/jobs", json=payload, headers=auth(token))
    assert response.status_code == 201, response.text
    data = response.json()["data"]
    assert data["status"] == "PUBLISHED"
    assert data["published_at"] is not None
    return data


def create_published_job(
    client, token: str, title: str = "Backend Engineer", **overrides: Any
) -> dict[str, Any]:
    """Backward-compatible alias: jobs are published immediately now."""

    return create_job(client, token, title, **overrides)


def apply_to_job(client, seeker_token: str, job_id: int):
    return client.post(f"/api/jobs/{job_id}/applications", headers=auth(seeker_token))


def set_profile(client, seeker_token: str, **fields: Any):
    response = client.put("/api/seeker/profile", json=fields, headers=auth(seeker_token))
    assert response.status_code == 200, response.text
    return response.json()["data"]


def add_education(client, seeker_token: str, **overrides: Any) -> dict[str, Any]:
    payload = {
        "school": "City University of Hong Kong",
        "major": "Computer Science",
        "degree": "BACHELOR",
        "start_date": "2020-09-01",
        "end_date": "2024-06-30",
        "description": "GPA 3.6/4.0",
        "sort_order": 0,
    }
    payload.update(overrides)
    response = client.post("/api/seeker/educations", json=payload, headers=auth(seeker_token))
    assert response.status_code == 201, response.text
    return response.json()["data"]


def add_experience(client, seeker_token: str, **overrides: Any) -> dict[str, Any]:
    payload = {
        "company_name": "Acme Ltd",
        "position": "Backend Intern",
        "start_date": "2023-07-01",
        "end_date": "2023-09-01",
        "description": "Built REST APIs with FastAPI",
        "is_internship": True,
        "sort_order": 0,
    }
    payload.update(overrides)
    response = client.post("/api/seeker/experiences", json=payload, headers=auth(seeker_token))
    assert response.status_code == 201, response.text
    return response.json()["data"]
