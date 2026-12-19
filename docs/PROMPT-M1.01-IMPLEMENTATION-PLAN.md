# MovieMind — PROMPT M1.01: Audit M0 & Kế Hoạch Triển Khai M1 (Database & Backend Foundation)

- **Document ID:** `MM-PLAN-M1.01`
- **Phase / Milestone:** Phase 02 (`M1`) — Database & Backend Foundation *(theo Blueprint `v2.0.1` — 21 bảng)*
- **Date:** 2026-12-19
- **Repository:** `Hatnoka/MovieMind` | **Active Branch:** `develop` | **HEAD:** `67b7f9d`
- **Execution Mode:** **READ-ONLY AUDIT & PLANNING** *(Không sửa code, không cài package, không tạo migration, không thay đổi DB/Docker, không commit/push)*
- **Governance Note:** Hai file `AGENTS.md` và `PROMPT 0` hiện **không tồn tại** trong repository root *(ghi nhận trung thực, không tự tạo hay suy đoán)*.

---

## 1. Audit Hiện Trạng M0 (Kiểm Chứng Trực Tiếp)

Toàn bộ hiện trạng dưới đây được xác minh trực tiếp trên workspace `d:\NCKH PHASE 2- PROJECT 3`, không giả định package hay module nào khi chưa kiểm tra.

### 1.1 Git, Repository & Baseline M0
| Hạng mục | Kết quả kiểm tra trực tiếp | Trạng thái |
| :--- | :--- | :---: |
| **Branch hiện hành** | `develop` (đồng bộ với `remotes/origin/develop`; còn có `main` và `feat/m0-project-bootstrap`) | **OK** |
| **Lịch sử commit gần nhất** | `67b7f9d` (*Merge pull request #1 from Hatnoka/feat/m0-project-bootstrap*) <- `4d03b7a` (*ci: fix duplicate pnpm version*) <- `7a67c33` (*chore(m0): initialize workspace*) <- `8bf5732` (*base*) | **OK** |
| **Working tree** | Sạch (`git status --short` trả về rỗng trước khi tạo báo cáo này) | **OK** |
| **Lockfile & Workspace** | `pnpm-lock.yaml` tồn tại (`288,566` bytes); `pnpm-workspace.yaml` khai báo `apps/*` và `allowBuilds: { '@scarf/scarf': false, esbuild: true }` | **OK** |
| **File cấu hình môi trường** | `.env.example` đã đồng bộ `POSTGRES_PORT=5433` và `DATABASE_URL=...localhost:5433/moviemind?schema=public`; file `.env` cục bộ tồn tại (git-ignored) | **OK** |

### 1.2 Runtime & Hạ Tầng Cục Bộ
| Công cụ / Dịch vụ | Quan sát thực tế | Yêu cầu Blueprint `v2.0.1` | Đánh giá |
| :--- | :--- | :--- | :---: |
| **Node.js (host)** | **`v26.15.0`** *(non-LTS!)* | **Node 22 LTS** (`.nvmrc` = `22`; CI `node-version: '22'`) | **LƯU Ý RỦI RO (`UNRES-01`)** — Host chưa dùng Node 22 LTS; cần lưu ý tương thích Prisma/native addons và kiểm chứng đầy đủ trên Node 22 CI |
| **pnpm** | `12.6.0` (khớp `package.json#packageManager: "pnpm@12.6.0"`) | `pnpm@12.6.0` | **PASS** |
| **Python** | Host `3.12.10` & `services/ml-engine/.venv` `3.12.10` (CI dùng `3.11`) | `>=3.11,<3.13` | **PASS** |
| **PostgreSQL 16 Docker** | Container `moviemind-postgres` (`postgres:16-alpine`), trạng thái `Up (healthy)`, port `0.0.0.0:5433->5432/tcp`, `pg_isready` accepting connections | PostgreSQL 16 healthy trên `5433->5432` | **PASS** |
| **Extensions & Schema DB** | Đã cài `pg_trgm 1.6`, `pgcrypto 1.3`, `plpgsql 1.0`; `\dt` trả về **`Did not find any relations`** (sạch hoàn toàn, 0 bảng) | `pg_trgm`, `pgcrypto`, DB sạch cho M1 | **PASS** |
| **Internal Docker Networking** | `docker-compose.yml` cấu hình `ml-engine` dùng `DATABASE_URL=postgresql://...@postgres:5432/${POSTGRES_DB:-moviemind}` (đúng hostname nội bộ `postgres:5432`, không dùng `5433`); có sẵn comment gắn `depends_on: postgres (service_healthy)` ở M1 | Internal `@postgres:5432` | **PASS** *(cần bật `depends_on` ở M1)* |

### 1.3 Xác Minh 6 Câu Hỏi Trọng Tâm M0 -> M1
1. **Node.js có đang sử dụng Node 22 LTS không?** -> **KHÔNG** trên máy host cục bộ (host đang chạy **`v26.15.0`**), mặc dù `.nvmrc` = `22` và cả `ci-backend.yml` / `ci-frontend.yml` đều chạy **Node 22 LTS**. Cần ghi nhận rõ vào mục rủi ro và ưu tiên chuyển host sang Node 22 LTS hoặc kiểm chứng trên Docker/CI Node 22.
2. **Prisma đã được cài hay chưa?** -> **CHƯA.** `apps/api/package.json` chưa có `@prisma/client`, `prisma`, `tsx`; thư mục `apps/api/prisma/` chưa tồn tại (`Test-Path apps\api\prisma` = `False`).
3. **NestJS đã có `ConfigModule` hay chưa?** -> **CÓ.** `apps/api/src/app.module.ts` đã cấu hình `ConfigModule.forRoot({ isGlobal: true, envFilePath: [join(__dirname, '..', '..', '..', '.env'), '.env'], validate: validateEnv })` dùng `@nestjs/config ^4.0.2`. Tuy nhiên `env.validation.ts` **chưa validate `DATABASE_URL`**.
4. **Health endpoint hiện tại có thể tái sử dụng không?** -> **CÓ.** `apps/api/src/modules/health/{health.module.ts,health.controller.ts,health.service.ts}` đã hoạt động ở `GET /api/v1/health` và đang được `apps/web` (`HealthView.vue`, `ApiHealthData`) sử dụng. Có thể nâng cấp tại chỗ để inject `PrismaService`, chạy `SELECT 1` và trả về thêm `services: { postgres, mlEngine }` + `activeModelTag` mà vẫn giữ nguyên tương thích ngược trường `database` cho Frontend.
5. **ML Engine có dependency SQLAlchemy/`psycopg` hay chưa?** -> **CHƯA.** Kiểm tra `services/ml-engine/pyproject.toml` và `.venv` xác nhận: `sqlalchemy` = `NOT_INSTALLED`, `psycopg` = `NOT_INSTALLED`, `psycopg-binary` = `NOT_INSTALLED`, `alembic` = `NOT_INSTALLED`; `app/db/` chưa tồn tại; `app/config.py` chưa khai báo `database_url`.
6. **Docker Compose có cấu hình `DATABASE_URL` nội bộ đúng `postgres:5432` không?** -> **CÓ.** `services.ml-engine.environment.DATABASE_URL` trỏ chính xác tới `@postgres:5432/${POSTGRES_DB:-moviemind}`.

---

## 2. Danh Sách Thành Phần Đã Tồn Tại (Tái Sử Dụng Trong M1)

| Khu vực | File / Thành phần hiện có | Trạng thái & Cách tái sử dụng ở M1 |
| :--- | :--- | :--- |
| **Root & Infra** | [package.json](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/package.json), [pnpm-workspace.yaml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/pnpm-workspace.yaml), [docker-compose.yml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docker-compose.yml), [.env.example](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/.env.example), [01-extensions.sql](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/infra/postgres/init/01-extensions.sql) | Giữ nguyên kiến trúc; bổ sung `depends_on: postgres (service_healthy)` cho `ml-engine`, approve Prisma engines trong `pnpm-workspace.yaml` khi cài Prisma |
| **NestJS Bootstrap** | [main.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/main.ts), [app.module.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/app.module.ts), [env.validation.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/config/env.validation.ts) | Tái sử dụng toàn bộ `Helmet`, `CORS`, global prefix `/api`, URI versioning `v1`, `ValidationPipe`, `Swagger` `/api/docs`, `ConfigModule`; nâng cấp thêm `DATABASE_URL` validation và `enableShutdownHooks()` |
| **NestJS Common** | [http-exception.filter.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/common/filters/http-exception.filter.ts), [response.interceptor.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/common/interceptors/response.interceptor.ts) | Tái sử dụng envelope chuẩn `{ success, data/error, meta }`; nâng cấp gắn chung `RequestIdMiddleware` + trả header `X-Request-Id` + map lỗi Prisma/validation details |
| **NestJS Health & Tests** | [health.module.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/modules/health/health.module.ts), [health.controller.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/modules/health/health.controller.ts), [health.service.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/modules/health/health.service.ts), [health.spec.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/test/health.spec.ts), [jest.config.cjs](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/jest.config.cjs) | Nâng cấp `HealthService` dùng `PrismaService` kiểm tra PostgreSQL thật (`SELECT 1`) và giữ tương thích `apps/web` |
| **FastAPI Shell** | [pyproject.toml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/services/ml-engine/pyproject.toml), [Dockerfile](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/services/ml-engine/Dockerfile), [main.py](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/services/ml-engine/app/main.py), [config.py](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/services/ml-engine/app/config.py), [health.py](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/services/ml-engine/app/api/health.py), [test_health.py](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/services/ml-engine/tests/test_health.py) | Mở rộng thêm `database_url`, `lifespan` lifecycle, `app/db/session.py` và trạng thái kết nối DB trên `/internal/v1/health` |
| **Frontend Shell & CI** | `apps/web/` + 3 workflows [.github/workflows/ci-backend.yml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/.github/workflows/ci-backend.yml), [ci-frontend.yml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/.github/workflows/ci-frontend.yml), [ci-ml.yml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/.github/workflows/ci-ml.yml) | Giữ nguyên Frontend không sửa đổi phá vỡ; bổ sung bước `prisma generate`, `prisma validate` và PostgreSQL 16 service container cho `ci-backend.yml` |

---

## 3. Danh Sách Thành Phần Còn Thiếu Để Hoàn Thành M1

1. **Database & Prisma (`apps/api/prisma/`):**
   - Dependencies trong `apps/api/package.json`: `@prisma/client@^6.x` (prod), `prisma@^6.x` (dev), `tsx` (dev), `supertest` + `@types/supertest` (dev cho HTTP health/Swagger integration test).
   - `apps/api/prisma/schema.prisma` đầy đủ **21 models** theo `docs/04-DATABASE-DESIGN.md` (`v2.0.1`).
   - Initial migration SQL (`apps/api/prisma/migrations/<timestamp>_init_moviemind_schema/migration.sql`) kèm raw SQL cho extensions, GIN trigram, FTS, 5 partial indexes, `UNIQUE NULLS NOT DISTINCT`, toàn bộ `CHECK` constraints (bao gồm `R-03`) và `GENERATED ALWAYS AS IDENTITY`.
   - `apps/api/prisma/seed.ts` nạp idempotent 19 canonical TMDb `genres` (kèm `aliases`), 2 `data_sources` (`TMDB_V3`, `MOVIELENS`) và 2 tài khoản dev (`ADMIN`, `RESEARCHER`).
   - NPM/PNPM scripts trong `apps/api/package.json`: `prisma:generate`, `prisma:validate`, `prisma:migrate:deploy`, `prisma:seed`, `test:db`, và cấu hình `"prisma": { "seed": "tsx prisma/seed.ts" }`.
2. **NestJS Foundation (`apps/api/src/`):**
   - `apps/api/src/common/prisma/prisma.module.ts` (`@Global()`) và `prisma.service.ts` (`OnModuleInit`, `OnModuleDestroy`, `checkHealth()`).
   - `apps/api/src/common/middleware/request-id.middleware.ts` để thống nhất `X-Request-Id` giữa response header, `ResponseInterceptor` và `HttpExceptionFilter`.
   - Nâng cấp `env.validation.ts` (`DATABASE_URL` bắt buộc), `http-exception.filter.ts` (structured validation `details`, map mã lỗi Prisma `P2002`/`P2025`/`P2003`, không rò rỉ SQL), `main.ts` (`app.enableShutdownHooks()`), `health.service.ts` (truy vấn DB thật `SELECT 1`).
3. **FastAPI Database Layer (`services/ml-engine/`):**
   - Dependencies trong `pyproject.toml`: `sqlalchemy>=2.0.0,<3.0.0`, `psycopg[binary]>=3.2.0,<4.0.0` *(tuyệt đối KHÔNG cài `alembic`)*.
   - `services/ml-engine/app/db/__init__.py` và `services/ml-engine/app/db/session.py` (URL normalizer chuyển `postgresql://` -> `postgresql+psycopg://` & lọc bỏ `?schema=public` của Prisma, `create_engine` với `pool_pre_ping=True`, `dispose_engine()`, `check_db_connection()`).
   - Cập nhật `app/config.py` (`database_url`), `app/main.py` (`lifespan` quản lý vòng đời connection pool), `app/api/health.py` (hiển thị trạng thái kết nối DB an toàn) và `docker-compose.yml` (`depends_on: postgres (condition: service_healthy)`).
4. **Bộ Kiểm Thử Thực Tế M1 & Cập Nhật CI:**
   - `apps/api/test/db-constraints.spec.ts` (chạy trực tiếp trên PostgreSQL 16 thật, **không mock**).
   - `apps/api/test/health.e2e-spec.ts` (Supertest kiểm tra live `/api/v1/health`, header `X-Request-Id`, `/api/docs-json`).
   - `services/ml-engine/tests/test_db_session.py` (unit test URL normalizer + integration test `SELECT 1` trên PostgreSQL 16 thật).
   - Cập nhật `.github/workflows/ci-backend.yml` thêm `prisma generate`, `prisma validate`, và service container `postgres:16-alpine` chạy `prisma migrate deploy` -> `prisma db seed` (x2) -> `test:db`.

---

## 4. Ma Trận Kiểm Kê 21 Bảng (`docs/04-DATABASE-DESIGN.md` v2.0.1)

*Xác nhận sử dụng đúng thiết kế hiện hành **21 bảng** (không sử dụng thiết kế 34 bảng lịch sử). Prisma là DDL owner duy nhất; không tạo bảng mới.*

| # | Tên bảng (`Model`) | Primary Key | Foreign Keys (`ON DELETE`) | Unique Constraints | Check Constraints (Raw SQL) | Indexes | Quan hệ Prisma chính | Module sử dụng |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `users` (`User`) | `id` (`UUID`, `gen_random_uuid()`) | — | `email`, `username` | `role IN ('USER','RESEARCHER','ADMIN')` | Unique `email`, `username` | `1:N` `refreshTokens`, `preferredGenres`, `ratings`, `favorites`, `watchHistory`, `triggeredSyncJobs`, `experimentDatasets`, `experiments`, `recommendationLogs` | `AuthModule`, `UsersModule` (NestJS RW) |
| 2 | `refresh_tokens` (`RefreshToken`) | `id` (`UUID`) | `user_id -> users(id)` (`CASCADE`) | `token_hash` | — | Unique `token_hash`; **Partial** `idx_refresh_tokens_user_active (user_id, expires_at) WHERE revoked_at IS NULL` | `N:1` `user` | `AuthModule` (NestJS RW) |
| 3 | `user_preferred_genres` (`UserPreferredGenre`) | `(user_id, genre_id)` | `user_id -> users(id)` (`CASCADE`); `genre_id -> genres(id)` (`CASCADE`) | PK `(user_id, genre_id)` | — | PK composite | `N:1` `user`, `genre` | `UsersModule` (RW), `RecommendationsModule` & FastAPI CBF (RO) |
| 4 | `movies` (`Movie`) | `id` (`UUID`) | `movielens_stats_batch_id -> import_batches(id)` (`SET NULL`) | `tmdb_id`, `imdb_id`, `movielens_id` | `release_year BETWEEN 1888 AND 2100`; `runtime_minutes BETWEEN 1 AND 1200`; `tmdb_vote_average BETWEEN 0 AND 10`; `moviemind_avg_rating BETWEEN 0.5 AND 5.0` | **GIN** `idx_movies_title_trgm`; **GIN FTS** `idx_movies_fts`; `idx_movies_release_year`; `idx_movies_tmdb_popularity DESC`; **Partial** `idx_movies_active WHERE deleted_at IS NULL`; B-tree `movielens_stats_batch_id` | `N:1` `movielensStatsBatch?`; `1:N` `movieGenres`, `credits`, `ratings`, `favorites`, `watchHistory`, `externalRatings`, `similarRecommendationLogs` | `CatalogModule`, `InteractionsModule` (`moviemind_*`), FastAPI ETL (`tmdb_*`, `movielens_*`) |
| 5 | `genres` (`Genre`) | `id` (`UUID`) | — | `slug`, `name`, `tmdb_genre_id` | — | Unique `slug`, `name`, `tmdb_genre_id` | `1:N` `movieGenres`, `preferredByUsers` | `CatalogModule`, `UsersModule`, FastAPI ETL/CBF |
| 6 | `movie_genres` (`MovieGenre`) | `(movie_id, genre_id)` | `movie_id -> movies(id)` (`CASCADE`); `genre_id -> genres(id)` (`CASCADE`) | PK `(movie_id, genre_id)` | — | `idx_movie_genres_genre_id (genre_id, movie_id)` | `N:1` `movie`, `genre` | `CatalogModule`, FastAPI ETL/CBF |
| 7 | `people` (`Person`) | `id` (`UUID`) | — | `tmdb_person_id` | — | Unique `tmdb_person_id`; **GIN** `idx_people_name_trgm` | `1:N` `credits` | `CatalogModule`, FastAPI ETL/CBF |
| 8 | `movie_credits` (`MovieCredit`) | `(movie_id, person_id, credit_type)` | `movie_id -> movies(id)` (`CASCADE`); `person_id -> people(id)` (`CASCADE`) | PK `(movie_id, person_id, credit_type)` | `credit_type IN ('ACTOR','DIRECTOR')`; `cast_order >= 0` | `idx_movie_credits_person (person_id)`; `idx_movie_credits_movie_order (movie_id, credit_type, cast_order)` | `N:1` `movie`, `person` | `CatalogModule`, FastAPI ETL/CBF |
| 9 | `ratings` (`Rating`) | `id` (`UUID`) | `user_id -> users(id)` (`CASCADE`); `movie_id -> movies(id)` (`CASCADE`) | `(user_id, movie_id)` | `score >= 0.5 AND score <= 5.0 AND (score * 2) = FLOOR(score * 2)` | Unique `(user_id, movie_id)`; `idx_ratings_movie (movie_id)`; `idx_ratings_user_updated (user_id, updated_at DESC)` | `N:1` `user`, `movie` | `InteractionsModule` (NestJS RW), FastAPI (RO) |
| 10 | `favorites` (`Favorite`) | `(user_id, movie_id)` | `user_id -> users(id)` (`CASCADE`); `movie_id -> movies(id)` (`CASCADE`) | PK `(user_id, movie_id)` | — | PK composite | `N:1` `user`, `movie` | `InteractionsModule` (NestJS RW), FastAPI (RO) |
| 11 | `watch_history` (`WatchHistory`) | `id` (`UUID`) | `user_id -> users(id)` (`CASCADE`); `movie_id -> movies(id)` (`CASCADE`) | `(user_id, movie_id)` | `progress_percent BETWEEN 0 AND 100` | Unique `(user_id, movie_id)`; `idx_watch_history_user_watched (user_id, watched_at DESC)` | `N:1` `user`, `movie` | `InteractionsModule` (NestJS RW), `RecommendationsModule`/FastAPI (RO) |
| 12 | `data_sources` (`DataSource`) | `id` (`UUID`) | — | `code` | `source_type IN ('OFFICIAL_API','OPEN_DATASET')` | Unique `code` | `1:N` `syncJobs`, `rawSourceSnapshots`, `importBatches` | `SyncModule` (Config CRUD), FastAPI ETL (status/cursor) |
| 13 | `sync_jobs` (`SyncJob`) | `id` (`UUID`) | `data_source_id -> data_sources(id)` (`RESTRICT`); `triggered_by -> users(id)` (`SET NULL`) | **Partial Unique** `uq_sync_jobs_running_per_source (data_source_id) WHERE status = 'RUNNING'` | `job_type IN ('TMDB_DISCOVER','TMDB_ENRICH','TMDB_DELTA','MOVIELENS_IMPORT')`; `status IN ('RUNNING','COMPLETED','PARTIAL_SUCCESS','FAILED')` | `uq_sync_jobs_running_per_source`; `idx_sync_jobs_source_started (data_source_id, started_at DESC)` | `N:1` `dataSource`, `triggeredByUser?`; `1:N` `rawSourceSnapshots`, `importBatches` | `SyncModule` (NestJS), FastAPI ETL |
| 14 | `raw_source_snapshots` (`RawSourceSnapshot`) | `id` (`BIGINT GENERATED ALWAYS AS IDENTITY`) | `data_source_id -> data_sources(id)` (`CASCADE`); `sync_job_id -> sync_jobs(id)` (`SET NULL`) | `(data_source_id, entity_type, external_id)` | — | Unique `(data_source_id, entity_type, external_id)` | `N:1` `dataSource`, `syncJob?` | FastAPI ETL (RW), `SyncModule` (RO) |
| 15 | `import_batches` (`ImportBatch`) | `id` (`UUID`) | `data_source_id -> data_sources(id)` (`RESTRICT`); `sync_job_id -> sync_jobs(id)` (`SET NULL`) | `file_checksum`; **Partial Unique** `uq_import_batches_single_primary_stats ((1)) WHERE is_primary_stats_source = TRUE` | `batch_purpose IN ('DEV_FIXTURE','BENCHMARK')`; `status IN ('IMPORTING','COMPLETED','FAILED')`; `rating_scale_min > 0 AND rating_scale_max > rating_scale_min AND rating_scale_step > 0`; `NOT is_primary_stats_source OR status = 'COMPLETED'` | Unique `file_checksum`; `uq_import_batches_single_primary_stats` | `N:1` `dataSource`, `syncJob?`; `1:N` `externalRatings`, `primaryStatsMovies`, `experimentDatasets` | FastAPI ETL (RW), `SyncModule` & `ResearchModule` (RO) |
| 16 | `external_ratings` (`ExternalRating`) | `id` (`BIGINT GENERATED ALWAYS AS IDENTITY`) | `import_batch_id -> import_batches(id)` (`CASCADE`); `movie_id -> movies(id)` (`CASCADE`) | `(import_batch_id, external_user_id, movie_id)` | `raw_score > 0` | Unique `(import_batch_id, external_user_id, movie_id)`; `idx_ext_ratings_movie (movie_id)`; `idx_ext_ratings_batch_time (import_batch_id, rated_at)` | `N:1` `importBatch`, `movie` | FastAPI ETL (RW), FastAPI Snapshot & `HealthAnalyticsModule` (RO) |
| 17 | `experiment_datasets` (`ExperimentDataset`) | `id` (`UUID`) | `created_by -> users(id)` (`RESTRICT`); `import_batch_id -> import_batches(id)` (`RESTRICT`) | — | `source_scope IN ('MOVIELENS_ONLY','MOVIEMIND_ONLY')`; `split_strategy IN ('TEMPORAL_70_15_15','PER_USER_TEMPORAL_70_15_15','KFOLD_5_WITH_TEST')`; `status IN ('CREATING','READY','FAILED')`; **`R-03`:** `(source_scope = 'MOVIELENS_ONLY' AND import_batch_id IS NOT NULL) OR (source_scope = 'MOVIEMIND_ONLY' AND import_batch_id IS NULL)` | `idx_experiment_datasets_import_batch (import_batch_id)` | `N:1` `createdByUser`, `importBatch?`; `1:N` `experiments`, `modelVersions` | `ResearchModule` (NestJS), FastAPI Snapshot Exporter |
| 18 | `experiments` (`Experiment`) | `id` (`UUID`) | `dataset_id -> experiment_datasets(id)` (`RESTRICT`); `created_by -> users(id)` (`RESTRICT`) | — | `research_question IN ('RQ1','RQ2','RQ3','RQ4')`; `algorithm_family IN ('CBF','CF_KNN','CF_SVD','HYBRID')`; `status IN ('PENDING','RUNNING','COMPLETED','FAILED')` | `idx_experiments_dataset (dataset_id)`; `idx_experiments_status_created (status, created_at DESC)` | `N:1` `dataset`, `createdByUser`; `1:N` `metrics`, `modelVersions` | `ResearchModule`, FastAPI Trainer/CLI |
| 19 | `experiment_metrics` (`ExperimentMetric`) | `id` (`BIGINT GENERATED ALWAYS AS IDENTITY`) | `experiment_id -> experiments(id)` (`CASCADE`) | **PG15+ `UNIQUE NULLS NOT DISTINCT`** `(experiment_id, eval_split, metric_name, k_value, slice_name)` | `eval_split IN ('VALIDATION','TEST','CV_MEAN','CV_STD')`; `slice_name IN ('ALL','WARM_ITEMS','COLD_START_ITEMS','COLD_START_USERS')` | `uq_experiment_metrics_key` (`NULLS NOT DISTINCT`) | `N:1` `experiment` | FastAPI Evaluator (RW), `ResearchModule` (RO/Compare/Export) |
| 20 | `model_versions` (`ModelVersion`) | `id` (`UUID`) | `experiment_id -> experiments(id)` (`SET NULL`); `dataset_id -> experiment_datasets(id)` (`RESTRICT`) | `version_tag`; **Partial Unique** `uq_model_versions_single_active ((1)) WHERE status = 'ACTIVE'` | `algorithm_family IN ('CBF','CF_KNN','CF_SVD','HYBRID')`; `status IN ('READY','ACTIVE','ARCHIVED')` | Unique `version_tag`; `uq_model_versions_single_active` | `N:1` `experiment?`, `dataset`; `1:N` `recommendationLogs` | FastAPI Trainer (`READY`), `ResearchModule` (`ADMIN` `ACTIVE`/`ARCHIVED`), `RecommendationsModule` (RO) |
| 21 | `recommendation_logs` (`RecommendationLog`) | `id` (`UUID`) | `user_id -> users(id)` (`SET NULL`); `source_movie_id -> movies(id)` (`SET NULL`); `model_version_id -> model_versions(id)` (`SET NULL`) | — | `request_type IN ('PERSONALIZED','SIMILAR_MOVIES')` | `idx_rec_logs_user_created (user_id, created_at DESC)`; `idx_rec_logs_model_created (model_version_id, created_at DESC)` | `N:1` `user?`, `sourceMovie?`, `modelVersion?` | `RecommendationsModule` (NestJS RW), `HealthAnalyticsModule` (RO) |

### 4.1 Xác Minh 9 Ràng Buộc Nghiệp Vụ Đặc Biệt (Mục 6)
| # | Yêu cầu đặc biệt | Cơ chế cưỡng chế tại PostgreSQL 16 |
| :-: | :--- | :--- |
| 1 | `movies.movielens_stats_batch_id` | `UUID NULL REFERENCES import_batches(id) ON DELETE SET NULL` — truy xuất rõ nguồn batch duy nhất của `movielens_avg_rating`/`movielens_rating_count`. |
| 2 | `import_batches.batch_purpose` | `VARCHAR(20) NOT NULL DEFAULT 'DEV_FIXTURE' CHECK (batch_purpose IN ('DEV_FIXTURE','BENCHMARK'))` — tách bạch `ml-latest-small` với `filtered ml-25m`. |
| 3 | `import_batches.is_primary_stats_source` | `BOOLEAN NOT NULL DEFAULT FALSE`, kết hợp với CHECK #4 và Partial Unique #9 bên dưới. |
| 4 | Chỉ batch `COMPLETED` mới được làm primary stats | `CHECK (NOT is_primary_stats_source OR status = 'COMPLETED')` (`chk_import_batches_primary_completed`). |
| 5 | `ratings.score` từ `0.5` đến `5.0`, bước `0.5` | `NUMERIC(2,1) NOT NULL CHECK (score >= 0.5 AND score <= 5.0 AND (score * 2) = FLOOR(score * 2))` (`chk_ratings_score`). |
| 6 | `users.role` hợp lệ | `VARCHAR(20) NOT NULL DEFAULT 'USER' CHECK (role IN ('USER','RESEARCHER','ADMIN'))` (`chk_users_role`). |
| 7 | Chỉ 1 sync job `RUNNING` cho mỗi `data_source` | `CREATE UNIQUE INDEX uq_sync_jobs_running_per_source ON sync_jobs (data_source_id) WHERE status = 'RUNNING';`. |
| 8 | Chỉ 1 model `ACTIVE` trên toàn hệ thống | `CREATE UNIQUE INDEX uq_model_versions_single_active ON model_versions ((1)) WHERE status = 'ACTIVE';`. |
| 9 | Chỉ 1 primary statistics batch hợp lệ | `CREATE UNIQUE INDEX uq_import_batches_single_primary_stats ON import_batches ((1)) WHERE is_primary_stats_source = TRUE;`. |

---

## 5. Phân Tích & Giải Pháp Cho `R-03` (`experiment_datasets.import_batch_id`)

### 5.1 Hiện Trạng & Rủi Ro Provenance
- Trong `docs/04-DATABASE-DESIGN.md` (`v2.0.1`), bảng `experiment_datasets` đã quy định `import_batch_id UUID NULL FK -> import_batches(id) ON DELETE RESTRICT` và `source_scope IN ('MOVIELENS_ONLY','MOVIEMIND_ONLY')`.
- Trong `docs/01-SRS.md` (`FR-14.2`), `docs/03-DATA-ACQUISITION.md` (Sec. 2.2) và `docs/05-API-SPECIFICATION.md` (Sec. 2.7), mọi snapshot `MOVIELENS_ONLY` **bắt buộc pin đúng 1 `import_batch_id`**, còn `MOVIEMIND_ONLY` không thuộc batch MovieLens nào (`import_batch_id IS NULL`).
- **Khoảng trống (`R-03`):** Hiện chưa có `CHECK` constraint ở mức PostgreSQL ràng buộc cặp `(source_scope, import_batch_id)`. Nếu thiếu ràng buộc này, CLI hoặc API có thể ghi `source_scope = 'MOVIELENS_ONLY'` kèm `import_batch_id = NULL` (mất provenance, có nguy cơ trộn `ml-latest-small` và `filtered ml-25m`) hoặc `source_scope = 'MOVIEMIND_ONLY'` kèm `import_batch_id` khác `NULL` (mâu thuẫn nguồn dữ liệu).

### 5.2 Giải Pháp Tối Thiểu, Đúng Blueprint `v2.0.1` (0 Bảng Mới, 0 Trigger Phức Tạp)
1. **Quan hệ FK trong Prisma & PostgreSQL (`ON DELETE RESTRICT`):**
   - Trong `apps/api/prisma/schema.prisma`:
     ```prisma
     importBatchId String?      @map("import_batch_id") @db.Uuid
     importBatch   ImportBatch? @relation(fields: [importBatchId], references: [id], onDelete: Restrict)
     ```
   - Kèm B-Tree index `@@index([importBatchId], map: "idx_experiment_datasets_import_batch")`.
   - Hành vi **`ON DELETE RESTRICT`** đảm bảo: một `import_batches` đã được dùng để đóng băng `experiment_datasets` **không thể bị xóa** (nhờ đó cũng chặn luôn việc `ON DELETE CASCADE` vô tình xóa sạch `external_ratings` của batch đang phục vụ thực nghiệm NCKH).
2. **Cross-Column `CHECK` Constraint trong Migration SQL:**
   ```sql
   ALTER TABLE experiment_datasets
     ADD CONSTRAINT chk_experiment_datasets_scope_import_batch
     CHECK (
       (source_scope = 'MOVIELENS_ONLY' AND import_batch_id IS NOT NULL)
       OR
       (source_scope = 'MOVIEMIND_ONLY' AND import_batch_id IS NULL)
     );
   ```
   - Khớp 100% với `04-DATABASE-DESIGN.md` và `05-API-SPECIFICATION.md`; không cần bảng phụ, không cần trigger.
3. **Bảo Toàn Provenance Khi Batch Thay Đổi (Chính Sách Bất Biến + App Guard):**
   - PostgreSQL `CHECK` không hỗ trợ subquery kiểm tra `import_batches.status = 'COMPLETED'`, và Blueprint `v2.0.1` chủ trương không dựng trigger phức tạp.
   - Kết hợp 3 lớp bảo vệ sạch:
     1. **DB Layer:** `ON DELETE RESTRICT` chặn xóa batch đã pin; `import_batches.id` là UUID bất biến; `chk_experiment_datasets_scope_import_batch` chặn lệch `source_scope`/`import_batch_id`.
     2. **Pipeline Layer (`M2`):** Theo `03-DATA-ACQUISITION.md` Sec. 3, batch đã `COMPLETED` là bất biến về dữ liệu rating (`file_checksum` trùng -> bỏ qua idempotent, không ghi đè `external_ratings`); chỉ cờ `is_primary_stats_source` có thể chuyển đổi phục vụ bảng `movies`.
     3. **Snapshot Layer (`M4` / `M6`):** Trước khi tạo snapshot `MOVIELENS_ONLY`, exporter/API bắt buộc kiểm tra `import_batches.status == 'COMPLETED'` (từ chối `IMPORTING`/`FAILED` với `422`), đồng thời đóng băng `import_batch_id`, `file_checksum`, `dataset_version`, `batch_purpose` vào `experiment_datasets.config_json` và `manifest.json` SHA-256 trên disk.
4. **Nhất Quán Prisma <-> PostgreSQL:**
   - Prisma khai báo `importBatchId String? @db.Uuid` + `onDelete: Restrict` hoàn toàn khớp với cột `UUID NULL REFERENCES import_batches(id) ON DELETE RESTRICT`.
   - Ràng buộc `chk_experiment_datasets_scope_import_batch` nằm trong file SQL migration do Prisma quản lý và được kiểm chứng trực tiếp bằng 3 test SQL thực tế (xem Mục 10).

---

## 6. Kế Hoạch Prisma Schema & Migration

### 6.1 Cấu Trúc Thư Mục & Phiên Bản
```text
apps/api/prisma/
├── schema.prisma                                      # 21 models, sole DDL source of truth
├── migrations/
│   ├── migration_lock.toml                            # provider = "postgresql"
│   └── <timestamp>_init_moviemind_schema/
│       └── migration.sql                              # Prisma-generated DDL + raw SQL augmentations
└── seed.ts                                            # Idempotent seed (19 genres, 2 sources, 2 dev users)
```
- **Phiên bản đề xuất:** Cố định **Prisma `^6.x`** (`prisma` + `@prisma/client` khớp cùng minor version) thay vì nâng lên v7 đột ngột, vì Prisma 6 tương thích ổn định với NestJS 11 CommonJS (`"module": "commonjs"`), Node 22 LTS, PostgreSQL 16 và `package.json#prisma.seed`.
- **Cung ứng `pnpm` 12:** Bổ sung phê duyệt build script cho `@prisma/engines` và `prisma` trong `pnpm-workspace.yaml` (`allowBuilds`) khi cài đặt để `pnpm install --frozen-lockfile` trên CI chạy xanh.

### 6.2 Quy Trình Tạo Migration (`--create-only` + Raw SQL Augmentation)
Không chạy `prisma db push`. Quy trình chuẩn:
1. Viết `apps/api/prisma/schema.prisma` (dùng `@map` / `@@map` snake_case, `@db.Uuid`, `@db.Decimal`, `@db.Timestamptz`, `@db.JsonB`, `@default(dbgenerated("gen_random_uuid()"))`).
2. Chạy `pnpm --filter @moviemind/api exec prisma validate`.
3. Tạo bản nháp migration bằng `prisma migrate dev --name init_moviemind_schema --create-only`.
4. Chỉnh sửa bổ sung các đoạn **raw SQL** bắt buộc mà Prisma DSL không biểu diễn đầy đủ vào `migration.sql`:

| Nhóm Raw SQL trong `migration.sql` | Lý do Prisma DSL chưa biểu diễn đủ | Chi tiết cụ thể cần đưa vào `migration.sql` |
| :--- | :--- | :--- |
| **1. PostgreSQL Extensions** | `prisma migrate dev` tạo shadow DB mới không chạy `/docker-entrypoint-initdb.d/01-extensions.sql` | Đầu file `migration.sql`: `CREATE EXTENSION IF NOT EXISTS pg_trgm;` và `CREATE EXTENSION IF NOT EXISTS pgcrypto;` |
| **2. Identity PK (`BIGINT`)** | Prisma `BigInt @default(autoincrement())` sinh `BIGSERIAL` mặc định | Chuẩn hóa PK 3 bảng `raw_source_snapshots`, `external_ratings`, `experiment_metrics` thành `BIGINT GENERATED ALWAYS AS IDENTITY` khớp `04-DATABASE-DESIGN.md` |
| **3. GIN Trigram Indexes** | Prisma chưa hỗ trợ `gin_trgm_ops` trực tiếp không qua preview/raw | `idx_movies_title_trgm ON movies USING GIN (title gin_trgm_ops)` và `idx_people_name_trgm ON people USING GIN (name gin_trgm_ops)` |
| **4. Full-Text Search GIN Index** | Prisma không hỗ trợ expression index `to_tsvector(...)` | `idx_movies_fts ON movies USING GIN (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(overview,'')))` |
| **5. Partial Indexes (3 Unique + 2 B-Tree)** | Prisma chưa hỗ trợ mệnh đề `WHERE ...` trong `@@unique` / `@@index` | `uq_sync_jobs_running_per_source`; `uq_import_batches_single_primary_stats`; `uq_model_versions_single_active`; `idx_refresh_tokens_user_active (WHERE revoked_at IS NULL)`; `idx_movies_active (WHERE deleted_at IS NULL)` |
| **6. `UNIQUE NULLS NOT DISTINCT`** | Prisma `@@unique` tạo unique index chuẩn coi `NULL != NULL`, cho phép trùng `RMSE` (`k_value IS NULL`)! | **KHÔNG** khai báo `@@unique` yếu trong `schema.prisma` cho `experiment_metrics`; thay bằng `ALTER TABLE experiment_metrics ADD CONSTRAINT uq_experiment_metrics_key UNIQUE NULLS NOT DISTINCT (experiment_id, eval_split, metric_name, k_value, slice_name);` |
| **7. Toàn bộ `CHECK` Constraints (29 constraints trên 14 bảng)** | Prisma schema không có cú pháp `CHECK` constraint | Đưa đủ toàn bộ `CHECK` constraints trong Ma trận Mục 4 (gồm `users.role`, `movies.*`, `movie_credits.*`, `ratings.score`, `watch_history.progress_percent`, `data_sources.source_type`, `sync_jobs.*`, `import_batches.*`, `external_ratings.raw_score`, `experiment_datasets.*` + **`R-03`**, `experiments.*`, `experiment_metrics.*`, `model_versions.*`, `recommendation_logs.request_type`) |

5. Áp dụng lên PostgreSQL 16 bằng `prisma migrate deploy` (hoặc `prisma migrate dev` sau khi đã hoàn thiện file SQL) và kiểm chứng sạch bằng `prisma migrate reset --force`.
6. **Quy tắc chống drift về sau:** Mọi migration kế tiếp bắt buộc dùng `--create-only` và review diff SQL trước khi apply để không vô tình drop các partial/expression index hoặc `UNIQUE NULLS NOT DISTINCT`.

---

## 7. Kế Hoạch Seed Idempotent (`apps/api/prisma/seed.ts`)

### 7.1 Dữ Liệu Nền Bắt Buộc
1. **19 Canonical TMDb Movie Genres (`genres`):**
   - Nạp đúng bộ 19 thể loại chính thức của TMDb (`tmdb_genre_id` tương ứng): `Action (28)`, `Adventure (12)`, `Animation (16)`, `Comedy (35)`, `Crime (80)`, `Documentary (99)`, `Drama (18)`, `Family (10751, aliases: ['Children'])`, `Fantasy (14)`, `History (36)`, `Horror (27)`, `Music (10402, aliases: ['Musical'])`, `Mystery (9648)`, `Romance (10749)`, `Science Fiction (878, aliases: ['Sci-Fi'])`, `TV Movie (10770)`, `Thriller (53)`, `War (10752)`, `Western (37)`.
   - **Idempotency:** `prisma.genre.upsert({ where: { slug }, update: { name, tmdbGenreId, aliases }, create: ... })`.
2. **2 Official Data Sources (`data_sources`):**
   - `TMDB_V3` (`source_type = 'OFFICIAL_API'`, `base_url = 'https://api.themoviedb.org/3'`, `license_name = 'TMDb API Terms of Use'`, `attribution_text = 'This product uses the TMDB API but is not endorsed or certified by TMDB.'`).
   - `MOVIELENS` (`source_type = 'OPEN_DATASET'`, `base_url = 'https://grouplens.org/datasets/movielens/'`, `license_name = 'GroupLens Research Non-Commercial License'`, `attribution_text = 'F. Maxwell Harper and Joseph A. Konstan. 2015. The MovieLens Datasets: History and Context. ACM TiiS 5(4).'`).
   - **Idempotency:** `prisma.dataSource.upsert({ where: { code }, update: { name, baseUrl, licenseName, attributionText }, create: ... })` *(không reset `last_synced_at`, `last_sync_status`, `sync_cursor_json` khi re-seed!)*.
3. **2 Tài Khoản Dev (`users` — `ADMIN` & `RESEARCHER`):**
   - `admin@moviemind.local` (`username: 'admin'`, `role: 'ADMIN'`, `full_name: 'MovieMind Dev Admin'`).
   - `researcher@moviemind.local` (`username: 'researcher'`, `role: 'RESEARCHER'`, `full_name: 'MovieMind Dev Researcher'`).
   - **Bảo vệ môi trường Production:** Chỉ tạo dev accounts khi `NODE_ENV !== 'production'` (hoặc khi biến môi trường `SEED_ADMIN_PASSWORD` / `SEED_RESEARCHER_PASSWORD` được cấp tường minh); không bao giờ hardcode mật khẩu production.
   - **Chiến lược Hash Mật Khẩu (Xử lý chênh lệch `08-TOOLING-PLAN.md` đặt `bcrypt` ở M3 trong khi `seed.ts` ở M1):**
     - **Phương án đề xuất (Khuyên dùng):** Sử dụng trực tiếp extension **`pgcrypto` (`1.3`, đã cài sẵn trên PostgreSQL 16)** trong `seed.ts` qua truy vấn tham số hóa `SELECT crypt($1, gen_salt('bf', 12)) AS hash` khi tạo tài khoản mới. Ưu điểm: **không cần cài sớm native C++ addon `bcrypt` ở M1** (tránh rủi ro compile trên host Windows Node 26), đồng thời tạo ra chuẩn hash Blowfish cost 12 (`$2a$12$...`) tương thích 100% với `bcrypt.compare()` khi mở `AuthModule` ở M3.
     - **Phương án thay thế:** Đưa `bcrypt` + `@types/bcrypt` từ M3 lên M1 nếu reviewer muốn hash hoàn toàn phía Node.js.
   - **Idempotency:** `prisma.user.upsert({ where: { email }, update: { fullName, role, isActive: true }, create: { ..., passwordHash } })` *(giữ nguyên `passwordHash` khi re-seed)*.

### 7.2 Xác Minh Idempotency
Chạy `pnpm --filter @moviemind/api exec prisma db seed` **2 lần liên tiếp** -> cả 2 lần thoát mã `0`, số bản ghi giữ nguyên tuyệt đối (`genres = 19`, `data_sources = 2`, `users = 2`), không tạo bản ghi trùng, không lỗi unique constraint.

---

## 8. Kế Hoạch NestJS Foundation (`apps/api`)

**Nguyên tắc:** Tận dụng tối đa shell M0 đã chạy xanh; **KHÔNG** triển khai `AuthModule`, RBAC guards, `UsersModule` hay `CatalogModule` trong M1.

| Thành phần | Hiện trạng M0 | Thay đổi có mục tiêu ở M1 |
| :--- | :--- | :--- |
| **`ConfigModule` & Env Validation** | Đã có `ConfigModule.forRoot` trong `app.module.ts`; `env.validation.ts` chỉ kiểm tra `NODE_ENV`, `API_PORT`, `CORS_ORIGIN`, `ML_SERVICE_URL` | Bổ sung validate **`DATABASE_URL`** (`@IsString()`, `@Matches(/^postgres(ql)?:\/\//)`) với cơ chế fail-fast khi thiếu/sai định dạng (cho phép unit test inject env config qua `ConfigModule.forRoot({ load })`); chuẩn hóa `envFilePath` hỗ trợ cả `src/` lẫn `dist/` |
| **`PrismaModule` & `PrismaService`** | Chưa có | Tạo `@Global()` `src/common/prisma/prisma.module.ts` & `prisma.service.ts` kế thừa `PrismaClient`, implement `OnModuleInit` (`$connect`), `OnModuleDestroy` (`$disconnect`), và `checkHealth()` (`$queryRaw` `SELECT 1` trả `{ status, latencyMs }`) |
| **Database Lifecycle** | `main.ts` chưa gọi shutdown hook | Bổ sung `app.enableShutdownHooks()` trong `src/main.ts` để đóng pool Prisma sạch khi nhận `SIGINT`/`SIGTERM` |
| **`X-Request-Id` Propagation** | `ResponseInterceptor` và `HttpExceptionFilter` tự tạo UUID riêng lẻ, chưa ghi header trả về | Tạo `src/common/middleware/request-id.middleware.ts` gắn trên mọi route trong `AppModule`: đọc/tạo `requestId`, gắn vào `req`, đặt **`res.setHeader('X-Request-Id', requestId)`** để interceptor và filter dùng chung đúng 1 ID |
| **Global `ValidationPipe`** | Đã có (`whitelist`, `forbidNonWhitelisted`, `transform`) | Giữ nguyên cấu hình; bổ sung `exceptionFactory` định dạng lỗi validation thành mảng `details: [{ field, reason }]` khớp `05-API-SPECIFICATION.md` Sec. 1.1 |
| **`HttpExceptionFilter`** | Đã có; chưa map lỗi Prisma và làm phẳng mảng message | Nâng cấp đọc chung `requestId`, giữ mảng `details` khi là lỗi validation (`ERR_VALIDATION_FAILED`), map `Prisma.PrismaClientKnownRequestError` (`P2002` -> `409 ERR_DUPLICATE_RESOURCE`, `P2025` -> `404 ERR_RESOURCE_NOT_FOUND`, `P2003` -> `400 ERR_VALIDATION_FAILED`), log lỗi `500` bằng NestJS `Logger` và không bao giờ trả SQL/stack trace thô |
| **`ResponseInterceptor`** | Đã có | Đọc `requestId` thống nhất từ `RequestIdMiddleware`; giữ envelope `{ success: true, data, meta: { requestId, timestamp } }` |
| **`Helmet` & CORS** | Đã có | Giữ nguyên trong `src/main.ts` |
| **Swagger `/api/docs`** | Đã có (bật khi `NODE_ENV !== 'production'`) | Giữ nguyên tại `/api/docs`; cập nhật mô tả lên M1 và khai báo sẵn `.addBearerAuth()` cho Swagger metadata (chưa triển khai guard) |
| **`GET /api/v1/health`** | Đã có tại `src/modules/health/`; trả `database: 'not_configured_in_m0'` | Nâng cấp `HealthService.getHealth()` thành `async` gọi `PrismaService.checkHealth()`, trả HTTP `200 OK` với `{ status: 'ok' | 'degraded', service, version, environment, uptimeSeconds, database: 'up' | 'down', services: { postgres: 'up' | 'down', mlEngine: 'not_wired_in_m1' }, activeModelTag: null }` -> vừa khớp `05-API-SPECIFICATION.md` Sec. 2.8 vừa tương thích 100% với `apps/web/src/services/api.ts` |

---

## 9. Kế Hoạch Kết Nối Database Cho FastAPI (`services/ml-engine`)

### 9.1 Nguyên Tắc Bắt Buộc
- **SQLAlchemy Core 2.0 + `psycopg` v3** (`sqlalchemy>=2.0.0,<3.0.0`, `psycopg[binary]>=3.2.0,<4.0.0`).
- **KHÔNG** cài hoặc dùng Alembic; **KHÔNG** chạy bất kỳ lệnh DDL (`CREATE`/`ALTER`/`DROP`/`metadata.create_all`) nào từ FastAPI — **Prisma là DDL owner duy nhất**.
- **KHÔNG** hardcode mật khẩu hoặc ghi `DATABASE_URL` chứa credentials ra log.

### 9.2 Thiết Kế `services/ml-engine/app/db/session.py` & Vòng Đời Kết Nối
1. **Cập nhật `app/config.py`:** Thêm `database_url: str | None = None` đọc tự động từ `DATABASE_URL` trong env hoặc root `.env`.
2. **Xử lý chuẩn hóa Prisma `DATABASE_URL` (`normalize_sqlalchemy_url`):**
   - Root `.env` có định dạng Prisma: `postgresql://moviemind:***@localhost:5433/moviemind?schema=public`.
   - Hai điểm không tương thích trực tiếp với SQLAlchemy 2 + `psycopg` v3 cần xử lý rõ:
     1. Scheme `postgresql://` (hoặc `postgres://`) phải được chuyển thành `postgresql+psycopg://` (nếu chưa có driver) để SQLAlchemy không tìm `psycopg2`.
     2. Query parameter `?schema=public` (đặc thù của Prisma) phải được loại bỏ vì `libpq`/`psycopg` báo lỗi `invalid URI query parameter: "schema"`.
   - Viết hàm thuần `normalize_sqlalchemy_url(raw_url: str) -> str` xử lý an toàn cả URL host (`localhost:5433`) lẫn URL nội bộ Docker (`postgres:5432`), giữ nguyên các tham số hợp lệ (`sslmode`, `connect_timeout`, ...) và không in credentials ra log/exception.
3. **Engine & Connection Lifecycle (`app/db/session.py` + `app/main.py`):**
   - `get_engine()` khởi tạo `sqlalchemy.create_engine(...)` với `pool_pre_ping=True`, `pool_size=5`, `max_overflow=5`, `pool_recycle=1800`, `connect_args={"connect_timeout": 5}`.
   - `get_connection()` context manager trả về `sqlalchemy.Connection` dùng truy vấn SQLAlchemy Core / `text(...)` có tham số hóa (parameterized).
   - `dispose_engine()` gọi `engine.dispose()` trong FastAPI `lifespan` shutdown hook (`app/main.py`).
   - `check_db_connection()` chạy `SELECT 1`, trả về `{ "status": "up" | "down" | "not_configured", "latencyMs": float | None }`. Khi `DATABASE_URL` không cấu hình (ví dụ unit test chạy độc lập trên CI không có PG), trả `"not_configured"` để `test_health.py` không gãy.
4. **Cập nhật `docker-compose.yml` (trong bước triển khai M1):**
   - Thêm `depends_on: { postgres: { condition: service_healthy } }` cho service `ml-engine`, giữ nguyên `DATABASE_URL` trỏ về `@postgres:5432/${POSTGRES_DB:-moviemind}`.

### 9.3 Tuân Thủ Write Ownership Matrix (`04-DATABASE-DESIGN.md` Sec. 1.3)
| Nhóm bảng | Quyền của FastAPI (`services/ml-engine`) |
| :--- | :--- |
| `users`, `refresh_tokens` | **Cấm ghi** (không truy cập ghi; không tạo user từ MovieLens) |
| `user_preferred_genres`, `ratings`, `favorites`, `watch_history`, `recommendation_logs` | **Read-Only** (context người dùng trực tuyến & export `MOVIEMIND_ONLY`) |
| `movies`, `genres`, `movie_genres`, `people`, `movie_credits` | **ETL Upsert có phạm vi** (`tmdb_*`, `movielens_*`, metadata, credits, genres — không đụng `moviemind_*`) |
| `data_sources`, `sync_jobs` | Cập nhật tiến độ/trạng thái `sync_jobs` và `last_synced_at`/`last_sync_status`/`sync_cursor_json` |
| `raw_source_snapshots`, `import_batches`, `external_ratings` | **Exclusive Writer (RW)** |
| `experiment_datasets`, `experiments`, `experiment_metrics`, `model_versions` | Ghi kết quả snapshot/thí nghiệm/metrics và đăng ký candidate `model_versions` (`READY` only — **không tự chuyển `ACTIVE`/`ARCHIVED`**) |

- *Ghi chú phân quyền PostgreSQL:* Ở M1 local dev, FastAPI dùng tài khoản DB cấu hình qua `DATABASE_URL` và tuân thủ ma trận quyền ở tầng code/query (không ORM cạnh tranh, không DDL). Để siết chặt thêm cho giai đoạn production (`M6`), có thể tạo riêng PostgreSQL role `moviemind_ml` cấp quyền `SELECT`/`INSERT`/`UPDATE`/`DELETE` đúng bảng theo ma trận trên và `REVOKE CREATE ON SCHEMA public`.

---

## 10. Kế Hoạch Kiểm Thử & Nghiệm Thu Thực Tế (Không Mock Database Constraints)

Toàn bộ kiểm thử constraint dưới đây chạy bằng câu lệnh SQL/Prisma **trực tiếp trên PostgreSQL 16 thật** (`apps/api/test/db-constraints.spec.ts` với cleanup cô lập theo transaction/test UUID, không để rác trong DB).

| # | Hạng mục kiểm thử | Cách thực hiện & Lệnh dự kiến | Kết quả bắt buộc (PASS) |
| :-: | :--- | :--- | :--- |
| 1 | **Prisma schema validation** | `pnpm --filter @moviemind/api exec prisma validate` & `prisma generate` | Exit `0`, sinh `@prisma/client` đầy đủ 21 models |
| 2 | **Migration trên PostgreSQL 16** | `prisma migrate deploy` (và kiểm tra `prisma migrate reset --force`) + kiểm tra `\dt`, `pg_indexes`, `pg_constraint` | Exit `0`, có đúng **21 bảng nghiệp vụ** (+ `_prisma_migrations`), đủ `GIN` trigram, FTS, 5 partial indexes, `UNIQUE NULLS NOT DISTINCT`, toàn bộ `CHECK` |
| 3 | **Seed idempotency** | Chạy `prisma db seed` 2 lần liên tiếp + query `COUNT(*)` | Cả 2 lần Exit `0`; đúng `19 genres`, `2 data_sources`, `2 users` không tăng sau lần 2 |
| 4 | **Rating `4.3` bị từ chối** | SQL `INSERT` thật vào `ratings` với `score = 4.3` (và `0.0`, `5.5`); đối chứng `0.5` và `4.5` | `4.3`/`0.0`/`5.5` ném lỗi PostgreSQL **`23514`** (`chk_ratings_score`); `0.5` và `4.5` thành công |
| 5 | **Hai model `ACTIVE` bị từ chối** | Insert 2 bản ghi `model_versions` cùng `status = 'ACTIVE'` | Bản ghi 1 thành công; bản ghi 2 ném lỗi **`23505`** (`uq_model_versions_single_active`); thêm bản ghi `READY`/`ARCHIVED` thành công |
| 6 | **Hai sync job `RUNNING` cùng source bị từ chối** | Insert 2 `sync_jobs` cùng `data_source_id` (`TMDB_V3`) và `status = 'RUNNING'` | Bản ghi 2 ném lỗi **`23505`** (`uq_sync_jobs_running_per_source`); `RUNNING` ở source khác (`MOVIELENS`) hoặc `COMPLETED` cùng source thành công |
| 7 | **Hai primary stats batch bị từ chối** | Insert 2 `import_batches` đều `status = 'COMPLETED'` và `is_primary_stats_source = TRUE` | Bản ghi 2 ném lỗi **`23505`** (`uq_import_batches_single_primary_stats`) |
| 8 | **Batch `IMPORTING` không thể làm primary stats** | Insert `import_batches` với `status = 'IMPORTING'` (và `FAILED`) kèm `is_primary_stats_source = TRUE` | Ném lỗi **`23514`** (`chk_import_batches_primary_completed`) |
| 8b | **R-03 & Integrity bổ sung** *(khuyến nghị chạy cùng bộ SQL)* | (a) `experiment_datasets` `MOVIELENS_ONLY` + `import_batch_id = NULL`; (b) `MOVIEMIND_ONLY` + `import_batch_id` khác `NULL`; (c) `DELETE` `import_batches` đang được `experiment_datasets` tham chiếu; (d) `users.role = 'SUPER_ADMIN'`; (e) 2 dòng `experiment_metrics` cùng `RMSE` & `k_value = NULL` | (a),(b),(d) ném **`23514`**; (c) ném **`23503`** (`ON DELETE RESTRICT`); (e) ném **`23505`** (`uq_experiment_metrics_key` `NULLS NOT DISTINCT`) |
| 9 | **FastAPI kết nối PostgreSQL 16** | `pytest` chạy `test_db_session.py` (`SELECT 1` qua `localhost:5433` và qua `docker compose run --rm ml-engine`) + probe `GET /internal/v1/health` | `SELECT 1` trả `1`; `/internal/v1/health` trả `200 OK` với `database.status == "up"` |
| 10 | **NestJS Health HTTP `200`** | Supertest / HTTP live `GET /api/v1/health` nối PostgreSQL 16 thật | HTTP `200 OK`, `success: true`, `data.status: "ok"`, `data.database: "up"`, `data.services.postgres: "up"`, có header `X-Request-Id` |
| 11 | **Swagger `/api/docs` truy cập được** | HTTP live `GET /api/docs` và `GET /api/docs-json` (khi `NODE_ENV=development`) | HTTP `200 OK`, OpenAPI document hợp lệ chứa `/api/v1/health` |
| 12 | **Cả 3 CI workflows xanh** | `ci-backend.yml` (có `prisma generate`, `prisma validate`, service `postgres:16-alpine` chạy migrate + seed x2 + `test:db`), `ci-frontend.yml`, `ci-ml.yml` | 3/3 GitHub Actions workflows PASS trên PR M1 |

---

## 11. Rủi Ro Kỹ Thuật & Biện Pháp Xử Lý

| # | Rủi ro phát hiện | Mức độ | Biện pháp xử lý chủ động |
| :-: | :--- | :---: | :--- |
| 1 | **Host đang chạy Node `v26.15.0` (non-LTS) trong khi dự án khóa Node 22 LTS (`UNRES-01`)** | **Cao** | Cố định Prisma `^6.x`; khuyến nghị cài/chuyển host sang Node 22 LTS (via `nvm-windows`/`fnm`) trước hoặc song song M1; luôn xác minh cuối cùng bằng `ci-backend.yml` chạy Node `22` |
| 2 | **pnpm 12 chặn build scripts của `@prisma/engines` / `prisma` (`ERR_PNPM_IGNORED_BUILDS`)** | **Cao** | Sau khi cài Prisma, chạy `pnpm approve-builds` chỉ cho `@prisma/engines` và `prisma`, lưu rõ vào `pnpm-workspace.yaml` để `pnpm install --frozen-lockfile` trên CI không bị lỗi |
| 3 | **Shadow DB của `prisma migrate dev` thiếu `pg_trgm`/`pgcrypto`** | **Cao** | Đặt `CREATE EXTENSION IF NOT EXISTS pg_trgm;` và `CREATE EXTENSION IF NOT EXISTS pgcrypto;` ngay đầu file `migration.sql` đầu tiên (không chỉ phụ thuộc `infra/postgres/init/01-extensions.sql`) |
| 4 | **`experiment_metrics` cho phép trùng `RMSE` (`k_value IS NULL`) nếu dùng Prisma `@@unique` mặc định** | **Cao** | Không dùng `@@unique` thường trên 5 cột đó; định nghĩa trực tiếp `UNIQUE NULLS NOT DISTINCT` trong raw SQL migration và kiểm chứng bằng test SQL thực tế (#8b-e) |
| 5 | **Prisma `DATABASE_URL` (`postgresql://...?schema=public`) gây lỗi khi truyền thẳng cho SQLAlchemy/`psycopg` v3** | **Cao** | Implement `normalize_sqlalchemy_url()` trong `services/ml-engine/app/db/session.py` tự chuyển sang `postgresql+psycopg://` và gỡ tham số `schema`, có unit test bao phủ |
| 6 | **Thiếu `prisma generate` hoặc thiếu PostgreSQL trên `ci-backend.yml`** | **Trung bình** | Thêm bước `prisma generate` + `prisma validate` trước lint/typecheck/build; bổ sung service container `postgres:16-alpine` (kèm `pg_isready` healthcheck) vào `ci-backend.yml` để chạy thật `migrate deploy`, `seed` x2 và `db-constraints.spec.ts` |
| 7 | **Xung đột hợp đồng `/api/v1/health` làm gãy `apps/web`** | **Trung bình** | Giữ lại trường `database: 'up' | 'down'` bên cạnh `services: { postgres, mlEngine }` và `activeModelTag: null` để `apps/web/src/services/api.ts` không bị breaking change |
| 8 | **Thiếu `bcrypt` trong M1 khi `seed.ts` tạo tài khoản dev** | **Trung bình** | Dùng `pgcrypto` (`crypt($1, gen_salt('bf', 12))`) sẵn có trong PostgreSQL 16 (tương thích 100% với `bcrypt.compare` ở M3, không thêm C++ addon sớm); bảo vệ `NODE_ENV !== 'production'` |
| 9 | **Đường dẫn Windows có dấu cách (`D:\NCKH PHASE 2- PROJECT 3`)** | **Thấp** | Luôn quote path trong script PowerShell/Docker và sử dụng đường dẫn tương đối trong `package.json` / `docker-compose.yml` |

---

## 12. Thứ Tự Triển Khai M1 Đề Xuất (Sau Khi Kế Hoạch Được Review & Phê Duyệt)

1. **Bước M1.1 — Khởi tạo nhánh & cài dependencies M1:**
   - Tạo branch `feat/m1-database-backend-foundation` từ `develop` (`67b7f9d`).
   - Cài `@prisma/client@^6`, `prisma@^6`, `tsx`, `supertest`, `@types/supertest` cho `apps/api`; cập nhật `pnpm-workspace.yaml` (`allowBuilds`) và `pnpm-lock.yaml`.
   - Cài `sqlalchemy>=2.0,<3.0` và `psycopg[binary]>=3.2,<4.0` vào `services/ml-engine/pyproject.toml` và `.venv`.
2. **Bước M1.2 — Schema 21 bảng & Initial Migration:**
   - Viết `apps/api/prisma/schema.prisma` (21 models, đầy đủ quan hệ, PK/FK/indexes, bao gồm `R-03` `onDelete: Restrict`).
   - Sinh migration với `--create-only`, bổ sung đầy đủ raw SQL (extensions, identity PKs, GIN trigram, FTS, 5 partial indexes, `UNIQUE NULLS NOT DISTINCT`, toàn bộ `CHECK` constraints gồm `R-03`).
   - Chạy `prisma validate`, `prisma generate`, `prisma migrate deploy` lên PostgreSQL 16 (`localhost:5433`) và xác minh `\dt`, `pg_indexes`, `pg_constraint`.
3. **Bước M1.3 — Seed Idempotent (`apps/api/prisma/seed.ts`):**
   - Viết `prisma/seed.ts` nạp 19 canonical genres, 2 data sources, 2 dev users (dùng `pgcrypto` `bf` cost 12, chặn production).
   - Chạy `prisma db seed` 2 lần liên tiếp và kiểm chứng số bản ghi bất biến.
4. **Bước M1.4 — NestJS Foundation:**
   - Tạo `PrismaModule`/`PrismaService`, `RequestIdMiddleware`.
   - Nâng cấp `env.validation.ts`, `http-exception.filter.ts`, `response.interceptor.ts`, `main.ts` (`enableShutdownHooks()`, `ValidationPipe` details, Swagger), và `HealthService` (kết nối DB thật).
5. **Bước M1.5 — FastAPI Database Connection:**
   - Cập nhật `app/config.py`, tạo `app/db/session.py` (`normalize_sqlalchemy_url`, pool, `check_db_connection`, `dispose_engine`), gắn `lifespan` vào `app/main.py`, cập nhật `app/api/health.py`, bật `depends_on` trong `docker-compose.yml`.
6. **Bước M1.6 — Bộ Test Thực Tế, CI & Bằng Chứng Nghiệm Thu:**
   - Viết & chạy `apps/api/test/db-constraints.spec.ts` (toàn bộ negative SQL tests #4–#8b trên PostgreSQL 16 thật), `apps/api/test/health.e2e-spec.ts`, `services/ml-engine/tests/test_db_session.py`.
   - Cập nhật `.github/workflows/ci-backend.yml` (thêm `prisma generate`, `prisma validate`, `postgres:16-alpine` service chạy migrate/seed/constraint tests).
   - Chạy full local verification (`pnpm lint`, `typecheck`, `test`, `test:db`, `build`, `ruff`, `pytest`, live HTTP `/api/v1/health`, `/api/docs`, `/internal/v1/health`) và lập báo cáo triển khai M1 trước khi tạo PR vào `develop`.

---

## 13. Tiêu Chí Nghiệm Thu M1 (Definition of Done)

M1 chỉ được đánh giá **PASS** khi đạt đầy đủ **100%** các tiêu chí sau với bằng chứng chạy thực tế:

- [ ] `apps/api/prisma/schema.prisma` hợp lệ (`prisma validate` exit `0`) với **đúng 21 bảng** khớp Blueprint `v2.0.1` (không thừa/thiếu bảng, không dùng thiết kế 34 bảng cũ).
- [ ] `prisma migrate reset --force` + `prisma migrate deploy` chạy sạch trên PostgreSQL 16 thật, tạo đủ 21 bảng, `pg_trgm`/`pgcrypto`, GIN trigram, FTS, 5 partial indexes, `UNIQUE NULLS NOT DISTINCT` và toàn bộ `CHECK` constraints (kể cả **`R-03`**).
- [ ] `prisma db seed` chạy 2 lần liên tiếp thoát mã `0` với số lượng giữ nguyên (`19 genres`, `2 data_sources`, `2 dev users`).
- [ ] Toàn bộ kiểm thử negative SQL thực tế trên PostgreSQL 16 (không mock) PASS: từ chối `ratings.score = 4.3`, từ chối 2 `ACTIVE` models, từ chối 2 `RUNNING` sync jobs cùng source, từ chối 2 primary stats batches, từ chối `IMPORTING` batch làm primary stats, từ chối vi phạm `R-03` (`MOVIELENS_ONLY` thiếu `import_batch_id` / `MOVIEMIND_ONLY` có `import_batch_id` / xóa `import_batches` đang được tham chiếu), và từ chối trùng `experiment_metrics` khi `k_value IS NULL`.
- [ ] NestJS kết nối PostgreSQL qua `PrismaService` có shutdown lifecycle, `X-Request-Id` nhất quán trên header & body, `GET /api/v1/health` trả HTTP `200 OK` báo PostgreSQL `up`, Swagger truy cập được tại `/api/docs`; **không** triển khai `AuthModule`, RBAC hay `CatalogModule` trong M1.
- [ ] FastAPI kết nối PostgreSQL 16 thành công qua SQLAlchemy Core + `psycopg` (`services/ml-engine/app/db/session.py`), **không Alembic, không DDL**, giữ nguyên internal URL `@postgres:5432` trong Docker Compose, và `GET /internal/v1/health` báo DB `up`.
- [ ] Cả 3 GitHub Actions CI workflows (`ci-backend.yml`, `ci-frontend.yml`, `ci-ml.yml`) chạy **PASS** trên PR vào `develop`.

---

**Xác nhận dừng (READ-ONLY Gate):** Đã hoàn tất Bước 1 — Audit M0 & Lập kế hoạch triển khai M1 tại `docs/PROMPT-M1.01-IMPLEMENTATION-PLAN.md`. Chưa sửa bất kỳ file code/cấu hình nào, chưa cài package, chưa tạo migration, chưa tác động DB/Docker và chưa commit/push Git. Dừng lại chờ ChatGPT review độc lập trước khi triển khai M1.
