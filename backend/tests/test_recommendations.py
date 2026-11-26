"""Learning recommendation engine tests."""

from app.services.recommendation_service import HONESTY_MESSAGE, generate_recommendations


def test_python_recommendation_content():
    recs = generate_recommendations([{"name": "Python", "category": "Programming"}])
    assert recs[0]["skill"] == "Python"
    assert recs[0]["category"] == "Programming"
    assert any("functions" in topic.lower() for topic in recs[0]["topics"])
    assert recs[0]["project"]
    assert recs[0]["resources"]


def test_mandatory_skills_get_high_priority():
    recs = generate_recommendations(
        [{"name": "Docker", "category": "DevOps & Cloud"}, {"name": "Git", "category": "DevOps & Cloud"}],
        mandatory_skills=["Docker"],
    )
    by_skill = {rec["skill"]: rec for rec in recs}
    assert by_skill["Docker"]["priority"] == "High"
    assert by_skill["Git"]["priority"] == "Medium"


def test_honesty_message_present():
    recs = generate_recommendations(["React"])
    assert recs[0]["reminder"] == HONESTY_MESSAGE
    assert "Only add a skill" in HONESTY_MESSAGE


def test_generic_fallback_for_unknown_skill():
    recs = generate_recommendations(["Quantum Computing"])
    assert recs[0]["topics"]
    assert recs[0]["project"]
