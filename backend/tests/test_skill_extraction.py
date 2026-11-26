"""Skill extraction, aliases, normalization and token-boundary tests."""

from app.nlp.matcher import canonicalize
from app.services.skill_extractor import extract_skills, normalize_skill_names


def names(text: str) -> set[str]:
    return {skill["name"] for skill in extract_skills(text)}


def test_extracts_multiword_and_categorized_skills():
    skills = extract_skills("Built REST API services with FastAPI and PostgreSQL")
    result = {skill["name"]: skill["category"] for skill in skills}
    assert result["REST API"] == "Backend"
    assert result["FastAPI"] == "Backend"
    assert result["PostgreSQL"] == "Database"


def test_aliases_normalize_to_canonical_names():
    text = "JS, ReactJS, Postgre SQL, Node, ML, NLP, SKLearn and Docker"
    assert names(text) == {
        "JavaScript", "React", "PostgreSQL", "Node.js", "Machine Learning",
        "Natural Language Processing", "Scikit-learn", "Docker",
    }


def test_case_insensitive_and_deduplicated():
    assert names("python Python PYTHON, react and ReactJS") == {"Python", "React"}


def test_no_incorrect_substring_matches():
    assert "JavaScript" not in names("Experienced Java developer")
    assert "C++" not in names("C developer")
    assert "Python" not in names("Pythonista developers discuss algorithms")


def test_longer_match_wins_for_overlapping_skills():
    result = names("Worked with C++ and C# on Linux")
    assert {"C++", "C#", "Linux"} <= result


def test_canonicalize_unknown_returns_none():
    assert canonicalize("Alchemy") is None


def test_normalize_reviewed_skill_names():
    result = normalize_skill_names(["js", "ReactJS", "js", "unknown"])
    assert {item["name"] for item in result} == {"JavaScript", "React"}
