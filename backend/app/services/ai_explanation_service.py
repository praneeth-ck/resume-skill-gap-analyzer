"""Gemini explanations for detected gaps, with an honest deterministic fallback."""

from __future__ import annotations

import json

from app.schemas.ai_analysis import ExplanationResult, GapExplanation
from app.services import gemini_service

EXPLANATION_SYSTEM = gemini_service.SAFETY_INSTRUCTIONS + """
Explain gaps using only supplied resume and job text. A 'missing' skill means it was not detected
in text, never that the candidate does not know it. Do not change or recompute any numeric scores.
"""

SECTIONS = (
    "Professional summary",
    "Technical skills",
    "Work experience",
    "Projects",
    "Education",
    "Certifications",
)


def _names(values: list) -> list[str]:
    names = []
    for item in values or []:
        name = item.get("name") if isinstance(item, dict) else item
        if isinstance(name, str) and name.strip():
            names.append(name.strip())
    return names


def _fallback(analysis: dict) -> ExplanationResult:
    mandatory = {name.casefold() for name in analysis.get("missing_mandatory") or []}
    related = _names(analysis.get("additional_skills")) + _names(analysis.get("matching_skills"))
    related_text = ", ".join(related[:6]) or "no related skills were detected in the extracted text"
    mandatory_items: list[GapExplanation] = []
    preferred_items: list[GapExplanation] = []
    for item in analysis.get("missing_skills") or []:
        skill = item.get("name") if isinstance(item, dict) else str(item)
        if not skill:
            continue
        gap = GapExplanation(
            skill=skill,
            requirement_type="mandatory" if skill.casefold() in mandatory else "preferred",
            why_required=(
                "This skill appears in the job description requirements supplied for this analysis."
            ),
            related_experience=f"Skills detected elsewhere in your resume: {related_text}.",
            missing_evidence=(
                f"No direct text evidence for {skill} was found in the extracted resume text. "
                "It may be present but described with different wording."
            ),
            resume_section="Work experience or a relevant project description",
            learning_need=(
                f"Study {skill} fundamentals and then build a small exercise you can describe honestly."
            ),
        )
        (mandatory_items if gap.requirement_type == "mandatory" else preferred_items).append(gap)

    strengths = [f"Detected skill: {name}" for name in _names(analysis.get("matching_skills"))[:6]]
    return ExplanationResult(
        summary=(
            "AI explanations are unavailable. The comparison below uses only the existing "
            "text-based results; undetected means not found in the supplied resume text."
        ),
        strengths=strengths or ["No skills were matched by the existing text-based detection."],
        improvement_areas=[f"Clarify experience with {gap.skill}" for gap in mandatory_items[:5]],
        mandatory_explanations=mandatory_items,
        preferred_explanations=preferred_items,
        source="fallback",
    )


def build_explanation(analysis: dict, resume, job, scope: str) -> ExplanationResult:
    if not gemini_service.is_available():
        return _fallback(analysis)
    prompt = "\n".join(
        [
            "Generate gap explanations for every skill in missing_mandatory and missing_preferred.",
            "For each gap explain why it is required, any related experience, what is unclear, which "
            "resume section could show genuine experience, and what to learn if not yet known.",
            "Do not recompute scores. Do not invent candidate experience.",
            gemini_service.document_block("job description", job.description),
            gemini_service.document_block("resume text", resume.extracted_text),
            gemini_service.document_block("analysis result (scores are unchanged)", json.dumps(analysis)),
        ]
    )
    try:
        result = gemini_service.generate_structured(
            prompt, ExplanationResult, scope=scope, system_instruction=EXPLANATION_SYSTEM
        )
    except gemini_service.GeminiError:
        return _fallback(analysis)
    return result
