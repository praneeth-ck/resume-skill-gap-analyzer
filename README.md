# Resume Skill Gap Analyzer

A full-stack application that compares a resume against a job description and reports **transparent document-comparison signals**: which requirements are directly supported, which have related evidence, which were not detected, what to learn next, and how to improve resume wording without inventing experience.

Google Gemini is the only semantic-intelligence engine. It is called **exclusively from the backend**; API keys never reach the browser. There is no keyword-matching fallback, no TF-IDF/cosine-similarity substitute, and no fabricated AI result when Gemini is unavailable.

---

## Contents

- [Features](#features)
- [Transparency and AI rules](#transparency-and-ai-rules)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Quick start with Docker Compose](#quick-start-with-docker-compose)
- [Local development](#local-development)
- [Configuration](#configuration)
- [Database and migrations](#database-and-migrations)
- [Tests](#tests)
- [API reference](#api-reference)
- [Security model](#security-model)
- [Design decisions and limitations](#design-decisions-and-limitations)
- [Troubleshooting](#troubleshooting)

---

## Features

| Area | What it provides |
| --- | --- |
| Authentication | Register, login, profile update, logout with server-side token revocation. Argon2 password hashing, JWT bearer access tokens. |
| Resume ingestion | PDF/DOCX upload, server-side text extraction with PyMuPDF/python-docx, private storage, resume selection and deletion. |
| Job descriptions | Create jobs, edit descriptions, AI requirement extraction, manual requirement review/edit, retry extraction. |
| Semantic analysis | Gemini compares resume and job requirements, classifies each requirement, returns evidence and an overall assessment. |
| Transparent metrics | Skill coverage, weighted coverage, mandatory/preferred coverage, semantic evidence counts, and a clearly labelled experimental overall estimate. |
| Gap explanations | Per-gap explanations of why a requirement matters, what evidence exists, what is missing, and a learning direction. |
| Recommendations | Prioritised learning plan with objectives, prerequisites, resources, exercises, and project ideas. |
| Resume improvements | Grounded wording suggestions tied to exact resume excerpts, with accept/reject/edit review state. |
| Section analysis | Section-by-section observations, strengths, missing information, and clarity advice. |
| Learning roadmap | Persistent phased roadmap with topics, progress tracking, and completion history. |
| Interview practice | Gemini-generated practice questions and answer feedback. |
| Dashboard | Resume/job/analysis counts, trend data, classification breakdown, and recent learning activity. |
| Analysis comparison | Side-by-side comparison of two immutable analysis versions with metric deltas. |

Frontend pages: landing, login, register, dashboard, resumes, jobs, analyses, analysis detail, compare, roadmap, interview, interview session, profile. Dark/light theme, charts, toasts, protected routes, and responsive layout are included.

---

## Transparency and AI rules

### Classification labels

Every compared requirement is labelled as exactly one of:

- `direct_match` — resume evidence directly establishes the requirement.
- `related_evidence` — supporting but **not equivalent** evidence (for example React for a Next.js requirement).
- `not_detected` — no supporting evidence was found.
- `needs_review` — wording or evidence is ambiguous enough that a human should review it.

`related_evidence` is **never** counted as a direct match. `needs_review` is not counted as a match either.

### Metric definitions

Let `mandatory` and `preferred` be the job requirements in those two classifications:

```text
skill_coverage      = direct matches / all mandatory + preferred requirements
mandatory_coverage  = direct mandatory matches / mandatory requirements
preferred_coverage  = direct preferred matches / preferred requirements

weighted_coverage   = (2 × direct mandatory + 1 × direct preferred)
                      -------------------------------------------------
                      (2 × mandatory + 1 × preferred)

overall_estimate    = 0.7 × weighted_coverage + 0.3 × Gemini semantic similarity score
```

Coverage metrics are percentages in `0..100`. The overall estimate is also `0..100`. If there are no mandatory or preferred requirements, coverage and overall values are `null` and the API explains why.

> **Important:** the overall estimate is an experimental document-comparison signal. It is **not** an employability score, candidate-quality score, hiring probability, interview probability, or prediction of any outcome. The UI and API include this disclaimer wherever the estimate appears.

### Other guarantees

- **Analyses are immutable.** Editing job requirements does not mutate an existing analysis. Create a revision with `revision_of_id` to produce a new version.
- **Improvements are grounded.** Gemini is instructed to quote exact resume excerpts and is forbidden from inventing experience, employers, projects, certifications, or metrics. Suggestions are reviewable, not applied automatically.
- **Roadmap progress is study tracking only.** Marking a topic complete never changes a skill classification or an analysis metric.
- **No fake AI fallback.** If Gemini is not configured or the provider fails after retries, the API returns an explicit error (`503`, `502`, `504`, or `429`). It does not substitute keyword matching or invented content.
- **Prompt-injection defenses.** Resume and job text are untrusted data, wrapped in delimiters, with embedded XML/HTML-like tags neutralized. The system instruction tells Gemini to ignore instructions inside documents.

---

## Tech stack

**Frontend**

- React 18 + TypeScript + Vite
- Tailwind CSS
- Axios
- React Router
- React Hook Form + Zod
- Chart.js + react-chartjs-2
- Lucide icons
- React Hot Toast
- Vitest + React Testing Library

**Backend**

- FastAPI + Uvicorn
- SQLAlchemy 2 (typed ORM)
- Pydantic v2 + pydantic-settings
- PostgreSQL (`psycopg` 3)
- Alembic migrations
- JWT (`python-jose`) + Argon2 (`argon2-cffi`)
- Google Gen AI SDK (`google-genai`)
- PyMuPDF + python-docx
- pytest

**Runtime**

- Docker Compose: PostgreSQL 16, FastAPI, nginx-served frontend

---

## Repository layout

```text
resume-skill-gap-analyzer/
├── backend/
│   ├── alembic/                  # migration environment and versions
│   ├── app/
│   │   ├── models/               # SQLAlchemy ORM models
│   │   ├── routers/              # FastAPI route modules
│   │   ├── schemas/              # Pydantic request/response and AI contracts
│   │   ├── services/             # domain logic, Gemini integration, metrics
│   │   ├── utils/                # auth, dependencies, validation, rate limiting
│   │   ├── config.py             # environment settings
│   │   ├── database.py           # engine/session/Base
│   │   └── main.py               # app wiring, CORS, exception handlers, health
│   ├── tests/                    # pytest suite (SQLite, mocked Gemini)
│   ├── Dockerfile
│   ├── docker-entrypoint.sh      # runs `alembic upgrade head`, then Uvicorn
│   ├── alembic.ini
│   ├── pytest.ini
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/           # shared UI, layout, charts, AI panels
│   │   ├── context/              # auth and theme providers
│   │   ├── lib/                  # Axios client, types, formatting
│   │   ├── pages/                # route-level pages
│   │   ├── test/                 # Vitest setup and helpers
│   │   └── App.tsx
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   ├── vite.config.ts
│   └── .env.example
├── docker-compose.yml
├── .env.example                  # Docker Compose defaults
└── README.md
```

---

## Quick start with Docker Compose

### Prerequisites

- Docker Desktop with Compose v2
- A Gemini API key (optional to run the app; required for AI features)

### 1. Configure environment

From the repository root:

**Windows PowerShell**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux**

```bash
cp .env.example .env
```

Edit `.env` and at minimum set:

```dotenv
JWT_SECRET=some-long-random-secret-at-least-32-characters
GEMINI_API_KEY=your-google-ai-studio-key
```

A Gemini key can be created in Google AI Studio. Leave `GEMINI_API_KEY` blank if you only want to exercise non-AI features; AI endpoints will return a clear `503` instead of faking a result.

### 2. Start the stack

```bash
docker compose up --build
```

The backend entrypoint runs `alembic upgrade head` automatically before starting Uvicorn.

### 3. Open the app

| Service | URL |
| --- | --- |
| Web app | http://localhost:8080 |
| API | http://localhost:8000 |
| Swagger UI | http://localhost:8000/docs |
| Health | http://localhost:8000/health |

The nginx container proxies `/api/*` to the backend, so the browser talks to the same origin and CORS is not involved in the Docker setup.

### 4. Stop / reset

```bash
docker compose down          # stop containers, keep data
docker compose down -v       # stop and delete PostgreSQL + stored resumes
```

---

## Local development

### Prerequisites

- Python 3.12 (3.13 also works; 3.11+ is recommended)
- Node.js 20+
- PostgreSQL 16 running locally, or a PostgreSQL container (command below)
- A Gemini API key (optional)

### 1. Start PostgreSQL

If you do not already have PostgreSQL:

```bash
docker run --name rsga-postgres \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=resume_gap \
  -p 5432:5432 \
  -d postgres:16-alpine
```

The default connection string is:

```text
postgresql+psycopg://postgres:postgres@localhost:5432/resume_gap
```

### 2. Backend

**Windows PowerShell**

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit .env: set DATABASE_URL, JWT_SECRET, and GEMINI_API_KEY
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

**macOS / Linux**

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
cp .env.example .env
# Edit .env: set DATABASE_URL, JWT_SECRET, and GEMINI_API_KEY
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Verify:

```bash
curl http://localhost:8000/health
curl http://localhost:8000/api/ai/status
```

### 3. Frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env        # Windows: Copy-Item .env.example .env
npm run dev
```

Open http://localhost:5173.

There are two valid API configurations:

1. **Use the Vite proxy (recommended):** leave `VITE_API_URL` unset or empty. Requests to `/api` are proxied to `http://localhost:8000`.
2. **Call the backend directly:** set `VITE_API_URL=http://localhost:8000/api` (the value in `.env.example`). The backend must allow the frontend origin in `CORS_ORIGINS`; the default already includes `http://localhost:5173`.

If `npm run ...` is blocked by PowerShell execution policy on Windows, prefix commands with `cmd /c`:

```powershell
cmd /c "npm run dev"
```

---

## Configuration

### Backend environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_NAME` | `Resume Skill Gap Analyzer` | Display name in API metadata. |
| `ENVIRONMENT` | `development` | Runtime environment label. |
| `DATABASE_URL` | `postgresql+psycopg://postgres:postgres@localhost:5432/resume_gap` | SQLAlchemy database URL. |
| `JWT_SECRET` | development placeholder | **Must be changed** for any real deployment. |
| `JWT_ALGORITHM` | `HS256` | JWT signing algorithm. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | Access-token lifetime. |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated allowed browser origins. |
| `STORAGE_DIR` | `./storage` | Private directory for uploaded resumes. |
| `MAX_UPLOAD_BYTES` | `5242880` | Upload limit (5 MB). |
| `GEMINI_API_KEY` | empty | Google Gemini key; server-side only. |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model ID. |
| `GEMINI_ENABLED` | `true` | Set `false` to explicitly disable AI calls. |
| `GEMINI_TIMEOUT_SECONDS` | `45` | Per-request provider timeout. |
| `GEMINI_MAX_OUTPUT_TOKENS` | `8192` | Structured-output token ceiling. |
| `GEMINI_TEMPERATURE` | `0.2` | Generation temperature. |
| `MAX_AI_TEXT_CHARS` | `20000` | Maximum document characters sent to Gemini. |
| `AI_RATE_LIMIT_PER_MINUTE` | `30` | Per-user limit for AI-backed endpoints. |

Copy `backend/.env.example` to `backend/.env`. The backend loads `.env` from its working directory.

### Frontend environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `/api` | API base URL. Use `/api` with the Vite/nginx proxy, or an absolute URL for direct calls. |

Copy `frontend/.env.example` to `frontend/.env` only if you want to override the default.

### Gemini setup

1. Create a key in Google AI Studio.
2. Put it in `backend/.env` as `GEMINI_API_KEY=...` (never in a `VITE_*` variable).
3. Restart the backend.
4. Check `GET /api/ai/status`. It returns `enabled`, `configured`, `available`, `model`, and a human-readable message. It never returns the key.

AI-backed requests use structured output validated by Pydantic schemas, with up to 3 attempts, a provider timeout, rate-limit handling, JSON extraction/validation, and sanitized errors.

---

## Database and migrations

Alembic is configured in `backend/alembic/env.py` and reads `DATABASE_URL` from application settings.

```bash
cd backend

alembic upgrade head       # apply all migrations
alembic current            # show current revision
alembic revision --autogenerate -m "describe change"
alembic downgrade -1       # roll back one revision
```

The initial migration is `backend/alembic/versions/437b377403ef_initial_schema.py`.

To use SQLite for a quick local smoke test instead of PostgreSQL:

```dotenv
DATABASE_URL=sqlite:///./local.db
```

Then run `alembic upgrade head`. PostgreSQL is still the intended production database.

---

## Tests

### Backend

```bash
cd backend
.\.venv\Scripts\python.exe -m pytest -q     # Windows
# source .venv/bin/activate && pytest -q    # macOS/Linux
```

The backend suite uses an in-memory SQLite database and mocks Gemini. **No real Gemini API key is required.** It covers authentication, ownership isolation, upload validation, job requirement handling, analysis metrics and immutability, AI result review, roadmap progress, interview flows, and Gemini validation/error handling.

### Frontend

```bash
cd frontend
npm test
npm run build
```

Vitest uses jsdom and React Testing Library. Axios is mocked; the suite covers shared UI behaviour, routing/auth guards, and registration validation. `npm run build` runs TypeScript project builds followed by a production Vite build.

The current checked-in suites contain 40 backend tests and 12 frontend tests.

---

## API reference

Base path: `/api`. All routes except register, login, health, and AI status require an `Authorization: Bearer <token>` header.

Ownership is enforced on every user-owned resource. A record that belongs to another user is reported as **404 Not Found**, not 403, to avoid leaking existence.

### Authentication

| Method | Path | Body / notes |
| --- | --- | --- |
| `POST` | `/api/auth/register` | `{ email, password, full_name? }` → token + user |
| `POST` | `/api/auth/login` | `{ email, password }` → token + user |
| `GET` | `/api/auth/me` | Current user |
| `PUT` | `/api/auth/me` | `{ full_name? }` |
| `POST` | `/api/auth/logout` | Revokes all existing tokens for the user via token-version increment |

### Resumes

| Method | Path | Body / notes |
| --- | --- | --- |
| `POST` | `/api/resumes/upload` | `multipart/form-data`: `file`, optional `make_selected` (default `true`) |
| `GET` | `/api/resumes` | List resumes |
| `GET` | `/api/resumes/{resume_id}` | Resume detail and extracted text |
| `PUT` | `/api/resumes/{resume_id}/select` | Mark as selected resume |
| `DELETE` | `/api/resumes/{resume_id}` | Delete resume and stored file |

### Jobs

| Method | Path | Body / notes |
| --- | --- | --- |
| `POST` | `/api/jobs` | `{ title, company?, description, extract_requirements? }` |
| `GET` | `/api/jobs` | List jobs |
| `GET` | `/api/jobs/{job_id}` | Job detail with requirements |
| `PUT` | `/api/jobs/{job_id}` | Update title/company/description |
| `PUT` | `/api/jobs/{job_id}/skills` | Replace reviewed requirements |
| `POST` | `/api/jobs/{job_id}/extract` | Retry Gemini requirement extraction |
| `DELETE` | `/api/jobs/{job_id}` | Delete job |

Job creation persists the job even if AI extraction fails. No requirements are fabricated; use the extract endpoint to retry.

### Analyses

| Method | Path | Body / notes |
| --- | --- | --- |
| `POST` | `/api/analyses` | `{ resume_id, job_id, revision_of_id? }` |
| `GET` | `/api/analyses` | List analyses |
| `GET` | `/api/analyses/dashboard` | Dashboard aggregates and trends |
| `GET` | `/api/analyses/compare/{first_id}/{second_id}` | Compare two analyses and metric deltas |
| `GET` | `/api/analyses/{analysis_id}` | Full immutable analysis |
| `DELETE` | `/api/analyses/{analysis_id}` | Delete analysis |

An analysis requires reviewed mandatory/preferred requirements. Every such requirement receives exactly one comparison; requirement IDs from the database are authoritative. To re-analyse after editing requirements, create a new analysis with `revision_of_id` pointing at the previous version.

### Gemini AI

| Method | Path | Body / notes |
| --- | --- | --- |
| `GET` | `/api/ai/status` | Configuration/availability status |
| `POST` | `/api/ai/semantic-analysis` | `{ resume_id, job_id }` — preview comparison without persisting |
| `POST` | `/api/ai/explanations` | `{ analysis_id }` |
| `POST` | `/api/ai/recommendations` | `{ analysis_id }` |
| `POST` | `/api/ai/resume-improvements` | `{ resume_id, analysis_id? }` |
| `POST` | `/api/ai/resume-section-analysis` | `{ resume_id }` |
| `GET` | `/api/ai/results` | Optional `result_type` filter |
| `GET` | `/api/ai/results/{result_id}` | One stored AI result |
| `PUT` | `/api/ai/results/{result_id}/suggestions/{item_key}/review` | `{ status, edited_text? }` |

AI errors are explicit:

| Status | Code | Meaning |
| --- | --- | --- |
| `429` | `ai_rate_limited` | Per-user AI rate limit exceeded |
| `502` | `ai_invalid_response` | Gemini returned content that failed schema validation |
| `503` | `ai_unavailable` | Gemini disabled/not configured or client unavailable |
| `504` | `ai_timeout` | Provider timeout after retries |

### Learning roadmaps

| Method | Path | Body / notes |
| --- | --- | --- |
| `POST` | `/api/learning/roadmap/generate` | `{ analysis_id }` |
| `GET` | `/api/learning/roadmap` | Current/latest roadmap |
| `GET` | `/api/learning/roadmaps` | All roadmaps |
| `GET` | `/api/learning/roadmap/{roadmap_id}` | Roadmap detail |
| `GET` | `/api/learning/roadmap/{roadmap_id}/progress` | Progress summary |
| `PUT` | `/api/learning/roadmap/{roadmap_id}/progress` | `{ topic_id, completed }` |

Progress is study tracking only. It never modifies analysis classifications or metrics.

### Interview practice

| Method | Path | Body / notes |
| --- | --- | --- |
| `POST` | `/api/interview/generate` | `{ analysis_id, question_count? }` (3–20, default 8) |
| `GET` | `/api/interview/history` | Session history |
| `GET` | `/api/interview/sessions/{session_id}` | Session detail |
| `POST` | `/api/interview/{session_id}/evaluate` | `{ answers: [{ question_id, answer_text }] }` |

Interview feedback is educational practice guidance, not a hiring prediction.

### System

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/health` | Root health check |
| `GET` | `/api/health` | API-prefixed health check |

### Minimal API flow

```bash
# 1. Register
curl -X POST http://localhost:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"you@example.com","password":"strong-password"}'

# 2. Upload a resume (use the access_token from step 1)
curl -X POST http://localhost:8000/api/resumes/upload \
  -H "Authorization: Bearer <token>" \
  -F "file=@resume.pdf"

# 3. Create a job (Gemini extracts requirements when configured)
curl -X POST http://localhost:8000/api/jobs \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Backend Engineer","company":"Example","description":"<job description text>"}'

# 4. Create an analysis
curl -X POST http://localhost:8000/api/analyses \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"resume_id":"<resume-id>","job_id":"<job-id>"}'
```

The full interactive contract is available at `/docs` (Swagger UI) and `/redoc`.

---

## Security model

- **Passwords:** Argon2 hashing; passwords are never logged or returned.
- **Tokens:** signed JWTs with expiry. Logout increments `User.token_version`, immediately revoking all previously issued tokens for that user.
- **Ownership:** every query for resumes, jobs, analyses, AI results, roadmaps, and interview sessions is scoped by the authenticated user. Foreign records return 404.
- **Private files:** uploads are stored under `STORAGE_DIR` with UUID-based filenames. There is no static file mount or download endpoint; extracted text is returned only through authenticated resume endpoints.
- **Upload validation:** extension allowlist (`.pdf`, `.docx`), 5 MB limit, PDF `%PDF-` magic bytes, DOCX ZIP validity and required Word parts, plus empty/unreadable text rejection.
- **Prompt injection:** document text is explicitly treated as untrusted, delimited, and stripped of tag-like breakout sequences. Gemini is instructed to ignore embedded instructions.
- **Rate limiting:** AI-backed endpoints are limited per user (default 30 requests/minute). Exceeding the limit returns 429 with `Retry-After`.
- **CORS:** explicit origin allowlist, limited methods/headers, no credentials.
- **Logging:** request bodies, passwords, tokens, and document content are not logged. Unexpected errors return a generic message while details stay in server logs.
- **Error shape:** consistent `{ "detail": "...", "code": "..." }`; validation errors do not echo raw input values.
- **Secrets:** Gemini and JWT secrets live only in backend environment variables. Frontend code contains no AI credentials.

For multi-worker or multi-instance deployments, replace the in-process rate limiter in `backend/app/utils/rate_limit.py` with a shared store such as Redis.

---

## Design decisions and limitations

- **Gemini is the only semantic engine.** No spaCy, scikit-learn, TF-IDF, cosine similarity, keyword rules, OpenAI, or other external AI providers are used.
- **AI results are persisted as structured JSON** with model name and metadata, so results can be reviewed later. Resume suggestions receive backend-assigned item keys and separate review rows.
- **Analyses are versioned by explicit revision,** not mutated in place. This preserves auditability of past results.
- **Job creation is resilient:** a failed extraction does not discard the job description; it leaves requirements empty and lets the user retry.
- **Resource links are constrained:** only official documentation URLs from an allowlist are emitted as URLs; otherwise the API returns a descriptive search query instead of a possibly unsafe link.
- **Text-based documents only.** Scanned PDFs without an OCR text layer are rejected with an actionable message.
- **Single-provider design.** Gemini outages surface as explicit errors; there is intentionally no local fallback.
- **Rate limiting is per process.** Use a shared backend for production scale.
- **Not a hiring tool.** Metrics describe document overlap, not person quality or future performance.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `503 ai_unavailable` | Set `GEMINI_API_KEY` in `backend/.env` (or root `.env` for Compose), keep `GEMINI_ENABLED=true`, restart the backend, and check `/api/ai/status`. |
| `502 ai_invalid_response` | Gemini returned non-conforming JSON after retries. Try again or switch `GEMINI_MODEL` to a supported structured-output model. |
| `504 ai_timeout` | Increase `GEMINI_TIMEOUT_SECONDS` and retry. |
| Frontend cannot reach API | Use the Vite proxy by removing `VITE_API_URL`, or add the frontend origin to `CORS_ORIGINS`. |
| `alembic upgrade head` cannot connect | Ensure PostgreSQL is running and `DATABASE_URL` uses `postgresql+psycopg://`. |
| Upload rejected as scanned PDF | Use a text-based PDF or run OCR before uploading. |
| `npm` scripts blocked in PowerShell | Use `cmd /c "npm run build"`, `cmd /c "npm test"`, etc. |
| Port already in use | Change the published ports in `docker-compose.yml` or stop the conflicting service. |
| Docker frontend shows API errors | Confirm the backend health check is passing and that nginx can resolve the `backend` service name. |

---

## License

This project is provided as a complete reference implementation. Add a license file appropriate for your use before distributing it.
