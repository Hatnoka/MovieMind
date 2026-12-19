# MovieMind — REST API Specification (`/api/v1`)

**Document ID:** `MM-API-001`
**Version:** 2.0.1 *(Implementation Readiness Patch — Zero Unprotected Admin Routes, Batch Provenance Fields & CLI-First Research Lab — PROMPT 01.12)*
**Date:** 2026-12-19
**Base URL (Public):** `/api/v1` (NestJS Modular Monolith; Swagger UI at `/api/docs` in dev)
**Base URL (Internal ML Service):** `http://ml-engine:8000/internal/v1` (Docker private network only; authenticated via `X-Internal-API-Key`)

---

## 1. Global API Conventions

### 1.1 Standard Response Envelopes
**Success Envelope:**
```json
{
  "success": true,
  "data": {},
  "meta": {
    "requestId": "req_uuid",
    "timestamp": "2026-12-19T02:00:00.000Z",
    "pagination": { "page": 1, "limit": 20, "total": 142, "totalPages": 8 }
  }
}
```
**Error Envelope:**
```json
{
  "success": false,
  "error": {
    "code": "ERR_VALIDATION_FAILED",
    "message": "Input validation failed.",
    "details": [{ "field": "score", "reason": "Must be between 0.5 and 5.0 in 0.5 steps." }]
  },
  "meta": { "requestId": "req_uuid", "timestamp": "2026-12-19T02:00:00.000Z" }
}
```

### 1.2 Auth, Cookies & Standard Error Codes
- **Access Token:** `Authorization: Bearer <jwtAccessToken>` (15 min TTL, stored in browser memory).
- **Refresh Cookie:** `HttpOnly; SameSite=Lax` (`Secure` in prod) cookie `mm_refresh_token` scoped to `Path=/api/v1/auth`, verified with `Origin`/`Referer` allowlist + custom header `X-Requested-With: MovieMind-SPA`. Body fallback allowed ONLY in dev/test when `ALLOW_REFRESH_TOKEN_BODY=true`.
- **Roles:** `PUBLIC` (`GUEST`), `ANY_AUTH` (`USER | RESEARCHER | ADMIN`), or explicit role list.
- **Security-First Exposure Gate (`v2.0.1` — P1-04):** **NO Admin or Sync HTTP mutation endpoint may be exposed before `JwtAuthGuard` + `RolesGuard` are live!** In Phase 03 (`M2`), Backend exposes **READ-ONLY public catalog endpoints ONLY** (`GET /health`, `GET /movies`, `GET /movies/:id`, `GET /genres`, `GET /people`, `GET /people/:id`), while data sync/import runs via internal Python CLI (`app/cli.py`). All `ADMIN` / `RESEARCHER` HTTP endpoints open strictly in Phase 04 (`M3`) onward, guarded from their very first commit.
- **Error Codes:** `400 ERR_VALIDATION_FAILED` / `ERR_LAST_ADMIN`, `401 ERR_UNAUTHORIZED` / `ERR_TOKEN_EXPIRED`, `403 ERR_FORBIDDEN` / `ERR_ACCOUNT_DISABLED` / `ERR_CSRF_FAILED`, `404 ERR_RESOURCE_NOT_FOUND`, `409 ERR_DUPLICATE_RESOURCE` / `ERR_SYNC_ALREADY_RUNNING`, `422 ERR_UNPROCESSABLE_ENTITY` / `ERR_INSUFFICIENT_DATASET_ROWS` / `ERR_ARTIFACT_CHECKSUM_INVALID`, `429 ERR_RATE_LIMITED`, `503 ERR_ML_SERVICE_UNAVAILABLE`.

---

## 2. Public REST API Endpoints (`/api/v1` — 8 Cohesive Modules)

### 2.1 Auth (`/api/v1/auth`)
| Method | Path | Role | Summary & Key Rules |
| :--- | :--- | :---: | :--- |
| `POST` | `/auth/register` | `PUBLIC` | Create `USER` account (`email`, `username`, `password`, `fullName`); returns `user`, `accessToken` (15m) + sets `mm_refresh_token` cookie. `409` on duplicate. |
| `POST` | `/auth/login` | `PUBLIC` | Login via `identifier` (email/username) + `password`; rate-limited (`5 fails / 15m`); returns `user`, `accessToken` + sets refresh cookie. |
| `POST` | `/auth/refresh` | `Cookie + CSRF` | Validate hashed cookie in `refresh_tokens`, rotate token, revoke old row, return new `accessToken` + cookie. |
| `POST` | `/auth/logout` | `ANY_AUTH` | Revoke active refresh token(s) in PostgreSQL and clear `mm_refresh_token` cookie. |
| `GET` | `/auth/me` | `ANY_AUTH` | Return authenticated user profile, `role`, `preferredGenreIds` (from `user_preferred_genres`), and `ratingCount`. |

### 2.2 Users & Admin Users (`/api/v1/users`, `/api/v1/admin/users`)
| Method | Path | Role | Summary & Key Rules |
| :--- | :--- | :---: | :--- |
| `GET` | `/users/me/profile` | `ANY_AUTH` | Return user profile + personal stats (`ratingCount`, `avgScoreGiven`, `favoriteCount`, `watchHistoryCount`). |
| `PATCH` | `/users/me/profile` | `ANY_AUTH` | Update `fullName`, `avatarUrl`, `preferredLanguage` (`vi \| en`). |
| `PUT` | `/users/me/preferences` | `ANY_AUTH` | Atomically replace user's cold-start genres (`preferredGenreIds: uuid[]`, max 10) in `user_preferred_genres` and clear user's recommendation cache. |
| `PUT` | `/users/me/password` | `ANY_AUTH` | Verify `currentPassword`, update hash, revoke all other refresh tokens. |
| `GET` | `/admin/users` | `ADMIN` | Paginated user listing with filters (`q`, `role`, `isActive`). |
| `PATCH` | `/admin/users/:id` | `ADMIN` | Update `isActive` and/or `role` (`USER \| RESEARCHER \| ADMIN`); blocks demoting/disabling the sole remaining active `ADMIN` (`400 ERR_LAST_ADMIN`); revokes user's refresh tokens. |

### 2.3 Catalog — Movies, Genres & People (`/api/v1/movies`, `/genres`, `/people`)
| Method | Path | Role | Summary & Key Rules |
| :--- | :--- | :---: | :--- |
| `GET` | `/movies` | `PUBLIC` | Paginated catalog (`page`, `limit <= 100`) with FTS/trigram search (`q`), filters (`genreIds`, `yearFrom`, `yearTo`, `minRating`, `ratingSource`, `language`, `personId`), and `sortBy` (`popularity \| releaseDate \| tmdbRating \| moviemindRating \| createdAt`). |
| `GET` | `/movies/:id` | `PUBLIC` | Full movie detail: metadata, official TMDb `posterPath`/`backdropPath` URLs (UI renders SVG fallback offline), `genres[]`, `keywords[]`, `cast[]` (`ACTOR` ordered by `castOrder`), `directors[]`, `tmdbId`/`imdbId`/`movielensId`, separate TMDb/MovieLens (with `movielensStatsBatchId` provenance)/MovieMind rating stats, TMDb attribution, and `userContext` if logged in. |
| `POST` | `/movies` | `ADMIN` *(M3+)* | Manually create a movie with optional `genreIds` and `credits[]` *(guarded from Day 1 — not exposed before Auth/RBAC)*. |
| `PATCH` | `/movies/:id` | `ADMIN` *(M3+)* | Update movie metadata, `genreIds`, or `credits[]` *(guarded from Day 1)*. |
| `DELETE` | `/movies/:id` | `ADMIN` *(M3+)* | Soft-delete movie (`deleted_at = NOW()`, *guarded from Day 1*). |
| `GET` | `/genres` | `PUBLIC` | List canonical genres with movie counts and `aliases`. |
| `POST/PATCH/DELETE` | `/genres`, `/genres/:id` | `ADMIN` *(M3+)* | Manage canonical genre taxonomy (`DELETE` returns `409` if movies still reference it; *guarded from Day 1*). |
| `GET` | `/people`, `/people/:id` | `PUBLIC` | Search/list unified `people` (actors & directors) and inspect person profile + filmography grouped by `creditType` (`ACTOR` / `DIRECTOR`). |

### 2.4 First-Party User Interactions (`/api/v1/ratings`, `/favorites`, `/history`)
| Method | Path | Role | Summary & Key Rules |
| :--- | :--- | :---: | :--- |
| `PUT` | `/ratings` | `ANY_AUTH` | Upsert first-party rating `{ movieId, score (0.5..5.0 step 0.5), reviewText? }`; atomically recalculates `movies.moviemind_avg_rating`/`moviemind_rating_count` and invalidates user's recommendation cache. |
| `DELETE` | `/ratings/movies/:movieId` | `ANY_AUTH` | Delete own rating, recalculate movie averages, invalidate cache. |
| `GET` | `/ratings/me` | `ANY_AUTH` | Paginated list of current user's ratings with movie summaries. |
| `GET` | `/ratings/movies/:movieId` | `PUBLIC` | Public paginated list of first-party MovieMind reviews & rating summary (strictly separate from MovieLens). |
| `GET` | `/favorites` | `ANY_AUTH` | Paginated list of user's favorited movies. |
| `POST` / `DELETE` | `/favorites/:movieId` | `ANY_AUTH` | Idempotently bookmark or remove favorite + invalidate user recommendation cache. |
| `GET` | `/history` | `ANY_AUTH` | Paginated watch history sorted by `watchedAt DESC`. |
| `POST` | `/history` | `ANY_AUTH` | Upsert `{ movieId, progressPercent (0..100) }` + invalidate recommendation cache so watched movies are excluded. |
| `DELETE` | `/history/:movieId` | `ANY_AUTH` | Remove movie from watch history (or `DELETE /history` to clear all). |

### 2.5 Recommendations (`/api/v1/recommendations`)
| Method | Path | Role | Summary & Key Rules |
| :--- | :--- | :---: | :--- |
| `GET` | `/recommendations/personalized` | `ANY_AUTH` | Query: `k` (default `10`, `1..50`), `excludeWatched` (`true`), `excludeRated` (`true`), optional `modelVersionId` (`RESEARCHER \| ADMIN` only). Calls FastAPI with **3s timeout**; degrades gracefully to PostgreSQL fallback (`200 OK`, `meta.fallbackUsed = true`) if ML unavailable. Persists `recommendation_logs` and caches in memory (10m TTL). |
| `GET` | `/recommendations/similar/:movieId` | `PUBLIC` | Query: `k` (default `10`, `1..30`). Returns Top-K CBF similar movies (works for 0-rating Cold-Start movies; SQL genre-overlap fallback on ML outage). |
| `POST` | `/recommendations/:logId/click` | `ANY_AUTH` | Body `{ movieId }`. Appends clicked movie UUID to `recommendation_logs.clicked_movie_ids` for RQ4 online CTR calculation. |

### 2.6 Data Sources & Sync Pipeline (`/api/v1/data-sources`, `/api/v1/sync` — Opened Strictly in M3+ With RBAC Guards)
| Method | Path | Role | Summary & Key Rules |
| :--- | :--- | :---: | :--- |
| `GET` | `/data-sources` | `RESEARCHER`, `ADMIN` | List `TMDB_V3` and `MOVIELENS` sources with attribution, `isEnabled`, `lastSyncedAt`, `lastSyncStatus`. |
| `PATCH` | `/data-sources/:id` | `ADMIN` | Toggle `isEnabled` or update `syncCursorJson` / metadata. |
| `POST` | `/sync/jobs` | `ADMIN` | Body: `{ dataSourceId, jobType: "TMDB_DISCOVER" \| "TMDB_ENRICH" \| "TMDB_DELTA" \| "MOVIELENS_IMPORT", options?: { maxPages?, datasetVersion?: "ml-latest-small" \| "ml-25m-filtered", batchPurpose?: "DEV_FIXTURE" \| "BENCHMARK", setAsPrimaryStats?: boolean, sourceFilePath? } }`. Inserts `sync_jobs (status='RUNNING')` guarded by `uq_sync_jobs_running_per_source` (`409 ERR_SYNC_ALREADY_RUNNING`) and dispatches async to FastAPI (`202 Accepted`). |
| `GET` | `/sync/jobs`, `/sync/jobs/:id` | `RESEARCHER`, `ADMIN` | List/inspect sync job runs (`status`, `recordsFetched`, `recordsUpserted`, `recordsSkipped`, `recordsFailed`, `errorSummary`, `errorDetailsJson`, `startedAt`, `finishedAt`). |
| `GET` | `/sync/import-batches` | `RESEARCHER`, `ADMIN` | List MovieLens `import_batches` (`datasetVersion`, `batchPurpose`, `isPrimaryStatsSource`, `fileChecksum`, `ratingScaleMin/Max/Step`, counts, `status`, `importedAt`). |

### 2.7 Research Lab & Model Governance (`/api/v1/research`, `/api/v1/models` — CLI-First Experiments + Lean Web UI)
*Note (`v2.0.1` — P2-02): Python CLI (`app/cli.py`) is the primary runner for offline experiments & $\alpha$-sweeps (writing directly to PostgreSQL + SHA-256 manifests). Web Research Lab MVP focuses on viewing/creating snapshots, inspecting experiment statuses, side-by-side metric comparison, and CSV/JSON export; `POST /research/experiments` is optional/secondary.*

| Method | Path | Role | Summary & Key Rules |
| :--- | :--- | :---: | :--- |
| `POST` | `/research/datasets` | `RESEARCHER`, `ADMIN` | Freeze a Parquet Train/Val/Test snapshot (`name`, `sourceScope: "MOVIELENS_ONLY" \| "MOVIEMIND_ONLY"`, `importBatchId` [mandatory single batch for MovieLens], `splitStrategy: "TEMPORAL_70_15_15" \| "PER_USER_TEMPORAL_70_15_15" \| "KFOLD_5_WITH_TEST"`, `randomSeed`, `config: { minUserRatings, minMovieRatings, positiveRelevanceThreshold }`). Dispatches async export (`202`). |
| `GET` | `/research/datasets`, `/research/datasets/:id` | `RESEARCHER`, `ADMIN` | List/inspect frozen snapshots (`fileChecksum`, counts, `configJson` incl. frozen-catalog metadata disclosure note, `status`). |
| `POST` | `/research/experiments` *(Optional)* | `RESEARCHER`, `ADMIN` | Optional API wrapper mirroring Python CLI experiment runner on a `READY` dataset (re-verifies SHA-256 before running -> `422 ERR_ARTIFACT_CHECKSUM_INVALID` if corrupt). |
| `GET` | `/research/experiments`, `/research/experiments/:id` | `RESEARCHER`, `ADMIN` | List/inspect experiments with `parametersJson`, `metrics[]` (grouped by `evalSplit` and `sliceName`), and candidate `modelVersion`. |
| `GET` | `/research/experiments/compare` | `RESEARCHER`, `ADMIN` | Query: `experimentIds` (2..10 UUIDs), `evalSplit` (default `TEST`), `slice` (optional). Returns side-by-side matrix and sets `protocolMatch: false` with warnings if comparing different datasets or split strategies. |
| `GET` | `/research/experiments/export` | `RESEARCHER`, `ADMIN` | Query: `experimentIds`, `format` (`csv \| json`). Downloads thesis-ready metrics table including dataset checksum, seed, split strategy, and metadata disclosure note. |
| `GET` | `/models`, `/models/active` | `RESEARCHER`, `ADMIN` *(public summary on `/active` for `ANY_AUTH`)* | List registered `model_versions` or inspect current `ACTIVE` model. |
| `POST` | `/models/:id/activate` | **`ADMIN` ONLY** | Calls FastAPI `/internal/v1/models/:id/load` to verify SHA-256 and warm-load into memory, atomically swaps `ACTIVE` pointer in PostgreSQL (demoting previous to `READY`), and clears in-memory recommendation cache. |
| `POST` | `/models/:id/archive` | **`ADMIN` ONLY** | Archive a non-active `READY` model (`422` if currently `ACTIVE`). |

### 2.8 Health & Analytics (`/api/v1/health`, `/api/v1/analytics`)
| Method | Path | Role | Summary & Key Rules |
| :--- | :--- | :---: | :--- |
| `GET` | `/health` | `PUBLIC` | Returns `{ status: "ok" \| "degraded", services: { postgres, mlEngine }, activeModelTag }`. |
| `GET` | `/analytics/overview` | `RESEARCHER`, `ADMIN` | System counts strictly separated into `catalog` (TMDb/canonical), `movielens` (`external_ratings`), `moviemind` (`users`/`ratings`/`favorites`), and `recommendations` (total, `avgLatencyMs`, `p95LatencyMs`, `fallbackRate`, `ctr`). |

---

## 3. Internal NestJS ↔ FastAPI Contract (`/internal/v1` — 7 Endpoints)

*Private Docker network only; protected by `X-Internal-API-Key` header; blocked externally by Nginx.*

| Method | Endpoint | Purpose | Timeout |
| :--- | :--- | :--- | :---: |
| `GET` | `/internal/v1/health` | ML service liveness, DB connectivity, loaded active model tag | `2s` |
| `POST` | `/internal/v1/recommend/personalized` | Score Top-K personalized candidates + explanations | `3s` |
| `POST` | `/internal/v1/recommend/similar` | Return Top-K CBF similar movies for `movieId` | `2s` |
| `POST` | `/internal/v1/models/:id/load` | Verify SHA-256 checksum & hot-load model artifact into memory | `15s` |
| `POST` | `/internal/v1/datasets/snapshot` | Async export frozen Train/Val/Test Parquet snapshot + SHA-256 | `5s` (`202`) |
| `POST` | `/internal/v1/experiments/run` | Async train & evaluate CBF/CF-KNN/CF-SVD/Hybrid model | `5s` (`202`) |
| `POST` | `/internal/v1/pipeline/sync` | Async execute TMDb sync or MovieLens chunked import | `5s` (`202`) |
