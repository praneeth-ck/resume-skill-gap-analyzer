"""AI endpoints: semantic review, explanations, improvements, roadmap and interviews."""

import pytest

from app.config import settings
from app.services import gemini_service
from tests.conftest import auth_headers, sample_pdf

JOB_DESCRIPTION = (
    "Senior Python developer. Mandatory: Python and PostgreSQL. Preferred: Docker. "
    "You will build REST APIs and write tests."
)
RESUME_TEXT = "Python developer. I build REST API services with FastAPI and Git. Skilled in Python."

FAKE_RESPONSES = {
    "SemanticAnalysisResult": {
        "requirements": [
            {
                "skill": "Python",
                "category": "Programming",
                "requirement_type": "mandatory",
                "classification": "Direct Match",
                "matching_evidence": ["Skilled in Python"],
                "explanation": "Explicit evidence of Python work.",
                "evidence_strength": "strong",
                "suggested_clarification": "",
            },
            {
                "skill": "PostgreSQL",
                "category": "Database",
                "requirement_type": "mandatory",
                "classification": "Related Evidence",
                "matching_evidence": ["I build REST API services"],
                "explanation": "Related backend work exists, but PostgreSQL itself is not established.",
                "evidence_strength": "weak",
                "suggested_clarification": "Describe any database you have actually used.",
            },
        ],
        "summary": "Python is directly evidenced; database experience needs clarification.",
        "source": "gemini",
    },
    "ExplanationResult": {
        "summary": "Strong Python evidence; database evidence is indirect.",
        "strengths": ["Python", "REST APIs"],
        "improvement_areas": ["PostgreSQL"],
        "mandatory_explanations": [
            {
                "skill": "PostgreSQL",
                "requirement_type": "mandatory",
                "why_required": "The job lists PostgreSQL as mandatory.",
                "related_experience": "You describe REST API work.",
                "missing_evidence": "No PostgreSQL-specific evidence was found in the text.",
                "resume_section": "Work experience or projects",
                "learning_need": "Practice SQL and schema design if not yet learned.",
            }
        ],
        "preferred_explanations": [],
        "source": "gemini",
    },
    "AIRecommendationResult": {
        "recommendations": [
            {
                "skill": "PostgreSQL",
                "why_it_matters": "Mandatory for this role.",
                "beginner_topics": ["SQL basics"],
                "intermediate_topics": ["Joins and aggregates"],
                "advanced_topics": ["Indexes"],
                "exercises": ["Write five queries against sample data."],
                "portfolio_projects": ["Design a small normalized schema."],
                "estimated_duration": "2-4 weeks",
                "resources": [
                    {
                        "title": "PostgreSQL tutorial",
                        "search_term": "PostgreSQL tutorial",
                        "url": "https://www.postgresql.org/docs/current/tutorial.html",
                    },
                    {"title": "Untrusted blog", "search_term": "PostgreSQL joins", "url": "https://fake.example/x"},
                ],
                "milestones": ["Explain a schema you designed."],
            },
            {
                "skill": "Docker",
                "why_it_matters": "Preferred for this role.",
                "beginner_topics": ["Containers"],
                "intermediate_topics": ["Dockerfiles"],
                "advanced_topics": [],
                "exercises": ["Containerize a small app."],
                "portfolio_projects": [],
                "estimated_duration": "1-2 weeks",
                "resources": [],
                "milestones": ["Build an image."],
            },
        ],
        "priority_order": ["PostgreSQL", "Docker"],
        "source": "gemini",
    },
    "ImprovementResult": {
        "suggestions": [
            {
                "section": "Work experience",
                "existing_reference": "I build REST API services",
                "issue": "The statement is vague.",
                "explanation": "It does not name the tools already mentioned elsewhere.",
                "suggested_version": "I build REST API services with FastAPI.",
                "reason": "Uses only details present in the original text.",
            }
        ],
        "source": "gemini",
    },
    "SectionAnalysisResult": {
        "sections": [
            {
                "section": "Professional summary",
                "present": True,
                "observations": "A summary is present.",
                "missing_or_unclear": "Could name the target role.",
                "suggestions": "Clarify the role in one sentence.",
                "strengths": "Concise.",
            }
        ],
        "actionable_recommendations": ["Clarify the target role."],
        "strengths": ["Clear Python focus"],
        "source": "gemini",
    },
    "GeneratedQuestions": {
        "questions": [
            {
                "question": "How would you use Python to build an API?",
                "category": "Technical",
                "difficulty": "medium",
                "relevance": "Python is required for this role.",
                "concepts": ["Python", "REST"],
                "sample_answer": "Describe the context, your actions and an outcome you can verify.",
                "related_skills": ["Python"],
                "follow_up": "How did you test the API?",
            }
        ],
        "source": "gemini",
    },
    "AnswerEvaluation": {
        "technical_correctness": "Mostly accurate.",
        "conceptual_understanding": "Explains the main idea.",
        "completeness": "Could add testing details.",
        "clarity": "Clear structure.",
        "missing_concepts": ["REST testing"],
        "improvement_suggestions": ["Add one concrete example."],
        "suggested_answer": "Describe context, actions and a verifiable outcome.",
        "follow_up_question": "How would you test that endpoint?",
        "answer_quality_score": 72,
        "source": "gemini",
    },
}


@pytest.fixture
def fake_gemini(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-key-not-real")
    monkeypatch.setattr(settings, "GEMINI_ENABLED", True)

    def fake(prompt, schema, *, scope="shared", system_instruction="", cache=True):
        return schema.model_validate(FAKE_RESPONSES[schema.__name__])

    monkeypatch.setattr(gemini_service, "generate_structured", fake)
    return fake


def setup_workspace(client, email="ai@example.com"):
    headers = auth_headers(client, email)
    upload = client.post(
        "/api/resumes/upload",
        headers=headers,
        files={"file": ("resume.pdf", sample_pdf(RESUME_TEXT), "application/pdf")},
    )
    assert upload.status_code == 201, upload.text
    resume_id = upload.json()["id"]
    job = client.post(
        "/api/jobs", headers=headers, json={"title": "Backend Engineer", "description": JOB_DESCRIPTION}
    )
    assert job.status_code == 201, job.text
    job_id = job.json()["id"]
    review = client.put(
        f"/api/jobs/{job_id}/skills",
        headers=headers,
        json={
            "extracted_skills": ["Python", "PostgreSQL", "Docker"],
            "mandatory_skills": ["Python", "PostgreSQL"],
            "preferred_skills": ["Docker"],
        },
    )
    assert review.status_code == 200, review.text
    analysis = client.post(
        "/api/analyses", headers=headers, json={"resume_id": resume_id, "job_id": job_id}
    )
    assert analysis.status_code == 201, analysis.text
    return headers, resume_id, job_id, analysis.json()["id"], analysis.json()["overall_score"]


def test_ai_status_reports_disabled_without_key(client):
    response = client.get("/api/ai/status")
    assert response.status_code == 200
    assert response.json()["available"] is False
    assert "GEMINI_API_KEY" in response.json()["message"]


def test_semantic_fallback_preserves_text_detection(client):
    headers, resume_id, job_id, analysis_id, _ = setup_workspace(client)
    response = client.post(
        "/api/ai/semantic-analysis",
        headers=headers,
        json={"resume_id": resume_id, "job_id": job_id, "analysis_id": analysis_id},
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["kind"] == "semantic"
    assert body["content"]["source"] == "fallback"
    classifications = {item["skill"]: item["classification"] for item in body["content"]["requirements"]}
    assert classifications["Python"] == "Direct Match"
    assert classifications["PostgreSQL"] == "Not Detected"
    assert "not a judgement" in body["content"]["summary"]


def test_semantic_gemini_results_and_suggestion_review(client, fake_gemini):
    headers, resume_id, job_id, analysis_id, _ = setup_workspace(client)
    response = client.post(
        "/api/ai/semantic-analysis",
        headers=headers,
        json={"resume_id": resume_id, "job_id": job_id, "analysis_id": analysis_id},
    )
    assert response.status_code == 201, response.text
    content = response.json()["content"]
    assert content["source"] == "gemini"
    postgres = next(item for item in content["requirements"] if item["skill"] == "PostgreSQL")
    assert postgres["classification"] == "Related Evidence"
    assert "not established" in postgres["explanation"]
    docker = next(item for item in content["requirements"] if item["skill"] == "Docker")
    assert docker["classification"] == "Needs Review"  # missing from AI response, never invented

    result_id = response.json()["id"]
    review = client.put(
        f"/api/ai/results/{result_id}/suggestions/PostgreSQL/review",
        headers=headers,
        json={"status": "edited", "edited_value": "I used MySQL on a previous project."},
    )
    assert review.status_code == 200, review.text
    assert review.json()["status"] == "edited"
    stored = client.get(f"/api/ai/results/{result_id}", headers=headers).json()
    assert stored["reviews"][0]["edited_value"] == "I used MySQL on a previous project."


def test_explanations_do_not_change_scores(client, fake_gemini):
    headers, _, _, analysis_id, original_score = setup_workspace(client)
    response = client.post(
        "/api/ai/explanations", headers=headers, json={"analysis_id": analysis_id}
    )
    assert response.status_code == 201, response.text
    assert response.json()["content"]["summary"] == "Strong Python evidence; database evidence is indirect."
    assert response.json()["content"]["mandatory_explanations"][0]["skill"] == "PostgreSQL"
    assert client.get(f"/api/analyses/{analysis_id}", headers=headers).json()["overall_score"] == original_score


def test_resume_improvements_and_section_analysis(client, fake_gemini):
    headers, resume_id, _, _, _ = setup_workspace(client)
    improvements = client.post(
        "/api/ai/resume-improvements", headers=headers, json={"resume_id": resume_id}
    )
    assert improvements.status_code == 201, improvements.text
    content = improvements.json()["content"]
    assert content["suggestions"][0]["section"] == "Work experience"
    assert "FastAPI" in content["suggestions"][0]["suggested_version"]

    sections = client.post(
        "/api/ai/resume-section-analysis", headers=headers, json={"resume_id": resume_id}
    )
    assert sections.status_code == 201, sections.text
    assert sections.json()["content"]["sections"][0]["section"] == "Professional summary"
    assert "not a hiring or employability score" in sections.json()["content"]["notice"]


def test_section_analysis_fallback_has_no_score(client):
    headers, resume_id, _, _, _ = setup_workspace(client)
    response = client.post(
        "/api/ai/resume-section-analysis", headers=headers, json={"resume_id": resume_id}
    )
    assert response.status_code == 201, response.text
    content = response.json()["content"]
    assert content["source"] == "fallback"
    assert len(content["sections"]) == 6
    assert not any("score" in key.casefold() for key in content)
    assert "not a hiring or employability score" in content["notice"]


def test_roadmap_generation_and_progress(client, fake_gemini):
    headers, resume_id, job_id, analysis_id, _ = setup_workspace(client)
    created = client.post(
        "/api/learning/roadmap/generate",
        headers=headers,
        json={
            "resume_id": resume_id,
            "job_id": job_id,
            "analysis_id": analysis_id,
            "weeks": 4,
            "experience_level": "beginner",
        },
    )
    assert created.status_code == 201, created.text
    body = created.json()
    assert body["phases"][0]["phase"] == "PostgreSQL"  # mandatory first
    assert body["priority_skills"][0]["priority"] == "mandatory"
    topics = [topic for phase in body["phases"] for topic in phase["topics"]]
    assert all(not topic["completed"] for topic in topics)
    key = topics[0]["key"]

    updated = client.put(
        f"/api/learning/roadmap/{body['id']}/progress",
        headers=headers,
        json={"topic_key": key, "completed": True},
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["completed"] is True
    progress = client.get(f"/api/learning/roadmap/{body['id']}/progress", headers=headers).json()
    assert progress["completed_count"] == 1
    assert "does not mark the skill as acquired" in progress["notice"]
    revisit = client.get("/api/learning/roadmap", headers=headers).json()
    assert revisit["id"] == body["id"]
    assert any(topic["completed"] for phase in revisit["phases"] for topic in phase["topics"])


def test_interview_generation_evaluation_and_history(client, fake_gemini):
    headers, resume_id, job_id, _, _ = setup_workspace(client)
    generated = client.post(
        "/api/interview/generate",
        headers=headers,
        json={
            "resume_id": resume_id,
            "job_id": job_id,
            "role": "Backend Engineer",
            "experience_level": "beginner",
            "difficulty": "medium",
            "question_count": 3,
        },
    )
    assert generated.status_code == 201, generated.text
    session = generated.json()
    assert len(session["questions"]) == 3
    assert session["questions"][0]["id"] == "q1"
    assert "not predictions" in session["notice"]

    evaluated = client.post(
        f"/api/interview/{session['id']}/evaluate",
        headers=headers,
        json={"question_id": "q1", "answer": "I would use Python and FastAPI to build the API."},
    )
    assert evaluated.status_code == 201, evaluated.text
    body = evaluated.json()
    assert body["evaluation"]["answer_quality_score"] == 72
    assert body["evaluation"]["missing_concepts"] == ["REST testing"]
    assert "not a hiring prediction" in body["notice"]
    history = client.get("/api/interview/history", headers=headers).json()
    assert history["total"] == 1
    assert history["items"][0]["id"] == session["id"]


def test_interview_question_limit_is_enforced(client, fake_gemini):
    headers, resume_id, job_id, _, _ = setup_workspace(client)
    response = client.post(
        "/api/interview/generate",
        headers=headers,
        json={"resume_id": resume_id, "job_id": job_id, "question_count": 500},
    )
    assert response.status_code == 422


def test_gemini_errors_fall_back_gracefully(client, monkeypatch):
    headers, resume_id, job_id, _, _ = setup_workspace(client)
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-key-not-real")
    monkeypatch.setattr(settings, "GEMINI_ENABLED", True)

    def broken(*args, **kwargs):
        raise gemini_service.GeminiRateLimitError("quota")

    monkeypatch.setattr(gemini_service, "generate_structured", broken)
    response = client.post(
        "/api/ai/semantic-analysis", headers=headers, json={"resume_id": resume_id, "job_id": job_id}
    )
    assert response.status_code == 201, response.text
    assert response.json()["content"]["source"] == "fallback"
    assert "busy" in gemini_service.safe_message(gemini_service.GeminiRateLimitError())


def test_auth_and_ownership_on_new_endpoints(client, fake_gemini):
    headers, resume_id, job_id, analysis_id, _ = setup_workspace(client, "owner@example.com")
    other = auth_headers(client, "other@example.com")
    assert client.get("/api/learning/roadmap", headers=other).status_code == 404
    assert client.get("/api/interview/history", headers=other).status_code == 200  # empty, scoped
    assert client.post(
        "/api/ai/explanations", headers=other, json={"analysis_id": analysis_id}
    ).status_code == 404
    assert client.post(
        "/api/ai/semantic-analysis", headers=other, json={"resume_id": resume_id, "job_id": job_id}
    ).status_code == 404
    assert client.post(
        "/api/learning/roadmap/generate",
        headers=other,
        json={"resume_id": resume_id, "job_id": job_id},
    ).status_code == 404
    assert client.get("/api/ai/status").status_code == 200
    assert client.post(
        "/api/ai/explanations", json={"analysis_id": analysis_id}
    ).status_code == 401
