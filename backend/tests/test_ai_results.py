import pytest

from app.schemas.ai import (
    ExplanationsAI,
    GapExplanationAI,
    LearningResourceAI,
    RecommendationAI,
    RecommendationsAI,
    ResumeSuggestionAI,
    ResumeImprovementsAI,
    ResumeSectionAI,
    SectionAnalysisAI,
)
from tests.factories import build_semantic_result, seed_entities


@pytest.fixture()
def seeded(db, auth):
    return seed_entities(db, auth)


@pytest.fixture()
def context(client, auth, seeded, mock_gemini):
    mock_gemini.return_value = build_semantic_result(seeded["requirements"])
    response = client.post(
        "/api/analyses",
        headers=auth.headers,
        json={"resume_id": str(seeded["resume"].id), "job_id": str(seeded["job"].id)},
    )
    assert response.status_code == 201, response.text
    return {**seeded, "analysis": response.json()}


def test_ai_status_never_exposes_credentials(client, auth):
    response = client.get("/api/ai/status")
    assert response.status_code == 200
    body = response.json()
    assert body["configured"] is False
    assert "secret" not in response.text.lower()
    assert "bearer" not in response.text.lower()
    assert body["model"]


def test_explanations_and_result_ownership(client, auth, auth2, context, mock_gemini):
    mock_gemini.return_value = ExplanationsAI(
        items=[
            GapExplanationAI(
                skill_name="Automated testing",
                why_it_matters="The role requires automated testing experience.",
                current_resume_evidence="The resume mentions Vitest but not automated test practice.",
                missing_evidence="A description of test suites, coverage, or CI integration.",
                related_evidence_exists=True,
                related_evidence_notes="Vitest is mentioned in the skills list.",
                learning_direction="Start with unit testing fundamentals, then integrate tests into a project.",
                practical_example="Add unit and integration tests to an existing React project and run them in CI.",
            ),
            GapExplanationAI(
                skill_name="Communication",
                why_it_matters="The role prefers strong communication.",
                current_resume_evidence="The resume does not describe collaboration outcomes.",
                missing_evidence="Examples of cross-functional collaboration or documentation.",
                related_evidence_exists=False,
                related_evidence_notes="No explicit communication evidence was detected.",
                learning_direction="Practice writing concise technical documentation and presenting decisions.",
                practical_example="Write an architecture decision record for a project and present it to peers.",
            ),
        ]
    )

    response = client.post(
        "/api/ai/explanations",
        headers=auth.headers,
        json={"analysis_id": context["analysis"]["id"]},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["result_type"] == "explanations"
    assert len(body["payload"]["items"]) == 2

    result_id = body["id"]
    assert client.get(f"/api/ai/results/{result_id}", headers=auth.headers).status_code == 200
    assert client.get(f"/api/ai/results/{result_id}", headers=auth2.headers).status_code == 404
    listed = client.get("/api/ai/results?result_type=explanations", headers=auth.headers)
    assert listed.status_code == 200
    assert listed.json()["total"] == 1


def test_recommendations_sanitize_unverified_urls(client, auth, context, mock_gemini):
    mock_gemini.return_value = RecommendationsAI(
        recommendations=[
            RecommendationAI(
                skill_or_topic="Automated testing",
                priority="high",
                reason="It is a mandatory requirement with no direct evidence.",
                learning_objectives=["Write unit tests", "Integrate tests into CI"],
                prerequisites=["JavaScript fundamentals"],
                resources=[
                    LearningResourceAI(title="Vitest guide", url="https://vitest.dev/guide/"),
                    LearningResourceAI(title="Unknown paid course", url="https://unverified.example/course"),
                ],
                practice_exercises=["Test a component with React Testing Library."],
                practical_projects=["Add a tested feature to an existing React app."],
                estimated_effort="2-3 weeks",
                expected_outcomes=["A tested project that demonstrates automated testing practice."],
            )
        ]
    )
    response = client.post(
        "/api/ai/recommendations",
        headers=auth.headers,
        json={"analysis_id": context["analysis"]["id"]},
    )
    assert response.status_code == 200, response.text
    payload = response.json()["payload"]["recommendations"][0]
    assert payload["priority"] == "high"
    assert payload["resources"][0]["url"] == "https://vitest.dev/guide/"
    assert payload["resources"][1]["url"] is None
    assert payload["resources"][1]["search_query"]


def test_resume_improvements_review_flow(client, auth, context, mock_gemini):
    mock_gemini.return_value = ResumeImprovementsAI(
        suggestions=[
            ResumeSuggestionAI(
                section="Experience",
                original_text="Built production React and TypeScript applications for four years.",
                suggested_wording="Built four years of production React and TypeScript applications.",
                reason="Leads with the duration and keeps the same facts.",
                evidence="Built production React and TypeScript applications for four years.",
                category="clarity",
            )
        ]
    )
    response = client.post(
        "/api/ai/resume-improvements",
        headers=auth.headers,
        json={
            "resume_id": str(context["resume"].id),
            "analysis_id": context["analysis"]["id"],
        },
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["payload"]["suggestions"][0]["item_key"] == "s1"
    result_id = body["id"]

    accepted = client.put(
        f"/api/ai/results/{result_id}/suggestions/s1/review",
        headers=auth.headers,
        json={"status": "accepted"},
    )
    assert accepted.status_code == 200, accepted.text
    assert accepted.json()["reviews"][0]["status"] == "accepted"

    edited = client.put(
        f"/api/ai/results/{result_id}/suggestions/s1/review",
        headers=auth.headers,
        json={"status": "edited", "edited_text": "Built 4 years of production React and TypeScript apps."},
    )
    assert edited.status_code == 200
    assert edited.json()["reviews"][0]["status"] == "edited"
    assert edited.json()["reviews"][0]["edited_text"].startswith("Built 4 years")

    # The stored original suggestion must remain unchanged.
    assert edited.json()["payload"]["suggestions"][0]["suggested_wording"].startswith("Built four years")

    missing_text = client.put(
        f"/api/ai/results/{result_id}/suggestions/s1/review",
        headers=auth.headers,
        json={"status": "edited", "edited_text": ""},
    )
    assert missing_text.status_code == 400

    unknown = client.put(
        f"/api/ai/results/{result_id}/suggestions/nope/review",
        headers=auth.headers,
        json={"status": "accepted"},
    )
    assert unknown.status_code == 404


def test_ungrounded_resume_suggestions_are_rejected(client, auth, context, mock_gemini):
    mock_gemini.return_value = ResumeImprovementsAI(
        suggestions=[
            ResumeSuggestionAI(
                section="Experience",
                original_text="Led a team of 40 engineers at Google.",
                suggested_wording="Led a large engineering organization.",
                reason="Fabricated.",
                evidence="None.",
                category="impact",
            )
        ]
    )
    response = client.post(
        "/api/ai/resume-improvements",
        headers=auth.headers,
        json={"resume_id": str(context["resume"].id)},
    )
    assert response.status_code == 502
    assert "grounded" in response.json()["detail"].lower()


def test_section_analysis(client, auth, context, mock_gemini):
    mock_gemini.return_value = SectionAnalysisAI(
        sections=[
            ResumeSectionAI(
                section_name="Experience",
                observations=["Experience is described in one sentence."],
                strengths=["Relevant technologies are named."],
                missing_information=["Scope, ownership, and outcomes."],
                clarity_improvements=["Split into achievement-focused bullets."],
                recommendations=["Add what was built, for whom, and the measurable result."],
            )
        ]
    )
    response = client.post(
        "/api/ai/resume-section-analysis",
        headers=auth.headers,
        json={"resume_id": str(context["resume"].id)},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["result_type"] == "section_analysis"
    assert body["payload"]["sections"][0]["section_name"] == "Experience"


def test_transient_semantic_analysis_does_not_persist(client, auth, seeded, mock_gemini):
    mock_gemini.return_value = build_semantic_result(seeded["requirements"])
    response = client.post(
        "/api/ai/semantic-analysis",
        headers=auth.headers,
        json={"resume_id": str(seeded["resume"].id), "job_id": str(seeded["job"].id)},
    )
    assert response.status_code == 200, response.text
    assert len(response.json()["skills"]) == 6
    assert client.get("/api/analyses", headers=auth.headers).json()["total"] == 0
