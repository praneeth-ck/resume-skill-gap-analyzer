"""Rule-based, honest learning recommendations for undetected skills."""

from urllib.parse import quote_plus

from app.nlp.skill_dictionary import category_for

HONESTY_MESSAGE = (
    "Only add a skill to your resume when you can honestly demonstrate your "
    "knowledge or experience with it."
)

SEARCH_BASE = "https://www.google.com/search?q="


def _search(topic: str) -> dict[str, str]:
    return {"title": f"Find learning resources for {topic}", "url": SEARCH_BASE + quote_plus(topic)}


SKILL_PLANS: dict[str, dict] = {
    "Python": {
        "topics": [
            "Python fundamentals: variables, loops, functions and data structures",
            "Object-oriented programming and modules",
            "Reading and writing files with error handling",
        ],
        "project": "Build a small command-line task tracker with persistent JSON storage.",
        "resources": ["https://docs.python.org/3/tutorial/", "https://www.python.org/about/gettingstarted/"],
    },
    "JavaScript": {
        "topics": ["Core syntax, types and functions", "DOM manipulation and events", "Async JavaScript, promises and fetch"],
        "project": "Build a browser-based weather dashboard using a public API.",
        "resources": ["https://developer.mozilla.org/en-US/docs/Web/JavaScript", "https://javascript.info/"],
    },
    "TypeScript": {
        "topics": ["Static types, interfaces and unions", "Generics and type narrowing", "Typing React props and API responses"],
        "project": "Convert a small JavaScript app to TypeScript with typed API models.",
        "resources": ["https://www.typescriptlang.org/docs/", "https://typescript-exercises.github.io/"],
    },
    "React": {
        "topics": ["Components, props and state", "Hooks and effects", "React Router and form handling"],
        "project": "Build a small frontend project such as a personal reading list with routing.",
        "resources": ["https://react.dev/learn", "https://reactrouter.com/en/main/start/tutorial"],
    },
    "Node.js": {
        "topics": ["Node runtime and modules", "npm and package management", "Building HTTP APIs with Node"],
        "project": "Create a small REST API with Express and a JSON data store.",
        "resources": ["https://nodejs.org/en/learn", "https://expressjs.com/en/starter/installing.html"],
    },
    "FastAPI": {
        "topics": ["Request validation with Pydantic", "Routing and dependency injection", "Authentication and database integration"],
        "project": "Build a small FastAPI service with JWT auth and a SQLite database.",
        "resources": ["https://fastapi.tiangolo.com/tutorial/", "https://fastapi.tiangolo.com/tutorial/security/"],
    },
    "PostgreSQL": {
        "topics": ["Relational database concepts", "SQL queries, joins and aggregates", "Indexes, constraints and schema design"],
        "project": "Design a small normalized schema and practice joins with sample data.",
        "resources": ["https://www.postgresql.org/docs/current/tutorial.html", "https://www.postgresqltutorial.com/"],
    },
    "Docker": {
        "topics": ["Containers and images", "Writing Dockerfiles", "Docker Compose for multi-service apps"],
        "project": "Containerize a small web app and its database with Docker Compose.",
        "resources": ["https://docs.docker.com/get-started/", "https://docs.docker.com/compose/intro/"],
    },
    "Kubernetes": {
        "topics": ["Pods, deployments and services", "Configuration and secrets", "Scaling and rolling updates"],
        "project": "Deploy a containerized app to a local cluster with a deployment and service.",
        "resources": ["https://kubernetes.io/docs/tutorials/", "https://kubernetes.io/docs/concepts/"],
    },
    "Git": {
        "topics": ["Repository basics and commits", "Branches and merging", "Pull requests and conflict resolution"],
        "project": "Create a repository with feature branches and a clean pull request history.",
        "resources": ["https://git-scm.com/book/en/v2/Getting-Started-About-Version-Control", "https://learngitbranching.js.org/"],
    },
    "AWS": {
        "topics": ["Core services: EC2, S3 and IAM", "Networking and security basics", "Cost awareness and deployment basics"],
        "project": "Host a static site on S3 and document the architecture.",
        "resources": ["https://aws.amazon.com/getting-started/", "https://docs.aws.amazon.com/"],
    },
    "Machine Learning": {
        "topics": ["Supervised learning fundamentals", "Training, validation and test splits", "Model evaluation metrics"],
        "project": "Train and evaluate a simple classifier on a public dataset.",
        "resources": ["https://scikit-learn.org/stable/tutorial/basic/tutorial.html", "https://www.kaggle.com/learn/intro-to-machine-learning"],
    },
    "Natural Language Processing": {
        "topics": ["Text cleaning and tokenization", "TF-IDF and embeddings", "Text classification basics"],
        "project": "Build a small text classifier or keyword extractor.",
        "resources": ["https://spacy.io/usage/spacy-101", "https://scikit-learn.org/stable/tutorial/text_analytics/working_with_text_data.html"],
    },
    "HTML": {
        "topics": ["Semantic HTML elements", "Forms and accessibility", "Page structure and metadata"],
        "project": "Build a semantic, accessible personal portfolio page.",
        "resources": ["https://developer.mozilla.org/en-US/docs/Learn/HTML", "https://www.w3.org/WAI/fundamentals/accessibility-intro/"],
    },
    "CSS": {
        "topics": ["Box model and layout", "Flexbox and Grid", "Responsive design and accessibility"],
        "project": "Make an existing page fully responsive with Grid and Flexbox.",
        "resources": ["https://developer.mozilla.org/en-US/docs/Learn/CSS", "https://cssgridgarden.com/"],
    },
    "SQL": {
        "topics": ["SELECT, WHERE and ORDER BY", "Joins and aggregates", "Indexes and query planning"],
        "project": "Practice joins and aggregations on a sample relational database.",
        "resources": ["https://www.sqltutorial.org/", "https://www.postgresql.org/docs/current/tutorial.html"],
    },
}


CATEGORY_PLANS: dict[str, dict] = {
    "Programming": {
        "topics": ["Language fundamentals and tooling", "Data structures and algorithms practice", "Reading and writing small programs"],
        "project": "Implement a small utility program and write tests for it.",
    },
    "Frontend": {
        "topics": ["Semantic markup and responsive styling", "Component-based UI patterns", "Accessibility basics"],
        "project": "Build a small responsive UI with reusable components.",
    },
    "Backend": {
        "topics": ["HTTP request/response basics", "API design and validation", "Authentication and persistence"],
        "project": "Build a small REST API with validation and tests.",
    },
    "Database": {
        "topics": ["Relational or document model basics", "Querying and indexing", "Data modeling and migrations"],
        "project": "Design a small schema and write representative queries.",
    },
    "Data Science": {
        "topics": ["Data cleaning and exploration", "Statistical thinking", "Model training and evaluation"],
        "project": "Analyze a public dataset and present three findings.",
    },
    "DevOps & Cloud": {
        "topics": ["Linux and shell basics", "Version control and automation", "Deployment fundamentals"],
        "project": "Automate a repeatable local build-and-run workflow.",
    },
    "Other": {
        "topics": ["Core concepts and vocabulary", "Deliberate practice", "Explaining the concept to someone else"],
        "project": "Complete a small practical exercise and document what you learned.",
    },
}


def _plan_for(skill: str) -> dict:
    canonical = skill.strip()
    for key, plan in SKILL_PLANS.items():
        if key.casefold() == canonical.casefold():
            return plan
    category = category_for(canonical)
    return CATEGORY_PLANS.get(category, CATEGORY_PLANS["Other"])


def generate_recommendations(
    missing_skills: list[dict[str, str] | str],
    mandatory_skills: list[str] | None = None,
    limit: int = 10,
) -> list[dict]:
    """Create one actionable plan per undetected skill, prioritized by requirement type."""
    mandatory_keys = {str(name).strip().casefold() for name in (mandatory_skills or [])}
    recommendations: list[dict] = []
    seen: set[str] = set()
    for item in missing_skills or []:
        name = item["name"] if isinstance(item, dict) else str(item)
        key = name.strip().casefold()
        if not key or key in seen:
            continue
        seen.add(key)
        plan = _plan_for(name)
        category = (
            item.get("category")
            if isinstance(item, dict) and item.get("category")
            else category_for(name)
        )
        resources = [
            {"title": "Official documentation / tutorial", "url": url}
            for url in plan.get("resources", [])
        ]
        resources.append(_search(f"{name} tutorial for beginners"))
        recommendations.append(
            {
                "skill": name,
                "category": category,
                "priority": "High" if key in mandatory_keys else "Medium",
                "topics": plan["topics"],
                "project": plan["project"],
                "resources": resources,
                "reminder": HONESTY_MESSAGE,
            }
        )
    recommendations.sort(key=lambda rec: (rec["priority"] != "High", rec["skill"].casefold()))
    return recommendations[:limit]
