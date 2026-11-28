"""AI-personalized learning recommendations with the rule engine as fallback."""

from __future__ import annotations

import json

from app.schemas.ai_analysis import TrustedResource
from app.schemas.learning import AIRecommendation, AIRecommendationResult
from app.services import gemini_service, recommendation_service

RECOMMENDATION_SYSTEM = gemini_service.SAFETY_INSTRUCTIONS + """
Never imply a recommended skill has been acquired. Provide tiered topics, exercises, portfolio
projects, milestones, and resource names or search terms. Do not invent URLs.
Mandatory requirements must be prioritized over preferred requirements.
"""


def _names(values: list) -> list[str]:
    names = []
    for item in values or []:
        name = item.get("name") if isinstance(item, dict) else item
        if isinstance(name, str) and name.strip():
            names.append(name.strip())
    return names


def _fallback(analysis: dict, experience_level: str) -> AIRecommendationResult:
    mandatory = {name.casefold() for name in analysis.get("missing_mandatory") or []}
    missing = _names(analysis.get("missing_skills"))
    rules = recommendation_service.generate_recommendations(
        [{"name": name} for name in missing], list(analysis.get("missing_mandatory") or [])
    )
    recommendations: list[AIRecommendation] = []
    for rule in rules:
        recommendations.append(
            AIRecommendation(
                skill=rule["skill"],
                why_it_matters=(
                    "Listed as a mandatory requirement for this role."
                    if rule["skill"].casefold() in mandatory
                    else "Listed as a preferred requirement for this role."
                ),
                beginner_topics=rule["topics"][:2],
                intermediate_topics=rule["topics"][2:],
                advanced_topics=["Apply the skill in a realistic project and document decisions."],
                exercises=[f"Complete a short hands-on exercise using {rule['skill']}."],
                portfolio_projects=[rule["project"]],
                estimated_duration="Varies with your experience level and available study time.",
                resources=[
                    TrustedResource(
                        title=f"Find learning resources for {rule['skill']}",
                        search_term=f"{rule['skill']} official documentation tutorial",
                    )
                ],
                milestones=[f"Explain and demonstrate {rule['skill']} in a small project."],
            )
        )
    recommendations.sort(key=lambda item: (item.skill.casefold() not in mandatory, item.skill.casefold()))
    return AIRecommendationResult(
        recommendations=recommendations,
        priority_order=[item.skill for item in recommendations],
        source="fallback",
    )


def build_recommendations(
    analysis: dict, job, resume, experience_level: str, scope: str
) -> AIRecommendationResult:
    missing_mandatory = list(analysis.get("missing_mandatory") or [])
    missing_preferred = list(analysis.get("missing_preferred") or [])
    related = _names(analysis.get("additional_skills"))[:8]
    if not missing_mandatory and not missing_preferred:
        return AIRecommendationResult(
            recommendations=[],
            priority_order=[],
            source="fallback",
        )
    if not gemini_service.is_available():
        return _fallback(analysis, experience_level)

    prompt = "\n".join(
        [
            f"Create personalized recommendations for a {experience_level} learner targeting this role.",
            "Prioritize undetected mandatory skills first, then undetected preferred skills.",
            "Use related skills already present as a starting point, but never call a recommended "
            "skill acquired. Supply resource names or search terms rather than guessed URLs.",
            gemini_service.document_block("job description", job.description),
            gemini_service.document_block("resume text", resume.extracted_text),
            gemini_service.document_block(
                "analysis inputs",
                json.dumps(
                    {
                        "missing_mandatory": missing_mandatory,
                        "missing_preferred": missing_preferred,
                        "related_skills": related,
                        "job_role": job.title,
                        "experience_level": experience_level,
                    }
                ),
            ),
        ]
    )
    try:
        result = gemini_service.generate_structured(
            prompt,
            AIRecommendationResult,
            scope=scope,
            system_instruction=RECOMMENDATION_SYSTEM,
        )
    except gemini_service.GeminiError:
        return _fallback(analysis, experience_level)
    return result
