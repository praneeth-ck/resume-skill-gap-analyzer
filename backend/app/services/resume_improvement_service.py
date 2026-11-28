"""AI resume improvement suggestions and text-only section analysis."""

from __future__ import annotations

from app.schemas.ai_analysis import (
    ImprovementResult,
    SectionAnalysisResult,
    SectionObservation,
)
from app.services import gemini_service

IMPROVEMENT_SYSTEM = gemini_service.SAFETY_INSTRUCTIONS + """
You may only rephrase, clarify, reorganize or tighten information already present in the resume text.
Never add experience, skills, certifications, achievements, metrics, responsibilities or education.
When a suggested version references a detail, that detail must be traceable to the supplied text.
"""

SECTION_KEYWORDS = {
    "Professional summary": ("summary", "profile", "objective", "about me"),
    "Technical skills": ("skills", "technologies", "technical"),
    "Work experience": ("experience", "employment", "work history"),
    "Projects": ("project", "portfolio"),
    "Education": ("education", "degree", "university", "college"),
    "Certifications": ("certification", "certificate", "certified"),
}


def _fallback_improvements() -> ImprovementResult:
    return ImprovementResult(
        suggestions=[],
        source="fallback",
    )


def generate_improvements(resume, job, scope: str) -> ImprovementResult:
    if not gemini_service.is_available():
        return _fallback_improvements()
    prompt = "\n".join(
        [
            "Suggest presentation improvements for these sections only: professional summary, "
            "technical skills, work experience, projects, education, certifications.",
            "For each suggestion include a short reference to the existing text, the issue, an "
            "explanation, an improved version grounded only in the original text, and the reason.",
            gemini_service.document_block("resume text", resume.extracted_text),
            gemini_service.document_block("target job description (alignment context only)", job.description),
        ]
    )
    try:
        return gemini_service.generate_structured(
            prompt, ImprovementResult, scope=scope, system_instruction=IMPROVEMENT_SYSTEM
        )
    except gemini_service.GeminiError:
        return _fallback_improvements()


def _fallback_sections(resume) -> SectionAnalysisResult:
    text = (resume.extracted_text or "").casefold()
    sections = []
    for section, keywords in SECTION_KEYWORDS.items():
        present = any(keyword in text for keyword in keywords)
        sections.append(
            SectionObservation(
                section=section,
                present=present,
                observations=(
                    "A heading matching this section was found in the extracted text."
                    if present
                    else "No clear heading for this section was found in the extracted text."
                ),
                missing_or_unclear=(
                    "" if present else "Consider adding this section only if you have genuine content for it."
                ),
                suggestions="",
                strengths="",
            )
        )
    return SectionAnalysisResult(
        sections=sections,
        actionable_recommendations=[
            "AI section analysis is unavailable. Review headings and clarity manually."
        ],
        strengths=[],
        source="fallback",
    )


def analyze_sections(resume, scope: str) -> SectionAnalysisResult:
    if not gemini_service.is_available():
        return _fallback_sections(resume)
    prompt = "\n".join(
        [
            "Assess clarity and completeness of each section based only on the extracted text.",
            "Note that visual formatting cannot be judged from text alone. Do not produce any hiring "
            "score or employability score. Report genuine strengths and actionable edits.",
            gemini_service.document_block("resume text", resume.extracted_text),
        ]
    )
    try:
        result = gemini_service.generate_structured(
            prompt, SectionAnalysisResult, scope=scope, system_instruction=IMPROVEMENT_SYSTEM
        )
    except gemini_service.GeminiError:
        return _fallback_sections(resume)
    allowed = {name.casefold() for name in SECTION_KEYWORDS}
    result.sections = [
        item for item in result.sections if item.section.strip().casefold() in allowed
    ]
    return result
