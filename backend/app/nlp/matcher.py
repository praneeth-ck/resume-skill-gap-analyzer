"""Token-based skill matcher built on spaCy PhraseMatcher.

PhraseMatcher works on token sequences, so it respects token boundaries
instead of matching arbitrary substrings. Longest overlapping matches win,
which prevents ``C`` from shadowing ``C++`` and similar collisions.
"""

from __future__ import annotations

import spacy
from spacy.matcher import PhraseMatcher
from spacy.tokens import Doc

from app.config import settings

from .skill_aliases import SKILL_ALIASES
from .skill_dictionary import CANONICAL_BY_KEY, category_for

MAX_TEXT_CHARS = 800_000


def canonicalize(raw: str) -> str | None:
    """Resolve an extracted surface form to its canonical skill name."""
    key = raw.strip().casefold()
    if key in ALIAS_LOOKUP:
        return ALIAS_LOOKUP[key]
    return CANONICAL_BY_KEY.get(key)


ALIAS_LOOKUP = {key.casefold(): value for key, value in SKILL_ALIASES.items()}


class SkillMatcher:
    """Reusable spaCy pipeline with patterns for every skill and alias."""

    def __init__(self, model_name: str | None = None):
        model_name = model_name or settings.SPACY_MODEL
        try:
            self.nlp = spacy.load(
                model_name,
                disable=["tagger", "parser", "lemmatizer", "ner", "attribute_ruler"],
            )
        except (OSError, ImportError, ValueError):
            # A blank pipeline still gives correct token-boundary matching.
            self.nlp = spacy.blank("en")

        self.matcher = PhraseMatcher(self.nlp.vocab, attr="LOWER")
        patterns: dict[str, str] = {}
        for canonical in CANONICAL_BY_KEY.values():
            patterns.setdefault(canonical.casefold(), canonical)
        for alias, canonical in SKILL_ALIASES.items():
            patterns.setdefault(alias.casefold(), canonical)
        for key, canonical in patterns.items():
            doc = self.nlp.make_doc(key)
            if len(doc):
                self.matcher.add(canonical, [doc])

    def match(self, text: str) -> list[dict[str, str]]:
        """Return unique canonical skills found in ``text``."""
        if not text or not text.strip():
            return []
        doc: Doc = self.nlp(text[:MAX_TEXT_CHARS])
        candidates: list[tuple[int, int, str]] = []
        for match_id, start, end in self.matcher(doc):
            canonical = self.nlp.vocab.strings[match_id]
            candidates.append((start, end, canonical))

        # Prefer longer spans when spans overlap (C++ before C, etc.).
        candidates.sort(key=lambda item: (-(item[1] - item[0]), item[0]))
        accepted: list[tuple[int, int, str]] = []
        occupied: set[int] = set()
        for start, end, canonical in candidates:
            if any(i in occupied for i in range(start, end)):
                continue
            occupied.update(range(start, end))
            accepted.append((start, end, canonical))

        results: dict[str, dict[str, str]] = {}
        for _, _, canonical in sorted(accepted, key=lambda item: item[0]):
            results.setdefault(
                canonical.casefold(),
                {"name": canonical, "category": category_for(canonical)},
            )
        return sorted(results.values(), key=lambda item: (item["category"], item["name"].casefold()))
