from uuid import UUID

from app.models.job import Job, JobRequirement
from app.models.resume import Resume
from app.models.user import User
from app.schemas.ai import SemanticAnalysisAI, SemanticSkillAI

RESUME_TEXT = """Alex Morgan
Frontend Engineer
Experience: Built production React and TypeScript applications for four years.
Used Next.js for marketing pages and Python for internal automation scripts.
Skills: React, TypeScript, JavaScript, Python, SQL, Git, testing with Vitest.
Education: BSc Computer Science.
"""

JOB_TEXT = """We need a frontend engineer with strong React and TypeScript experience.
Next.js experience is required. Experience with automated testing is mandatory.
Python is preferred. Excellent communication skills are preferred.
"""


def seed_entities(db, auth):
    user = db.get(User, auth.user_id)
    resume = Resume(
        user_id=user.id,
        original_filename="alex.pdf",
        stored_filename=f"{user.id}/alex.pdf",
        file_type="pdf",
        file_size=1234,
        extracted_text=RESUME_TEXT,
        is_selected=True,
    )
    job = Job(user_id=user.id, title="Frontend Engineer", company="Acme", description=JOB_TEXT)
    db.add_all([resume, job])
    db.flush()
    reqs = [
        JobRequirement(job_id=job.id, name="React", classification="mandatory", category="Frontend"),
        JobRequirement(job_id=job.id, name="TypeScript", classification="mandatory", category="Frontend"),
        JobRequirement(job_id=job.id, name="Next.js", classification="mandatory", category="Frontend"),
        JobRequirement(job_id=job.id, name="Automated testing", classification="mandatory", category="Quality"),
        JobRequirement(job_id=job.id, name="Python", classification="preferred", category="Backend"),
        JobRequirement(job_id=job.id, name="Communication", classification="preferred", category="Soft skills"),
    ]
    db.add_all(reqs)
    db.commit()
    return {"user": user, "resume": resume, "job": job, "requirements": reqs}


def build_semantic_result(reqs) -> SemanticAnalysisAI:
    by_name = {r.name: r for r in reqs}

    def skill(name, classification, evidence, explanation, confidence="high"):
        return SemanticSkillAI(
            requirement_id=str(by_name[name].id),
            skill_name=name,
            category=by_name[name].category,
            requirement_classification=by_name[name].classification,
            classification=classification,
            resume_evidence=evidence,
            job_evidence=by_name[name].details or f"{name} is required.",
            explanation=explanation,
            confidence=confidence,
            suggested_action=(
                "Highlight this evidence in the resume."
                if classification == "direct_match"
                else "Build a small project demonstrating this requirement."
            ),
        )

    return SemanticAnalysisAI(
        semantic_similarity_score=80,
        semantic_similarity_explanation="Strong frontend overlap with one clear framework gap.",
        overall_assessment="The documents overlap on React and TypeScript.",
        key_strengths=["Production React experience", "TypeScript experience"],
        critical_gaps=["Automated testing", "Next.js specifics"],
        skills=[
            skill("React", "direct_match", "Built production React applications.", "React is explicitly demonstrated."),
            skill("TypeScript", "direct_match", "Built production TypeScript applications.", "TypeScript is explicitly demonstrated."),
            skill("Next.js", "related_evidence", "Used Next.js for marketing pages.", "Depth is not described.", "medium"),
            skill("Automated testing", "not_detected", "", "Automated testing is not clearly described.", "medium"),
            skill("Python", "direct_match", "Python used for internal automation scripts.", "Python is demonstrated."),
            skill("Communication", "needs_review", "", "Communication is implied but not explicitly evidenced.", "low"),
        ],
    )
