# MovieMind — PostgreSQL Database Design Specification

**Document ID:** `MM-DB-001`
**Version:** 2.0.1 *(Implementation Readiness Patch — Batch-Scoped MovieLens Stats & Crash-Safe Resume — 21 Lean Tables — PROMPT 01.12)*
**Date:** 2026-12-19
**DBMS Target:** PostgreSQL 16 (`pg_trgm` & `pgcrypto` extensions enabled)
**Sole DDL / Migration Owner:** NestJS Prisma ORM (`apps/api/prisma/schema.prisma`)

---

## 1. Core Database Principles & Ownership

### 1.1 Purpose-Driven Lean Schema (21 Tables — Down from 34)
Every table in MovieMind `v2.0.0` exists strictly because it backs an active MVP business entity, API endpoint, data pipeline step, or ML research requirement. We intentionally **eliminated or merged 13 legacy tables** (summarized in Section 4) and removed all triggers/constraints serving dropped distributed archival and watchdog workflows.

### 1.2 Strict 3-Way Data Provenance Separation (Non-Negotiable)
| Data Class | Tables | Subject / Entity Key | Source of Truth & Rules |
| :--- | :--- | :--- | :--- |
| **1. Movie Catalog Metadata** | `movies`, `genres`, `movie_genres`, `people`, `movie_credits`, `raw_source_snapshots` | Canonical `movies.id` (`UUID`) with unique `tmdb_id`, `imdb_id`, `movielens_id` | TMDb Official API v3 (primary), MovieLens `movies.csv`/`links.csv` (seed), Admin curation. Raw TMDb JSON preserved in `raw_source_snapshots` (~50 MB total). |
| **2. MovieLens Benchmark Ratings** | `import_batches`, `external_ratings` | `external_user_id` (`VARCHAR`) + `movie_id` (`FK`) + `import_batch_id` (`FK`) | `ml-latest-small` (`DEV_FIXTURE` dev/CI ONLY) and `filtered ml-25m` (`BENCHMARK` primary research benchmark). Preserves unmodified native `raw_score` (`0.5–5.0`) and never blends multiple batches into `movies.movielens_*` (`is_primary_stats_source` single-batch rule). **NEVER creates `users` rows or mixes into `ratings`.** |
| **3. First-Party MovieMind Behavior** | `ratings`, `favorites`, `watch_history`, `user_preferred_genres` | Authenticated `user_id` (`UUID FK -> users.id`) | MovieMind Web App end users. `ratings.score` enforces `0.5–5.0` step `0.5`. **NEVER merged with unmapped MovieLens user IDs.** |

### 1.3 Single DDL Owner & Simple Write Ownership Matrix
- **Prisma (`apps/api/prisma/schema.prisma`) owns 100% of PostgreSQL schema & migrations (`prisma migrate deploy`).**
- **No competing ORM:** FastAPI (`services/ml-engine`) uses lightweight **SQLAlchemy Core / `psycopg`** parameterized queries strictly on approved tables — NEVER Alembic and NEVER DDL statements.

| Table Group | NestJS (`apps/api` — Prisma) | FastAPI (`services/ml-engine` — SQLAlchemy Core) |
| :--- | :--- | :--- |
| `users`, `refresh_tokens`, `user_preferred_genres` | **Exclusive Writer (RW)** | Read-Only (`user_preferred_genres` for cold-start) |
| `ratings`, `favorites`, `watch_history`, `recommendation_logs` | **Exclusive Writer (RW)** | Read-Only (live user context & optional `MOVIEMIND_ONLY` export) |
| `movies`, `genres`, `movie_genres`, `people`, `movie_credits` | Admin CRUD + first-party `moviemind_*` rating aggregates | ETL upserts (`tmdb_*`, `movielens_*`, metadata, credits, genres) |
| `data_sources`, `sync_jobs` | Config CRUD + create `sync_jobs` (`RUNNING`) | Update `sync_jobs` progress/completion + `data_sources.last_synced_at` / cursor |
| `raw_source_snapshots`, `import_batches`, `external_ratings` | Read-Only (inspection) | **Exclusive Writer (RW)** |
| `experiment_datasets`, `experiments`, `experiment_metrics`, `model_versions` | Create dataset/experiment requests + `ADMIN` model `ACTIVE`/`ARCHIVED` transitions | Execute snapshots/experiments, write `experiment_metrics` & candidate `model_versions` (`READY`) |

---

## 2. Entity-Relationship Diagrams (Mermaid — 21/21 Tables)

### 2.1 Identity, Catalog & First-Party User Behavior (11 Tables)

```mermaid
erDiagram
    users ||--o{ refresh_tokens : owns
    users ||--o{ user_preferred_genres : prefers
    genres ||--o{ user_preferred_genres : preferred_by
    users ||--o{ ratings : writes
    users ||--o{ favorites : bookmarks
    users ||--o{ watch_history : watches

    movies ||--o{ movie_genres : categorized_in
    genres ||--o{ movie_genres : classifies
    movies ||--o{ movie_credits : features
    people ||--o{ movie_credits : credited_in
    movies ||--o{ ratings : rated_by_users
    movies ||--o{ favorites : favorited_in
    movies ||--o{ watch_history : watched_in

    users {
        uuid id PK
        varchar email UK
        varchar username UK
        varchar password_hash
        varchar full_name
        varchar role
        boolean is_active
        timestamptz created_at
    }
    refresh_tokens {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
    }
    user_preferred_genres {
        uuid user_id PK,FK
        uuid genre_id PK,FK
        timestamptz created_at
    }
    movies {
        uuid id PK
        int tmdb_id UK
        varchar imdb_id UK
        int movielens_id UK
        varchar title
        text overview
        int release_year
        text_array keywords
        decimal tmdb_vote_average
        decimal movielens_avg_rating
        int movielens_rating_count
        uuid movielens_stats_batch_id FK
        decimal moviemind_avg_rating
        int moviemind_rating_count
        timestamptz last_synced_at
        timestamptz deleted_at
    }
    genres {
        uuid id PK
        varchar slug UK
        varchar name UK
        int tmdb_genre_id UK
        text_array aliases
    }
    movie_genres {
        uuid movie_id PK,FK
        uuid genre_id PK,FK
    }
    people {
        uuid id PK
        int tmdb_person_id UK
        varchar name
        varchar profile_path
    }
    movie_credits {
        uuid movie_id PK,FK
        uuid person_id PK,FK
        varchar credit_type PK
        varchar character_name
        smallint cast_order
    }
    ratings {
        uuid id PK
        uuid user_id FK
        uuid movie_id FK
        decimal score
        text review_text
        timestamptz updated_at
    }
    favorites {
        uuid user_id PK,FK
        uuid movie_id PK,FK
        timestamptz created_at
    }
    watch_history {
        uuid id PK
        uuid user_id FK
        uuid movie_id FK
        smallint progress_percent
        timestamptz watched_at
    }
```

### 2.2 Data Pipeline, MovieLens Benchmark, Research Lab & Recommendations (10 Tables)

```mermaid
erDiagram
    data_sources ||--o{ sync_jobs : runs
    data_sources ||--o{ raw_source_snapshots : captures
    data_sources ||--o{ import_batches : imports
    sync_jobs ||--o{ raw_source_snapshots : records
    sync_jobs ||--o{ import_batches : creates
    import_batches ||--o{ external_ratings : contains
    import_batches ||--o{ movies : primary_stats_for
    movies ||--o{ external_ratings : benchmark_rated_in

    import_batches ||--o{ experiment_datasets : pinned_in
    experiment_datasets ||--o{ experiments : evaluates_on
    experiments ||--o{ experiment_metrics : produces
    experiments ||--o{ model_versions : outputs
    experiment_datasets ||--o{ model_versions : trained_on
    model_versions ||--o{ recommendation_logs : serves
    users ||--o{ recommendation_logs : receives
    movies ||--o{ recommendation_logs : similar_source

    data_sources {
        uuid id PK
        varchar code UK
        varchar name
        varchar source_type
        varchar license_name
        boolean is_enabled
        timestamptz last_synced_at
        varchar last_sync_status
    }
    sync_jobs {
        uuid id PK
        uuid data_source_id FK
        uuid triggered_by FK
        varchar job_type
        varchar status
        int records_fetched
        int records_upserted
        int records_failed
        timestamptz started_at
        timestamptz finished_at
    }
    raw_source_snapshots {
        bigint id PK
        uuid data_source_id FK
        uuid sync_job_id FK
        varchar entity_type
        varchar external_id
        varchar payload_hash
        jsonb raw_payload
        timestamptz fetched_at
    }
    import_batches {
        uuid id PK
        uuid data_source_id FK
        uuid sync_job_id FK
        varchar dataset_version
        varchar batch_purpose
        boolean is_primary_stats_source
        varchar file_checksum UK
        decimal rating_scale_min
        decimal rating_scale_max
        decimal rating_scale_step
        varchar status
        int ratings_loaded_count
    }
    external_ratings {
        bigint id PK
        uuid import_batch_id FK
        uuid movie_id FK
        varchar external_user_id
        decimal raw_score
        timestamptz rated_at
    }
    experiment_datasets {
        uuid id PK
        uuid created_by FK
        uuid import_batch_id FK
        varchar name
        varchar source_scope
        varchar split_strategy
        int random_seed
        varchar file_checksum
        varchar status
        timestamptz snapshot_at
    }
    experiments {
        uuid id PK
        uuid dataset_id FK
        uuid created_by FK
        varchar name
        varchar research_question
        varchar algorithm_family
        jsonb parameters_json
        varchar status
    }
    experiment_metrics {
        bigint id PK
        uuid experiment_id FK
        varchar eval_split
        varchar metric_name
        smallint k_value
        varchar slice_name
        float metric_value
    }
    model_versions {
        uuid id PK
        uuid experiment_id FK
        uuid dataset_id FK
        varchar version_tag UK
        varchar algorithm_family
        varchar artifact_path
        varchar sha256_checksum
        varchar status
        timestamptz activated_at
    }
    recommendation_logs {
        uuid id PK
        uuid user_id FK
        uuid source_movie_id FK
        uuid model_version_id FK
        varchar request_type
        varchar strategy_used
        int latency_ms
        boolean fallback_used
        jsonb items_json
        uuid_array clicked_movie_ids
        timestamptz created_at
    }
```

---

## 3. Detailed Table Specifications (21 Tables)

### Group 1: Identity & Preferences (3 Tables)

#### 1. `users`
- `id UUID PK DEFAULT gen_random_uuid()`, `email VARCHAR(255) UNIQUE NOT NULL`, `username VARCHAR(64) UNIQUE NOT NULL`, `password_hash VARCHAR(255) NOT NULL`, `full_name VARCHAR(120) NOT NULL`, `avatar_url VARCHAR(500) NULL`, `preferred_language VARCHAR(10) NOT NULL DEFAULT 'vi'`, `role VARCHAR(20) NOT NULL DEFAULT 'USER' CHECK (role IN ('USER','RESEARCHER','ADMIN'))`, `is_active BOOLEAN NOT NULL DEFAULT TRUE`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.

#### 2. `refresh_tokens`
- `id UUID PK DEFAULT gen_random_uuid()`, `user_id UUID NOT NULL FK -> users(id) ON DELETE CASCADE`, `token_hash VARCHAR(128) UNIQUE NOT NULL` (SHA-256), `expires_at TIMESTAMPTZ NOT NULL`, `revoked_at TIMESTAMPTZ NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- *Index:* `idx_refresh_tokens_user_active ON refresh_tokens (user_id, expires_at) WHERE revoked_at IS NULL`.

#### 3. `user_preferred_genres`
- `user_id UUID PK (composite) FK -> users(id) ON DELETE CASCADE`, `genre_id UUID PK (composite) FK -> genres(id) ON DELETE CASCADE`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- *Purpose:* Relational FK-enforced cold-start genre preferences for CBF cold-start recommendations.

---

### Group 2: Movie Catalog (5 Tables)

#### 4. `movies`
- `id UUID PK DEFAULT gen_random_uuid()`
- External bridge columns: `tmdb_id INTEGER UNIQUE NULL`, `imdb_id VARCHAR(20) UNIQUE NULL`, `movielens_id INTEGER UNIQUE NULL`
- Core metadata: `title VARCHAR(500) NOT NULL`, `original_title VARCHAR(500) NULL`, `overview TEXT NULL`, `release_date DATE NULL`, `release_year SMALLINT NULL CHECK (release_year BETWEEN 1888 AND 2100)`, `runtime_minutes SMALLINT NULL CHECK (runtime_minutes BETWEEN 1 AND 1200)`, `original_language VARCHAR(10) NULL`, `poster_path VARCHAR(500) NULL` *(TMDb path/URL reference only — never local binary mirror)*, `backdrop_path VARCHAR(500) NULL`, `trailer_url VARCHAR(500) NULL`, `keywords TEXT[] NOT NULL DEFAULT '{}'`
- Separate rating statistics (never blended!): `tmdb_popularity DOUBLE PRECISION NOT NULL DEFAULT 0`, `tmdb_vote_average NUMERIC(4,2) NULL CHECK (tmdb_vote_average BETWEEN 0 AND 10)`, `tmdb_vote_count INTEGER NOT NULL DEFAULT 0`, `movielens_avg_rating NUMERIC(4,2) NULL`, `movielens_rating_count INTEGER NOT NULL DEFAULT 0`, `movielens_stats_batch_id UUID NULL FK -> import_batches(id) ON DELETE SET NULL` *(explicit provenance pointing to the single `import_batches.is_primary_stats_source = TRUE` batch that computed `movielens_avg_rating`/`movielens_rating_count` — NEVER aggregated across multiple batches!)*, `moviemind_avg_rating NUMERIC(3,2) NULL CHECK (moviemind_avg_rating BETWEEN 0.5 AND 5.0)`, `moviemind_rating_count INTEGER NOT NULL DEFAULT 0`
- Timestamps & soft delete: `last_synced_at TIMESTAMPTZ NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `deleted_at TIMESTAMPTZ NULL`
- *Indexes:* `idx_movies_title_trgm` (`GIN` on `title gin_trgm_ops`), `idx_movies_fts` (`GIN` on `to_tsvector('english', coalesce(title,'') || ' ' || coalesce(overview,''))`), `idx_movies_release_year`, `idx_movies_tmdb_popularity DESC`, `idx_movies_active` (`WHERE deleted_at IS NULL`).

#### 5. `genres`
- `id UUID PK DEFAULT gen_random_uuid()`, `slug VARCHAR(64) UNIQUE NOT NULL`, `name VARCHAR(100) UNIQUE NOT NULL`, `tmdb_genre_id INTEGER UNIQUE NULL`, `aliases TEXT[] NOT NULL DEFAULT '{}'` (e.g., `{'Sci-Fi'}` for MovieLens mapping).

#### 6. `movie_genres`
- `movie_id UUID PK (composite) FK -> movies(id) ON DELETE CASCADE`, `genre_id UUID PK (composite) FK -> genres(id) ON DELETE CASCADE`.
- *Index:* `idx_movie_genres_genre_id ON movie_genres (genre_id, movie_id)`.

#### 7. `people`
- `id UUID PK DEFAULT gen_random_uuid()`, `tmdb_person_id INTEGER UNIQUE NULL`, `name VARCHAR(200) NOT NULL`, `profile_path VARCHAR(500) NULL`, `biography TEXT NULL`, `birth_date DATE NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- *Index:* `idx_people_name_trgm` (`GIN` on `name gin_trgm_ops`).

#### 8. `movie_credits`
- `movie_id UUID PK (composite) FK -> movies(id) ON DELETE CASCADE`, `person_id UUID PK (composite) FK -> people(id) ON DELETE CASCADE`, `credit_type VARCHAR(20) PK (composite) CHECK (credit_type IN ('ACTOR','DIRECTOR'))`, `character_name VARCHAR(255) NULL`, `cast_order SMALLINT NOT NULL DEFAULT 999 CHECK (cast_order >= 0)`.
- *Indexes:* `idx_movie_credits_person ON movie_credits (person_id)`, `idx_movie_credits_movie_order ON movie_credits (movie_id, credit_type, cast_order)`.

---

### Group 3: First-Party MovieMind User Behavior (3 Tables)

#### 9. `ratings` *(First-Party MovieMind Users ONLY)*
- `id UUID PK DEFAULT gen_random_uuid()`, `user_id UUID NOT NULL FK -> users(id) ON DELETE CASCADE`, `movie_id UUID NOT NULL FK -> movies(id) ON DELETE CASCADE`, `score NUMERIC(2,1) NOT NULL CHECK (score >= 0.5 AND score <= 5.0 AND (score * 2) = FLOOR(score * 2))`, `review_text TEXT NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- *Constraints & Indexes:* `UNIQUE (user_id, movie_id)`, `idx_ratings_movie ON ratings (movie_id)`, `idx_ratings_user_updated ON ratings (user_id, updated_at DESC)`.

#### 10. `favorites`
- `user_id UUID PK (composite) FK -> users(id) ON DELETE CASCADE`, `movie_id UUID PK (composite) FK -> movies(id) ON DELETE CASCADE`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.

#### 11. `watch_history`
- `id UUID PK DEFAULT gen_random_uuid()`, `user_id UUID NOT NULL FK -> users(id) ON DELETE CASCADE`, `movie_id UUID NOT NULL FK -> movies(id) ON DELETE CASCADE`, `progress_percent SMALLINT NOT NULL DEFAULT 100 CHECK (progress_percent BETWEEN 0 AND 100)`, `watched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- *Constraints & Indexes:* `UNIQUE (user_id, movie_id)`, `idx_watch_history_user_watched ON watch_history (user_id, watched_at DESC)`.

---

### Group 4: Data Pipeline & External MovieLens Benchmark (5 Tables)

#### 12. `data_sources`
- `id UUID PK DEFAULT gen_random_uuid()`, `code VARCHAR(50) UNIQUE NOT NULL` (`TMDB_V3`, `MOVIELENS`), `name VARCHAR(150) NOT NULL`, `source_type VARCHAR(30) NOT NULL CHECK (source_type IN ('OFFICIAL_API','OPEN_DATASET'))`, `base_url VARCHAR(500) NULL`, `license_name VARCHAR(150) NOT NULL`, `attribution_text TEXT NOT NULL`, `is_enabled BOOLEAN NOT NULL DEFAULT TRUE`, `last_synced_at TIMESTAMPTZ NULL`, `last_sync_status VARCHAR(30) NOT NULL DEFAULT 'IDLE'`, `sync_cursor_json JSONB NOT NULL DEFAULT '{}'::jsonb`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.

#### 13. `sync_jobs`
- `id UUID PK DEFAULT gen_random_uuid()`, `data_source_id UUID NOT NULL FK -> data_sources(id) ON DELETE RESTRICT`, `triggered_by UUID NULL FK -> users(id) ON DELETE SET NULL`, `job_type VARCHAR(30) NOT NULL CHECK (job_type IN ('TMDB_DISCOVER','TMDB_ENRICH','TMDB_DELTA','MOVIELENS_IMPORT'))`, `status VARCHAR(20) NOT NULL DEFAULT 'RUNNING' CHECK (status IN ('RUNNING','COMPLETED','PARTIAL_SUCCESS','FAILED'))`, `records_fetched INTEGER NOT NULL DEFAULT 0`, `records_upserted INTEGER NOT NULL DEFAULT 0`, `records_skipped INTEGER NOT NULL DEFAULT 0`, `records_failed INTEGER NOT NULL DEFAULT 0`, `error_summary TEXT NULL`, `error_details_json JSONB NOT NULL DEFAULT '[]'::jsonb`, `started_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `finished_at TIMESTAMPTZ NULL`.
- *Constraints & Indexes:* **Partial Unique Concurrency Guard** `uq_sync_jobs_running_per_source ON sync_jobs (data_source_id) WHERE status = 'RUNNING'`; `idx_sync_jobs_source_started ON sync_jobs (data_source_id, started_at DESC)`.

#### 14. `raw_source_snapshots` *(Simple Raw JSON Provenance — Replaces Versioned Archive Machinery)*
- `id BIGINT PK GENERATED ALWAYS AS IDENTITY`, `data_source_id UUID NOT NULL FK -> data_sources(id) ON DELETE CASCADE`, `sync_job_id UUID NULL FK -> sync_jobs(id) ON DELETE SET NULL`, `entity_type VARCHAR(30) NOT NULL DEFAULT 'MOVIE'`, `external_id VARCHAR(128) NOT NULL`, `payload_hash VARCHAR(64) NOT NULL` (SHA-256), `raw_payload JSONB NOT NULL`, `fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- *Constraint:* `UNIQUE (data_source_id, entity_type, external_id)` — clean upsert updating only when `payload_hash` changes (~50 MB total for 10k movies; zero pruning/archival required!).

#### 15. `import_batches`
- `id UUID PK DEFAULT gen_random_uuid()`, `data_source_id UUID NOT NULL FK -> data_sources(id) ON DELETE RESTRICT`, `sync_job_id UUID NULL FK -> sync_jobs(id) ON DELETE SET NULL`, `dataset_version VARCHAR(64) NOT NULL` (`ml-latest-small` [dev/CI ONLY] \| `ml-25m-filtered` [primary benchmark]), `batch_purpose VARCHAR(20) NOT NULL DEFAULT 'DEV_FIXTURE' CHECK (batch_purpose IN ('DEV_FIXTURE','BENCHMARK'))`, `is_primary_stats_source BOOLEAN NOT NULL DEFAULT FALSE`, `file_checksum VARCHAR(64) UNIQUE NOT NULL`, `rating_scale_min NUMERIC(5,2) NOT NULL`, `rating_scale_max NUMERIC(5,2) NOT NULL`, `rating_scale_step NUMERIC(5,2) NOT NULL`, `movies_linked_count INTEGER NOT NULL DEFAULT 0`, `ratings_loaded_count INTEGER NOT NULL DEFAULT 0`, `status VARCHAR(20) NOT NULL DEFAULT 'IMPORTING' CHECK (status IN ('IMPORTING','COMPLETED','FAILED'))`, `imported_at TIMESTAMPTZ NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- *Constraints & Indexes:*
  - `CHECK (rating_scale_min > 0 AND rating_scale_max > rating_scale_min AND rating_scale_step > 0)`
  - `CHECK (NOT is_primary_stats_source OR status = 'COMPLETED')` — an incomplete or failed batch can never be the primary movie stats source.
  - **Partial Unique Index:** `uq_import_batches_single_primary_stats ON import_batches ((1)) WHERE is_primary_stats_source = TRUE` — guarantees at most ONE batch supplies `movies.movielens_avg_rating` and `movies.movielens_rating_count` at any instant (zero cross-batch blending!).
- *Crash-Safe Re-run Rule:* When re-importing an existing `file_checksum` whose previous row is `FAILED` (or stale orphan `IMPORTING` cleaned up on startup), importer **reuses the exact same `import_batches.id`** (`status -> 'IMPORTING'`) with `external_ratings` `ON CONFLICT DO NOTHING` — never creating duplicate batches or duplicate ratings.

#### 16. `external_ratings` *(Strictly Isolated MovieLens Benchmark Ratings)*
- `id BIGINT PK GENERATED ALWAYS AS IDENTITY`, `import_batch_id UUID NOT NULL FK -> import_batches(id) ON DELETE CASCADE`, `movie_id UUID NOT NULL FK -> movies(id) ON DELETE CASCADE`, `external_user_id VARCHAR(64) NOT NULL`, `raw_score NUMERIC(5,2) NOT NULL CHECK (raw_score > 0)` *(exact unmodified MovieLens score)*, `rated_at TIMESTAMPTZ NOT NULL`.
- *Constraints & Indexes:* `UNIQUE (import_batch_id, external_user_id, movie_id)`, `idx_ext_ratings_movie ON external_ratings (movie_id)`, `idx_ext_ratings_batch_time ON external_ratings (import_batch_id, rated_at)`.

---

### Group 5: Research Lab, Models & Recommendation Logs (5 Tables)

#### 17. `experiment_datasets`
- `id UUID PK DEFAULT gen_random_uuid()`, `created_by UUID NOT NULL FK -> users(id) ON DELETE RESTRICT`, `import_batch_id UUID NULL FK -> import_batches(id) ON DELETE RESTRICT`, `name VARCHAR(150) NOT NULL`, `source_scope VARCHAR(30) NOT NULL CHECK (source_scope IN ('MOVIELENS_ONLY','MOVIEMIND_ONLY'))`, `split_strategy VARCHAR(30) NOT NULL CHECK (split_strategy IN ('TEMPORAL_70_15_15','PER_USER_TEMPORAL_70_15_15','KFOLD_5_WITH_TEST'))`, `random_seed INTEGER NOT NULL DEFAULT 42`, `config_json JSONB NOT NULL` (`minUserRatings`, `minMovieRatings`, `positiveRelevanceThreshold`, `trainCutoffAt`, `valCutoffAt`, `metadataDisclosureNote`), `storage_path VARCHAR(500) NULL`, `file_checksum VARCHAR(64) NULL`, `user_count INTEGER NULL`, `movie_count INTEGER NULL`, `interaction_count INTEGER NULL`, `status VARCHAR(20) NOT NULL DEFAULT 'CREATING' CHECK (status IN ('CREATING','READY','FAILED'))`, `error_message TEXT NULL`, `snapshot_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.

#### 18. `experiments`
- `id UUID PK DEFAULT gen_random_uuid()`, `dataset_id UUID NOT NULL FK -> experiment_datasets(id) ON DELETE RESTRICT`, `created_by UUID NOT NULL FK -> users(id) ON DELETE RESTRICT`, `name VARCHAR(150) NOT NULL`, `research_question VARCHAR(10) NULL CHECK (research_question IN ('RQ1','RQ2','RQ3','RQ4'))`, `algorithm_family VARCHAR(20) NOT NULL CHECK (algorithm_family IN ('CBF','CF_KNN','CF_SVD','HYBRID'))`, `parameters_json JSONB NOT NULL DEFAULT '{}'::jsonb`, `status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','RUNNING','COMPLETED','FAILED'))`, `duration_seconds DOUBLE PRECISION NULL`, `error_message TEXT NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `completed_at TIMESTAMPTZ NULL`.

#### 19. `experiment_metrics`
- `id BIGINT PK GENERATED ALWAYS AS IDENTITY`, `experiment_id UUID NOT NULL FK -> experiments(id) ON DELETE CASCADE`, `eval_split VARCHAR(20) NOT NULL DEFAULT 'TEST' CHECK (eval_split IN ('VALIDATION','TEST','CV_MEAN','CV_STD'))`, `metric_name VARCHAR(40) NOT NULL` (`RMSE`, `MAE`, `PRECISION`, `RECALL`, `NDCG`, `COVERAGE`, `DIVERSITY`), `k_value SMALLINT NULL` (`5`, `10`, `20`, or `NULL`), `slice_name VARCHAR(30) NOT NULL DEFAULT 'ALL' CHECK (slice_name IN ('ALL','WARM_ITEMS','COLD_START_ITEMS','COLD_START_USERS'))`, `metric_value DOUBLE PRECISION NOT NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- *Constraint:* `UNIQUE NULLS NOT DISTINCT (experiment_id, eval_split, metric_name, k_value, slice_name)`.

#### 20. `model_versions`
- `id UUID PK DEFAULT gen_random_uuid()`, `experiment_id UUID NULL FK -> experiments(id) ON DELETE SET NULL`, `dataset_id UUID NOT NULL FK -> experiment_datasets(id) ON DELETE RESTRICT`, `version_tag VARCHAR(64) UNIQUE NOT NULL`, `algorithm_family VARCHAR(20) NOT NULL CHECK (algorithm_family IN ('CBF','CF_KNN','CF_SVD','HYBRID'))`, `artifact_path VARCHAR(500) NOT NULL`, `sha256_checksum VARCHAR(64) NOT NULL`, `summary_metrics_json JSONB NOT NULL DEFAULT '{}'::jsonb`, `status VARCHAR(20) NOT NULL DEFAULT 'READY' CHECK (status IN ('READY','ACTIVE','ARCHIVED'))`, `activated_at TIMESTAMPTZ NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- *Partial Unique Index:* `uq_model_versions_single_active ON model_versions ((1)) WHERE status = 'ACTIVE'`.

#### 21. `recommendation_logs`
- `id UUID PK DEFAULT gen_random_uuid()`, `user_id UUID NULL FK -> users(id) ON DELETE SET NULL`, `source_movie_id UUID NULL FK -> movies(id) ON DELETE SET NULL`, `model_version_id UUID NULL FK -> model_versions(id) ON DELETE SET NULL`, `request_type VARCHAR(25) NOT NULL CHECK (request_type IN ('PERSONALIZED','SIMILAR_MOVIES'))`, `strategy_used VARCHAR(35) NOT NULL` (`HYBRID_WEIGHTED | CBF_COLD_START | CF_SVD | CF_KNN | POPULARITY_FALLBACK | DB_FALLBACK`), `requested_k SMALLINT NOT NULL`, `latency_ms INTEGER NOT NULL`, `fallback_used BOOLEAN NOT NULL DEFAULT FALSE`, `items_json JSONB NOT NULL DEFAULT '[]'::jsonb`, `clicked_movie_ids UUID[] NOT NULL DEFAULT '{}'`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- *Indexes:* `idx_rec_logs_user_created ON recommendation_logs (user_id, created_at DESC)`, `idx_rec_logs_model_created ON recommendation_logs (model_version_id, created_at DESC)`.

---

## 4. Legacy-to-MVP Schema Simplification Summary (`34 -> 21 Tables`)

| Legacy `v1.10.0` Tables (13 Removed / Merged / Deferred) | Action in `v2.0.0` | Clean Replacement |
| :--- | :---: | :--- |
| `roles`, `user_roles` | **MERGED** | `users.role` (`CHECK IN ('USER','RESEARCHER','ADMIN')`) |
| `actors`, `directors`, `movie_actors`, `movie_directors` (4 tables) | **MERGED (4 -> 2)** | Unified `people` + `movie_credits (credit_type = 'ACTOR' \| 'DIRECTOR')` |
| `keywords`, `movie_keywords` | **MERGED** | `movies.keywords TEXT[]` |
| `external_id_mappings` | **REMOVED** | Direct unique columns `movies.{tmdb_id, imdb_id, movielens_id}`, `genres.tmdb_genre_id`, `people.tmdb_person_id` |
| `sync_logs` | **REMOVED** | Structured JSON stdout logs + `sync_jobs.error_details_json` |
| `experiment_parameters` | **MERGED** | `experiments.parameters_json JSONB` |
| `recommendation_items` | **MERGED** | `recommendation_logs.items_json JSONB` |
| `external_tags`, `user_interactions`, `audit_logs` | **DEFERRED** | Post-MVP optional extensions (recommendation clicks tracked via `recommendation_logs.clicked_movie_ids`; admin actions logged via structured JSON logs) |
| `raw_source_records` (versioned + archive ledger) | **SIMPLIFIED** | `raw_source_snapshots` (latest JSONB snapshot + SHA-256 + `fetched_at`; zero pruning/archival) |

---

## 5. Simple Retention & Backup Policy

- **No Raw Pruning Needed:** `raw_source_snapshots` (~50 MB for 10k movies), `external_ratings` (~10–150 MB), and `movies` stay online in PostgreSQL for the full academic year.
- **Simple Backup & Restore (Implemented & Verified in Phase 07 / `M6`):**
  - Run `pg_dump -Fc` + archive `storage/datasets/` and `storage/models/` to a local/external backup directory (`checksums.sha256` verified) before major milestones and final thesis defense.
  - Clean-slate restore drill in Phase 07 (`M6`) verifies `pg_restore`, dataset SHA-256 checksums, and active model loading. *(Phase 00 Blueprint status: designed only — backup script and restore drill NOT yet implemented/executed.)*
