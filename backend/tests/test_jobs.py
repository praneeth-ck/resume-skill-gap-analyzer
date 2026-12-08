from app.schemas.ai import AIRequirementItem, JobRequirementsAI
from app.utils.exceptions import AIServiceUnavailableError

JOB_DESCRIPTION = (
    "We are hiring a frontend engineer. You must have strong React and TypeScript experience. "
    "Experience with Next.js is required. Knowledge of Python is preferred. "
    "You will build accessible interfaces, collaborate with designers, and write tests. "
    "A bachelor's degree in computer science or equivalent experience is required. "
    "Excellent communication skills are important."
)


def _requirements_ai() -> JobRequirementsAI:
    return JobRequirementsAI(
        requirements=[
            AIRequirementItem(
                name="React",
                classification="mandatory",
                category="Frontend",
                details="Strong React experience required.",
            ),
            AIRequirementItem(
                name="TypeScript",
                classification="mandatory",
                category="Frontend",
                details="TypeScript experience required.",
            ),
            AIRequirementItem(
                name="Next.js",
                classification="mandatory",
                category="Frontend",
                details="Next.js experience required.",
            ),
            AIRequirementItem(
                name="Python",
                classification="preferred",
                category="Backend",
                details="Python knowledge is preferred.",
            ),
            AIRequirementItem(
                name="Communication",
                classification="soft",
                category="Soft skills",
                details="Excellent communication skills.",
            ),
        ]
    )


def _create_job(client, auth, extract=True, mock=None):
    if mock is not None:
        mock.return_value = _requirements_ai()
    return client.post(
        "/api/jobs",
        headers=auth.headers,
        json={
            "title": "Frontend Engineer",
            "company": "Acme",
            "description": JOB_DESCRIPTION,
            "extract_requirements": extract,
        },
    )


def test_create_job_with_ai_requirements_and_list(client, auth, mock_gemini):
    response = _create_job(client, auth, mock=mock_gemini)
    assert response.status_code == 201, response.text
    body = response.json()
    assert len(body["requirements"]) == 5
    assert body["requirements"][0]["name"] == "React"
    assert body["requirements"][0]["is_edited"] is False
    assert mock_gemini.await_count == 1

    listed = client.get("/api/jobs", headers=auth.headers)
    assert listed.status_code == 200
    summary = listed.json()["items"][0]
    assert summary["requirement_count"] == 5
    assert summary["mandatory_count"] == 3
    assert summary["preferred_count"] == 1


def test_job_saved_when_ai_unavailable_and_extract_returns_clear_error(client, auth, mock_gemini):
    mock_gemini.side_effect = AIServiceUnavailableError("Gemini is not configured.")
    response = _create_job(client, auth, mock=mock_gemini)
    assert response.status_code == 201
    assert response.json()["requirements"] == []

    job_id = response.json()["id"]
    retry = client.post(f"/api/jobs/{job_id}/extract", headers=auth.headers)
    assert retry.status_code == 503
    assert "temporarily unavailable" in retry.json()["detail"].lower() or "not configured" in retry.json()["detail"].lower()


def test_update_job_and_replace_requirements(client, auth, mock_gemini):
    created = _create_job(client, auth, mock=mock_gemini)
    job_id = created.json()["id"]

    updated = client.put(
        f"/api/jobs/{job_id}",
        headers=auth.headers,
        json={"title": "Senior Frontend Engineer", "company": "Acme Labs"},
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Senior Frontend Engineer"

    replaced = client.put(
        f"/api/jobs/{job_id}/skills",
        headers=auth.headers,
        json={
            "requirements": [
                {"name": "React", "classification": "mandatory", "category": "Frontend"},
                {"name": "Testing", "classification": "preferred", "category": "Quality"},
                {"name": "Teamwork", "classification": "soft"},
            ]
        },
    )
    assert replaced.status_code == 200
    names = [r["name"] for r in replaced.json()["requirements"]]
    assert names == ["React", "Testing", "Teamwork"]
    assert all(r["is_edited"] for r in replaced.json()["requirements"])

    deleted = client.delete(f"/api/jobs/{job_id}", headers=auth.headers)
    assert deleted.status_code == 204
    assert client.get(f"/api/jobs/{job_id}", headers=auth.headers).status_code == 404


def test_job_ownership_isolation(client, auth, auth2, mock_gemini):
    created = _create_job(client, auth, mock=mock_gemini)
    job_id = created.json()["id"]
    assert client.get(f"/api/jobs/{job_id}", headers=auth2.headers).status_code == 404
    assert client.put(f"/api/jobs/{job_id}", headers=auth2.headers, json={"title": "Hacked"}).status_code == 404
    assert client.delete(f"/api/jobs/{job_id}", headers=auth2.headers).status_code == 404
    assert client.get("/api/jobs", headers=auth2.headers).json()["total"] == 0
