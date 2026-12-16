# Portfolio Backend API

FastAPI backend for a personal developer portfolio powered by async SQLAlchemy 2.0, PostgreSQL (Neon-ready), Alembic, Argon2id, JWT, SlowAPI, Cloudinary, and SMTP / WazobiaMail email notifications.

## Architecture

```text
backend/
├── app/
│   ├── main.py                # App factory, lifespan, middleware, OpenAPI tags, /api/v1 mounts
│   ├── core/
│   │   ├── cache.py           # Shared in-memory TTLCache (deep-copied hits)
│   │   ├── cloudinary.py      # Async Cloudinary image upload + MIME & magic-byte validation
│   │   ├── config.py          # pydantic-settings BaseSettings + cached get_settings()
│   │   ├── database.py        # Async SQLAlchemy 2.0 engine (pooler-safe), SessionLocal, Base, get_db
│   │   ├── dependencies.py    # Database and CurrentAdmin FastAPI dependencies
│   │   ├── email.py           # Reusable email service (SMTP + WazobiaMail HTTP API + HTML templates)
│   │   ├── exceptions.py      # ServiceError domain exception
│   │   └── rate_limit.py      # slowapi Limiter instance
│   ├── auth/                  # Admin model, Argon2/JWT security, login/me endpoints, CLI seed script
│   ├── projects/              # Projects CRUD, auto-slugs, publish/feature/order, skills M2M, Cloudinary upload
│   ├── skills/                # Skills CRUD, category grouping/filtering, safe project-link cleanup on delete
│   ├── experience/            # Work experience CRUD, date/current validation, display ordering
│   ├── education/             # Education CRUD, date-range validation
│   ├── contact/               # Rate-limited public contact form, admin inbox, best-effort email alerts
│   └── site_settings/         # Singleton portfolio profile settings + Cloudinary profile image upload
├── alembic/
│   ├── env.py                 # Async Alembic config wired to Base.metadata and get_settings()
│   └── versions/              # Sequential dated migrations
├── tests/                     # Isolated async Pytest suite (in-memory SQLite + mocks)
├── .env.example
└── pyproject.toml
```

## Prerequisites

- Python 3.13+
- [uv](https://docs.astral.sh/uv/)
- PostgreSQL database (e.g., Neon or local PostgreSQL)

## Environment Variables

Copy `.env.example` to `.env` and populate your values (never commit `.env`):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `APP_NAME` | No | `Portfolio API` | OpenAPI title |
| `APP_ENV` | No | `development` | Environment (`development`, `staging`, `production`). Swagger UI is disabled in `production`. |
| `DEBUG` | No | `false` | Enables FastAPI debug mode and SQLAlchemy SQL echo |
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string (`postgresql://` or `postgresql+asyncpg://`; Neon `sslmode=require` & `-pooler` URLs are normalized automatically) |
| `CORS_ORIGINS` | No | `["http://localhost:5173"]` | JSON array of allowed frontend origins |
| `RATE_LIMIT_DEFAULT` | No | `60/minute` | Global SlowAPI rate limit |
| `AUTH_RATE_LIMIT` | No | `5/minute` | Rate limit for `POST /api/v1/auth/login` |
| `CONTACT_RATE_LIMIT` | No | `5/minute` | Rate limit for `POST /api/v1/public/contact` |
| `JWT_SECRET_KEY` | **Yes** | — | Signing secret (minimum 32 characters; generate with `python -c "import secrets; print(secrets.token_urlsafe(48))"`) |
| `JWT_ALGORITHM` | No | `HS256` | JWT signing algorithm |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | No | `60` | Access token lifetime in minutes |
| `INITIAL_ADMIN_EMAIL` | CLI only | — | Used only by `app.auth.seed_admin` |
| `INITIAL_ADMIN_PASSWORD` | CLI only | — | Used only by `app.auth.seed_admin` (min 8 characters) |
| `CLOUDINARY_CLOUD_NAME` | For uploads | — | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | For uploads | — | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | For uploads | — | Cloudinary API secret |
| `CLOUDINARY_UPLOAD_FOLDER` | No | `portfolio/projects` | Default Cloudinary folder for project images |
| `CONTACT_NOTIFICATION_EMAIL` | For alerts | — | Owner email address receiving new contact notifications |
| `MAIL_FROM_EMAIL` | For alerts | — | Sender address for notification emails |
| `WAZOBIA_MAIL_SENDING_API_KEY` | Optional | — | WazobiaMail HTTP API key (used when `SMTP_HOST` is unset) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USERNAME` / `SMTP_PASSWORD` / `SMTP_USE_TLS` / `SMTP_USE_SSL` | Optional | — | Standard SMTP server configuration (takes precedence over WazobiaMail API when `SMTP_HOST` is set) |

## Setup & Database Migrations

```powershell
cd backend
uv sync
```

Apply all migrations to your PostgreSQL database:

```powershell
uv run alembic upgrade head
```

Check current applied revision and verify no schema drift:

```powershell
uv run alembic current
uv run alembic check
```

## Creating the Initial Admin Account

Public registration is intentionally disabled. Create the first admin account via the idempotent CLI script:

```powershell
cd backend
$env:INITIAL_ADMIN_EMAIL="you@example.com"
$env:INITIAL_ADMIN_PASSWORD="your-strong-password"
uv run python -m app.auth.seed_admin
Remove-Item Env:INITIAL_ADMIN_EMAIL, Env:INITIAL_ADMIN_PASSWORD
```

## Running the Application

```powershell
cd backend
uv run uvicorn app.main:app --reload
```

Interactive documentation (non-production environments):
- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`

## Deploying to Render

A Render Blueprint is provided in the repository root (`../render.yaml`), or you can configure a Web Service manually with:

- **Root Directory**: `backend`
- **Build Command**: `uv sync --frozen --no-dev`
- **Start Command**: `uv run --no-dev uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips="*"`
- **Pre-Deploy Command (optional)**: `uv run --no-dev alembic upgrade head`
- **Health Check Path**: `/api/v1/health`

Set `APP_ENV=production` and `DEBUG=false` along with `DATABASE_URL`, `JWT_SECRET_KEY`, `CORS_ORIGINS`, Cloudinary, and email environment variables in Render's Environment tab. Production mode automatically forces `debug=False` and disables Swagger/OpenAPI routes.

## Testing & Code Quality

Tests run completely isolated from `.env` using an in-memory SQLite async database and mocked external providers:

```powershell
cd backend
uv run python -m compileall -q app
uv run ruff check app tests alembic
uv run pytest -v
```

## API Endpoints

All endpoints are mounted under `/api/v1`. Admin endpoints require `Authorization: Bearer <access_token>`.

### Health & Auth
- `GET /api/v1/health` — Service health check (rate-limit exempt)
- `POST /api/v1/auth/login` — Admin login (Argon2id verification, rate-limited, returns JWT)
- `GET /api/v1/auth/me` — Retrieve authenticated admin profile

### Projects
- `GET /api/v1/public/projects` — List published projects (`?is_featured=&skill_id=&search=&page=&page_size=`)
- `GET /api/v1/public/projects/{slug}` — Retrieve a published project by slug (`404` for drafts)
- `POST /api/v1/admin/projects` — Create project (auto-generates unique slug if omitted)
- `POST /api/v1/admin/projects/upload-image` — Upload project image to Cloudinary
- `GET /api/v1/admin/projects` — List all projects including drafts (`?is_published=&is_featured=&skill_id=&search=&page=&page_size=`)
- `GET /api/v1/admin/projects/{project_id}` — Retrieve project by UUID
- `GET /api/v1/admin/projects/slug/{slug}` — Retrieve project by slug (including drafts)
- `PATCH /api/v1/admin/projects/{project_id}` — Update project details and associated `skill_ids`
- `PATCH /api/v1/admin/projects/{project_id}/publish` — Publish or unpublish a project
- `PATCH /api/v1/admin/projects/{project_id}/feature` — Mark or unmark as featured
- `PATCH /api/v1/admin/projects/{project_id}/order` — Update display order
- `DELETE /api/v1/admin/projects/{project_id}` — Delete project

### Skills
- `GET /api/v1/public/skills` — List skills ordered by `display_order` and grouped by category (`?category=`)
- `GET /api/v1/public/skills/{skill_id}` — Retrieve a single skill
- `POST /api/v1/admin/skills` — Create skill (case-insensitive uniqueness per `(name, category)`)
- `GET /api/v1/admin/skills` — List skills (`?category=`)
- `GET /api/v1/admin/skills/{skill_id}` — Retrieve skill
- `PATCH /api/v1/admin/skills/{skill_id}` — Update skill
- `PATCH /api/v1/admin/skills/{skill_id}/order` — Update display order
- `DELETE /api/v1/admin/skills/{skill_id}` — Delete skill without deleting associated projects

### Experience
- `GET /api/v1/public/experience` — List experience records ordered by `display_order`, `start_date DESC`
- `GET /api/v1/public/experience/{experience_id}` — Retrieve single experience record
- `POST /api/v1/admin/experience` — Create experience record
- `GET /api/v1/admin/experience` — List experience records
- `GET /api/v1/admin/experience/{experience_id}` — Retrieve experience record
- `PATCH /api/v1/admin/experience/{experience_id}` — Update experience record
- `PATCH /api/v1/admin/experience/{experience_id}/order` — Update display order
- `DELETE /api/v1/admin/experience/{experience_id}` — Delete experience record

### Education
- `GET /api/v1/public/education` — List education records ordered by `start_date DESC`
- `GET /api/v1/public/education/{education_id}` — Retrieve single education record
- `POST /api/v1/admin/education` — Create education record
- `GET /api/v1/admin/education` — List education records
- `GET /api/v1/admin/education/{education_id}` — Retrieve education record
- `PATCH /api/v1/admin/education/{education_id}` — Update education record
- `DELETE /api/v1/admin/education/{education_id}` — Delete education record

### Contact
- `POST /api/v1/public/contact` — Submit contact message (rate-limited, sanitized, triggers best-effort email alert)
- `GET /api/v1/admin/contact` — List contact messages newest-first (`?is_read=&page=&page_size=`) with `unread_count`
- `GET /api/v1/admin/contact/{message_id}` — Retrieve single message
- `PATCH /api/v1/admin/contact/{message_id}/read` — Mark message as read or unread
- `DELETE /api/v1/admin/contact/{message_id}` — Delete message

### Site Settings
- `GET /api/v1/public/settings` — Retrieve public portfolio profile & social links (graceful unconfigured fallback)
- `GET /api/v1/admin/settings` — Retrieve site settings
- `PUT /api/v1/admin/settings` / `PATCH /api/v1/admin/settings` — Create or update singleton site settings
- `POST /api/v1/admin/settings/profile-image` — Upload profile image to Cloudinary and update `profile_image`
