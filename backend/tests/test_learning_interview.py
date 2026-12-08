import pytest

from app.schemas.ai import (
    InterviewEvaluationAI,
    InterviewEvaluationsAI,
    InterviewGenerationAI,
    InterviewQuestionAI,
    LearningResourceAI,
)
from app.schemas.learning import RoadmapAI, RoadmapAIPhase, RoadmapAITopic
from tests.factories import build_semantic_result, seed_entities


@pytest.fixture()
def context(client, auth, db, mock_gemini):
    seeded = seed_entities(db, auth)
    mock_gemini.return_value = build_semantic_result(seeded["requirements"])
    response = client.post(
        "/api/analyses",
        headers=auth.headers,
        json={"resume_id": str(seeded["resume"].id), "job_id": str(seeded["job"].id)},
    )
    assert response.status_code == 201, response.text
    return {**seeded, "analysis": response.json()}


def _roadmap_ai() -> RoadmapAI:
    phase_names = [
        "Foundation",
        "Core concepts",
        "Intermediate skills",
        "Practical implementation",
        "Advanced applications",
        "Portfolio and review",
    ]
    phases = []
    for index, name in enumerate(phase_names, start=1):
        phases.append(
            RoadmapAIPhase(
                phase_title=f"Phase {index}: {name}",
                description=f"Build {name.lower()} knowledge.",
                learning_objectives=[f"Understand {name.lower()} fundamentals"],
                exercises=[f"Complete a {name.lower()} exercise"],
                practical_projects=[f"Build a small {name.lower()} project"],
                resources=[
                    LearningResourceAI(
                        title="MDN Web Docs",
                        url="https://developer.mozilla.org/en-US/",
                    )
                ],
                estimated_duration="1-2 weeks",
                completion_criteria=f"Complete the {name.lower()} exercise and project.",
                topics=[
                    RoadmapAITopic(
                        title=f"{name} topic",
                        description=f"Study {name.lower()}.",
                        learning_objective=f"Apply {name.lower()} in practice.",
                        resources=[
                            LearningResourceAI(
                                title="MDN Web Docs",
                                url="https://developer.mozilla.org/en-US/",
                            )
                        ],
                        estimated_duration="3 days",
                    )
                ],
            )
        )
    return RoadmapAI(
        title="Frontend gap-closing roadmap",
        description="A practical roadmap for the missing frontend requirements.",
        phases=phases,
    )


def test_roadmap_generation_and_progress_does_not_change_skills(
    client, auth, context, mock_gemini
):
    mock_gemini.return_value = _roadmap_ai()
    response = client.post(
        "/api/learning/roadmap/generate",
        headers=auth.headers,
        json={"analysis_id": context["analysis"]["id"]},
    )
    assert response.status_code == 200, response.text
    roadmap = response.json()
    assert len(roadmap["phases"]) == 6
    assert roadmap["total_topics"] == 6
    assert roadmap["completed_topics"] == 0
    assert "study activity only" in roadmap["disclaimer"].lower()

    topic = roadmap["phases"][0]["topics"][0]
    completed = client.put(
        f"/api/learning/roadmap/{roadmap['id']}/progress",
        headers=auth.headers,
        json={"topic_id": topic["id"], "completed": True},
    )
    assert completed.status_code == 200, completed.text
    assert completed.json()["completed_topics"] == 1
    assert completed.json()["progress_percent"] == pytest.approx(16.7, abs=0.1)

    progress = client.get(
        f"/api/learning/roadmap/{roadmap['id']}/progress", headers=auth.headers
    )
    assert progress.status_code == 200
    assert progress.json()["completed_topics"] == 1

    reopened = client.put(
        f"/api/learning/roadmap/{roadmap['id']}/progress",
        headers=auth.headers,
        json={"topic_id": topic["id"], "completed": False},
    )
    assert reopened.status_code == 200
    assert reopened.json()["completed_topics"] == 0

    current = client.get("/api/learning/roadmap", headers=auth.headers)
    assert current.status_code == 200
    assert current.json()["id"] == roadmap["id"]
    listed = client.get("/api/learning/roadmaps", headers=auth.headers)
    assert listed.json()["total"] == 1

    analysis = client.get(f"/api/analyses/{context['analysis']['id']}", headers=auth.headers)
    classifications = {s["skill_name"]: s["classification"] for s in analysis.json()["skills"]}
    assert classifications["Automated testing"] == "not_detected"
    assert classifications["Communication"] == "needs_review"


def test_roadmap_ownership(client, auth, auth2, context, mock_gemini):
    mock_gemini.return_value = _roadmap_ai()
    response = client.post(
        "/api/learning/roadmap/generate",
        headers=auth.headers,
        json={"analysis_id": context["analysis"]["id"]},
    )
    roadmap_id = response.json()["id"]
    topic_id = response.json()["phases"][0]["topics"][0]["id"]
    assert client.get(f"/api/learning/roadmap/{roadmap_id}", headers=auth2.headers).status_code == 404
    assert (
        client.get(f"/api/learning/roadmap/{roadmap_id}/progress", headers=auth2.headers).status_code
        == 404
    )
    assert (
        client.put(
            f"/api/learning/roadmap/{roadmap_id}/progress",
            headers=auth2.headers,
            json={"topic_id": topic_id, "completed": True},
        ).status_code
        == 404
    )
    assert client.get("/api/learning/roadmaps", headers=auth2.headers).json()["total"] == 0


def test_interview_generation_and_evaluation(client, auth, context, mock_gemini):
    mock_gemini.return_value = InterviewGenerationAI(
        title="Frontend practice interview",
        questions=[
            InterviewQuestionAI(
                category="technical",
                question="How would you structure automated tests for a React app?",
                rationale="Automated testing is a gap requirement.",
            ),
            InterviewQuestionAI(
                category="behavioral",
                question="Describe a time you communicated a technical trade-off.",
                rationale="Communication is a preferred requirement.",
            ),
            InterviewQuestionAI(
                category="project",
                question="Walk us through a production React feature you built.",
                rationale="React is a direct match.",
            ),
        ],
    )
    generated = client.post(
        "/api/interview/generate",
        headers=auth.headers,
        json={"analysis_id": context["analysis"]["id"], "question_count": 3},
    )
    assert generated.status_code == 200, generated.text
    session = generated.json()
    assert len(session["questions"]) == 3
    assert "not predictions" in session["disclaimer"].lower()
    questions = session["questions"]

    mock_gemini.return_value = InterviewEvaluationsAI(
        evaluations=[
            InterviewEvaluationAI(
                question_id=questions[0]["id"],
                strengths=["Mentions unit and integration testing."],
                improvements=["Explain CI integration."],
                technical_accuracy="Accurate description of the testing pyramid.",
                missing_points=["Test data management."],
                suggested_structure=["Context", "Approach", "Trade-offs", "Outcome"],
                follow_up_topics=["React Testing Library", "CI pipelines"],
            ),
            InterviewEvaluationAI(
                question_id=questions[1]["id"],
                strengths=["Clear situation and outcome."],
                improvements=["Quantify the impact."],
                technical_accuracy="No technical inaccuracies observed.",
                missing_points=["Stakeholder feedback."],
                suggested_structure=["Situation", "Action", "Result"],
                follow_up_topics=["Technical writing"],
            ),
        ]
    )
    evaluated = client.post(
        f"/api/interview/{session['id']}/evaluate",
        headers=auth.headers,
        json={
            "answers": [
                {"question_id": questions[0]["id"], "answer_text": "I would use unit and integration tests."},
                {"question_id": questions[1]["id"], "answer_text": "I explained a trade-off in a design review."},
            ]
        },
    )
    assert evaluated.status_code == 200, evaluated.text
    body = evaluated.json()["session"]
    assert len(body["answers"]) == 2
    assert body["answered_count"] == 2
    assert body["answers"][0]["follow_up_topics"]

    history = client.get("/api/interview/history", headers=auth.headers)
    assert history.status_code == 200
    assert history.json()["total"] == 1
    assert history.json()["items"][0]["answered_count"] == 2

    fetched = client.get(f"/api/interview/sessions/{session['id']}", headers=auth.headers)
    assert fetched.status_code == 200


def test_interview_ownership(client, auth, auth2, context, mock_gemini):
    mock_gemini.return_value = InterviewGenerationAI(
        title="Owned session",
        questions=[
            InterviewQuestionAI(category="technical", question="Q1?", rationale="R1"),
        ],
    )
    generated = client.post(
        "/api/interview/generate",
        headers=auth.headers,
        json={"analysis_id": context["analysis"]["id"], "question_count": 3},
    )
    session_id = generated.json()["id"]
    assert client.get(f"/api/interview/sessions/{session_id}", headers=auth2.headers).status_code == 404
    assert client.get("/api/interview/history", headers=auth2.headers).json()["total"] == 0
