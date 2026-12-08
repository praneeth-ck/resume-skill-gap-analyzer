from uuid import UUID

import pytest

from app.models.job import Job, JobRequirement
from app.models.resume import Resume
from app.schemas.ai import SemanticAnalysisAI, SemanticSkillAI
from app.services.analysis_service import compute_metrics
from tests.conftest import get_user

RESUME_TEXT = """Alex Morgan
Frontend Engineer
Experience: Built production React and TypeScript applications for four years.
Used Next.js for marketing pages and Python for internal automation scripts.
Skills: React, TypeScript, JavaScript, Python, SQL, Git, testing with Vitest.
Education: BSc Computer Science.
"""

JOB_TEXT = """We need a frontend engineer with strong React and TypeScript experience.
Next.js experience is required. Experience with automated testing is mandatory.
Python is preferred. Excellent communication skills are preferred.
"""


@pytest.fixture()
def seeded(db, auth):
    user = get_user(db, auth)
    resume = Resume(
        user_id=user.id,
        original_filename="alex.pdf",
        stored_filename=f"{user.id}/alex.pdf",
        file_type="pdf",
        file_size=1234,
        extracted_text=RESUME_TEXT,
        is_selected=True,
    )
    job = Job(
        user_id=user.id,
        title="Frontend Engineer",
        company="Acme",
        description=JOB_TEXT,
    )
    db.add_all([resume, job])
    db.flush()
    reqs = [
        JobRequirement(job_id=job.id, name="React", classification="mandatory", category="Frontend"),
        JobRequirement(job_id=job.id, name="TypeScript", classification="mandatory", category="Frontend"),
        JobRequirement(job_id=job.id, name="Next.js", classification="mandatory", category="Frontend"),
        JobRequirement(job_id=job.id, name="Automated testing", classification="mandatory", category="Quality"),
        JobRequirement(job_id=job.id, name="Python", classification="preferred", category="Backend"),
        JobRequirement(job_id=job.id, name="Communication", classification="preferred", category="Soft skills"),
    ]
    db.add_all(reqs)
    db.commit()
    return {
        "user": user,
        "resume": resume,
        "job": job,
        "requirements": reqs,
    }


def build_semantic_result(reqs) -> SemanticAnalysisAI:
    by_name = {r.name: r for r in reqs}

    def skill(name, classification, evidence, explanation, confidence="high"):
        return SemanticSkillAI(
            requirement_id=str(by_name[name].id),
            skill_name=name,
            category=by_name[name].category,
            requirement_classification=by_name[name].classification,
            classification=classification,
            resume_evidence=evidence,
            job_evidence=by_name[name].details or f"{name} is required.",
            explanation=explanation,
            confidence=confidence,
            suggested_action="Build a small project demonstrating this requirement."
            if classification != "direct_match"
            else "Highlight this evidence in the resume.",
        )

    return SemanticAnalysisAI(
        semantic_similarity_score=80,
        semantic_similarity_explanation="Strong frontend overlap with one clear framework gap.",
        overall_assessment="The documents overlap on React and TypeScript.",
        key_strengths=["Production React experience", "TypeScript experience"],
        critical_gaps=["Automated testing", "Next.js specifics"],
        skills=[
            skill("React", "direct_match", "Built production React applications.", "React is explicitly demonstrated."),
            skill("TypeScript", "direct_match", "Built production TypeScript applications.", "TypeScript is explicitly demonstrated."),
            skill(
                "Next.js",
                "related_evidence",
                "Used Next.js for marketing pages.",
                "The resume mentions Next.js experience, but the depth is not described, so this is related rather than a strong direct match.",
                "medium",
            ),
            skill(
                "Automated testing",
                "not_detected",
                "",
                "Testing tools are mentioned, but automated testing practice is not clearly described.",
                "medium",
            ),
            skill("Python", "direct_match", "Python used for internal automation scripts.", "Python is demonstrated."),
            skill(
                "Communication",
                "needs_review",
                "",
                "Communication is likely implied by collaboration but not explicitly evidenced.",
                "low",
            ),
        ],
    )


@pytest.fixture()
def analysis_context(client, auth, seeded, mock_gemini):
    mock_gemini.return_value = build_semantic_result(seeded["requirements"])
    response = client.post(
        "/api/analyses",
        headers=auth.headers,
        json={"resume_id": str(seeded["resume"].id), "job_id": str(seeded["job"].id)},
    )
    assert response.status_code == 201, response.text
    return {**seeded, "analysis": response.json()}


def test_analysis_creation_and_transparent_metrics(client, auth, analysis_context):
    analysis = analysis_context["analysis"]
    assert analysis["semantic_similarity_score"] == 80.0
    assert analysis["direct_matches"] == 3
    assert analysis["related_evidence"] == 1
    assert analysis["not_detected"] == 1
    assert analysis["needs_review"] == 1

    metrics = analysis["metrics"]
    assert metrics["skill_coverage"]["value"] == 50.0
    assert metrics["weighted_coverage"]["value"] == 50.0
    assert metrics["mandatory_coverage"]["value"] == 50.0
    assert metrics["preferred_coverage"]["value"] == 50.0
    assert metrics["semantic_evidence_coverage"]["direct_match_count"] == 3
    assert metrics["semantic_evidence_coverage"]["related_evidence_count"] == 1
    assert metrics["overall_estimate"] == 59.0
    assert "not a hiring prediction" in metrics["overall_explanation"].lower()
    assert "not candidate-quality" in metrics["disclaimer"].lower()

    classifications = {s["skill_name"]: s["classification"] for s in analysis["skills"]}
    assert classifications["Next.js"] == "related_evidence"
    assert classifications["Automated testing"] == "not_detected"

    listed = client.get("/api/analyses", headers=auth.headers)
    assert listed.status_code == 200
    assert listed.json()["total"] == 1

    dashboard = client.get("/api/analyses/dashboard", headers=auth.headers)
    assert dashboard.status_code == 200
    data = dashboard.json()
    assert data["total_resumes"] == 1
    assert data["total_jobs"] == 1
    assert data["total_analyses"] == 1
    assert data["latest_analysis"]["id"] == analysis["id"]
    assert len(data["trend"]) == 1
    assert sum(item["count"] for item in data["category_distribution"]) == 6


def test_revision_and_immutability(client, auth, analysis_context, db, mock_gemini):
    original = analysis_context["analysis"]
    mock_gemini.return_value = build_semantic_result(analysis_context["requirements"])

    revised = client.post(
        "/api/analyses",
        headers=auth.headers,
        json={
            "resume_id": str(analysis_context["resume"].id),
            "job_id": str(analysis_context["job"].id),
            "revision_of_id": original["id"],
        },
    )
    assert revised.status_code == 201, revised.text
    assert revised.json()["version"] == 2
    assert revised.json()["revision_of_id"] == original["id"]

    original_after = client.get(f"/api/analyses/{original['id']}", headers=auth.headers)
    assert original_after.json()["version"] == 1
    assert original_after.json()["metrics"]["overall_estimate"] == 59.0

    # Editing job requirements later must not alter the stored analysis snapshot.
    client.put(
        f"/api/jobs/{analysis_context['job'].id}/skills",
        headers=auth.headers,
        json={"requirements": [{"name": "React", "classification": "mandatory"}]},
    )
    snapshot = client.get(f"/api/analyses/{original['id']}", headers=auth.headers)
    assert len(snapshot.json()["skills"]) == 6
    assert snapshot.json()["metrics"]["overall_estimate"] == 59.0

    comparison = client.get(
        f"/api/analyses/compare/{original['id']}/{revised.json()['id']}", headers=auth.headers
    )
    assert comparison.status_code == 200
    assert comparison.json()["deltas"]["overall_estimate"] == 0.0


def test_analysis_requires_requirements(client, auth, db, mock_gemini):
    user = get_user(db, auth)
    resume = Resume(
        user_id=user.id,
        original_filename="r.pdf",
        stored_filename="r.pdf",
        file_type="pdf",
        file_size=10,
        extracted_text=RESUME_TEXT,
        is_selected=True,
    )
    job = Job(user_id=user.id, title="Empty job", company=None, description=JOB_TEXT)
    db.add_all([resume, job])
    db.commit()

    response = client.post(
        "/api/analyses",
        headers=auth.headers,
        json={"resume_id": str(resume.id), "job_id": str(job.id)},
    )
    assert response.status_code == 400
    assert "no mandatory or preferred requirements" in response.json()["detail"].lower()


def test_analysis_returns_clear_error_when_gemini_unavailable(client, auth, seeded):
    response = client.post(
        "/api/analyses",
        headers=auth.headers,
        json={"resume_id": str(seeded["resume"].id), "job_id": str(seeded["job"].id)},
    )
    assert response.status_code == 503
    assert "unavailable" in response.json()["detail"].lower() or "not configured" in response.json()["detail"].lower()


def test_analysis_cross_user_access(client, auth, auth2, analysis_context):
    analysis_id = analysis_context["analysis"]["id"]
    assert client.get(f"/api/analyses/{analysis_id}", headers=auth2.headers).status_code == 404
    assert client.delete(f"/api/analyses/{analysis_id}", headers=auth2.headers).status_code == 404
    assert client.get("/api/analyses", headers=auth2.headers).json()["total"] == 0


def test_compute_metrics_handles_zero_denominators():
    result = SemanticAnalysisAI(
        semantic_similarity_score=50,
        semantic_similarity_explanation="No requirements.",
        overall_assessment="Nothing to compare.",
        key_strengths=[],
        critical_gaps=[],
        skills=[],
    )
    metrics = compute_metrics(result)
    assert metrics.skill_coverage.value is None
    assert metrics.weighted_coverage.value is None
    assert metrics.mandatory_coverage.value is None
    assert metrics.preferred_coverage.value is None
    assert metrics.overall_estimate is None
    assert "unavailable" in metrics.skill_coverage.explanation.lower()


def test_delete_analysis(client, auth, analysis_context):
    analysis_id = analysis_context["analysis"]["id"]
    assert client.delete(f"/api/analyses/{analysis_id}", headers=auth.headers).status_code == 204
    assert client.get(f"/api/analyses/{analysis_id}", headers=auth.headers).status_code == 404
