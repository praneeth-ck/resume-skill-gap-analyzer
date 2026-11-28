# Resume Skill Gap Analyzer

A complete full-stack application that compares a user's resume with a job description and explains **detected** skill gaps, transparency metrics, and learning recommendations. An optional, backend-only Google Gemini integration adds semantic skill review, gap explanations, grounded resume-improvement suggestions, learning roadmaps, and interview practice.

> **This is not a hiring predictor.** A skill marked "missing" was simply **not detected** in the uploaded resume text. It may be present but described differently. All scores are text-based comparison signals — not measures of candidate quality, employability, or hiring probability. AI findings are stored and displayed separately from the original results, and the app never recommends claiming skills that have not been genuinely learned.

---

## 1. Features

- JWT authentication with Argon2 password hashing and account-scoped data.
- Private PDF/DOCX resume uploads with extension, size and magic-byte validation.
- Text extraction via PyMuPDF and python-docx; extracted text is shown to users for verification; scanned PDFs (no text layer) are rejected with an OCR explanation.
- Saved job descriptions with reviewable skill classification (mandatory / preferred / ignored).
- Curated skill dictionary with aliases and spaCy `PhraseMatcher` token-boundary matching; canonical skill names and categories.
- Skill comparison into matching, missing/undetected and additional skills.
- Transparent metrics: skill coverage, weighted coverage (mandatory = 2, preferred = 1), mandatory/preferred coverage, TF-IDF cosine similarity, and overall estimate = `0.7 × weighted + 0.3 × similarity`.
- Rule-based learning recommendations with topics, practice projects and resource links.
- Analysis history, dashboard charts, and comparison of two historical analyses.
- **Optional Gemini AI** (backend-only): semantic skill classification (`Direct Match`, `Related Evidence`, `Not Detected`, `Needs Review`), gap explanations, personalized recommendations with rule-based fallback, grounded resume-improvement suggestions, and text-only section analysis.
- Persisted learning roadmaps with phases, exercises, milestones and per-topic progress. Completing a topic records study progress only — it never marks a skill as acquired.
- Persisted interview sessions with practice questions, answer submissions and educational evaluations. Questions are never presented as predictions of real interviews.
- Reviewable AI suggestions: confirm, reject or edit each item; original detection/scoring results remain untouched.
- Responsive React SaaS-style UI with Chart.js visualizations and dedicated AI pages.

## 2. Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite, React Router DOM, Axios, Tailwind CSS, Lucide React, Chart.js, react-chartjs-2, Vitest, Testing Library |
| Backend | Python 3.11+, FastAPI, SQLAlchemy 2, Pydantic v2, Uvicorn, python-jose (JWT), argon2-cffi, Alembic, pytest |
| Database | PostgreSQL (JSONB), portable JSON on SQLite for tests |
| NLP / ML | spaCy PhraseMatcher, curated dictionary + aliases, scikit-learn TF-IDF + cosine similarity |
| Optional AI | Google Gemini via official `google-genai` SDK, structured JSON validated by Pydantic |
| Documents | PyMuPDF (PDF), python-docx (DOCX) |
| Infrastructure | Docker Compose for PostgreSQL |

## 3. Architecture

```text
React (Vite)  --REST/JSON over HTTP-->  FastAPI  --SQLAlchemy--> PostgreSQL
                                           |
                                           +--> private upload directory (never public)
                                           +--> spaCy matcher / TF-IDF / rule engine
                                           +--> Google Gemini SDK (optional, backend only)
```

Clean separation of concerns:

```text
backend/app/
  main.py          # app wiring, CORS, exception handlers
  config.py        # env-driven settings
  database.py      # engine, session, Base, get_db
  models/          # User, Resume, Job, Analysis + AI results, roadmaps, interviews (ORM)
  schemas/         # Pydantic request/response validation (including structured AI contracts)
  routers/         # HTTP endpoints only (auth, resumes, jobs, analyses, ai, learning, interview)
  services/        # auth, parsing, extraction, similarity, scoring, recommendations,
                   # Gemini wrapper, semantic review, explanations, improvements, roadmaps, interviews
  nlp/             # curated dictionary, aliases, spaCy PhraseMatcher
  utils/           # security, file validation, auth dependencies
  alembic/         # migrations
  tests/           # pytest suite (in-memory SQLite)
frontend/src/
  api/             # centralized Axios instance and endpoint modules
  components/      # reusable UI + Chart.js wrappers
  pages/           # route-level screens
  context/         # AuthContext
  hooks/           # useFetch, useSources
  utils/           # formatting helpers
  tests/           # Vitest + Testing Library
```

Every query for resumes, jobs, analyses, AI results, roadmaps and interview sessions is filtered by the authenticated user's ID. Missing/foreign records return `404` to avoid leaking ownership information. Uploaded files are written with UUID names into a private directory and are never mounted as static files.

## 4. Prerequisites

- Python 3.11 or newer (3.12 works; the project was validated on 3.12)
- Node.js 18+ and npm
- Docker Desktop (or a local PostgreSQL 14+ server)
- `pip` and `git`

Optional but recommended for best NLP accuracy: the spaCy English model:

```bash
python -m spacy download en_core_web_sm
```

The matcher falls back to `spacy.blank("en")` if the model is unavailable, so the application still starts and token-based matching still works.

## 5. Installation

### 5.1 Start PostgreSQL

Windows / macOS / Linux (from the repository root):

```bash
docker compose up -d postgres
```

This creates database `resume_analyzer`, user `postgres`, password `postgres`, exposed on port `5432`.

### 5.2 Backend

Windows PowerShell:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m spacy download en_core_web_sm
Copy-Item .env.example .env
python -m alembic upgrade head
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

macOS / Linux:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m spacy download en_core_web_sm
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Interactive API docs: <http://127.0.0.1:8000/docs>. Health check: <http://127.0.0.1:8000/health>.

### 5.3 Frontend

Windows PowerShell:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

macOS / Linux:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open <http://127.0.0.1:5173>. Register an account, upload a text-based resume, add a job description, review detected skills, then run an analysis.

### 5.4 Environment variables

`backend/.env`:

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL local URL | SQLAlchemy connection string |
| `SECRET_KEY` | dev placeholder | JWT signing key — **replace in production** |
| `ALGORITHM` | `HS256` | JWT algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | Access token lifetime |
| `CORS_ORIGINS` | localhost:5173 origins | Comma-separated allowed origins |
| `UPLOAD_DIR` | `uploads` | Private upload directory |
| `MAX_UPLOAD_BYTES` | `5242880` | 5 MB default limit |
| `SPACY_MODEL` | `en_core_web_sm` | spaCy pipeline name |
| `GEMINI_API_KEY` | empty | Optional backend-only Google Gemini key; leave blank to disable AI |
| `GEMINI_MODEL` | `gemini-2.0-flash` | Model name used by the official SDK |
| `GEMINI_ENABLED` | `true` | Set to `false` to disable AI without deleting the key |
| `GEMINI_TIMEOUT_SECONDS` | `30` | Model request timeout |
| `GEMINI_MAX_OUTPUT_TOKENS` | `4096` | Maximum structured response size |
| `GEMINI_TEMPERATURE` | `0.2` | Low temperature for consistent JSON |
| `AI_CACHE_TTL_SECONDS` | `3600` | Per-user response cache lifetime |
| `AI_RATE_LIMIT_PER_MINUTE` | `20` | Per-user sliding-window limit |
| `MAX_AI_TEXT_CHARS` | `12000` | Truncation limit for untrusted document text sent to Gemini |
| `MAX_INTERVIEW_QUESTIONS` | `10` | Maximum questions per generated session |

`frontend/.env`:

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://127.0.0.1:8000` | Backend base URL |

There are intentionally **no frontend Gemini variables**: the browser never receives the API key or calls Google directly.

Never commit `.env` files. `.gitignore` excludes them and uploaded files.

### 5.5 Enabling optional Gemini AI

1. `pip install -r requirements.txt` (already includes `google-genai>=1.0,<4.0`).
2. Edit `backend/.env`: set `GEMINI_API_KEY=your-key` and optionally choose a different `GEMINI_MODEL`.
3. Restart the backend and check `GET /api/ai/status` (or the capability banner in the UI). It reports availability and the model name — **never the key**.
4. Leave `GEMINI_API_KEY` blank to run entirely offline: every AI endpoint still works using deterministic fallbacks built from the existing text-based results.

The key is read only by the backend process. It is never sent to the browser, included in responses, or logged. Document text is wrapped as untrusted data, responses are requested as JSON and validated with Pydantic, non-allow-listed resource URLs are downgraded to search terms, and cache/rate-limit buckets are scoped to the authenticated user.

Run `python -m alembic upgrade head` after updating an existing database; revision `0002_ai_features` adds the AI result, review, roadmap, progress, interview session and answer tables with portable JSON/JSONB columns. Downgrade is supported with `python -m alembic downgrade 0001`.

### 5.6 AI behavior and limitations

- Original spaCy/TF-IDF detection and numeric scores are never modified by Gemini. AI results are saved in separate tables and labeled by `source` (`gemini` or `fallback`).
- Semantic review uses `Direct Match`, `Related Evidence`, `Not Detected` and `Needs Review`. Related technologies are **not** treated as equivalent skills, and `Not Detected` means only that the resume text did not establish the skill.
- Every AI suggestion can be accepted, rejected or edited by the user before it is considered useful. Resume wording suggestions must point to existing resume evidence and never invent experience or skills.
- Gap explanations and recommendations degrade to deterministic rule-based output when Gemini is disabled, unavailable, rate-limited or returns invalid JSON. Section analysis provides observations only — it does **not** produce a hiring or employability score.
- Learning roadmaps record study progress per topic. Marking a topic done does **not** mark the underlying skill as acquired or change any analysis result.
- Interview questions are practice prompts generated from the user's own resume and job description; they are not predictions of real interview questions. Answer feedback is educational, not a hiring decision or probability.
- AI output can still be wrong. Users should verify claims and resources before relying on them; model output is never used to make employment decisions about others.

## 6. API documentation

All endpoints except registration, login and the public `GET /api/ai/status` capability check require `Authorization: Bearer <access_token>`.

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/auth/register` | Create account (`name`, `email`, `password`, `confirm_password`) |
| POST | `/api/auth/login` | Obtain JWT access token |
| GET | `/api/auth/me` | Current user |
| POST | `/api/auth/logout` | Client-side token discard contract |
| POST | `/api/resumes/upload` | Multipart upload (`file`), PDF/DOCX |
| GET | `/api/resumes` | List current user's resumes |
| GET | `/api/resumes/{id}` | Resume details including extracted text |
| DELETE | `/api/resumes/{id}` | Delete resume and private file |
| POST | `/api/jobs` | Save job (`title`, `company`, `description`) |
| GET | `/api/jobs` | List saved jobs |
| GET | `/api/jobs/{id}` | Job details and detected skills |
| PUT | `/api/jobs/{id}/skills` | Review detected / mandatory / preferred skills |
| DELETE | `/api/jobs/{id}` | Delete job |
| POST | `/api/analyses` | Run analysis (`resume_id`, `job_id`) |
| GET | `/api/analyses` | Analysis history |
| GET | `/api/analyses/dashboard` | Counts, averages, trend, category data, latest skill groups |
| GET | `/api/analyses/compare/{first}/{second}` | Compare two analyses |
| GET | `/api/analyses/{id}` | Full stored analysis result |
| DELETE | `/api/analyses/{id}` | Delete analysis |
| GET | `/api/ai/status` | Public capability status (no key or secrets) |
| POST | `/api/ai/semantic-analysis` | Separate semantic classification of job requirements (`resume_id`, `job_id`, optional `analysis_id`) |
| POST | `/api/ai/explanations` | AI gap explanations for a saved analysis |
| POST | `/api/ai/recommendations` | Personalized recommendations with rule-based fallback |
| POST | `/api/ai/resume-improvements` | Grounded, reviewable wording suggestions |
| POST | `/api/ai/resume-section-analysis` | Text-only section observations; no hiring score |
| GET | `/api/ai/results` | List stored AI results (optional `kind`, `analysis_id`) |
| GET | `/api/ai/results/{id}` | One stored AI result with reviews |
| PUT | `/api/ai/results/{id}/suggestions/{item_key}/review` | Accept, reject or edit a stored suggestion |
| POST | `/api/learning/roadmap/generate` | Generate and persist a roadmap |
| GET | `/api/learning/roadmap` | Latest roadmap |
| GET | `/api/learning/roadmaps` | Roadmap list |
| GET | `/api/learning/roadmap/{id}` | One owned roadmap |
| GET | `/api/learning/roadmap/{id}/progress` | Per-topic progress (with acquisition disclaimer) |
| PUT | `/api/learning/roadmap/{id}/progress` | Mark a topic done/not done |
| POST | `/api/interview/generate` | Generate and persist practice questions |
| GET | `/api/interview/history` | Owned interview sessions |
| GET | `/api/interview/sessions/{id}` | One owned session |
| POST | `/api/interview/{id}/evaluate` | Store and evaluate a practice answer |

Status codes follow REST conventions: `201` create, `204` delete, `400` invalid upload, `401` unauthenticated/invalid token, `404` missing or not owned, `409` duplicate email, `413` oversized upload, `422` validation or unparsable document.

OpenAPI docs are generated automatically at `/docs` and `/openapi.json`.

## 7. Testing

Backend (from `backend/`, with the virtual environment active):

```bash
pytest
```

Tests use an in-memory SQLite database and a temporary upload directory; no PostgreSQL, real Gemini key or production data is required. Coverage includes registration, login, JWT validation, ownership, uploads, invalid files, PDF/DOCX extraction, skill extraction and aliases, comparison, coverage, weighted coverage, TF-IDF similarity, recommendations, analysis creation/history/deletion, dashboard aggregation, Gemini request/validation/safety/rate-limit behavior, AI endpoints, fallbacks, review, roadmaps, progress and interviews.

Frontend (from `frontend/`):

```bash
npm test
npm run build
```

Tests cover login and registration forms, resume upload validation, job creation and skill review, analysis result rendering, protected routes, navigation, AI resume improvement/review, separate AI sections, learning roadmap progress, interview generation and mock-interview evaluation. All HTTP APIs (including Gemini-backed endpoints) are mocked; no backend or API key needs to be running.

## 8. Security notes

- Passwords are hashed with Argon2 (`argon2-cffi`); hashes are never returned by any endpoint.
- JWTs are signed with `HS256` using a secret from the environment and include `exp`/`iat`.
- All database access uses SQLAlchemy ORM/parameterized queries.
- Pydantic validates every request body; FastAPI returns structured `422` responses.
- Uploads are limited to 5 MB by default, checked by extension **and** magic bytes/ZIP structure, stored under UUID filenames in a private directory, and never exposed as static files.
- CORS allows only configured origins.
- Generic 500 errors are logged without request bodies; resume content, passwords and tokens are never logged.
- Ownership is enforced on every resume, job, analysis, AI result, roadmap and interview lookup; unauthorized IDs return `404`.
- The Gemini key is read only by backend settings, never serialized into API responses, logs, frontend bundles or tests.
- Untrusted resume/job text is delimited as data in model prompts; non-allow-listed resource URLs are downgraded to search terms.
- AI cache and rate-limit buckets are keyed by the authenticated user, and structured model output is validated with Pydantic before being stored.

For production: generate a strong `SECRET_KEY`, use a non-default database password, terminate TLS, add rate limiting on auth/upload endpoints, restrict Gemini usage/cost at the provider, and consider short-lived refresh tokens.

## 9. Known limitations

- **No OCR:** image-only/scanned PDFs are rejected; only documents with a text layer work.
- **Curated dictionary:** skill detection only covers the curated skills and aliases in `backend/app/nlp/skill_dictionary.py` and `skill_aliases.py`; it does not infer arbitrary skills.
- **Lexical similarity:** TF-IDF cosine similarity measures wording overlap, not semantics, and can be low for equally capable candidates who describe work differently.
- **No predictions:** the tool intentionally does not score candidate quality or hiring chances.
- **Stateless JWT logout:** tokens remain valid until expiry if copied elsewhere; the client discards its token on logout.
- **Single-process development startup:** `Base.metadata.create_all` runs at import for convenience; Alembic is the migration source of truth for schema changes.
- Ambiguous short tokens such as "Go" may occasionally match ordinary prose; users can review and edit job skills before analysis.
- **Gemini is optional and non-deterministic:** availability depends on a valid backend key and provider uptime; invalid or unsuccessful responses fall back to deterministic rules, and `source` always identifies which path produced a result.
- AI classifications and suggestions can be mistaken; they are advisory, must be reviewed, and never overwrite the original detection/scoring result.
- Roadmap progress is a study log, not proof of skill acquisition; interview feedback is practice guidance, not a hiring signal.

## 10. License / disclaimer

Provided as a complete reference implementation. Use it as a transparency aid for your own resume preparation. Never use it to make employment decisions about other people, and never add unearned skills to a resume.
