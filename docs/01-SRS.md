# MovieMind — Software Requirements Specification (SRS)

**Document ID:** `MM-SRS-001`
**Version:** 2.0.1 *(Implementation Readiness Patch — MovieLens Mapping, Batch Stats, Security-First API, 10-Point ML Contract & CLI-First Research Lab — PROMPT 01.12)*
**Date:** 2026-12-19
**Standard Alignment:** IEEE 830 / ISO/IEC/IEEE 29148
**Research Proposal Reference:** *"Nghiên cứu các phương pháp học máy lọc cộng tác và lọc dựa trên nội dung trong phát triển thử nghiệm hệ thống thông tin hỗ trợ thu thập, lưu trữ tự động dữ liệu từ các ứng dụng xem phim trực tuyến để gợi ý và cá nhân hóa trải nghiệm người dùng"* (Electric Power University, 2026–2027)

---

## 1. Product Overview

### 1.1 Product Vision
**MovieMind** is a buildable, end-to-end scientific research information system that automates the legal collection, normalization, and persistent storage of movie metadata (**TMDb Official API**) and benchmark interaction data (**MovieLens Open Datasets**), and delivers personalized movie recommendations using **Content-Based Filtering (CBF)**, **Collaborative Filtering (CF — KNN & SVD)**, and **Hybrid Recommendation** algorithms.

MovieMind serves three tightly integrated purposes:
1. **Interactive Web Application:** End users browse, search, filter, inspect, rate (`0.5–5.0`), favorite, and log watched movies while receiving personalized Top-K and similar-movie recommendations with clear explanations.
2. **Automated Data Acquisition & Engineering Pipeline:** Pulls structured movie metadata from TMDb Official API and imports open MovieLens rating benchmarks with validation, normalization, PostgreSQL upserts, provenance snapshots, retry handling, and sync telemetry.
3. **Reproducible Research & Evaluation Lab:** Researchers freeze reproducible Train/Validation/Test snapshots, train and evaluate CBF, CF (`KNN`, `SVD`), and Hybrid baselines without data leakage, compare offline metrics (`RMSE`, `MAE`, `Precision@K`, `Recall@K`, `NDCG@K`, `Coverage`, `Diversity`, cold-start slices), promote the best model to active serving, and export CSV/JSON results for the academic thesis.

### 1.2 Product Scope

#### In-Scope (MVP `v2.0.0`)
- **Frontend SPA (`apps/web`):** Vue 3 + TypeScript + Vite + Tailwind CSS + PrimeVue + Pinia + Vue Router + Axios + Vitest covering User Application, Research Lab, and Admin screens.
- **Backend Modular Monolith (`apps/api`):** NestJS + TypeScript + Prisma ORM + PostgreSQL 16 + JWT/HttpOnly-cookie Auth + 3-role RBAC + Swagger/OpenAPI + Jest.
- **ML & Data Pipeline Service (`services/ml-engine`):** Python + FastAPI + Pandas + NumPy + Scikit-learn + Surprise + HTTPX + Tenacity + Pytest.
- **Data Sources (2 Compliant Sources Only):** TMDb Official API v3 (movie metadata, genres, cast, directors, keywords, poster URLs) and GroupLens MovieLens open datasets (**`ml-latest-small`** strictly for dev/CI/fixtures; **`filtered ml-25m`** as the primary official research benchmark — `ml-1m` excluded from critical path, dense embeddings excluded from MVP).
- **Strict 3-Way Data Provenance Separation:** TMDb catalog metadata, MovieLens benchmark ratings (`external_ratings`), and MovieMind user behavior (`ratings`, `favorites`, `watch_history`) stay strictly isolated — **never merging unmapped user IDs**.
- **Deployment:** Docker Compose (`postgres`, `api`, `ml-engine`, `web`/`nginx`) + GitHub Actions CI.

#### Explicitly Out-of-Scope / Deferred Post-MVP
- Hosting or streaming copyrighted video files (MovieMind stores metadata, official trailer links, and TMDb image URL paths only — **never mirroring copyrighted TMDb poster binaries locally**).
- Web scraping, CAPTCHA/anti-bot bypass, paywall bypass, or harvesting private user histories from commercial streaming platforms.
- **Removed from MVP (`v2.0.0`):** Archive Ledger / hash chains, Archive Catalog / Parquet inventories, Global Archive Fencing, Redis distributed locks/leases, Watchdog state machines, OMDb API, Scrapy, BeautifulSoup web crawlers, Playwright, Kafka, Kubernetes, Microservices, MongoDB, MLflow.
- **Deferred (Optional Extension Only When Proven Needed):** Redis external cache (MVP uses PostgreSQL + lightweight in-process TTL cache), APScheduler automatic background cron (MVP uses reliable manual/CLI & Admin API triggers), Adaptive Hybrid weighting beyond Baseline Weighted + Switching Hybrid, MMR diversity re-ranking, and offline dense-embedding comparisons.

### 1.3 Research Objectives & Traceability

| Research Question | Research Focus | MVP Subsystems Responsible | Quantitative Verification |
| :--- | :--- | :--- | :--- |
| **RQ1 — Automated Data Acquisition & Storage** | Collect, validate, normalize, and store movie metadata (TMDb) and interaction benchmarks (MovieLens) into PostgreSQL with source provenance. | FastAPI ETL (`acquisition/`, `pipeline/`), NestJS `SyncModule`, PostgreSQL (`movies`, `raw_source_snapshots`, `sync_jobs`, `import_batches`, `external_ratings`) | Sync success rate, upsert idempotency, schema validation pass rate, retry recovery on HTTP 429/5xx. |
| **RQ2 — Content-Based Feature Representation** | Evaluate TF-IDF (title, overview, keywords, top cast, directors) + multi-hot canonical genres for CBF item similarity and cold-start recommendations. | ML Service (`recommenders/cbf/`), `ResearchModule`, Research Lab UI | Offline `Precision@K`, `Recall@K`, `NDCG@K`, `Catalog Coverage`, `Intra-List Diversity` on frozen snapshots. |
| **RQ3 — Collaborative Filtering & Hybrid Fusion** | Compare CF (`KNN`, `SVD`) vs. CBF vs. Baseline Weighted + Cold-Start Switching Hybrid ($\alpha$-sweep `0.0..1.0`), especially on cold-start items/users. | ML Service (`recommenders/cf/`, `recommenders/hybrid/`), Research Lab UI | `RMSE`, `MAE`, `Precision@K`, `Recall@K`, `NDCG@K` across `ALL`, `WARM_ITEMS`, `COLD_START_ITEMS`, `COLD_START_USERS`. *(Never claim Adaptive beats Weighted without experimental evidence.)* |
| **RQ4 — End-to-End Web System & Empirical Evaluation** | Integrate Vue 3 + NestJS + PostgreSQL + FastAPI for real-time recommendations with graceful fallback and reproducible evaluation. | Full stack (`web`, `api`, `ml-engine`, `postgres`, `nginx`) | Online latency (`p50`/`p95`), fallback reliability on ML outage, recommendation click-through tracking, CI test pass rates. |

---

## 2. User Roles & Access Control (Simplified 3-Role RBAC)

MovieMind uses **3 clean roles** stored directly on `users.role` (`USER | RESEARCHER | ADMIN`) plus unauthenticated `GUEST` access:

| Role | Description | Key Permissions |
| :--- | :--- | :--- |
| **`GUEST`** *(Unauthenticated)* | Public visitor | Register, login, browse/search public movie catalog & details, view public Similar Movies, check `/api/v1/health`. |
| **`USER`** | Registered end user | All `GUEST` rights + manage own profile, password & cold-start genre preferences (`user_preferred_genres`); submit/edit/delete own ratings (`0.5–5.0`), favorites, watch history; view personalized "For You" recommendations and click attribution. |
| **`RESEARCHER`** | Academic researcher (`D20KHDL` / DS) | All `USER` rights + inspect data sources & sync jobs (read-only); create frozen `experiment_datasets`; configure/run/compare `CBF`, `CF_KNN`, `CF_SVD`, `HYBRID` experiments; inspect model versions; export CSV/JSON experiment reports; inspect analytics overview. |
| **`ADMIN`** | System administrator & governance owner | All `RESEARCHER` rights + manage catalog curation (movies, genres, people); configure data sources & trigger TMDb/MovieLens sync jobs; promote or roll back the **active production model version**; activate/suspend users and assign `USER`/`RESEARCHER`/`ADMIN` roles (guarded against removing the last active `ADMIN`). |

---

## 3. Functional Requirements (`FR-01` – `FR-15`)

### 3.1 Authentication & Profile (`FR-01`, `FR-02`)
- **FR-01.1 (MUST) Registration & Login:** Register with unique `email`, `username`, `password` (`>= 8` chars, mixed case + digit, hashed with `bcrypt` cost `>= 12`), and `fullName` (default role `USER`). Login accepts `email` or `username` + `password`, issuing a 15-minute JWT `accessToken` in response body and a 7-day `refreshToken` stored hashed (`SHA-256`) in PostgreSQL `refresh_tokens`.
- **FR-01.2 (MUST) Secure Refresh Cookie & Rotation:** Refresh token is delivered and accepted via an `HttpOnly; SameSite=Lax` cookie (`Secure` in production) scoped to `Path=/api/v1/auth`, verified with `Origin`/`Referer` allowlist + custom header (`X-Requested-With: MovieMind-SPA`). Refresh rotates the token and revokes the old row in PostgreSQL. Logout revokes the token in PostgreSQL and clears the cookie. *(JSON body refresh fallback is permitted ONLY in dev/test when `ALLOW_REFRESH_TOKEN_BODY=true`, never in production.)*
- **FR-01.3 (MUST) Profile & Cold-Start Genre Preferences:** Authenticated users view/update profile, change password (revoking other sessions), and manage preferred canonical genres stored relationally in `user_preferred_genres` (`PUT /api/v1/users/me/preferences`). New users with 0 ratings are guided to pick `>= 3` genres so CBF cold-start recommendations work immediately.

### 3.2 Movie Catalog, Search, Details, Genres & People (`FR-03` – `FR-07`)
- **FR-03 (MUST) Paginated Catalog & Facets:** Paginated listing (`page`, `limit <= 100`) with filtering by `genreIds`, `yearFrom`, `yearTo`, `minRating`, `ratingSource` (`moviemind | movielens | tmdb`), `language`, `personId`, and sorting by `popularity`, `releaseDate`, `tmdbRating`, `moviemindRating`, or `createdAt`.
- **FR-04 (MUST) Search:** PostgreSQL full-text search (`to_tsvector`) + trigram fuzzy matching (`pg_trgm`) across `title`, `original_title`, `overview`, `keywords`, and linked cast/director names, combined cleanly with facet filters.
- **FR-05 (MUST) Movie Details & Attribution:** Full movie profile showing metadata, official TMDb poster/backdrop URLs (never locally mirrored binaries; UI renders styled local SVG/CSS fallback placeholders when offline), official trailer link, `genres`, `keywords`, cast (`ACTOR` ordered by `cast_order`), directors (`DIRECTOR`), provenance IDs (`tmdbId`, `imdbId`, `movielensId`, `lastSyncedAt`), distinct external (`tmdbVoteAverage`, `movielensAvgRating`) vs. first-party (`moviemindAvgRating`) ratings, TMDb attribution notice, and authenticated user context (`userRating`, `isFavorite`, `watched`).
- **FR-06 (MUST) Genres & People:** Public listing/detail views for canonical `genres` and unified `people` (actors & directors with filmography via `movie_credits`). `ADMIN` can create/update/soft-delete movies, genres, and people.

### 3.3 First-Party User Behavior (`FR-08` – `FR-10`)
- **FR-08 (MUST) First-Party Ratings (`ratings`):** Authenticated users rate active movies on MovieMind's **0.5–5.0 half-star scale** (`0.5, 1.0, ..., 5.0`) with optional review (`<= 1000` chars). One active rating per `(user_id, movie_id)` (upsert semantics) atomically recalculating `movies.moviemind_avg_rating` and `moviemind_rating_count` and invalidating the user's cached recommendation entry.
  - **Strict Provenance Isolation & Single Primary Stats Batch:** MovieLens benchmark ratings reside exclusively in `external_ratings.raw_score` (`0.5–5.0` half-star native scale recorded on `import_batches` with `batch_purpose = 'DEV_FIXTURE' | 'BENCHMARK'`). External ratings never create `users` rows or mix into `ratings`. `movies.movielens_avg_rating`, `movielens_rating_count`, and `movielens_stats_batch_id` are ALWAYS computed from **at most ONE designated `COMPLETED` batch** (`is_primary_stats_source = TRUE`) — never blending multiple batches!
- **FR-09 (MUST) Favorites (`favorites`):** Idempotent add/remove/list favorites per user; feeds implicit preference signal into live recommendations and invalidates user cache.
- **FR-10 (MUST) Watch History (`watch_history`):** Log watched movies (`progressPercent 0..100`), list/delete/clear watch history, and exclude already-watched movies from personalized recommendations by default (`excludeWatched=true`).

### 3.4 Personalized & Similar-Movie Recommendations (`FR-11`, `FR-12`)
- **FR-11 (MUST) Personalized Top-K Feed:** Authenticated users request Top-K (`default K=10`, range `1..50`) recommendations via `GET /api/v1/recommendations/personalized`.
  - Uses the active production `model_versions` (`status = 'ACTIVE'`). `RESEARCHER`/`ADMIN` may optionally pass `modelVersionId` to preview/compare candidate models.
  - Returns ranked items with `score`, component scores (`cbfScore`, `cfScore`), `strategyUsed`, and human-readable `explanation`.
  - **Cold-Start Handling:** 0-rating users receive CBF recommendations built from `user_preferred_genres` (or `POPULARITY_FALLBACK` if no genres chosen); users/items below threshold `< min_ratings` switch cleanly to CBF; warm users/items receive Hybrid fusion.
  - **Graceful Degradation:** If FastAPI ML Service times out (`> 3s`) or is unreachable, NestJS returns HTTP `200 OK` using a deterministic PostgreSQL fallback (`preferred genres + popularity`, excluding watched movies) with `meta.fallbackUsed = true`.
  - **Logging & CTR:** Persists invocation metadata, latency, fallback flag, and ranked `items_json` in `recommendation_logs`; users clicking a recommended movie optionally call `POST /api/v1/recommendations/:id/click` to measure online CTR for RQ4.
- **FR-12 (MUST) Similar Movies:** Public `GET /api/v1/recommendations/similar/:movieId` returns Top-K similar movies computed from CBF content features — working immediately even for brand-new zero-rating Cold-Start movies (with SQL genre-overlap fallback if ML service is down).

### 3.5 Data Acquisition & Corrected 7-Step Sync Pipeline (`FR-13`)
- **FR-13.1 (MUST) Two Official Sources & Locked Defaults:** Support **TMDb Official API v3** (`TMDB_V3`, `append_to_response=credits,keywords,videos`, runtime-configurable rate limit, inline `Retry-After` + exponential backoff via `tenacity`, official attribution, zero binary poster mirroring) and **MovieLens Open Datasets** (`MOVIELENS`: `ml-latest-small` for dev/CI/fixtures ONLY; `filtered ml-25m` as primary benchmark; unified `movielens_id` + `links.csv` `tmdbId`/`imdbId` mapping with strict conflict quarantine and non-dropping of unmapped movies).
- **FR-13.2 (MUST) Corrected 7-Step Pipeline Order:** (1) Fetch -> (2) Inline Retry for transient errors right inside Fetch (`429 Retry-After`, `5xx`, timeouts; fail-fast on `401`/`403`) -> (3) Validate (Pydantic v2, scale bounds, link conflicts) -> (4) Normalize -> (5) Upsert PostgreSQL (`raw_source_snapshots` + catalog / chunked `external_ratings` `ON CONFLICT DO NOTHING`) -> (6) Record counters, errors & terminal status (`COMPLETED | PARTIAL_SUCCESS | FAILED`) on `sync_jobs` -> (7) Update `data_sources.last_synced_at` & cursor ONLY on qualifying success.
- **FR-13.3 (MUST) Security-First Triggers, Concurrency & Crash Resume:** Before Auth/RBAC is live (M2), all sync/import operations execute strictly via **internal Python CLI** (`ZERO` unprotected Admin/Sync HTTP mutations!). Protected Admin Sync APIs open strictly after Auth/RBAC (M3). `uq_sync_jobs_running_per_source` blocks concurrent runs (`409`); FastAPI startup cleans stale `RUNNING` jobs (`FAILED`) and orphan `IMPORTING` batches (`FAILED`); re-running a `FAILED` MovieLens checksum reuses the exact same `import_batches.id` with zero duplicate batches or ratings.

### 3.6 Recommendation Engine, Complete 10-Point ML/Hybrid Contract & Lean Research Lab (`FR-14`, `FR-15`)
- **FR-14.1 (MUST) Exact CBF, CF & Baseline Hybrid Implementation Contract (`v2.0.1` — Zero Ambiguity for DS Team):**
  1. **CBF Item Vectors (`Train`-Fitted):** Build unit $L_2$-normalized vector $\mathbf{v}_i$ from `Train`-fitted `TfidfVectorizer` (`title`, `overview`, `keywords`, top-5 `ACTOR`, `DIRECTOR`; excluding dynamic `tmdb_popularity`/`vote_*`) concatenated with weighted multi-hot canonical `genres` ($\|\mathbf{v}_i\|_2 = 1$).
  2. **CBF User Profile & Positive/Negative Preferences:** From `Train` ratings $\mathcal{R}_u^{\text{train}}$, compute centered weights $w_{u,i} = r_{u,i} - \bar{r}_u^{\text{train}}$ (fallback $r_{u,i} - 3.0$ if all ratings equal). Positive weights ($w_{u,i} > 0$) pull $\mathbf{p}_u$ toward $\mathbf{v}_i$; negative weights ($w_{u,i} < 0$) push $\mathbf{p}_u$ away, damped by configurable $\beta_{\text{neg}} = 0.5$: $\mathbf{p}_u^{\text{raw}} = \sum_{w>0} w_{u,i}\mathbf{v}_i + \beta_{\text{neg}}\sum_{w<0} w_{u,i}\mathbf{v}_i$. If $\|\mathbf{p}_u^{\text{raw}}\|_2 < 10^{-9}$, fall back to the mean vector of user's highest-rated movies; finally $L_2$-normalize $\mathbf{p}_u$. Live 0-rating users use their `user_preferred_genres` multi-hot vector.
  3. **CBF Score:** $\hat{S}_{\text{CBF}}(u, i) = (\mathbf{p}_u^\top \mathbf{v}_i + 1) / 2 \in [0, 1]$ (parameter-free, zero leakage).
  4. **CF Score (`Surprise` KNN & SVD) & Unknown User/Item Handling:** Fit strictly on `Train`; predict $\hat{r}_{u,i} = \text{clip}(\text{algo.predict}(u,i).\text{est}, r_{\min}, r_{\max})$. Pure CF evaluation reports `Surprise`'s fallback estimate (honestly exposing cold-start drop); Hybrid explicitly checks `cf_eligible = (u in U_train) and (i in I_train) and (n_u_train >= tau_u) and (n_i_train >= tau_i)` and switches to pure CBF whenever `cf_eligible == False`.
  5. **Fixed-Scale Score Normalization & Baseline Weighted + Cold-Start Switching Hybrid:** Normalize CF strictly via declared dataset scale $[r_{\min}, r_{\max}]$ ($[0.5, 5.0]$): $\hat{S}_{\text{CF}}(u,i) = \text{clip}((\hat{r}_{u,i} - r_{\min})/(r_{\max} - r_{\min}), 0, 1)$. Hybrid score:
     $$S_{\text{hybrid}}(u,i) = \begin{cases} \hat{S}_{\text{CBF}}(u,i) & \text{if } \neg \text{cf\_eligible}(u,i) \text{ (default } \tau_u = \tau_i = 5\text{)} \\ \alpha \cdot \hat{S}_{\text{CF}}(u,i) + (1 - \alpha) \cdot \hat{S}_{\text{CBF}}(u,i) & \text{otherwise} \end{cases}$$
     *(Optional Adaptive Hybrid is NOT in baseline and MUST NEVER be claimed superior to Weighted Hybrid without recorded experimental results.)*
  6. **Alpha Selection Strictly on `Validation`:** Grid-search $\alpha \in \{0.0, 0.1, \dots, 1.0\}$ on `Validation` (`eval_split = 'VALIDATION'`); select $\alpha^*$ maximizing `Validation NDCG@10` (`ALL` slice; tie-break `Recall@10`, then `Coverage`).
  7. **Untouched `Test` Rule:** Evaluate final locked hyperparameters/$\alpha^*$ **ONCE ONLY** on `Test` (`eval_split = 'TEST'`). Never tune any parameter on `Test`!
  8. **Exact Cold-Start Slice Definitions (Using `Train` Counts $n_u^{\text{train}}, n_i^{\text{train}}$ Only):**
     - `ALL`: all evaluated test pairs (`RMSE`/`MAE`) and all evaluated users with $\ge 1$ relevant item ($r_{u,i} \ge \theta_{\text{rel}} = 4.0$) in split (ranking).
     - `WARM_ITEMS`: test pairs/relevant items with $n_i^{\text{train}} \ge \tau_i$.
     - `COLD_START_ITEMS`: test pairs/relevant items with $0 \le n_i^{\text{train}} < \tau_i$ (incl. unseen movies $n_i^{\text{train}} = 0$).
     - `COLD_START_USERS`: evaluated users with $0 \le n_u^{\text{train}} < \tau_u$ (explicitly logging `zeroTrainUsersCount` for $n_u^{\text{train}} = 0$ separately from $1 \le n_u^{\text{train}} < \tau_u$).
  9. **Interaction-Level Zero-Overlap:** Disjointness $D_{\text{train}} \cap D_{\text{val}} = \emptyset$, $D_{\text{train}} \cap D_{\text{test}} = \emptyset$, $D_{\text{val}} \cap D_{\text{test}} = \emptyset$ holds at the **interaction `(user_id, movie_id)` level** — users and movies naturally appear across splits so CF can predict future ratings!
  10. **Candidate Set & Split-Specific Exclusions:** For `Validation`, rank $C_{\text{catalog}} \setminus I_u^{\text{train}}$ (NEVER exclude `Test` items during Validation!). For `Test`, rank $C_{\text{catalog}} \setminus (I_u^{\text{train}} \cup I_u^{\text{val}})$.
- **FR-14.2 (MUST) Frozen Snapshots & Honest Metadata Disclosure:** Pin exactly one `import_batch_id` (`MOVIELENS_ONLY`; optional `MOVIEMIND_ONLY` later — NEVER merging unmapped users!), freeze `storage/datasets/<id>/{train,val,test,movies_metadata}.parquet` + SHA-256 `manifest.json` under `TEMPORAL_70_15_15` (primary), `PER_USER_TEMPORAL_70_15_15`, or `KFOLD_5_WITH_TEST`, and explicitly disclose that TMDb metadata enriches historical MovieLens ratings as a frozen catalog snapshot.
- **FR-14.3 (MUST) Offline Metric Suite (`experiment_metrics`):** Keep exact agreed suite — `RMSE`, `MAE`, `Precision@K`, `Recall@K`, `NDCG@K` (`K = 5, 10, 20`), `Coverage` (`K = 10`), `Diversity` (`K = 10`), separated by `eval_split` (`VALIDATION | TEST | CV_MEAN | CV_STD`) and `slice_name`.
- **FR-15 (MUST) CLI-First Experiments & Lean Web Research Lab:**
  - **Python CLI (`services/ml-engine/app/cli.py`)** is the primary runner for freezing snapshots, training/evaluating CBF/CF/Hybrid, running $\alpha$-sweeps, and writing PostgreSQL records + SHA-256 manifests + CSV/JSON exports.
  - **Lean Web Research Lab UI (`/research/*`):** Focuses on viewing/creating snapshots, viewing experiment status & configs, comparing metrics side-by-side (with `protocolMatch` check), and downloading CSV/JSON reports — without blocking ML baselines on a heavy browser grid-runner UI!
  - `ADMIN` verifies model SHA-256 checksum via FastAPI preload and promotes/rolls back `ACTIVE` models (`POST /api/v1/models/:id/activate`).

---

## 4. Non-Functional Requirements (Engineering Targets for Phases 06–07 / `M5`–`M6`)

*Note: Figures below are target engineering acceptance thresholds to be verified during implementation Phases 06–07 (`M5`–`M6`), not measured results.*

- **Security:** `bcrypt` (`>= 12`), short-lived JWT (`15m`), `HttpOnly; SameSite=Lax` refresh cookie (`7d`) + `Origin` + custom header CSRF protection, strict `@Roles` guards, `X-Internal-API-Key` + private Docker network for FastAPI, NestJS `ValidationPipe` + Pydantic v2, parameterized Prisma/SQLAlchemy queries only, zero secret logging.
- **Performance:** Catalog/CRUD `p95 <= 250ms`; PostgreSQL search `p95 <= 350ms`; Personalized recommendations `p95 <= 100ms` (in-memory cache hit) / `<= 600ms` (live ML inference); Similar movies `p95 <= 300ms`; `ml-latest-small` full CBF + SVD + Hybrid evaluation `<= 5 minutes` on 4-core CPU.
- **Reliability:** Graceful DB fallback (`fallbackUsed: true`) on ML timeout (`> 3s`) or outage; `tenacity` retry honoring `Retry-After` on TMDb 429/5xx; ACID PostgreSQL transactions; documented `pg_dump` + volume backup/restore procedure.
- **Maintainability:** Strict TypeScript (`strict: true`, zero `any`), typed Python + `ruff`, Prisma as sole PostgreSQL DDL owner, automated OpenAPI/Swagger, CI running Vitest + Jest + Pytest.
- **Reproducibility:** Every experiment freezes `dataset_id`, SHA-256 `file_checksum`, `random_seed`, `split_strategy`, and `parameters_json`; re-running on an intact verified snapshot reproduces metrics within `<= 1e-4`.

---

## 5. Core Use Cases (Happy Path + Key Error Flows)

1. **`UC-01` Register, Onboard & Get Cold-Start Recommendations (`USER`):** Register -> pick `>= 3` genres (`user_preferred_genres`) -> receive CBF cold-start feed. *Errors:* duplicate email (`409`), weak password (`400`), skip onboarding -> `POPULARITY_FALLBACK`.
2. **`UC-02` Search, Inspect Movie & Rate/Favorite/Watch (`USER`):** Search catalog -> view Movie Detail + Similar Movies -> submit `4.5` rating (`PUT /api/v1/ratings`) -> atomic `moviemind_avg_rating` update + cache invalidation -> refreshed "For You" recommendations. *Errors:* invalid score `4.3` (`400`), missing movie (`404`), ML timeout -> graceful DB fallback (`200`, `fallbackUsed: true`).
3. **`UC-03` Import MovieLens & Sync TMDb Catalog (`ADMIN`):** Trigger MovieLens import (`import_batches` + `external_ratings` + movie stubs) -> trigger TMDb enrichment/discover (`raw_source_snapshots` + `movies`/`genres`/`people`/`movie_credits` upserts) -> inspect `sync_jobs` counters. *Errors:* concurrent run on same source (`409`), invalid TMDb key (`FAILED` fast without leaking key), HTTP 429 (`Retry-After` backoff), malformed movie item (counted in `records_failed` without aborting batch -> `PARTIAL_SUCCESS`).
4. **`UC-04` Freeze Snapshot, Run & Compare Experiments, Promote Model (`RESEARCHER` -> `ADMIN`):** Freeze `MOVIELENS_ONLY` `TEMPORAL_70_15_15` snapshot -> run CBF, CF-KNN, CF-SVD, and Weighted Hybrid ($\alpha$ sweep) -> compare `TEST` metrics & cold-start slices -> export CSV/JSON -> `ADMIN` promotes winning model (`POST /api/v1/models/:id/activate`). *Errors:* insufficient filtered rows (`422`), corrupt/missing snapshot checksum (`422`), `RESEARCHER` trying to activate production model (`403`), corrupt model artifact (`422`, active model unchanged).
