"""Analysis creation, history, dashboard, comparison and ownership tests."""

from tests.conftest import auth_headers, sample_pdf

JOB_DESCRIPTION = (
    "We need a Python developer with FastAPI, PostgreSQL and Docker experience. "
    "React knowledge is preferred. You will build REST API services and write tests."
)
RESUME_TEXT = "Python developer. I build REST API services with FastAPI and Git. Skilled in Python."


def make_resume(client, headers):
    response = client.post(
        "/api/resumes/upload",
        headers=headers,
        files={"file": ("resume.pdf", sample_pdf(RESUME_TEXT), "application/pdf")},
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def make_job(client, headers):
    response = client.post(
        "/api/jobs",
        headers=headers,
        json={"title": "Backend Engineer", "company": "Acme", "description": JOB_DESCRIPTION},
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_create_analysis(client):
    headers = auth_headers(client)
    resume_id = make_resume(client, headers)
    job_id = make_job(client, headers)
    response = client.post(
        "/api/analyses", headers=headers, json={"resume_id": resume_id, "job_id": job_id}
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["resume_filename"] == "resume.pdf"
    assert body["job_title"] == "Backend Engineer"
    assert any(skill["name"] == "Python" for skill in body["matching_skills"])
    assert any(skill["name"] == "PostgreSQL" for skill in body["missing_skills"])
    assert 0 <= body["overall_score"] <= 100
    assert body["recommendations"]
    assert any("Only add a skill" in note for note in body["notes"])


def test_reviewed_job_skills_are_used(client):
    headers = auth_headers(client)
    resume_id = make_resume(client, headers)
    job_id = make_job(client, headers)
    update = client.put(
        f"/api/jobs/{job_id}/skills",
        headers=headers,
        json={
            "extracted_skills": ["Python", "Docker"],
            "mandatory_skills": ["Python"],
            "preferred_skills": ["Docker"],
        },
    )
    assert update.status_code == 200, update.text
    response = client.post(
        "/api/analyses", headers=headers, json={"resume_id": resume_id, "job_id": job_id}
    ).json()
    assert response["mandatory_coverage"] == 100.0
    assert response["skill_coverage"] == 50.0


def test_manually_added_skill_is_preserved(client):
    headers = auth_headers(client)
    job_id = make_job(client, headers)
    response = client.put(
        f"/api/jobs/{job_id}/skills",
        headers=headers,
        json={
            "extracted_skills": ["Python", "NicheTool"],
            "mandatory_skills": ["NicheTool"],
            "preferred_skills": [],
        },
    )
    assert response.status_code == 200, response.text
    assert "NicheTool" in response.json()["extracted_skills"]
    assert response.json()["mandatory_skills"] == ["NicheTool"]


def test_analysis_history_and_delete(client):
    headers = auth_headers(client)
    resume_id = make_resume(client, headers)
    job_id = make_job(client, headers)
    created = client.post(
        "/api/analyses", headers=headers, json={"resume_id": resume_id, "job_id": job_id}
    ).json()
    history = client.get("/api/analyses", headers=headers).json()
    assert history["total"] == 1
    assert client.get(f"/api/analyses/{created['id']}", headers=headers).status_code == 200
    assert client.delete(f"/api/analyses/{created['id']}", headers=headers).status_code == 204
    assert client.get(f"/api/analyses/{created['id']}", headers=headers).status_code == 404


def test_dashboard_uses_real_data(client):
    headers = auth_headers(client)
    resume_id = make_resume(client, headers)
    job_id = make_job(client, headers)
    client.post("/api/analyses", headers=headers, json={"resume_id": resume_id, "job_id": job_id})
    dashboard = client.get("/api/analyses/dashboard", headers=headers).json()
    assert dashboard["total_resumes"] == 1
    assert dashboard["total_jobs"] == 1
    assert dashboard["total_analyses"] == 1
    assert dashboard["average_score"] >= 0
    assert dashboard["coverage_trend"]
    assert dashboard["category_averages"]


def test_cannot_analyze_other_users_data(client):
    headers = auth_headers(client, "a@example.com")
    resume_id = make_resume(client, headers)
    job_id = make_job(client, headers)
    other = auth_headers(client, "b@example.com")
    assert client.post(
        "/api/analyses", headers=other, json={"resume_id": resume_id, "job_id": job_id}
    ).status_code == 404


def test_cannot_read_or_delete_other_users_analysis(client):
    headers = auth_headers(client, "a@example.com")
    resume_id = make_resume(client, headers)
    job_id = make_job(client, headers)
    analysis = client.post(
        "/api/analyses", headers=headers, json={"resume_id": resume_id, "job_id": job_id}
    ).json()
    other = auth_headers(client, "b@example.com")
    assert client.get(f"/api/analyses/{analysis['id']}", headers=other).status_code == 404
    assert client.delete(f"/api/analyses/{analysis['id']}", headers=other).status_code == 404


def test_compare_two_analyses(client):
    headers = auth_headers(client)
    resume_id = make_resume(client, headers)
    job_id = make_job(client, headers)
    first = client.post(
        "/api/analyses", headers=headers, json={"resume_id": resume_id, "job_id": job_id}
    ).json()["id"]
    second = client.post(
        "/api/analyses", headers=headers, json={"resume_id": resume_id, "job_id": job_id}
    ).json()["id"]
    response = client.get(f"/api/analyses/compare/{first}/{second}", headers=headers)
    assert response.status_code == 200, response.text
    assert "overall_score" in response.json()["deltas"]
