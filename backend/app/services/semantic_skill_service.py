"""Gemini semantic review of job requirements against resume evidence.

Results are deliberately stored and displayed *separately* from the original
spaCy/PhraseMatcher output. Related technologies are never promoted to equivalent skills.
"""

from __future__ import annotations

import json

from app.nlp.skill_dictionary import category_for
from app.schemas.ai_analysis import SemanticAnalysisResult, SemanticRequirement
from app.services import gemini_service, skill_extractor

SEMANTIC_SYSTEM = gemini_service.SAFETY_INSTRUCTIONS + """
Classify each required skill strictly as one of:
- Direct Match: the resume text gives clear, explicit evidence of that skill.
- Related Evidence: adjacent experience exists, but the exact skill is not established.
- Needs Review: the text is ambiguous or too short to decide.
- Not Detected: no sufficient supporting evidence was found in the available text.
Never convert related experience into proof of a different skill (FastAPI is not Django).
Never say the candidate lacks a skill; say only that evidence was not found.
"""


def requirements_for(job) -> list[dict[str, str]]:
    """Use reviewed classifications; unreviewed detections stay preferred."""
    mandatory = list(job.mandatory_skills or [])
    preferred = list(job.preferred_skills or [])
    if not mandatory and not preferred:
        preferred = list(job.extracted_skills or []) or skill_extractor.skill_names(
            skill_extractor.extract_skills(job.description)
        )
    result: list[dict[str, str]] = []
    seen: set[str] = set()
    for name, kind in [(name, "mandatory") for name in mandatory] + [
        (name, "preferred") for name in preferred
    ]:
        key = name.strip().casefold()
        if not key or key in seen:
            continue
        seen.add(key)
        result.append(
            {
                "skill": name.strip(),
                "category": category_for(name.strip()),
                "requirement_type": kind,
            }
        )
    return result


def _detected_skills(resume) -> list[str]:
    detected = list(resume.detected_skills or [])
    if not detected:
        detected = skill_extractor.skill_names(skill_extractor.extract_skills(resume.extracted_text))
    return detected


def _fallback(requirements: list[dict[str, str]], detected: list[str]) -> SemanticAnalysisResult:
    detected_keys = {name.strip().casefold() for name in detected}
    items: list[SemanticRequirement] = []
    for requirement in requirements:
        direct = requirement["skill"].casefold() in detected_keys
        items.append(
            SemanticRequirement(
                skill=requirement["skill"],
                category=requirement["category"],
                requirement_type=requirement["requirement_type"],  # type: ignore[arg-type]
                classification="Direct Match" if direct else "Not Detected",
                matching_evidence=[
                    f"Detected by the existing text matcher: {requirement['skill']}"
                ] if direct else [],
                explanation=(
                    "This skill was found by the existing text-based skill matcher."
                    if direct
                    else "No supporting evidence was found in the available resume text by the "
                    "text-based matcher. AI semantic analysis is unavailable, so no conclusion "
                    "about related experience can be drawn."
                ),
                evidence_strength="existing text match" if direct else "none in available text",
                suggested_clarification=(
                    ""
                    if direct
                    else f"If you have experience with {requirement['skill']}, describe a specific "
                    "task or project where you used it in your own words."
                ),
            )
        )
    return SemanticAnalysisResult(
        requirements=items,
        summary=(
            "AI semantic analysis is unavailable. Only the existing text-based detection is shown; "
            "this is not a judgement about your actual skills."
        ),
        source="fallback",
    )


def _normalize(result: SemanticAnalysisResult, requirements: list[dict[str, str]]) -> SemanticAnalysisResult:
    by_key = {item["skill"].casefold(): item for item in requirements}
    normalized: list[SemanticRequirement] = []
    seen: set[str] = set()
    for item in result.requirements:
        requirement = by_key.get(item.skill.strip().casefold())
        if not requirement or requirement["skill"].casefold() in seen:
            continue  # never invent extra requirements
        seen.add(requirement["skill"].casefold())
        item.skill = requirement["skill"]
        item.category = requirement["category"] or item.category
        item.requirement_type = requirement["requirement_type"]  # type: ignore[assignment]
        if item.classification == "Direct Match" and not item.matching_evidence:
            item.classification = "Needs Review"
        normalized.append(item)
    for requirement in requirements:
        if requirement["skill"].casefold() not in seen:
            normalized.append(
                SemanticRequirement(
                    skill=requirement["skill"],
                    category=requirement["category"],
                    requirement_type=requirement["requirement_type"],  # type: ignore[arg-type]
                    classification="Needs Review",
                    explanation="The AI response did not cover this requirement; review it manually.",
                    evidence_strength="unclear",
                )
            )
    normalized.sort(key=lambda item: (item.requirement_type != "mandatory", item.skill.casefold()))
    return SemanticAnalysisResult(
        requirements=normalized,
        summary=result.summary,
        source="gemini",
    )


def analyze(resume, job, scope: str) -> SemanticAnalysisResult:
    requirements = requirements_for(job)
    if not requirements:
        return SemanticAnalysisResult(
            requirements=[],
            summary="No reviewed or detected job requirements were available for semantic analysis.",
            source="fallback",
        )
    detected = _detected_skills(resume)
    if not gemini_service.is_available():
        return _fallback(requirements, detected)

    prompt = "\n".join(
        [
            "Analyze each required skill against the resume text. Return one object per requirement.",
            "For matching_evidence, quote only short phrases that actually appear in the resume text.",
            "Use evidence_strength as one of: strong, moderate, weak, none in available text.",
            "suggested_clarification must ask for missing detail without assuming the skill is absent.",
            gemini_service.document_block("job description", job.description),
            gemini_service.document_block("resume text", resume.extracted_text),
            gemini_service.document_block("required skills", json.dumps(requirements)),
            gemini_service.document_block("skills detected by the existing text matcher", json.dumps(detected)),
        ]
    )
    try:
        result = gemini_service.generate_structured(
            prompt, SemanticAnalysisResult, scope=scope, system_instruction=SEMANTIC_SYSTEM
        )
    except gemini_service.GeminiError:
        return _fallback(requirements, detected)
    return _normalize(result, requirements)
