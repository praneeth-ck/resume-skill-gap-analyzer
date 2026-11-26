"""Curated skill dictionary grouped by category.

Only canonical names are used in results; aliases are resolved through
``skill_aliases.py``. This dictionary is intentionally explicit instead of
trying to guess arbitrary technical terms.
"""

SKILL_CATEGORIES: dict[str, list[str]] = {
    "Programming": [
        "Python", "Java", "JavaScript", "TypeScript", "C", "C++", "C#", "Go",
        "PHP", "Ruby", "Rust", "Kotlin", "Swift",
    ],
    "Frontend": [
        "HTML", "CSS", "React", "Angular", "Vue.js", "Next.js", "Tailwind CSS",
        "Bootstrap", "jQuery", "Svelte",
    ],
    "Backend": [
        "FastAPI", "Django", "Flask", "Node.js", "Express.js", "Spring Boot",
        "REST API", "GraphQL", "ASP.NET", "Laravel",
    ],
    "Database": [
        "PostgreSQL", "MySQL", "MongoDB", "SQLite", "Redis", "Firebase",
        "Oracle", "SQL Server", "DynamoDB",
    ],
    "Data Science": [
        "Machine Learning", "Deep Learning", "Natural Language Processing",
        "TensorFlow", "PyTorch", "Scikit-learn", "Pandas", "NumPy", "Matplotlib",
        "Power BI", "Tableau", "Data Analysis",
    ],
    "DevOps & Cloud": [
        "Docker", "Kubernetes", "Git", "GitHub", "Jenkins", "AWS", "Azure",
        "Google Cloud", "CI/CD", "Linux", "Terraform", "Nginx",
    ],
    "Other": [
        "Agile", "Scrum", "Communication", "Leadership", "Problem Solving",
        "Project Management", "Data Structures", "Algorithms", "Testing",
        "Teamwork",
    ],
}

SKILL_TO_CATEGORY: dict[str, str] = {
    skill.casefold(): category
    for category, skills in SKILL_CATEGORIES.items()
    for skill in skills
}

CANONICAL_BY_KEY: dict[str, str] = {
    skill.casefold(): skill
    for skills in SKILL_CATEGORIES.values()
    for skill in skills
}


def category_for(skill_name: str) -> str:
    return SKILL_TO_CATEGORY.get(skill_name.casefold(), "Other")


def all_canonical_skills() -> list[str]:
    return [skill for skills in SKILL_CATEGORIES.values() for skill in skills]


def all_categories() -> list[str]:
    return list(SKILL_CATEGORIES)
