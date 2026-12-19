# MovieMind — Simplified Data Acquisition & Pipeline Architecture

**Document ID:** `MM-DATA-001`
**Version:** 2.0.1 *(Implementation Readiness Patch — MovieLens Mapping, Batch-Scoped Stats, Fetch-Inline Retry & Crash-Safe Resume — PROMPT 01.12)*
**Date:** 2026-12-19
**Research Alignment:** Primary technical blueprint answering **RQ1** (*Automated, legal collection, validation, normalization, and persistent PostgreSQL storage of movie metadata and benchmark interaction datasets*).

---

## 1. Strategic Rebaseline Philosophy

MovieMind's MVP data pipeline follows an **API-first, dataset-first, zero-bloat** strategy strictly aligned with our 6-student team and 3,000,000 VND budget:

1. **Only 2 Official Compliant Sources in MVP:**
   - **TMDb Official REST API v3 (`TMDB_V3`):** Movie metadata, genres, cast, directors, keywords, release dates, official image paths, trailers.
   - **GroupLens MovieLens Open Datasets (`MOVIELENS`):** Peer-reviewed historical ratings (`ml-latest-small` for dev/CI; approved scaled benchmark such as filtered `ml-25m` or `ml-1m` for thesis experiments).
2. **Hard Legal & Ethical Boundaries (Non-Negotiable):**
   - **ZERO** web scraping behind logins, paywalls, CAPTCHAs, or anti-bot protections.
   - **ZERO** collection of private user accounts or viewing histories from streaming services.
   - **ZERO** local downloading/mirroring of copyrighted TMDb poster/backdrop image binaries (store official relative image paths/URLs only; UI renders styled local SVG/CSS placeholders when offline).
   - Mandatory display of official **TMDb attribution** (*"This product uses the TMDB API but is not endorsed or certified by TMDB."*) and **GroupLens MovieLens citation** (Harper & Konstan, 2015).
3. **Why We Removed the Legacy Archive Ledger, Global Fencing, Watchdog & Crawlers:**
   - Storage reality check: `10,000 movies × ~5 KB raw TMDb JSONB ≈ 50 MB` total in PostgreSQL! Keeping raw JSON snapshots directly in PostgreSQL (`raw_source_snapshots`) for the entire academic year requires **zero 90-day pruning, zero disk archival, zero hash-chained ledger, zero `.fencing_epoch.json`, and zero 3-phase multi-store commit protocol**.
   - Single-node concurrency reality check: MovieMind runs one FastAPI worker inside Docker Compose. PostgreSQL's partial unique index `uq_sync_jobs_running_per_source` prevents concurrent conflicting runs atomically without Redis leases, Lua `PTTL` scripts, or dual watchdogs.

---

## 2. Two Approved MVP Data Sources

### 2.1 Source A: TMDb Official API v3 (`TMDB_V3` — Primary Metadata Source)
- **Endpoints Used:**
  - `/3/genre/movie/list` -> sync canonical TMDb genres.
  - `/3/movie/popular`, `/3/movie/now_playing`, `/3/movie/top_rated` -> discover catalog & brand-new zero-rating Cold-Start movies (`TMDB_DISCOVER`).
  - `/3/movie/{tmdb_id}?append_to_response=credits,keywords,videos` -> fetch full movie metadata, top cast, directors, keywords, and official YouTube trailer in **1 HTTP call instead of 4** (`TMDB_ENRICH`).
  - `/3/movie/changes` -> optional incremental metadata refresh (`TMDB_DELTA`).
  - `/3/configuration` -> resolve `images.secure_base_url` (cached 24h in memory).
- **Rate Limiting & Retry Policy:**
  - No hardcoded upstream quota assumed forever: request pacing uses runtime-configurable `.env` parameters (`TMDB_RATE_LIMIT_REQUESTS=20`, `TMDB_RATE_LIMIT_WINDOW_SEC=10`, `TMDB_MAX_CONCURRENCY=4`).
  - `tenacity` retries transient network timeouts, HTTP `429` (strictly honoring `Retry-After` header), and `5xx` errors with exponential backoff + jitter (`max 3 attempts`); fails fast on `400`, `401`, `403`, `404` without ever logging `TMDB_API_KEY`.
- **Image & Attribution Policy:**
  - Store relative paths (`movies.poster_path`, `backdrop_path`) or resolved official URLs only; browsers fetch images directly from `image.tmdb.org`.
  - When offline during local demos, Vue UI displays clean styled SVG/CSS fallback poster cards.

### 2.2 Source B: GroupLens MovieLens Open Datasets (`MOVIELENS` — Benchmark Ratings)
- **Locked Dataset Roles (No `ml-1m` on Critical Path):**

  | Dataset Variant | `batch_purpose` | Scale | Native Rating Scale (`min / max / step`) | Locked Role in MovieMind (`v2.0.1`) |
  | :--- | :---: | :--- | :--- | :--- |
  | **`ml-latest-small`** | `DEV_FIXTURE` | ~100k ratings, ~9.7k movies, 610 users | `0.5 – 5.0` (step `0.5`, half-star) | **Development, CI & test fixtures ONLY** (never mixed with official benchmark runs!) |
  | **`filtered ml-25m`** | `BENCHMARK` | Filtered 500k–1M subset aligned with `links.csv` | `0.5 – 5.0` (step `0.5`, half-star) | **Primary official research benchmark** (ships official `links.csv` with `tmdbId`/`imdbId` on unified `0.5–5.0` scale) |

  *Note:* `ml-1m` is **excluded from the MVP critical path** (avoids missing `links.csv` and integer-vs-half-star reconciliation noise), and dense embeddings (`Sentence-BERT`/`PyTorch`) are **not required in MVP**. Formal sign-off on any optional post-MVP thesis extension remains with the team lead/advisor (`UNRES-05`).

- **Canonical MovieLens-to-MovieMind Mapping & Conflict Rules (Zero Extra Mapping Table Needed!):**
  Because both `ml-latest-small` and `ml-25m` share GroupLens's **single unified `movieId` namespace** (e.g., `movieId = 1` is *Toy Story (1995)* in both datasets), direct unique columns on `movies` (`movielens_id`, `tmdb_id`, `imdb_id`) safely link movies without a separate mapping table:
  1. **Lookup Order per MovieLens Row:** (a) Match `movies.movielens_id = ml_movie_id`; (b) else if `links.csv` has valid integer `tmdbId`, match `movies.tmdb_id = tmdbId` and backfill `movielens_id` (only if `NULL`); (c) else if `links.csv` has valid `imdbId` (formatted `"tt" + zero_padded_7_or_8_digits`), match `movies.imdb_id = imdbId` and backfill `movielens_id` (only if `NULL`); (d) else insert a new canonical `movies` row with parsed `title`, `release_year`, and canonical `movie_genres`.
  2. **Conflict Detection (No Silent Overwrites!):**
     - *Duplicate `movieId` within CSV:* Keep first occurrence; reject subsequent duplicate row (`records_failed += 1`, log `DUPLICATE_MOVIELENS_ID` in `error_details_json`).
     - *Conflicting `tmdb_id` or `imdb_id`:* If `links.csv` maps `ml_movie_id = A` to a `tmdbId`/`imdbId` already assigned to a **different** `movielens_id = B`, **NEVER overwrite or merge blindly!** Quarantine the conflicting movie/link row (`records_failed += 1`, log `MAPPING_CONFLICT_TMDB_ID` / `MAPPING_CONFLICT_IMDB_ID` with both IDs) and skip importing ratings for that unresolved conflict so ratings never corrupt another movie.
     - *Existing `movielens_id` with different non-null `tmdb_id`:* Keep existing verified `tmdb_id`, log `WARNING MAPPING_DRIFT_TMDB_ID`.
     - *1-to-1 DB Guarantee:* PostgreSQL `UNIQUE` constraints on `movies.movielens_id`, `movies.tmdb_id`, and `movies.imdb_id` guarantee one MovieLens ID can never map to multiple canonical `movies.id` rows.
  3. **Movies Without a TMDb Mapping (`tmdbId` blank or TMDb `404`):** **NEVER drop the movie!** Persist the canonical `movies` row with `movielens_id`, `tmdb_id = NULL`, parsed `title`, `release_year`, and MovieLens-mapped canonical `movie_genres`. `TMDB_ENRICH` skips rows where `tmdb_id IS NULL` (and logs `404` items cleanly without retrying), while CBF still scores them using `title` + `genres`.
  4. **Strict Dev vs. Benchmark Isolation & Single Primary Stats Batch Rule:**
     - Every `external_ratings` row is scoped strictly to `import_batch_id` (`batch_purpose = 'DEV_FIXTURE' | 'BENCHMARK'`). Every `experiment_datasets` row MUST pin **exactly ONE `import_batch_id`** — queries **NEVER** scan `external_ratings` without `WHERE import_batch_id = :batch_id`!
     - **Single Primary Stats Batch for `movies.movielens_avg_rating` / `movielens_rating_count`:** NEVER aggregate across multiple `import_batches`! PostgreSQL enforces at most ONE batch with `import_batches.is_primary_stats_source = TRUE` (`uq_import_batches_single_primary_stats`). `movies.movielens_avg_rating`, `movies.movielens_rating_count`, and `movies.movielens_stats_batch_id` are ALWAYS recomputed strictly from that single `COMPLETED` primary batch (`WHERE er.import_batch_id = :primary_batch_id`; movies absent from that batch reset to `NULL / 0 / NULL`). Importing a secondary `DEV_FIXTURE` batch after a `BENCHMARK` primary batch MUST NOT overwrite `movies.movielens_*`!

---

## 3. Corrected 7-Step Data Pipeline & Crash-Safe Job Lifecycle

**Execution Entry Point (Security-First — P1-04):** Before Auth/RBAC is live (Phase 03 / M2), all TMDb sync and MovieLens import jobs run strictly via **internal Python CLI** (`python -m app.cli sync-tmdb ...`, `python -m app.cli import-movielens ...`) — **ZERO unprotected Admin/Sync HTTP mutation endpoints exist!** Protected Admin Sync APIs (`POST /api/v1/sync/jobs`) are unlocked strictly in Phase 04 (M3) with `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles(ADMIN)` from their very first commit.

Every sync or import run follows this exact **7-step execution order** (retry executes **inside Step 2 right at the Fetch boundary**, NEVER after logging final job status!):

```mermaid
flowchart LR
    S1["1. Fetch (TMDb HTTPX / MovieLens CSV Chunk)"] --> S2["2. Inline Retry at Fetch (Tenacity on 429 Retry-After & 5xx/Timeout)"]
    S2 -->|"Fatal 401/403 or Exhausted"| FAIL["Abort Job -> Status FAILED (No Cursor Advance)"]
    S2 -->|"Payload Received"| S3["3. Validate (Pydantic v2, Scale Bounds, Link Conflict Check)"]
    S3 -->|"Item Error"| ERR["records_failed += 1 + Append error_details_json"]
    S3 -->|"Valid Row"| S4["4. Normalize (Unicode NFC, Genres, Credits, Keywords)"]
    S4 --> S5["5. Upsert PostgreSQL (raw_source_snapshots + Catalog / external_ratings)"]
    S5 --> S6["6. Record Counters, Errors & Job Status (COMPLETED / PARTIAL_SUCCESS / FAILED)"]
    S6 --> S7["7. Update Watermark ONLY on Qualifying Success (last_synced_at & cursor)"]
```

### Step-by-Step Implementation Specification
1. **Fetch (`acquisition/tmdb_collector.py`, `acquisition/movielens_importer.py`):**
   - TMDb uses async `HTTPX` client with semaphore + configurable rate limiter (`TMDB_RATE_LIMIT_REQUESTS=20`, `TMDB_RATE_LIMIT_WINDOW_SEC=10`, `TMDB_MAX_CONCURRENCY=4`).
   - MovieLens streams `movies.csv`, `links.csv`, `ratings.csv` in `10,000`-row chunks (`RAM < 256 MB`).
2. **Inline Retry at Fetch (`tenacity` — Transient vs. Permanent Errors):**
   - **Transient Errors (Retry up to 3 attempts right inside the fetch call):** Network timeouts, connection resets, HTTP `429 Too Many Requests` (strictly honor `Retry-After` header seconds + small jitter, capped at `60s`), HTTP `500`, `502`, `503`, `504` (exponential backoff `2s, 4s, 8s` + jitter).
   - **Permanent Errors (Fail-Fast — ZERO retries):**
     - *Job-level fatal (`FAILED` immediately):* HTTP `401` (invalid/missing `TMDB_API_KEY`), HTTP `403`, missing/corrupt local MovieLens file, DB outage. Never log secrets!
     - *Item-level permanent (`records_failed += 1`, continue job):* HTTP `404` for a single `tmdbId`, single-record Pydantic schema error, `links.csv` mapping conflict.
3. **Validate (`pipeline/validator.py`):**
   - Pydantic v2 models validate `title` (`1..500`), `release_year` (`1888..2100`), `runtime_minutes` (`1..1200`), TMDb `vote_average` (`0..10`), batch-native rating scale (`0.5..5.0` step `0.5`), and `links.csv` conflict checks. Invalid items increment `records_failed` and record up to 100 sanitized diagnostics in `sync_jobs.error_details_json`.
4. **Normalize (`pipeline/normalizer.py`):**
   - Unicode `NFC`, parse MovieLens `"Title (YYYY)"`, format `imdb_id` (`tt` + 7/8 digits), map external genre labels (`"Sci-Fi"` -> `"Science Fiction"` via `genres.aliases` / `tmdb_genre_id`), extract top-10 billed `ACTOR` credits and all `DIRECTOR` credits into `people` + `movie_credits`, normalize `keywords` into lowercase deduplicated `TEXT[]`.
5. **Upsert PostgreSQL (`pipeline/upserter.py`):**
   - **Raw Provenance (`raw_source_snapshots`):** Compute `payload_hash = SHA-256(canonical_json)` and run `INSERT ... ON CONFLICT (data_source_id, entity_type, external_id) DO UPDATE ... WHERE raw_source_snapshots.payload_hash IS DISTINCT FROM EXCLUDED.payload_hash`. Unchanged hashes increment `records_skipped` and skip redundant movie writes.
   - **Canonical Catalog Upsert:** Upsert `movies` by `tmdb_id` (or `movielens_id`), `people` by `tmdb_person_id`, and sync `movie_genres` / `movie_credits` inside a standard transaction.
   - **MovieLens Bulk Upsert & Interrupted Import Resume (`import_batches` State-Aware Idempotency):**
     - Compute SHA-256 `file_checksum` of the archive/CSV set and check `SELECT id, status FROM import_batches WHERE file_checksum = :sha256`:
       - *Not found:* Insert new `import_batches (status = 'IMPORTING', sync_job_id = :job_id)`.
       - *Exists with `status = 'COMPLETED'`:* **Idempotent skip!** Do NOT create a duplicate batch or reload ratings; finish `sync_jobs` as `COMPLETED` (`records_skipped = existing.ratings_loaded_count`, note `BATCH_ALREADY_IMPORTED`).
       - *Exists with `status = 'FAILED'` (previous crash or error):* **Reuse the SAME `import_batches.id`** (zero duplicate batches!): set `status = 'IMPORTING'`, `sync_job_id = :job_id`, and resume chunked loading with `INSERT INTO external_ratings ... ON CONFLICT (import_batch_id, external_user_id, movie_id) DO NOTHING` (already-loaded ratings skip cleanly with zero duplication!). On completion, recompute exact `ratings_loaded_count = COUNT(*)` for that `import_batch_id` and mark `COMPLETED`.
       - *Exists with `status = 'IMPORTING'`:* If an active `RUNNING` sync job owns the source, `uq_sync_jobs_running_per_source` rejects with `409 ERR_SYNC_ALREADY_RUNNING`. On FastAPI startup, any crashed leftover `sync_jobs WHERE status = 'RUNNING'` is marked `FAILED (PROCESS_RESTARTED)` **AND** any orphaned `import_batches WHERE status = 'IMPORTING'` is transitioned to `FAILED`, allowing clean idempotent resume on the next run!
     - Recompute `movies.movielens_avg_rating`, `movies.movielens_rating_count`, and `movies.movielens_stats_batch_id` **ONLY if this `COMPLETED` batch is designated as `is_primary_stats_source = TRUE`** (never blending batches!).
6. **Record Counters, Errors & Terminal Job Status (`sync_jobs`):**
   - `COMPLETED`: All pages/chunks finished AND `records_failed == 0`.
   - `PARTIAL_SUCCESS`: All pages/chunks finished AND `records_failed > 0` AND (`records_upserted + records_skipped > 0`) AND item failure rate `< 50%`.
   - `FAILED`: Fatal job error (401/403/file error/exhausted page retry), aborted run, `records_upserted == 0 AND records_skipped == 0 AND records_failed > 0`, or process restart (`PROCESS_RESTARTED`).
7. **Conditional Watermark Update (`data_sources`):**
   - Update `data_sources.last_synced_at = NOW()` and `last_sync_status` after terminal status.
   - Advance `data_sources.sync_cursor_json` (e.g., `lastDeltaDate`) **ONLY when `status == 'COMPLETED'`** (or `PARTIAL_SUCCESS` strictly when every page succeeded and failures were isolated bad items — **NEVER advance cursor when any page failed or job `FAILED`!**).

### Mandatory Pipeline & Rating Aggregation Test Cases (Pytest — Designed for Phase 03 / M2)
1. **Idempotent Re-import (`COMPLETED` checksum):** Re-running same MovieLens ZIP skips cleanly without creating a second `import_batches` row or changing `external_ratings` / `movies.movielens_*`.
2. **Interrupted Import Resume (`FAILED` / orphan `IMPORTING` checksum):** Simulating crash after chunk 1 leaves `import_batches.status = 'FAILED'`; re-running same file reuses the exact same `import_batches.id`, loads remaining chunks with `ON CONFLICT DO NOTHING`, produces exact final `ratings_loaded_count` with zero duplicate ratings, and reaches `COMPLETED`.
3. **Batch Isolation (No Blended Stats):** Importing a `DEV_FIXTURE` batch after a `BENCHMARK` primary batch leaves `movies.movielens_avg_rating`, `movielens_rating_count`, and `movielens_stats_batch_id` strictly equal to the primary `BENCHMARK` batch.
4. **Duplicate Rows & Mapping Conflicts:** Duplicate `(external_user_id, movie_id)` rows inside CSV are skipped (`ON CONFLICT DO NOTHING`) without inflating counts; conflicting `tmdbId` in `links.csv` is quarantined (`MAPPING_CONFLICT_TMDB_ID`) without overwriting an existing movie; missing `tmdbId` still creates a valid MovieLens-genre movie.
5. **Inline Fetch Retries:** `respx` mocks verify HTTP `429` + `Retry-After` and `503` retry inside Fetch (up to 3x) and succeed, while HTTP `401` fails fast on attempt 1 without leaking `TMDB_API_KEY` and without advancing `sync_cursor_json`.

---

## 4. Tooling Verdict & Legacy Components Explicitly Removed / Deferred

| Tool / Component | MVP `v2.0.0` Verdict | Rationale |
| :--- | :---: | :--- |
| **`HTTPX` + `Tenacity`** | **KEEP (Primary)** | Lightweight async/sync HTTP client + clean `Retry-After` backoff for TMDb API; clean unit testing with `respx`. |
| **`Pandas` + `Pydantic v2`** | **KEEP (Primary)** | Fast chunked MovieLens CSV ingestion and strict validation. |
| **`APScheduler` (Background Cron)** | **DEFER** | Python CLI & guarded Admin API triggers cover 100% of MVP/research sync needs cleanly; optional single cron trigger may be added in Phase 06/07 (`M5`/`M6`) only if live demo needs automated nightly sync. |
| **`OMDb API`** | **REMOVE** | 1,000 req/day free cap cannot cover ~9.7k MovieLens movies; >90% overlap with free TMDb API. |
| **`BeautifulSoup4`, `Scrapy`, `Playwright`, Public Web Crawlers** | **REMOVE** | TMDb Official API + MovieLens CSV already fulfill 100% of RQ1–RQ4 legally and deterministically without HTML parser fragility. |
| **`Requests` (`python-requests`)** | **REMOVE** | Redundant with `HTTPX`. |
| **Archive Ledger, Archive Catalog, Global Fencing, Redis Leases, Watchdogs** | **REMOVE** | Over-engineered for ~50 MB of student research data on a single Docker host. |
