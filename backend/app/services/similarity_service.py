"""TF-IDF / cosine-similarity comparison of resume and job text."""

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


def calculate_text_similarity(resume_text: str, job_description: str) -> float:
    """Return cosine similarity as a percentage (0-100), safely handling empty text."""
    if not resume_text or not resume_text.strip() or not job_description or not job_description.strip():
        return 0.0
    try:
        vectorizer = TfidfVectorizer(
            stop_words="english",
            ngram_range=(1, 2),
            min_df=1,
            sublinear_tf=True,
            strip_accents="unicode",
            max_features=50_000,
        )
        matrix = vectorizer.fit_transform([resume_text, job_description])
        score = cosine_similarity(matrix[0:1], matrix[1:2])[0][0]
        if score != score:  # NaN guard
            return 0.0
        return round(max(0.0, min(1.0, float(score))) * 100, 2)
    except ValueError:
        # Empty vocabulary (e.g. only stop words) means no measurable overlap.
        return 0.0
