"""Orchestration of a full resume-vs-job analysis."""

from app.models import Job, Resume
from app.services import recommendation_service, scoring_service, skill_extractor


def build_analysis(result: Resume, job: Job) -> dict:
    """Produce a complete, storable analysis result."""
    resume_skills = result.detected_skills or skill_extractor.skill_names(
        skill_extractor.extract_skills(result.extracted_text)
    )
    job_skills = job.extracted_skills or skill_extractor.skill_names(
        skill_extractor.extract_skills(job.description)
    )

    mandatory = job.mandatory_skills or []
    preferred = job.preferred_skills or []
    if not mandatory and not preferred:
        # Unreviewed detections are treated as preferred, never as mandatory.
        preferred = job_skills

    comparison = scoring_service.analyze_skill_text(
        resume_skill_names=resume_skills,
        job_skill_names=job_skills,
        mandatory=mandatory,
        preferred=preferred,
        resume_text=result.extracted_text,
        job_description=job.description,
    )

    recommendations = recommendation_service.generate_recommendations(
        comparison["missing_skills"], mandatory
    )
    notes = list(comparison["notes"])
    notes.append(recommendation_service.HONESTY_MESSAGE)

    return {
        "resume_id": result.id,
        "job_id": job.id,
        "resume_filename": result.original_filename,
        "job_title": job.title,
        "matching_skills": comparison["matching_skills"],
        "missing_skills": comparison["missing_skills"],
        "additional_skills": comparison["additional_skills"],
        "matching_mandatory": comparison["matching_mandatory"],
        "missing_mandatory": comparison["missing_mandatory"],
        "matching_preferred": comparison["matching_preferred"],
        "missing_preferred": comparison["missing_preferred"],
        "category_coverage": comparison["category_coverage"],
        "skill_coverage": comparison["skill_coverage"],
        "weighted_coverage": comparison["weighted_coverage"],
        "mandatory_coverage": comparison["mandatory_coverage"],
        "preferred_coverage": comparison["preferred_coverage"],
        "text_similarity": comparison["text_similarity"],
        "overall_score": comparison["overall_score"],
        "recommendations": recommendations,
        "notes": notes,
    }
