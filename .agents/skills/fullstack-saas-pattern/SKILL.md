---
name: fullstack-saas-pattern
description: >-
  Architectural blueprint and implementation workflow for building multi-tenant
  full-stack SaaS applications using FastAPI, async SQLAlchemy 2.0, PostgreSQL,
  Alembic, Pydantic v2, React 19, TypeScript, and Vite. Use this skill when
  scaffolding a new project or adding a new feature module to follow this
  codebase's exact conventions, security boundaries, caching strategy, and
  verification steps.
---

# Full-Stack Multi-Tenant SaaS Architecture Pattern

Follow this blueprint when creating new projects or adding end-to-end modules
(database models, migrations, backend APIs, background workers, and React UI)
using the conventions established in this codebase.

## 1. Tech Stack & Repository Layout

- **Backend (`app/`)**: Python 3.13+, FastAPI, async SQLAlchemy 2.0 (`asyncpg`),
  PostgreSQL (`UUID`, `JSONB`, explicit `CheckConstraint` / `UniqueConstraint` /
  `Index`), Alembic, Pydantic v2, `pydantic-settings`, `slowapi`, `ruff`,
  `pytest-asyncio`.
- **Frontend (`frontend/src/`)**: React 19, TypeScript, Vite, React Router v7,
  Axios, `lucide-react`, colocated page/component CSS (`<Feature>.css`).

```text
app/
├── main.py                  # App factory, lifespan workers, CORS/GZip/rate-limit, ServiceError handler, /api/v1 mounts
├── core/
│   ├── config.py            # pydantic-settings BaseSettings + cached get_settings()
│   ├── database.py          # Async engine (pooler-safe), SessionLocal (expire_on_commit=False), Base, get_db
│   ├── dependencies.py      # Shared FastAPI dependencies (current_user, etc.)
│   ├── exceptions.py        # ServiceError(status_code, detail, headers)
│   └── rate_limit.py        # slowapi Limiter instance
└── <module>/                # One self-contained folder per domain
    ├── models.py            # SQLAlchemy 2.0 Mapped[...] models
    ├── schemas.py           # Pydantic v2 Literal enums, request/response models, sanitizers
    ├── service.py           # All business logic, RBAC checks, transactions, caching
    ├── router.py            # Thin FastAPI routers (tenant + public separated)
    └── worker.py            # Optional asyncio background worker (started/stopped in main.py lifespan)

alembic/versions/
└── YYYYMMDD_NNNN_<slug>.py  # Sequential dated migrations

frontend/src/
├── App.tsx                  # React.lazy routes, layout shells, custom-domain routing
├── lib/
│   ├── api.ts               # Shared Axios client (GET cache, in-flight dedupe, mutation invalidation)
│   └── <module>Api.ts       # Typed interfaces + API functions matching backend schemas
├── components/<module>/     # Reusable domain components
└── pages/<Module>Page.tsx   # Page view + colocated <Module>Page.css
```

## 2. Backend Module Conventions

### A. Models (`models.py`)
1. Use SQLAlchemy 2.0 typed annotations (`Mapped[...] = mapped_column(...)`) with
   `Uuid(as_uuid=True)` primary keys (`default=uuid4`) and timezone-aware
   `created_at` / `updated_at` timestamps (`default=utcnow, onupdate=utcnow`).
2. Scope every tenant table with `business_id = mapped_column(ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False)` and add composite indexes (`ix_<table>_business_*`).
3. Enforce invariants at the database layer using named `UniqueConstraint`
   (`uq_*`) and `CheckConstraint` (`ck_*`) matching Pydantic `Literal` enums.
4. Create a dated Alembic migration (`YYYYMMDD_NNNN_<slug>.py`) for every schema
   change and apply it with `alembic upgrade head`.

### B. Schemas (`schemas.py`)
1. Mirror database enum constraints with `Literal[...]` type aliases.
2. Put `model_config = ConfigDict(from_attributes=True)` on ORM response models.
3. Validate and sanitize untrusted strings (strip dangerous HTML tags/handlers,
   reject `javascript:` / `data:` URLs, normalize domains/slugs) at schema
   boundaries.
4. Never expose secrets, private keys, verification tokens, or private customer
   PII (email/phone) in public response schemas.

### C. Services (`service.py`)
1. **Error Handling**: Raise `ServiceError(status_code, detail)` for domain
   errors; let the global handler in `app/main.py` convert it to `JSONResponse`.
   Do not raise `HTTPException` inside services.
2. **Strict Multi-Tenant RBAC**: Start every authenticated service function with
   a membership guard checking `BusinessMembership(business_id, user_id, status="active")` against `VIEW_ROLES` or `MANAGE_ROLES`. Return `404` when
   the business is not accessible and `403` when the role lacks permission.
3. **Async Session Rules**:
   - Because `SessionLocal` uses `expire_on_commit=False`, always pass
     `.execution_options(populate_existing=True)` when reloading an entity whose
     child relationships were modified in the same session.
   - Use `joinedload` / `selectinload` to prevent N+1 queries.
   - For independent read queries that benefit from parallelism, use
     `asyncio.gather(...)` with separate `async with SessionLocal() as s:`
     sessions (never share one `AsyncSession` across concurrent coroutines).
   - Use PostgreSQL `pg_insert(...).on_conflict_do_nothing(...)` for idempotent
     seeding/backfilling.
4. **Decoupled Side Effects**: Enqueue notifications or async follow-ups via an
   outbox helper (`enqueue_outbox_event`) inside the same transaction instead of
   calling external APIs or other modules' internals inline.
5. **Caching**: Use short TTL in-memory caches (e.g., 30s) for hot public read
   paths, returning `deepcopy(...)` on cache hits and explicitly invalidating
   the cache key on every write/publish mutation.

### D. Routers (`router.py`) & App Wiring (`main.py`)
1. Separate authenticated tenant routes and public routes into distinct
   `APIRouter` instances:
   - Tenant: `APIRouter(prefix="/businesses/{business_id}/<module>", tags=["<module>"])`
   - Public: `APIRouter(prefix="/public/<module>", tags=["public <module>"])`
2. Use typed dependency aliases at the top of `router.py`:
   ```python
   CurrentUser = Annotated[User, Depends(current_user)]
   Database = Annotated[AsyncSession, Depends(get_db)]
   ```
3. Keep route handlers thin—delegate all logic to `service.py` and validate
   outputs with `<ResponseSchema>.model_validate(...)`.
4. Mount all routers in `app/main.py` under `prefix="/api/v1"`.
5. If the module needs periodic work (outbox delivery, SSL/health checks), build
   an idempotent, retryable `asyncio` worker (`worker.py`) and wire `start()` /
   `stop()` in `app/main.py`'s `lifespan` context manager.

## 3. Frontend Conventions

### A. API Client (`frontend/src/lib/`)
1. Centralize HTTP in `lib/api.ts` using a single Axios instance with:
   - Automatic GET response caching (45s TTL) and in-flight request
     deduplication keyed by auth generation, tenant header, and URI.
   - Automatic tenant-scoped cache invalidation on any non-GET mutation.
2. Create one `lib/<module>Api.ts` per backend domain exporting exact TypeScript
   interfaces, label/status maps, and async helper functions.

### B. Routing, Layouts & Performance
1. Lazy-load all route pages in `App.tsx` via `React.lazy` + `Suspense`.
2. Separate authenticated tenant views (`DashboardLayout`) from public
   customer-facing views (`PublicStorefrontLayout` + shared chrome wrapper).
3. Minimize mount-time API calls:
   - Fetch only what is needed to render the current view; defer dropdowns,
     secondary tabs, and detail drawers until opened.
   - Use optimistic UI updates with debounced sync (~250ms) for high-frequency
     interactions (e.g., quantity steppers).
   - Prefer in-page modal flows (e.g., payment popups) over full-page external
     redirects that disrupt session state or lose verification callbacks.

### C. UI Standards
- Provide explicit loading, empty, error, and success feedback states on every
  page and form.
- Keep styling modular with colocated CSS files and consistent CSS custom
  properties for theming (primary, secondary, background, surface, radius).
- Ensure 1-to-1 parity between merchant configuration/preview tools and live
  public views (visibility toggles, titles, links, and theme tokens).

## 4. End-to-End Implementation Workflow

When adding a new feature module, execute in this order:

1. **Inspect First**: Review existing models, routers, services, and frontend
   layouts; reuse existing entities and never duplicate tables or helpers.
2. **Database & Migration**: Add models in `app/<module>/models.py`, import them
   where Alembic discovers metadata, create `alembic/versions/YYYYMMDD_NNNN_<slug>.py`,
   and run `alembic upgrade head`.
3. **Backend API**: Implement `schemas.py` -> `service.py` -> `router.py` (plus
   `worker.py` if needed) and mount routers in `app/main.py`.
4. **Frontend Integration**: Implement `frontend/src/lib/<module>Api.ts` ->
   reusable components -> page views + CSS -> routes/nav links in `App.tsx` and
   sidebar/chrome.
5. **Verify Before Finishing**:
   - Backend syntax & lint:
     `python -m compileall -q app`
     `ruff check app/<module>`
   - Backend integration tests (happy path, validation errors, RBAC, and
     cross-tenant isolation):
     `pytest tests/test_<module>.py`
   - Frontend typecheck & production build:
     `npx tsc -p tsconfig.app.json --noEmit`
     `npx vite build`
