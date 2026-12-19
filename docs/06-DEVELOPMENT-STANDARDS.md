# MovieMind — Engineering & Development Standards

**Document ID:** `MM-DEV-001`
**Version:** 2.0.1 *(Implementation Readiness Patch — CLI-First Tooling, Batch Isolation Tests & 10-Point ML Contract Tests — PROMPT 01.12)*
**Date:** 2026-12-19
**Applies To:** All 6 research team members (`D18CNPM1` Web/Backend & `D20KHDL` Data/ML) and coding agents.

---

## 1. Lean Monorepo Folder Structure

```text
moviemind/
├── .github/workflows/
│   ├── ci-backend.yml              # Typecheck, ESLint, Jest tests
│   ├── ci-frontend.yml             # Typecheck, ESLint, Vitest, Vite build
│   └── ci-ml.yml                   # Ruff, Pytest (ETL & ML deterministic tests)
├── docs/                           # Blueprint v2.0.0 (Source of Truth)
├── apps/
│   ├── api/                        # NestJS Modular Monolith (8 Cohesive Modules + Prisma)
│   │   ├── prisma/
│   │   │   ├── schema.prisma       # SOLE PostgreSQL DDL Source of Truth (21 tables)
│   │   │   ├── migrations/
│   │   │   └── seed.ts             # Canonical TMDb genres, data_sources, dev Admin/Researcher
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── config/             # Env validation
│   │   │   ├── common/             # PrismaService, MlClientService, Guards, Filters, Interceptors
│   │   │   └── modules/            # auth, users, catalog, interactions, recommendations,
│   │   │                           # sync, research, health-analytics
│   │   ├── test/                   # Jest unit & Supertest integration specs
│   │   ├── Dockerfile
│   │   └── package.json
│   └── web/                        # Vue 3 + Vite + TypeScript + Tailwind + PrimeVue + Pinia
│       ├── src/
│       │   ├── router/             # Routes + Auth/Role guards
│       │   ├── stores/             # Pinia stores (auth, catalog, recommendations, research)
│       │   ├── services/           # Typed Axios API clients
│       │   ├── layouts/
│       │   ├── components/
│       │   └── features/           # auth/, user/, research/, admin/
│       ├── tests/                  # Vitest tests
│       ├── Dockerfile
│       └── package.json
├── services/
│   └── ml-engine/                  # Python 3.11/3.12 + FastAPI ML & Data Service
│       ├── app/
│       │   ├── main.py             # FastAPI app + startup stale-RUNNING sync & orphan IMPORTING cleanup
│       │   ├── cli.py              # Primary CLI for M2 sync/import & M4-M5 snapshots/experiments/exports
│       │   ├── config.py           # Pydantic BaseSettings reading root .env
│       │   ├── api/                # Internal /internal/v1 routers + X-Internal-API-Key guard
│       │   ├── db/                 # SQLAlchemy Core / psycopg queries (NO DDL / NO Alembic)
│       │   ├── acquisition/        # tmdb_collector.py, movielens_importer.py
│       │   ├── pipeline/           # validator.py, normalizer.py, upserter.py
│       │   ├── recommenders/       # cbf/, cf/ (knn.py, svd.py), hybrid/
│       │   ├── training/           # dataset_snapshot.py, trainer.py, artifact_store.py
│       │   └── evaluation/         # metrics.py (RMSE, MAE, P/R/NDCG@K, Coverage, Diversity)
│       ├── tests/                  # Pytest deterministic unit & respx mock tests
│       ├── pyproject.toml
│       └── Dockerfile
├── infra/
│   ├── nginx/default.conf          # Reverse proxy (/ -> web, /api -> api; /internal blocked)
│   └── scripts/                    # backup_moviemind.sh, restore_moviemind.sh (Phase 07 / M6)
├── storage/                        # Git-ignored local volumes (.gitkeep only)
│   ├── imports/movielens/          # MovieLens ZIP/CSV files
│   ├── datasets/                   # Frozen Train/Val/Test Parquet snapshots + manifest.json
│   └── models/                     # Serialized versioned model artifacts + manifest.json
├── .env.example                    # Single unified env template
├── .nvmrc                          # Node 22 LTS
├── docker-compose.yml              # Local dev (postgres + optional services)
├── docker-compose.prod.yml         # Full-stack prod (postgres, api, ml-engine, web/nginx)
├── pnpm-workspace.yaml
└── README.md
```

---

## 2. Coding, TypeScript & Python Discipline

- **TypeScript (`apps/api`, `apps/web`):** `"strict": true`, zero `any`, zero `console.log` in app code, ESLint + Prettier. NestJS controllers stay thin (HTTP binding + Swagger + `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles(...)`); Vue 3 uses `<script setup lang="ts">`.
- **Python (`services/ml-engine`):** Python `3.11`/`3.12`, PEP 484 type hints, Pydantic v2, `ruff check` + `ruff format`. Heavy NumPy/Scikit-learn/Surprise training runs off the async event loop (`run_in_threadpool` / bounded single training slot) so `/internal/v1/recommend/*` stays responsive.
- **Single DDL Owner:** Prisma owns 100% of PostgreSQL schema & migrations (`prisma migrate deploy`). FastAPI NEVER runs Alembic or DDL statements; all SQL uses parameterized queries.
- **ML Anti-Leakage & 10-Point Evaluation Rules (`v2.0.1`):**
  - Always set explicit `random_state` / `seed` across splitters, TF-IDF, SVD, and KNN.
  - Programmatically assert **interaction-level zero-overlap** across Train/Validation/Test (same `(user_id, movie_id)` never in 2 splits; users & movies naturally overlap across splits).
  - Fit `TfidfVectorizer`, `SVD`, `KNN`, and statistics **strictly on Train** (test items `.transform()`-ed only); build CBF user profiles with signed mean-centered weights ($\beta_{\text{neg}}=0.5$); normalize CBF via $(\cos + 1)/2$ and CF via fixed declared scale $[r_{\min}, r_{\max}]$; switch Hybrid to pure CBF whenever `not cf_eligible`.
  - Tune $\alpha$ and hyperparameters strictly on **`Validation`** (`C_catalog \ I_u^train`); evaluate **`Test`** (`C_catalog \ (I_u^train U I_u^val)`) ONCE ONLY for final reporting.
  - Never include dynamic post-release signals (`tmdb_popularity`, `tmdb_vote_*`, `movielens_avg_rating`, `moviemind_avg_rating`) in offline CBF features; never mix `ml-latest-small` (`DEV_FIXTURE`) with `filtered ml-25m` (`BENCHMARK`) or merge unmapped user IDs; never claim Adaptive Hybrid beats Weighted Hybrid without experimental results.
  - Re-verify `manifest.json` SHA-256 checksums before loading dataset snapshots or model artifacts.

---

## 3. Single-Source `.env.example` (Lean MVP Variables)

| Group | Required Keys | Consumed By |
| :--- | :--- | :--- |
| **App** | `NODE_ENV=development`, `CORS_ORIGIN=http://localhost:5173`, `CSRF_TRUSTED_ORIGINS=http://localhost:5173` | API, Web |
| **PostgreSQL** | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB=moviemind`, `DATABASE_URL=postgresql://...` | Postgres, API, ML |
| **Auth** | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL_SEC=900`, `JWT_REFRESH_TTL_SEC=604800`, `BCRYPT_ROUNDS=12`, `ALLOW_REFRESH_TOKEN_BODY=false` *(prod MUST be false)* | API |
| **Internal ML** | `ML_SERVICE_URL=http://ml-engine:8000`, `INTERNAL_API_KEY=<32+byte-secret>` | API, ML |
| **Data Sources** | `TMDB_API_KEY=<secret>`, `TMDB_BASE_URL=https://api.themoviedb.org/3`, `TMDB_RATE_LIMIT_REQUESTS=20`, `TMDB_RATE_LIMIT_WINDOW_SEC=10`, `TMDB_MAX_CONCURRENCY=4` | ML / ETL |
| **Storage** | `STORAGE_ROOT=./storage` (`imports/`, `datasets/`, `models/`) | ML |
| **Frontend** | `VITE_API_BASE_URL=http://localhost:3000/api/v1` | Web (public only — ZERO secrets!) |
| **Optional (Deferred)** | `REDIS_URL=` *(empty/disabled in MVP; enabled only if Phase 06–07 benchmarks justify external cache)* | API *(Optional)* |

---

## 4. Security, Logging & Git Hygiene

- **Zero-Secret Logging:** Redact `password`, `authorization`, `cookie`, `set-cookie`, `refreshToken`, `X-Internal-API-Key`, and `TMDB_API_KEY` from all application logs and `sync_jobs.error_details_json`.
- **Git Workflow:** `main` (stable, PR-only), `develop` (integration), short-lived `feat/*`, `fix/*`, `docs/*`, `test/*` branches; Conventional Commits (`feat(api): ...`, `test(ml): ...`). Never commit `.env`, `node_modules/`, `.venv/`, large `.zip`/`.csv` datasets, or serialized model binaries.

---

## 5. Testing Pyramid & Honest Verification Status

| Layer | Tool | Mandatory MVP Test Scope | Gate |
| :--- | :--- | :--- | :--- |
| **Frontend** | `Vitest` + `@vue/test-utils` | Auth store, Axios refresh interceptor, router guards, `RatingStars`, `MovieCard`, Search filter | Pass 100% in CI |
| **Backend** | `Jest` + `Supertest` | Auth register/login/refresh rotation/logout/CSRF, RBAC (`USER`/`RESEARCHER`/`ADMIN`), Movie search/CRUD, Rating atomic average recalc, Sync `409` concurrency guard, ML timeout -> DB fallback (`fallbackUsed: true`) | `>= 75%` core services + E2E green |
| **ML & Data Pipeline** | `Pytest` + `respx` | Inline Fetch retry (`respx` mocks: 200, 429 `Retry-After`, 503 retry, 401 fail-fast without advancing cursor), `raw_source_snapshots` idempotent upsert, `links.csv` conflict quarantine & missing-`tmdbId` non-dropping, MovieLens idempotent re-import (`COMPLETED`), interrupted `FAILED`/`IMPORTING` batch reuse with zero duplicate ratings, duplicate CSV row dedup, single primary stats batch isolation (no cross-batch blending into `movies.movielens_*`), interaction-level zero-overlap & chronological monotonicity, Train-only TF-IDF & signed CBF profile, fixed-scale CF normalization, unknown user/item cold-start switching, Validation-only $\alpha$ selection, split-specific candidate exclusions (`Val` vs. `Test`), `RMSE`/`MAE`/`Precision@K`/`Recall@K`/`NDCG@K`/`Coverage`/`Diversity` against hand-calculated ground truth, SHA-256 artifact verification | `>= 80%` on `pipeline/` & `evaluation/` |

> **Honest Status Discipline:** Always distinguish **Designed** vs. **Implemented** vs. **Executed** vs. **Accepted**. As of **Blueprint `v2.0.1` (Implementation Readiness)**, ALL test suites above stand strictly at **Designed (`TEST_CASES_DESIGNED`)** — ZERO code, test scripts, migrations, or builds have been written or executed yet.
