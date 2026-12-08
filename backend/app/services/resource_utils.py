from __future__ import annotations

from urllib.parse import urlparse

from app.schemas.ai import LearningResourceAI

# Only well-known, stable documentation domains are accepted as URLs. Other learning material is
# represented by a descriptive search query so the app never presents unverifiable links as facts.
TRUSTED_DOC_DOMAINS = {
    "docs.python.org",
    "developer.mozilla.org",
    "react.dev",
    "nextjs.org",
    "fastapi.tiangolo.com",
    "www.postgresql.org",
    "postgresql.org",
    "docs.docker.com",
    "kubernetes.io",
    "learn.microsoft.com",
    "cloud.google.com",
    "aws.amazon.com",
    "docs.github.com",
    "git-scm.com",
    "nodejs.org",
    "www.typescriptlang.org",
    "typescriptlang.org",
    "tailwindcss.com",
    "vitejs.dev",
    "www.sqlalchemy.org",
    "sqlalchemy.org",
    "docs.pydantic.dev",
    "pydantic.dev",
    "docs.pytest.org",
    "vitest.dev",
    "testing-library.com",
    "www.chartjs.org",
    "chartjs.org",
    "web.dev",
    "developers.google.com",
    "python.org",
    "www.python.org",
    "redis.io",
    "www.mongodb.com",
    "graphql.org",
    "www.elastic.co",
}


def sanitize_resources(resources: list[LearningResourceAI]) -> list[dict]:
    cleaned: list[dict] = []
    for resource in resources:
        title = (resource.title or "").strip()[:300]
        if not title:
            continue
        url = (resource.url or "").strip() or None
        search_query = (resource.search_query or "").strip() or None
        if url:
            parsed = urlparse(url)
            host = (parsed.hostname or "").lower()
            if parsed.scheme not in ("https", "http") or host not in TRUSTED_DOC_DOMAINS:
                url = None
        if not url and not search_query:
            search_query = f"{title} official documentation tutorial"
        cleaned.append({"title": title, "url": url, "search_query": search_query})
    return cleaned
