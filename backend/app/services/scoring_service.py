"""Skill comparison and transparent, explainable scoring."""

from app.nlp.skill_dictionary import all_categories, category_for
from app.services.similarity_service import calculate_text_similarity

MANDATORY_WEIGHT = 2
PREFERRED_WEIGHT = 1
OVERALL_WEIGHTED_WEIGHT = 0.7
OVERALL_SIMILARITY_WEIGHT = 0.3


def _key(name: str) -> str:
    return name.strip().casefold()


def _unique(names: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for name in names or []:
        key = _key(name)
        if key and key not in seen:
            seen.add(key)
            result.append(name.strip())
    return result


def compare_skill_sets(
    resume_skill_names: list[str], job_skill_names: list[str]
) -> dict[str, list[str]]:
    """Group skills into matches, gaps (not detected), and extras."""
    resume = {_key(name) for name in resume_skill_names or []}
    job = {_key(name) for name in job_skill_names or []}
    resume_by_key = {_key(name): name.strip() for name in resume_skill_names or [] if name}
    job_by_key = {_key(name): name.strip() for name in job_skill_names or [] if name}
    return {
        "matching": [job_by_key[key] for key in sorted(job & resume)],
        "missing": [job_by_key[key] for key in sorted(job - resume)],
        "additional": [resume_by_key[key] for key in sorted(resume - job)],
    }


def categorize_skills(names: list[str]) -> list[dict[str, str]]:
    unique = _unique(names)
    return [
        {"name": name, "category": category_for(name)}
        for name in sorted(unique, key=lambda value: (category_for(value), value.casefold()))
    ]


def _coverage(matched: set[str], total: set[str]) -> float:
    return round(len(matched & total) / len(total) * 100, 2) if total else 0.0


def compute_metrics(
    matching: list[str],
    missing: list[str],
    additional: list[str],
    mandatory: list[str],
    preferred: list[str],
    similarity: float,
    job_skills: list[str] | None = None,
) -> dict:
    """Compute all four displayed metrics plus category breakdown and notes."""
    matched_keys = {_key(name) for name in matching}
    mandatory_keys = {_key(name) for name in mandatory}
    preferred_keys = {_key(name) for name in preferred}
    all_job_keys = mandatory_keys | preferred_keys | {_key(name) for name in (job_skills or [])}

    matching_mandatory = sorted(
        {name for name in matching if _key(name) in mandatory_keys}, key=str.casefold
    )
    missing_mandatory = sorted(
        {name for name in missing if _key(name) in mandatory_keys}, key=str.casefold
    )
    matching_preferred = sorted(
        {name for name in matching if _key(name) in preferred_keys}, key=str.casefold
    )
    missing_preferred = sorted(
        {name for name in missing if _key(name) in preferred_keys}, key=str.casefold
    )

    skill_coverage = _coverage(matched_keys, all_job_keys)
    mandatory_coverage = _coverage(matched_keys, mandatory_keys)
    preferred_coverage = _coverage(matched_keys, preferred_keys)

    weighted_total = (
        len(mandatory_keys) * MANDATORY_WEIGHT + len(preferred_keys) * PREFERRED_WEIGHT
    )
    weighted_matched = (
        len(matched_keys & mandatory_keys) * MANDATORY_WEIGHT
        + len(matched_keys & preferred_keys) * PREFERRED_WEIGHT
    )
    weighted_coverage = (
        round(weighted_matched / weighted_total * 100, 2) if weighted_total else 0.0
    )

    category_coverage: list[dict] = []
    for category in all_categories():
        category_job = {
            name for name in all_job_keys if category_for(name) == category
        }
        if not category_job:
            continue
        matched = len(category_job & matched_keys)
        category_coverage.append(
            {
                "category": category,
                "total": len(category_job),
                "matched": matched,
                "missing": len(category_job) - matched,
                "percentage": round(matched / len(category_job) * 100, 2),
            }
        )

    overall = round(
        OVERALL_WEIGHTED_WEIGHT * weighted_coverage
        + OVERALL_SIMILARITY_WEIGHT * similarity,
        2,
    )

    notes: list[str] = [
        "These results are based only on text extracted from your resume and the job description.",
        "Skills marked missing were not detected in your resume; they may be present but described differently.",
        "These metrics are text-based comparison signals, not measures of candidate quality, employability, or hiring probability.",
    ]
    if not all_job_keys:
        notes.append(
            "No job skills were detected or reviewed, so skill coverage scores are 0. Add or review detected skills on the job page."
        )
    elif not mandatory_keys and not preferred_keys:
        notes.append(
            "Job skills were detected automatically but not classified yet. Until you review them, all are treated as preferred for weighting."
        )
    if similarity == 0:
        notes.append(
            "Text similarity is 0 because there was no measurable TF-IDF overlap, or one of the texts was empty."
        )

    return {
        "skill_coverage": skill_coverage,
        "weighted_coverage": weighted_coverage,
        "mandatory_coverage": mandatory_coverage,
        "preferred_coverage": preferred_coverage,
        "category_coverage": category_coverage,
        "overall_score": overall,
        "matching_mandatory": matching_mandatory,
        "missing_mandatory": missing_mandatory,
        "matching_preferred": matching_preferred,
        "missing_preferred": missing_preferred,
        "notes": notes,
    }


def analyze_skill_text(
    resume_skill_names: list[str],
    job_skill_names: list[str],
    mandatory: list[str],
    preferred: list[str],
    resume_text: str,
    job_description: str,
) -> dict:
    """Full comparison: groups, similarity, scores and notes."""
    groups = compare_skill_sets(resume_skill_names, job_skill_names)
    similarity = calculate_text_similarity(resume_text, job_description)
    metrics = compute_metrics(
        groups["matching"],
        groups["missing"],
        groups["additional"],
        mandatory,
        preferred,
        similarity,
        job_skills=job_skill_names,
    )
    return {
        **groups,
        **metrics,
        "text_similarity": similarity,
        "matching_skills": categorize_skills(groups["matching"]),
        "missing_skills": categorize_skills(groups["missing"]),
        "additional_skills": categorize_skills(groups["additional"]),
    }
