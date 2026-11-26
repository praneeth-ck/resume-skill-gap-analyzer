"""Comparison, coverage, weighted scoring and TF-IDF similarity tests."""

from app.services.scoring_service import (
    analyze_skill_text,
    compare_skill_sets,
    compute_metrics,
)
from app.services.similarity_service import calculate_text_similarity


def test_compare_skill_sets():
    result = compare_skill_sets(
        ["Python", "React", "Git"], ["Python", "Docker", "PostgreSQL"]
    )
    assert result["matching"] == ["Python"]
    assert set(result["missing"]) == {"Docker", "PostgreSQL"}
    assert set(result["additional"]) == {"React", "Git"}


def test_skill_coverage():
    metrics = compute_metrics(
        matching=["Python", "Docker"],
        missing=["PostgreSQL"],
        additional=["Git"],
        mandatory=["Python", "PostgreSQL"],
        preferred=["Docker"],
        similarity=40.0,
    )
    assert metrics["skill_coverage"] == round(2 / 3 * 100, 2)
    assert metrics["mandatory_coverage"] == 50.0
    assert metrics["preferred_coverage"] == 100.0


def test_weighted_coverage_prioritizes_mandatory():
    metrics = compute_metrics(
        matching=["Python"], missing=["Docker"], additional=[],
        mandatory=["Python", "Docker"], preferred=[], similarity=10.0,
    )
    assert metrics["weighted_coverage"] == 50.0
    assert metrics["overall_score"] == round(0.7 * 50 + 0.3 * 10, 2)


def test_no_job_skills_returns_zero_with_explanation():
    metrics = compute_metrics([], [], ["Python"], [], [], 0.0)
    assert metrics["skill_coverage"] == 0
    assert metrics["weighted_coverage"] == 0
    assert any("No job skills" in note for note in metrics["notes"])


def test_tfidf_similarity_bounds():
    assert calculate_text_similarity("python developer", "python developer") > 90
    assert calculate_text_similarity("python developer", "quantum accounting treaty") < 20
    assert calculate_text_similarity("", "python") == 0
    assert calculate_text_similarity("the and of", "the and of") == 0


def test_full_analysis_result_contains_all_groups():
    result = analyze_skill_text(
        resume_skill_names=["Python", "Git"],
        job_skill_names=["Python", "PostgreSQL", "Docker"],
        mandatory=["Python", "PostgreSQL"],
        preferred=["Docker"],
        resume_text="Python developer using Git for version control",
        job_description="Python developer needed with PostgreSQL and Docker experience",
    )
    assert result["matching"] == ["Python"]
    assert {item["name"] for item in result["missing_skills"]} == {"PostgreSQL", "Docker"}
    assert result["skill_coverage"] > 0
    assert result["text_similarity"] >= 0
    assert 0 <= result["overall_score"] <= 100
