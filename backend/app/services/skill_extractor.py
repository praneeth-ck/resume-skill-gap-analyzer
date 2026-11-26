"""High-level skill extraction used by resumes, jobs and analyses."""

from functools import lru_cache

from app.nlp.matcher import SkillMatcher, canonicalize
from app.nlp.skill_dictionary import category_for


@lru_cache(maxsize=1)
def get_matcher() -> SkillMatcher:
    return SkillMatcher()


def extract_skills(text: str) -> list[dict[str, str]]:
    """Extract canonical skills with categories from free text."""
    return get_matcher().match(text or "")


def skill_names(skills: list[dict[str, str]]) -> list[str]:
    return [skill["name"] for skill in skills]


def normalize_skill_names(values: list[str]) -> list[dict[str, str]]:
    """Resolve a user-reviewed list of names to canonical skill records."""
    result: dict[str, dict[str, str]] = {}
    for value in values or []:
        canonical = canonicalize(str(value))
        if canonical:
            result.setdefault(
                canonical.casefold(),
                {"name": canonical, "category": category_for(canonical)},
            )
    return list(result.values())
