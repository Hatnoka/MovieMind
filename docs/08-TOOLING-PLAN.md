# MovieMind — Lean Tooling & Phased Dependency Plan

**Document ID:** `MM-TOOL-001`
**Version:** 2.0.1 *(Implementation Readiness Patch — Aligned to 7 Milestone-Driven Phases `M0`–`M6` — PROMPT 01.12)*
**Date:** 2026-12-19
**Policy:** **ZERO packages or tools are installed during Blueprint Phase 00.** Every dependency is introduced strictly in the phase where it is first needed, keeping the stack lean, open-source, and within the 3,000,000 VND student budget.

---

## 1. Tool Classification Matrix (`KEEP` vs. `DEFER / OPTIONAL` vs. `REMOVE / EXCLUDED`)

*Host status reflects actual read-only verification in `docs/PROJECT_AUDIT.md`.*

| # | Tool | Role | Host Status | `v2.0.0` Verdict | Justification |
| :-: | :--- | :--- | :--- | :---: | :--- |
| 1 | **Git & GitHub** | VCS, PR review, GitHub Actions CI | Git `2.56.1` installed | **KEEP (Phase 01)** | Mandatory for 6-student collaboration and CI. |
| 2 | **VS Code** | Primary IDE | Installed (`1.149.1`) | **KEEP (Phase 01)** | Pair with Volar, Prisma, ESLint, Prettier, Ruff extensions. |
| 3 | **Docker Desktop** | Containers for PostgreSQL 16, API, ML Service, Nginx | CLI detected *(verify daemon in Phase 01)* | **KEEP (Phase 01)** | Eliminates Windows native PostgreSQL & `scikit-surprise` C++ build pain. |
| 4 | **Node.js 22 LTS** | Runtime for NestJS API & Vue 3 Web | Local `v26.15.0` *(non-LTS risk!)* | **KEEP (Pin 22 LTS in Phase 01)** | Standardize on Node 22 LTS via `.nvmrc`/Docker to avoid Prisma/NestJS breakage. |
| 5 | **pnpm** | JS/TS workspace manager | Installed (`12.6.0`) | **KEEP (Phase 01)** | Clean monorepo dependency management for `apps/api` + `apps/web`. |
| 6 | **PostgreSQL 16 (Docker)** | Single primary relational + `JSONB` + FTS/trigram DB | Containerized (`postgres:16-alpine`) | **KEEP (Phase 01)** | Covers all 21 tables, search, raw snapshots (~50 MB), refresh tokens, and sync locks. |
| 7 | **Prisma Studio & Swagger UI** | Visual DB inspection & REST API testing | Bundled with Prisma & NestJS | **KEEP (Phase 02)** | Zero extra install cost; Bruno or VS Code REST Client optional. |
| 8 | **Python 3.11 / 3.12 (Docker)** | FastAPI ML & Data Service runtime | Local `3.12.10` installed | **KEEP (Phase 01 / 03)** | Run inside Linux `python:3.11-slim` Docker container for reliable `scikit-surprise` Cython builds. |
| 9 | **Redis 7 (`ioredis` / `redis-py`)** | External shared cache | Not installed | **DEFER (Optional)** | MVP uses PostgreSQL + lightweight NestJS in-memory TTL cache. Enable Redis ONLY in Phase 06/07 if load tests show a real caching bottleneck. |
| 10 | **APScheduler** | Automatic background cron sync | Not installed | **DEFER (Optional)** | Python CLI & guarded Admin API triggers cover MVP & research cleanly; add single cron trigger only if Phase 07 demo requires automated nightly sync. |
| 11 | **`uv` / JupyterLab / `k6`** | Fast Python packaging / offline EDA / load testing | Not installed | **DEFER (Optional)** | Helpful developer utilities; never required for core MVP runtime. |
| 12 | **BeautifulSoup4, Scrapy, Playwright, Requests** | Web scraping / browser automation / redundant HTTP | Not installed | **REMOVE / EXCLUDED** | TMDb Official API (`HTTPX`) + MovieLens CSV (`Pandas`) cover 100% of RQ1–RQ4 legally and deterministically. |
| 13 | **MLflow / W&B / MongoDB / Kafka / Kubernetes / PyTorch** | Redundant tracking / heavy distributed infra / GPU deep learning | Not installed | **REMOVE / EXCLUDED** | Redundant with MovieMind's PostgreSQL Research Lab or far beyond 6-student Modular Monolith scope & CPU budget (dense embeddings explicitly excluded from MVP). |

---

## 2. Official Phased Dependency Manifest (Aligned to 7 Milestone Phases `M0`–`M6` — Do NOT Install Yet)

### 2.1 Backend (`apps/api/package.json`)
| Phase / Milestone | Production Packages | Dev / Test Packages | Purpose |
| :--- | :--- | :--- | :--- |
| **Phase 01–02 (`M0`–`M1`)** | `@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express`, `@nestjs/config`, `reflect-metadata`, `rxjs`, `@prisma/client`, `@nestjs/swagger`, `class-validator`, `class-transformer`, `helmet` | `typescript`, `@nestjs/cli`, `prisma`, `tsx`, `eslint`, `prettier`, `@types/node`, `jest`, `ts-jest`, `@nestjs/testing`, `supertest`, `@types/supertest` | NestJS foundation, 21-table Prisma schema, validation, Swagger, Jest |
| **Phase 04 (`M3`)** | `@nestjs/jwt`, `@nestjs/passport`, `passport`, `passport-jwt`, `bcrypt`, `cookie-parser`, `@nestjs/throttler`, `@nestjs/axios`, `axios` | `@types/bcrypt`, `@types/cookie-parser` | JWT 15m + HttpOnly refresh cookie + 3-role RBAC + rate limiting + guarded Sync/ML HTTP client |
| **Phase 06 (`M5`)** | `@nestjs/cache-manager`, `cache-manager` | — | Lightweight in-memory TTL cache for recommendations *(Redis optional later)* |

### 2.2 Frontend (`apps/web/package.json`)
| Phase / Milestone | Production Packages | Dev / Test Packages | Purpose |
| :--- | :--- | :--- | :--- |
| **Phase 03 (`M2`)** | `vue`, `vue-router`, `pinia`, `tailwindcss`, `primevue`, `@primeuix/themes`, `primeicons`, `axios` | `vite`, `@vitejs/plugin-vue`, `typescript`, `vue-tsc`, `eslint`, `prettier`, `vitest`, `@vue/test-utils`, `jsdom` | Vue 3 + Vite + PrimeVue + Pinia + Read-Only Catalog/Search/Detail SPA + Vitest |
| **Phase 07 (`M6`)** | `chart.js` | — | Lean Research Lab metric comparison charts & $\alpha$-sweep plots |

### 2.3 ML & Data Pipeline (`services/ml-engine/pyproject.toml`)
| Phase / Milestone | Python Packages | Purpose |
| :--- | :--- | :--- |
| **Phase 01 (`M0`)** | `fastapi`, `uvicorn[standard]`, `pydantic`, `pydantic-settings`, `ruff`, `pytest`, `pytest-asyncio` | FastAPI skeleton, config, linting, test runner |
| **Phase 03 (`M2`)** | `httpx`, `tenacity`, `sqlalchemy`, `psycopg[binary]`, `pandas`, `respx` *(dev)* | Python CLI (`app/cli.py`), TMDb inline-retry collector, MovieLens chunked importer (`ml-latest-small` dev/CI + `filtered ml-25m` benchmark), PostgreSQL upserts |
| **Phase 05 (`M4`)** | `numpy<2.0`, `pyarrow`, `scikit-learn`, `scipy`, `joblib`, `scikit-surprise` *(compiled in Linux Docker image with `build-essential`)* | Frozen Parquet snapshots, CBF baseline, `Surprise` KNN & SVD baselines, 10-point Anti-Leakage Evaluator |
| **Phase 06 (`M5`)** | *(Uses existing Phase 05 stack — zero new libraries needed!)* | Baseline Weighted + Cold-Start Switching Hybrid, $\alpha$-sweep on Validation, live `/internal/v1/recommend/*` serving |

---

## 3. Known Host Environment Risks & Practical Mitigations
1. **Local Node `v26.15.0` (Non-LTS):** Pin Node `22 LTS` in `.nvmrc` and Dockerfiles (`FROM node:22-alpine`) in Phase 01.
2. **`scikit-surprise` on Windows + Python 3.12 + NumPy 2.x:** Pin `numpy<2.0` and run `services/ml-engine` inside Linux Docker (`python:3.11-slim` with `gcc` in builder stage) for 100% reproducible builds across all 6 laptops.
3. **Spaces in Windows Path (`D:\NCKH PHASE 2- PROJECT 3`):** Always quote paths in Docker Compose and shell scripts; use a clean slug folder (`moviemind`) when cloning from GitHub in Phase 01.
