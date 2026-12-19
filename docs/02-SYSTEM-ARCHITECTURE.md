# MovieMind — System Architecture Blueprint

**Document ID:** `MM-ARCH-001`
**Version:** 2.0.1 *(Implementation Readiness Patch — Security-First CLI/API Boundary, Inline Fetch Retry, 10-Point ML Contract & CLI-First Research Lab — PROMPT 01.12)*
**Date:** 2026-12-19
**Architectural Style:** Lean NestJS Modular Monolith (8 Modules) + Single Python FastAPI ML & Data Service + PostgreSQL 16

---

## 1. Architectural Philosophy (MVP-First, Buildable-First)

MovieMind uses the **simplest two-service architecture** that cleanly serves a 6-student team (`4 SE` + `2 DS`), a 3,000,000 VND budget, and a ~14-week delivery window:
1. **`apps/api` (NestJS Modular Monolith — TypeScript + Prisma):** Single public REST API gateway (`/api/v1/*`), authentication/RBAC authority, catalog/behavior manager, recommendation orchestrator (with lightweight in-process TTL cache + DB fallback), and Research/Admin control plane.
2. **`services/ml-engine` (Python FastAPI — Internal Only):** Dedicated compute service for TMDb/MovieLens ETL ingestion, frozen Parquet dataset export, offline CBF/CF/Hybrid training & anti-leakage evaluation, and online recommendation scoring.
3. **`postgres` (PostgreSQL 16):** Single durable database (21 clean normalized tables) for relational data, FTS/trigram search, `JSONB` raw snapshots, and ACID concurrency control.

### Deliberate Simplifications Made in `v2.0.0`
- **NO Microservices, Kafka, or Kubernetes:** Zero distributed orchestration overhead.
- **Redis DEFERRED (Optional Only):** MVP runs with PostgreSQL + lightweight in-process TTL caching (`@nestjs/cache-manager` in-memory). Redis is added ONLY as an optional Docker Compose extension if Phase 06–07 (`M5`–`M6`) latency benchmarks prove in-memory caching insufficient.
- **NO Archive Ledger, Global Fencing, Watchdogs, or Web Crawlers:** ~10k movie raw snapshots fit in ~50 MB of PostgreSQL permanently; `uq_sync_jobs_running_per_source` prevents concurrent syncs atomically; TMDb API + MovieLens CSV cover 100% of RQ1–RQ4 cleanly.

---

## 2. Mermaid Architecture Diagrams

### 2.1 Overall System Architecture (`v2.0.0`)

```mermaid
flowchart TD
    subgraph ClientLayer["Client Layer (Browser)"]
        SPA["Vue 3 + TypeScript SPA (User App / Research Lab / Admin)"]
    end

    subgraph EdgeLayer["Reverse Proxy (Prod Deployment)"]
        NGINX["Nginx Reverse Proxy (Static SPA + /api/v1 Proxy; Blocks /internal/v1)"]
    end

    subgraph AppLayer["Docker Compose Internal Network"]
        API["NestJS Modular Monolith (Port 3000 - /api/v1 + In-Memory TTL Cache)"]
        ML["FastAPI ML & Data Service (Port 8000 - Internal /internal/v1)"]
    end

    subgraph DataLayer["Persistent Data & Artifacts"]
        PG[("PostgreSQL 16 (21 Tables + JSONB + pg_trgm/FTS)")]
        VOL[("Local Storage Volumes (imports/, datasets/, models/)")]
    end

    subgraph ExternalSources["Compliant Data Sources (MVP = 2 Sources)"]
        TMDB["TMDb Official REST API v3"]
        MLENS["MovieLens Open Datasets (CSV/ZIP)"]
    end

    SPA -->|"HTTP/HTTPS REST + JWT/Cookie"| NGINX
    NGINX -->|"Static Assets"| SPA
    NGINX -->|"/api/v1/*"| API
    API -->|"Prisma ORM (Sole DDL Owner)"| PG
    API -->|"Internal HTTP + X-Internal-API-Key"| ML
    ML -->|"SQLAlchemy Core / psycopg (No DDL)"| PG
    ML -->|"Read/Write Parquet & Joblib"| VOL
    ML -->|"HTTPX + Tenacity Retry"| TMDB
    ML -->|"Pandas Chunked Import"| MLENS
```

---

### 2.2 Component Diagram (8 NestJS Modules + Lean FastAPI Packages)

```mermaid
flowchart LR
    subgraph Frontend["apps/web (Vue 3 + Vite + Pinia + PrimeVue + Tailwind)"]
        FE_USER["User App (Catalog, Search, Detail, Ratings, For You)"]
        FE_LAB["Research Lab (Snapshots, Experiments, Compare, Export)"]
        FE_ADMIN["Admin Views (Catalog CRUD, Sync Trigger, Users, Models)"]
        FE_CORE["Shared Core (Axios + Refresh Interceptor, Auth Store, Router Guards)"]
        FE_USER --> FE_CORE
        FE_LAB --> FE_CORE
        FE_ADMIN --> FE_CORE
    end

    subgraph Backend["apps/api (NestJS Modular Monolith - 8 Cohesive Modules)"]
        M_AUTH["AuthModule (JWT + HttpOnly Cookie + RBAC)"]
        M_USERS["UsersModule (Profile, Onboarding Genres, Admin Users)"]
        M_CATALOG["CatalogModule (Movies, Genres, People, Credits, Search)"]
        M_INTER["InteractionsModule (Ratings, Favorites, Watch History)"]
        M_REC["RecommendationsModule (ML Client, TTL Cache, DB Fallback, Logs)"]
        M_SYNC["SyncModule (Data Sources, Sync Jobs, Import Batches)"]
        M_RES["ResearchModule (Datasets, Experiments, Compare, Export, Models)"]
        M_HEALTH["HealthAnalyticsModule (/health, KPI Overview, Online Stats)"]
        M_SHARED["Shared Core (PrismaService, MlClientService, In-Memory Cache)"]
    end

    subgraph MLService["services/ml-engine (Python FastAPI)"]
        ML_API["Internal API (/internal/v1)"]
        ML_PIPE["ETL Pipeline (tmdb_collector, movielens_importer, normalizer, upserter)"]
        ML_SNAP["Dataset Snapshot Exporter & Anti-Leakage Splitter"]
        ML_CBF["CBF Engine (TF-IDF + Multi-Hot Genres + Cosine)"]
        ML_CF["CF Engine (Surprise KNN & SVD)"]
        ML_HYB["Hybrid Engine (Baseline Weighted + Cold-Start Switching)"]
        ML_EVAL["Offline Evaluator (RMSE, MAE, P/R/NDCG@K, Coverage, Diversity)"]
        ML_API --> ML_PIPE
        ML_API --> ML_SNAP
        ML_API --> ML_CBF
        ML_API --> ML_CF
        ML_API --> ML_HYB
        ML_API --> ML_EVAL
    end

    FE_CORE -->|"REST /api/v1"| Backend
    M_REC --> M_SHARED
    M_SYNC --> M_SHARED
    M_RES --> M_SHARED
    M_SHARED -->|"Internal HTTP"| ML_API
```

---

### 2.3 End-to-End Data Flow Diagram

```mermaid
flowchart LR
    TMDB["TMDb Official API v3"] -->|"Fetch + Validate"| RAW["raw_source_snapshots (JSONB + SHA-256 + fetched_at)"]
    RAW -->|"Normalize + Upsert"| CAT[("PostgreSQL: movies, genres, people, movie_credits")]
    MLENS["MovieLens CSV/ZIP"] -->|"Chunked Import (Native Scale Preserved)"| EXT[("PostgreSQL: import_batches, external_ratings")]
    USER["MovieMind Web Users"] -->|"Rate (0.5-5.0), Favorite, Watch, Genres"| BEHAV[("PostgreSQL: ratings, favorites, watch_history, user_preferred_genres")]

    CAT -->|"Frozen Catalog Metadata"| SNAP["Frozen Dataset Snapshot (train/val/test/movies Parquet + SHA-256)"]
    EXT -->|"MOVIELENS_ONLY Scope"| SNAP
    BEHAV -.->|"MOVIEMIND_ONLY Scope (Never Merged With Unmapped ML Users)"| SNAP

    SNAP -->|"Fit-on-Train-Only"| TRAIN["ML Trainer & Offline Evaluator"]
    TRAIN -->|"Metrics & Artifacts"| REG[("PostgreSQL: experiments, experiment_metrics, model_versions + storage/models/")]
    REG -->|"Active Model Loaded"| SERVE["FastAPI Scoring Endpoint"]
    BEHAV -->|"Real-Time Profile & Watched Exclusions"| SERVE
    SERVE -->|"Top-K + Explanations"| LOG[("PostgreSQL: recommendation_logs")]
    LOG -->|"JSON Response"| USER
```

---

### 2.4 Recommendation Request Flow (In-Memory Cache + 3s Graceful Fallback)

```mermaid
sequenceDiagram
    actor User as Web Browser (USER)
    participant API as NestJS (RecommendationsModule)
    participant Cache as In-Memory TTL Cache
    participant PG as PostgreSQL
    participant ML as FastAPI ML Service

    User->>API: GET /api/v1/recommendations/personalized?k=10 (Bearer JWT)
    API->>API: Validate JWT & Query Params
    API->>Cache: GET rec:user:{userId}:m:{activeModelId}:k:10
    alt Cache Hit (TTL 10 min)
        Cache-->>API: Cached Top-K List
        API-->>User: 200 OK (items, meta.cacheHit=true, fallbackUsed=false)
    else Cache Miss
        API->>PG: Query user's ratings, user_preferred_genres, watch_history IDs
        PG-->>API: User Context
        API->>ML: POST /internal/v1/recommend/personalized (3s timeout)
        alt ML Service Succeeds
            ML-->>API: 200 OK (ranked movieIds, scores, strategyUsed, explanations)
            API->>PG: Hydrate movie cards & INSERT recommendation_logs
            API->>Cache: SET rec:user:{userId}:m:{activeModelId}:k:10 (TTL 600s)
            API-->>User: 200 OK (items, meta.cacheHit=false, fallbackUsed=false)
        else ML Timeout / 5xx / No Active Model
            ML--xAPI: Timeout or Unavailable
            API->>PG: SQL Fallback (user preferred genres + popularity, exclude watched)
            PG-->>API: Fallback Movies
            API->>PG: INSERT recommendation_logs (fallback_used=true, strategy='DB_FALLBACK')
            API-->>User: 200 OK (items, meta.fallbackUsed=true)
        end
    end
```

---

### 2.5 Corrected 7-Step Data Synchronization Flow (CLI Before Auth; Guarded Admin API After Auth)

```mermaid
sequenceDiagram
    actor Op as Python CLI (M2+) / Guarded Admin API (M3+)
    participant API as NestJS SyncModule (ADMIN RBAC Guarded)
    participant PG as PostgreSQL
    participant ML as FastAPI / Python CLI ETL
    participant Ext as TMDb API / MovieLens CSV

    Note over Op,API: Before Auth/RBAC (M2): CLI runs ETL directly (ZERO unprotected HTTP mutations!). After Auth (M3): Admin triggers via JWT+ADMIN guarded POST /api/v1/sync/jobs.
    Op->>API: POST /api/v1/sync/jobs (JWT + ADMIN, dataSourceId, jobType)
    API->>PG: INSERT sync_jobs (status='RUNNING') [uq_sync_jobs_running_per_source]
    alt Already Running for Source
        PG-->>API: Unique Constraint Error
        API-->>Op: 409 Conflict (ERR_SYNC_ALREADY_RUNNING)
    else Accepted
        API->>ML: POST /internal/v1/pipeline/sync (jobId, sourceCode, options)
        alt Sync Dispatch Error
            ML--xAPI: Unreachable
            API->>PG: UPDATE sync_jobs SET status='FAILED', error_summary='DISPATCH_FAILED', finished_at=NOW()
            API-->>Op: 503 Service Unavailable
        else Dispatched (202 Accepted)
            API-->>Op: 202 Accepted (jobId)
            loop Pages / Chunks (1. Fetch + 2. Inline Tenacity Retry on 429/5xx)
                ML->>Ext: Fetch TMDb page (inline retry 429 Retry-After/5xx; fail-fast 401/403) or read MovieLens CSV chunk
                Ext-->>ML: Raw Batch
                ML->>ML: 3. Validate (Pydantic + Link Conflicts) -> 4. Normalize
                ML->>PG: 5. Upsert raw_source_snapshots + Catalog / external_ratings (reuse FAILED import_batch on resume)
            end
            ML->>PG: 6. UPDATE sync_jobs (COMPLETED / PARTIAL_SUCCESS / FAILED, counters, errors, finished_at)
            ML->>PG: 7. Update data_sources.last_synced_at & cursor ONLY on qualifying success (recompute movies.movielens_* ONLY from single primary stats batch)
        end
    end
```

---

## 3. Subsystem Boundaries & Ownership

### 3.1 Frontend (`apps/web`)
- Single Vue 3 + Vite SPA partitioned into 3 lazy-loaded feature areas protected by Vue Router guards:
  1. **User App:** Home, Catalog/Search, Movie Detail, Onboarding Genres, Profile, Favorites, Watch History, "For You" Recommendations.
  2. **Lean Research Lab (`RESEARCHER`, `ADMIN`):** View/create frozen snapshots, inspect experiment statuses & configs written by Python CLI/API, compare metrics side-by-side (`Chart.js` + `protocolMatch`), and download CSV/JSON reports. *(Python CLI `app/cli.py` is the primary experiment runner so ML baselines never wait on complex web UI forms!)*
  3. **Admin Panel (`ADMIN` — Unlocked Strictly After Auth/RBAC in Phase 04 / M3):** System Health, Catalog CRUD, Data Sources & Sync Trigger/Logs, User/Role Management, Model Promotion/Rollback.
- **Boundary Rule:** Frontend ONLY calls NestJS `/api/v1/*` — never FastAPI, PostgreSQL, or TMDb directly (browser loads TMDb poster images directly from TMDb CDN URLs with local SVG placeholder fallback if offline).

### 3.2 Backend (`apps/api` — 8 NestJS Modules)
| # | Module | Responsibility | Owned Tables |
| :-: | :--- | :--- | :--- |
| 1 | **`AuthModule`** | Register, login, JWT 15m, HttpOnly refresh cookie rotation, logout, `/auth/me`, `@Roles` guard | `users` (auth), `refresh_tokens` |
| 2 | **`UsersModule`** | Profile CRUD, password change, onboarding `user_preferred_genres`, Admin user/role management | `users`, `user_preferred_genres` |
| 3 | **`CatalogModule`** | Movies pagination/facets/FTS+trigram search/detail/CRUD, Genres CRUD, People & Credits | `movies`, `genres`, `movie_genres`, `people`, `movie_credits` |
| 4 | **`InteractionsModule`** | First-party Ratings (upsert/delete + atomic avg recalc + cache invalidation), Favorites, Watch History | `ratings`, `favorites`, `watch_history` |
| 5 | **`RecommendationsModule`** | Personalized Top-K, Similar Movies, ML HTTP client (3s timeout), in-memory TTL cache, SQL fallback, click tracking | `recommendation_logs`, `model_versions` (read) |
| 6 | **`SyncModule`** | Data Source Registry (`TMDB_V3`, `MOVIELENS`), trigger sync/import jobs, inspect job history & `import_batches` | `data_sources`, `sync_jobs`, `import_batches` (read), `raw_source_snapshots` (read) |
| 7 | **`ResearchModule`** | Dataset snapshots, experiment creation/comparison/CSV-JSON export, model listing & `ADMIN` activation/rollback | `experiment_datasets`, `experiments`, `experiment_metrics`, `model_versions` |
| 8 | **`HealthAnalyticsModule`** | `/api/v1/health` (DB + ML + active model), system KPI overview (separating TMDb/MovieLens/MovieMind), online latency/fallback/CTR stats | Read-only aggregations |

### 3.3 ML & Data Pipeline Service (`services/ml-engine`)
- Single internal Python FastAPI service (`http://ml-engine:8000/internal/v1`, authenticated via `X-Internal-API-Key`).
- **Packages:** `cli.py` (**primary CLI** for M2 sync/import AND M4–M5 snapshot/experiment/sweep runs), `acquisition/` (TMDb `HTTPX`+`tenacity` collector + MovieLens `Pandas` importer with `links.csv` conflict checks & crash-safe `import_batches` resume), `pipeline/` (Pydantic validator, normalizer, PostgreSQL upserter), `training/` (frozen Parquet snapshot exporter + trainer + SHA-256 artifact store), `recommenders/` (`cbf/`, `cf/knn.py`, `cf/svd.py`, `hybrid/` obeying the exact 10-point contract in `01-SRS.md` `FR-14.1`), `evaluation/` (`RMSE`, `MAE`, `P@K`, `R@K`, `NDCG@K`, `Coverage`, `Diversity`, `WARM_ITEMS`/`COLD_START_ITEMS`/`COLD_START_USERS`).
- **Database Access Rule:** Prisma (`apps/api/prisma/schema.prisma`) is the **SOLE DDL/migration owner**. FastAPI reads/writes approved ETL & ML tables via lightweight **SQLAlchemy Core / `psycopg`** bound queries — NEVER Alembic or `CREATE/ALTER TABLE`.
- **Single-Concurrency Training Isolation:** Offline training runs asynchronously in a single background slot (`asyncio.Semaphore(1)` + thread/process offload) so live `/internal/v1/recommend/*` scoring stays fast.

---

## 4. Streamlined Architecture Decision Records (`ADR-001` – `ADR-009`)

| ADR ID | Locked Decision (`v2.0.0`) | Technical Rationale |
| :--- | :--- | :--- |
| **`ADR-001`** | **8-Module NestJS Modular Monolith + 1 Python FastAPI Service** | Right-sized for 6 students: clean TS/Python language boundary without microservices or 15-module fragmentation. |
| **`ADR-002`** | **PostgreSQL 16 Only for MVP; Redis Explicitly Deferred** | PostgreSQL handles relational data, FTS/trigram search, ~50 MB raw JSON snapshots, refresh tokens, and sync concurrency (`uq_sync_jobs_running_per_source`). In-memory TTL cache covers MVP caching; Redis is added only if Phase 06–07 (`M5`–`M6`) benchmarks justify it. |
| **`ADR-003`** | **Prisma as Sole DDL Owner; 21 Purpose-Driven Tables** | Eliminates 13 bloated/premature tables from v1.10.0 (`34 -> 21`), removes ORM competition, and cuts implementation boilerplate nearly in half. |
| **`ADR-004`** | **Strict 3-Way Data Provenance Isolation & Single Primary Stats Batch (`v2.0.1`)** | Locks `ml-latest-small` (`DEV_FIXTURE` dev/CI ONLY) and `filtered ml-25m` (`BENCHMARK` primary; `ml-1m` excluded); enforces single `is_primary_stats_source` batch for `movies.movielens_*` (`movielens_stats_batch_id`), zero cross-batch blending, and zero merging of unmapped users. |
| **`ADR-005`** | **Corrected 7-Step ETL Pipeline & Security-First CLI Boundary (`v2.0.1`)** | Inline retry right inside Fetch (transient vs. permanent errors), conditional watermark advancement, crash-safe reuse of `FAILED` `import_batches`, Python CLI for sync/import before Auth/RBAC (ZERO unprotected Admin HTTP mutations ever!). |
| **`ADR-006`** | **3-Role RBAC (`USER`, `RESEARCHER`, `ADMIN`) + HttpOnly Cookie Auth Without Redis Blocklist** | Clean role separation without `SUPER_ADMIN` bureaucracy; short 15m JWT + DB-backed rotating `HttpOnly` refresh cookie + `Origin`/header CSRF check provides solid security with zero Redis dependency. |
| **`ADR-007`** | **Baseline-First ML + Exact 10-Point Hybrid Contract & CLI-First Experiments (`v2.0.1`)** | Locks signed mean-centered CBF profile, fixed-scale $[r_{\min}, r_{\max}]$ CF normalization, Validation-only $\alpha$ selection, untouched `Test`, exact cold-start slices, interaction-level zero-overlap, split-specific candidate sets, and Python CLI primary experiment execution paired with a lean Web Research Lab UI. |
| **`ADR-008`** | **Frozen Checksummed Parquet Snapshots + Strict Anti-Leakage Protocol + Honest Metadata Disclosure** | Enforces disjoint Train/Val/Test, fit-on-train-only, no future popularity/vote leakage, and clear disclosure that TMDb metadata enriches historical MovieLens ratings as a frozen catalog snapshot. |
| **`ADR-009`** | **TMDb Non-Mirroring Image Policy & Graceful Offline/Outage Degradation** | Stores TMDb image URLs only (local SVG/CSS fallback offline); NestJS 3s ML timeout degrades gracefully to DB popularity/genre fallback (`fallbackUsed: true`). |
