# MovieMind — PROMPT M1.02 Implementation & Verification Report (Phase 02 / M1)

- **Document ID:** `MM-RPT-M1.02`
- **Phase / Milestone:** Phase 02 (`M1`) — Database & Backend Foundation *(theo Blueprint `v2.0.1` — 21 bảng)*
- **Date:** 2026-12-19
- **Repository:** `Hatnoka/MovieMind` | **Active Branch:** `develop` (`67b7f9d` — chưa commit/push)
- **Governance Note:** Hai file `AGENTS.md` và `PROMPT 0` hiện **không tồn tại** trong repository root *(ghi nhận trung thực, không tự tạo hay suy đoán)*.
- **Local Verification Status:** **ALL 13 MANDATORY LOCAL CHECKS PASSED (`EXIT 0`)** *(Kết quả chạy GitHub Actions thực tế của `ci-backend.yml` mới chưa thể đánh dấu PASS cho đến khi được review, commit và push lên PR)*.

---

## 1. Danh Sách File Tạo Mới & Chỉnh Sửa

### 1.1 File tạo mới trong M1 (14 file mã nguồn/cấu hình + báo cáo này)
| # | File | Mục đích |
| :-: | :--- | :--- |
| 1 | [apps/api/prisma.config.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/prisma.config.ts) | Cấu hình Prisma 6.19.3 (tự đọc root `.env` nếu chưa có env, khai báo `schema` và `migrations.seed`, loại bỏ deprecation warning của `package.json#prisma`) |
| 2 | [apps/api/prisma/schema.prisma](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/prisma/schema.prisma) | Prisma schema đầy đủ **21 bảng** (sole PostgreSQL 16 DDL owner) khớp `docs/04-DATABASE-DESIGN.md` `v2.0.1` |
| 3 | [apps/api/prisma/migrations/migration_lock.toml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/prisma/migrations/migration_lock.toml) | Khóa provider `postgresql` cho Prisma Migrate |
| 4 | [apps/api/prisma/migrations/20261219052435_init_moviemind_schema/migration.sql](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/prisma/migrations/20261219052435_init_moviemind_schema/migration.sql) | Initial migration SQL kèm raw SQL cho `pg_trgm`/`pgcrypto`, `GENERATED ALWAYS AS IDENTITY`, GIN/FTS, 5 partial indexes, `UNIQUE NULLS NOT DISTINCT` và 29 `CHECK` constraints |
| 5 | [apps/api/prisma/seed.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/prisma/seed.ts) | Seed idempotent: 19 canonical TMDb genres + aliases, 2 data sources (`TMDB_V3`, `MOVIELENS`), 2 dev users (`ADMIN`, `RESEARCHER`) với `bcrypt` cost 12 và chặn tạo dev user trong `production` |
| 6 | [apps/api/src/common/prisma/prisma.module.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/common/prisma/prisma.module.ts) | `@Global()` `PrismaModule` export `PrismaService` |
| 7 | [apps/api/src/common/prisma/prisma.service.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/common/prisma/prisma.service.ts) | `PrismaService` (`OnModuleInit`, `OnModuleDestroy`, `checkHealth()` chạy `SELECT 1`) |
| 8 | [apps/api/src/common/middleware/request-id.middleware.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/common/middleware/request-id.middleware.ts) | `RequestIdMiddleware` thống nhất `X-Request-Id` giữa request, response header, `ResponseInterceptor` và `HttpExceptionFilter` |
| 9 | [apps/api/test/db-constraints.spec.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/test/db-constraints.spec.ts) | 10 nhóm test thực tế trên PostgreSQL 16 thật (không mock): schema/indexes, seed idempotent + `bcrypt.compare()` + `pgcrypto`, CHECKs, FKs, 3 partial unique indexes, R-03 (`MOVIELENS_ONLY`/`MOVIEMIND_ONLY`/`COMBINED` + `ON DELETE RESTRICT`), `UNIQUE NULLS NOT DISTINCT` |
| 10 | [apps/api/test/health.e2e-spec.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/test/health.e2e-spec.ts) | Supertest E2E kiểm tra live `GET /api/v1/health`, header `X-Request-Id`, Swagger `/api/docs-json` và chuẩn error envelope `404` |
| 11 | [services/ml-engine/app/db/__init__.py](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/services/ml-engine/app/db/__init__.py) | Package exports cho SQLAlchemy Core DB layer |
| 12 | [services/ml-engine/app/db/session.py](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/services/ml-engine/app/db/session.py) | SQLAlchemy Core + `psycopg` v3 connection layer (`normalize_sqlalchemy_url`, `get_engine`, `get_connection`, `dispose_engine`, `check_db_connection`; 0 Alembic, 0 DDL) |
| 13 | [services/ml-engine/tests/test_db_session.py](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/services/ml-engine/tests/test_db_session.py) | Unit tests chuẩn hóa URL Prisma + live PostgreSQL 16 integration test (`SELECT 1` & xác minh 21 bảng) |
| 14 | [docs/PROMPT-M1.02-IMPLEMENTATION-REPORT.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/PROMPT-M1.02-IMPLEMENTATION-REPORT.md) | Báo cáo triển khai & bằng chứng nghiệm thu M1 |

*(Ngoài ra trong working tree còn có file kế hoạch [docs/PROMPT-M1.01-IMPLEMENTATION-PLAN.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/PROMPT-M1.01-IMPLEMENTATION-PLAN.md) được tạo ở bước M1.01 trước đó.)*

### 1.2 File đã chỉnh sửa trong M1 (20 file)
| Khu vực | Danh sách file sửa | Tóm tắt thay đổi |
| :--- | :--- | :--- |
| **Workspace & Dependencies** | [pnpm-workspace.yaml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/pnpm-workspace.yaml), [pnpm-lock.yaml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/pnpm-lock.yaml), [apps/api/package.json](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/package.json), [apps/api/tsconfig.json](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/tsconfig.json), [apps/api/tsconfig.build.json](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/tsconfig.build.json) | Cài `@prisma/client@^6.19.3`, `bcrypt@^6.0.0`, `prisma@^6.19.3`, `tsx`, `supertest`, `@types/supertest`, `@types/bcrypt`; thêm scripts Prisma & `test:db`/`test:e2e`; approve build scripts trên pnpm 12 |
| **NestJS Foundation** | [apps/api/src/main.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/main.ts), [apps/api/src/app.module.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/app.module.ts), [apps/api/src/config/env.validation.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/config/env.validation.ts), [apps/api/src/common/filters/http-exception.filter.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/common/filters/http-exception.filter.ts), [apps/api/src/common/interceptors/response.interceptor.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/common/interceptors/response.interceptor.ts), [apps/api/src/modules/health/health.controller.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/modules/health/health.controller.ts), [apps/api/src/modules/health/health.service.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/src/modules/health/health.service.ts), [apps/api/test/health.spec.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/test/health.spec.ts) | Gắn `PrismaModule`, `RequestIdMiddleware` (`forRoutes('{*path}')` không cảnh báo Express v5), fail-fast `DATABASE_URL` validation, `enableShutdownHooks()`, structured validation `details`, map lỗi Prisma `P2002`/`P2025`/`P2003`, nâng cấp `GET /api/v1/health` (giữ trường `database` + bổ sung `services.postgres` & `services.mlEngine`) |
| **FastAPI & Compose** | [services/ml-engine/pyproject.toml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/services/ml-engine/pyproject.toml), [services/ml-engine/app/config.py](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/services/ml-engine/app/config.py), [services/ml-engine/app/main.py](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/services/ml-engine/app/main.py), [services/ml-engine/app/api/health.py](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/services/ml-engine/app/api/health.py), [services/ml-engine/tests/test_health.py](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/services/ml-engine/tests/test_health.py), [docker-compose.yml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docker-compose.yml) | Cài `sqlalchemy>=2.0,<3.0` + `psycopg[binary]>=3.2,<4.0`; thêm `database_url`, FastAPI `lifespan`, probe DB trên `/internal/v1/health`; bật `depends_on: postgres (service_healthy)` giữ nguyên `@postgres:5432` |
| **CI Backend** | [.github/workflows/ci-backend.yml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/.github/workflows/ci-backend.yml) | Bổ sung service container `postgres:16-alpine`, bật `pg_trgm`/`pgcrypto`, chạy `prisma:validate`, `prisma:generate`, `prisma:migrate:deploy`, `prisma:seed` (x2), `test`, `test:e2e`, `build` trên Node 22 + pnpm 12.6.0 |

**Xác nhận không sửa ngoài phạm vi:** `.github/workflows/ci-frontend.yml`, `.github/workflows/ci-ml.yml`, toàn bộ `apps/web/`, toàn bộ tài liệu Blueprint `docs/01..09`, và file `.env` cục bộ đều giữ nguyên **100%** (`git diff` rỗng). Không triển khai Auth, RBAC nghiệp vụ hay tính năng M2/M3.

---

## 2. Danh Sách Đầy Đủ 21 Bảng (Khớp 100% Blueprint `v2.0.1`)

| Nhóm | # | Tên bảng PostgreSQL | Prisma Model | Primary Key |
| :--- | :-: | :--- | :--- | :--- |
| **1. Identity & Preferences (3)** | 1 | `users` | `User` | `id UUID DEFAULT gen_random_uuid()` |
| | 2 | `refresh_tokens` | `RefreshToken` | `id UUID DEFAULT gen_random_uuid()` |
| | 3 | `user_preferred_genres` | `UserPreferredGenre` | `(user_id, genre_id)` |
| **2. Movie Catalog (5)** | 4 | `movies` | `Movie` | `id UUID DEFAULT gen_random_uuid()` |
| | 5 | `genres` | `Genre` | `id UUID DEFAULT gen_random_uuid()` |
| | 6 | `movie_genres` | `MovieGenre` | `(movie_id, genre_id)` |
| | 7 | `people` | `Person` | `id UUID DEFAULT gen_random_uuid()` |
| | 8 | `movie_credits` | `MovieCredit` | `(movie_id, person_id, credit_type)` |
| **3. First-Party User Behavior (3)** | 9 | `ratings` | `Rating` | `id UUID DEFAULT gen_random_uuid()` |
| | 10 | `favorites` | `Favorite` | `(user_id, movie_id)` |
| | 11 | `watch_history` | `WatchHistory` | `id UUID DEFAULT gen_random_uuid()` |
| **4. Data Pipeline & MovieLens (5)** | 12 | `data_sources` | `DataSource` | `id UUID DEFAULT gen_random_uuid()` |
| | 13 | `sync_jobs` | `SyncJob` | `id UUID DEFAULT gen_random_uuid()` |
| | 14 | `raw_source_snapshots` | `RawSourceSnapshot` | `id BIGINT GENERATED ALWAYS AS IDENTITY` |
| | 15 | `import_batches` | `ImportBatch` | `id UUID DEFAULT gen_random_uuid()` |
| | 16 | `external_ratings` | `ExternalRating` | `id BIGINT GENERATED ALWAYS AS IDENTITY` |
| **5. Research Lab & Models (5)** | 17 | `experiment_datasets` | `ExperimentDataset` | `id UUID DEFAULT gen_random_uuid()` |
| | 18 | `experiments` | `Experiment` | `id UUID DEFAULT gen_random_uuid()` |
| | 19 | `experiment_metrics` | `ExperimentMetric` | `id BIGINT GENERATED ALWAYS AS IDENTITY` |
| | 20 | `model_versions` | `ModelVersion` | `id UUID DEFAULT gen_random_uuid()` |
| | 21 | `recommendation_logs` | `RecommendationLog` | `id UUID DEFAULT gen_random_uuid()` |

---

## 3. Migration, Seed & Quyết Định Kỹ Thuật (`R-03` & `bcrypt`)

### 3.1 Migration & Clean/Shadow DB Safety
- Migration `20261219052435_init_moviemind_schema/migration.sql` bắt đầu bằng `CREATE EXTENSION IF NOT EXISTS pg_trgm;` và `CREATE EXTENSION IF NOT EXISTS pgcrypto;` để chạy thành công cả trên **database hoàn toàn trống** lẫn **shadow database** của `prisma migrate dev`.
- Đã xác minh chạy sạch trên cả DB chính `moviemind` lẫn DB trống mới tạo `moviemind_clean_verify` (chưa bật extension trước), tạo đủ **21 bảng**, sau đó xóa gọn DB tạm `moviemind_clean_verify` mà không ảnh hưởng dữ liệu hay volume Docker hiện tại.
- Tinh chỉnh 3 cột mảng (`movies.keywords`, `genres.aliases`, `recommendation_logs.clicked_movie_ids`) thành `NOT NULL DEFAULT ARRAY[]::...` và 3 PK `BIGINT` (`raw_source_snapshots`, `external_ratings`, `experiment_metrics`) thành `BIGINT GENERATED ALWAYS AS IDENTITY` đúng chuẩn `docs/04-DATABASE-DESIGN.md`.

### 3.2 Quyết định `R-03` (`experiment_datasets.import_batch_id` & `COMBINED`)
- Đối chiếu trực tiếp với **Blueprint `v2.0.1` đã duyệt** ([docs/04-DATABASE-DESIGN.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/04-DATABASE-DESIGN.md#L346), [docs/01-SRS.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/01-SRS.md#L105), [docs/05-API-SPECIFICATION.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/05-API-SPECIFICATION.md#L114)):
  - Blueprint `v2.0.1` **cố ý loại bỏ `COMBINED`** khỏi `experiment_datasets.source_scope` (`CHECK (source_scope IN ('MOVIELENS_ONLY', 'MOVIEMIND_ONLY'))`) vì không có ánh xạ hợp lệ giữa user MovieLens và user MovieMind.
  - Theo nguyên tắc ưu tiên `04-DATABASE-DESIGN.md` đã duyệt và không tự sửa Blueprint `v2.0.1`, schema giữ nguyên `chk_experiment_datasets_source_scope` (`MOVIELENS_ONLY`, `MOVIEMIND_ONLY`), bổ sung `chk_experiment_datasets_scope_import_batch` (`MOVIELENS_ONLY => import_batch_id IS NOT NULL`; `MOVIEMIND_ONLY => import_batch_id IS NULL`), và giữ `ON DELETE RESTRICT` trên FK `import_batch_id`.
  - Trong `apps/api/test/db-constraints.spec.ts`, đã kiểm thử **đầy đủ cả 3 phạm vi**: `MOVIELENS_ONLY` (có batch -> PASS; `NULL` -> bị chặn `23514`), `MOVIEMIND_ONLY` (`NULL` -> PASS; có batch -> bị chặn `23514`), **`COMBINED`** (cả `NULL` lẫn có batch -> **bị PostgreSQL chặn `23514`** theo đúng thiết kế `v2.0.1`), và `DELETE FROM import_batches` khi đã bị `experiment_datasets` tham chiếu -> bị chặn `23503` (`ON DELETE RESTRICT`). *(Nếu một phiên bản hậu-MVP tương lai mở lại `COMBINED`, ràng buộc bắt buộc cập nhật thành `source_scope IN ('MOVIELENS_ONLY', 'COMBINED') => import_batch_id IS NOT NULL`.)*

### 3.3 Seed Idempotent & Kiểm Chứng `bcrypt.compare()`
- [apps/api/prisma/seed.ts](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/apps/api/prisma/seed.ts) nạp idempotent:
  - **19 canonical TMDb genres** kèm MovieLens aliases (`Sci-Fi` -> `Science Fiction`, `Children` -> `Family`, `Musical` -> `Music`, `Film-Noir` -> `Crime`).
  - **2 data sources** (`TMDB_V3`, `MOVIELENS`) với đầy đủ license & attribution text.
  - **2 tài khoản dev** (`admin@moviemind.local` role `ADMIN`, `researcher@moviemind.local` role `RESEARCHER`) — **bỏ qua hoàn toàn khi `NODE_ENV === 'production'`**.
- Đã sử dụng trực tiếp **`bcrypt@6.0.0`** (đã được duyệt trong `docs/08-TOOLING-PLAN.md`, cài đặt thành công bằng prebuilt N-API binary) với cost `12` để hash mật khẩu dev trong `seed.ts` **và** kiểm thử thực tế `bcrypt.compare()` trên cả 2 tài khoản seeded lẫn mẫu hash sinh bởi PostgreSQL `pgcrypto` (`crypt(..., gen_salt('bf', 12))`) trong `db-constraints.spec.ts` -> **PASS 100%**.

---

## 4. Inventory Thực Tế Các Constraint & Index Trên PostgreSQL 16

Đã truy vấn trực tiếp từ `pg_extension`, `pg_tables`, `pg_constraint` và `pg_indexes` trên `moviemind`:

- **Extensions (2):** `pg_trgm 1.6`, `pgcrypto 1.3`.
- **Special Indexes & Constraints (9):**
  1. `idx_movies_title_trgm` — `GIN (title gin_trgm_ops)`
  2. `idx_people_name_trgm` — `GIN (name gin_trgm_ops)`
  3. `idx_movies_fts` — `GIN (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(overview,'')))`
  4. `idx_refresh_tokens_user_active` — Partial B-Tree `WHERE revoked_at IS NULL`
  5. `idx_movies_active` — Partial B-Tree `WHERE deleted_at IS NULL`
  6. `uq_sync_jobs_running_per_source` — **Partial Unique** `(data_source_id) WHERE status = 'RUNNING'`
  7. `uq_import_batches_single_primary_stats` — **Partial Unique** `((1)) WHERE is_primary_stats_source = TRUE`
  8. `uq_model_versions_single_active` — **Partial Unique** `((1)) WHERE status = 'ACTIVE'`
  9. `uq_experiment_metrics_key` — **PostgreSQL 15+ `UNIQUE NULLS NOT DISTINCT`** `(experiment_id, eval_split, metric_name, k_value, slice_name)`
- **CHECK Constraints (29 constraints trên 14 bảng):**
  `chk_users_role`, `chk_movies_release_year`, `chk_movies_runtime_minutes`, `chk_movies_tmdb_vote_average`, `chk_movies_moviemind_avg_rating`, `chk_movie_credits_credit_type`, `chk_movie_credits_cast_order`, `chk_ratings_score`, `chk_watch_history_progress`, `chk_data_sources_source_type`, `chk_sync_jobs_job_type`, `chk_sync_jobs_status`, `chk_import_batches_purpose`, `chk_import_batches_status`, `chk_import_batches_scale`, `chk_import_batches_primary_completed`, `chk_external_ratings_raw_score`, `chk_experiment_datasets_source_scope`, `chk_experiment_datasets_split_strategy`, `chk_experiment_datasets_status`, `chk_experiment_datasets_scope_import_batch`, `chk_experiments_research_question`, `chk_experiments_algorithm_family`, `chk_experiments_status`, `chk_experiment_metrics_eval_split`, `chk_experiment_metrics_slice_name`, `chk_model_versions_algorithm_family`, `chk_model_versions_status`, `chk_recommendation_logs_request_type`.

---

## 5. Kết Quả 13 Kiểm Thử Bắt Buộc & Exit Code Thực Tế

| # | Kiểm thử bắt buộc | Lệnh đã chạy thực tế | Exit Code | Kết quả quan sát |
| :-: | :--- | :--- | :-: | :--- |
| 1 | **Prisma format & validate** | `pnpm --filter @moviemind/api run prisma:format` & `prisma:validate` | `0` / `0` | Formatted in `48ms`; `The schema at prisma\schema.prisma is valid` |
| 2 | **Prisma generate** | `pnpm --filter @moviemind/api run prisma:generate` | `0` | `Generated Prisma Client (v6.19.3) in 131ms` |
| 3 | **Migration trên DB sạch** | `prisma:migrate:deploy` trên `moviemind` (trống) **và** DB trống tạm `moviemind_clean_verify` (chưa bật extension trước) | `0` / `0` | `20261219052435_init_moviemind_schema` áp dụng sạch; `tables_count = 21`; DB tạm đã `DROP DATABASE` sạch |
| 4 | **Seed lần 1 & lần 2** | `pnpm --filter @moviemind/api run prisma:seed` (2 lần liên tiếp trên cả `moviemind` & `moviemind_clean_verify`) | `0` / `0` | `genres=19, dataSources=2, devUsers=2, prodSkipped=false` bất biến sau cả 2 lần chạy |
| 5 | **Jest backend** | `pnpm --filter @moviemind/api test` & `test:e2e` | `0` / `0` | `health.spec.ts` (`5/5`), `db-constraints.spec.ts` (`10/10`), `health.e2e-spec.ts` (`3/3`) -> tổng **18/18 PASS** |
| 6 | **DB constraint tests (PG thật)** | `pnpm --filter @moviemind/api run test:db` | `0` | **10/10 PASS** trên PostgreSQL 16 thật (không mock): `4.3`/`0.0`/`5.5` bị chặn `23514`, 2 `ACTIVE` model `23505`, 2 `RUNNING` sync `23505`, 2 primary batch `23505`, `IMPORTING`/`FAILED` primary `23514`, R-03 (`MOVIELENS_ONLY`/`MOVIEMIND_ONLY`/`COMBINED` + `ON DELETE RESTRICT`), `experiment_metrics` `k_value=NULL` `23505`, `CASCADE`/`SET NULL`, `bcrypt.compare()` + `pgcrypto` |
| 7 | **pnpm lint** | `pnpm lint` (`@moviemind/api` + `@moviemind/web`, gồm `prisma/seed.ts`) | `0` | 0 errors, 0 warnings |
| 8 | **pnpm typecheck** | `pnpm --filter @moviemind/api typecheck` (`tsc --noEmit`) | `0` | 0 TypeScript errors (`strict: true`, `noUncheckedIndexedAccess: true`) |
| 9 | **pnpm test** | `pnpm test` (`@moviemind/api` Jest + `@moviemind/web` Vitest) | `0` | Jest `15/15 passed` + Vitest `2/2 passed` |
| 10 | **pnpm build** | `pnpm build` (`nest build` + `vue-tsc --noEmit && vite build`) | `0` | `apps/api` build sạch + `apps/web` `227 modules` (`1.29s`) |
| 11 | **FastAPI Ruff & Pytest** | `ruff check app tests` & `pytest -v tests` | `0` / `0` | Ruff: `All checks passed!`; Pytest: **7/7 passed** (gồm live `SELECT 1` + `table_count == 21` trên PostgreSQL 16) |
| 12 | **Live Health & Swagger probes** | Khởi chạy `node apps/api/dist/main.js` + `uvicorn app.main:app` và probe HTTP thực tế | `0` | NestJS: `GET /api/v1/health` `200` (`database:"up"`, `services.postgres:"up"`, `X-Request-Id` có mặt, 0 warning khởi động), `/api/docs` `200`, `/api/docs-json` `200` (`["/api/v1/health"]`); FastAPI: `GET /internal/v1/health` `200` (`database.status:"up"`, `latencyMs: 3.11`) |
| 13 | **Git diff, YAML, Compose & Secret audit** | `git diff --check`, `docker compose config -q`, `pyyaml` 3 CI + Compose, script quét secret `.env` | `0` | `DIFF_CHECK_EXIT=0`, `COMPOSE_CONFIG_EXIT=0`, `YAML_ALL_OK`, `.env` ignored (`.gitignore:2:.env`), `LEAK_HITS: []` |

---

## 6. Bằng Chứng PostgreSQL 16 Sau Kiểm Thử

- **Trạng thái container:** `moviemind-postgres` (`postgres:16-alpine`) đang `Up (healthy)` trên `0.0.0.0:5433->5432/tcp`; không chạy `docker compose down -v`, không xóa volume hay dữ liệu hiện có.
- **Trạng thái dữ liệu sau khi chạy toàn bộ test suite (đã cleanup sạch 100% bản ghi test):**
  ```text
   genres | data_sources | users | movies | sync_jobs | import_batches | datasets | models
  --------+--------------+-------+--------+-----------+----------------+----------+--------
       19 |            2 |     2 |      0 |         0 |              0 |        0 |      0
  ```
- **Live HTTP Responses đã xác minh:**
  - NestJS `GET /api/v1/health` (`200 OK`, `X-Request-Id` khớp `meta.requestId`):
    `{"success":true,"data":{"status":"ok","service":"moviemind-api","version":"0.1.0","environment":"development","uptimeSeconds":0,"database":"up","services":{"postgres":"up","mlEngine":"not_wired_in_m1"},"activeModelTag":null},"meta":{"requestId":"...","timestamp":"..."}}`
  - FastAPI `GET /internal/v1/health` (`200 OK`):
    `{"status":"ok","service":"moviemind-ml-engine","version":"0.1.0","environment":"development","activeModelTag":null,"database":{"status":"up","latencyMs":3.11},"libraries":{"fastapi":"0.168.3","sqlalchemy":"2.1.10","psycopg":"3.3.10","pandas":"2.3.3","numpy":"1.26.4","scikit_learn":"1.10.0","scikit_surprise":"not_installed"}}`

---

## 7. Các Vấn Đề Chưa Giải Quyết / Lưu Ý Minh Bạch

1. **Chưa chạy GitHub Actions thực tế trên remote cho `ci-backend.yml` mới:** Do ràng buộc không commit/push trong bước này, cấu hình `ci-backend.yml` đã được kiểm tra cú pháp YAML và chạy tương đương từng bước ở local, nhưng **kết quả CI xanh thực tế trên GitHub Actions** cần xác nhận sau khi review, commit và mở PR.
2. **Host Node.js `v26.15.0` non-LTS (`UNRES-01`):** Toàn bộ Prisma `6.19.3`, `bcrypt@6.0.0`, NestJS 11, Jest và Vite đều build/test pass trên host hiện tại, tuy nhiên host vẫn đang cài Node `v26.15.0` thay vì Node 22 LTS (`.nvmrc` & CI đang cố định `22`). Cần xác nhận tiếp trên GitHub Actions Node 22 khi mở PR.
3. **Các mục backlog theo lộ trình không thuộc M1 giữ nguyên trạng thái:** `UNRES-02` (`scikit-surprise` Linux Docker build -> M4), `R-01` (xung đột TMDb/IMDb -> trước M2), `R-02` (luật chọn `filtered ml-25m` -> trước M4), `UNRES-04` (file `.docx` ngoài phạm vi chờ duyệt xóa), `UNRES-05` (xác nhận GVHD nếu mở rộng hậu-MVP).

---

## 8. Git Status & Diff Summary

- **Diff tracked files (`git --no-pager diff --stat`):** `20 files changed, 1071 insertions(+), 63 deletions(-)`, `git --no-pager diff --check` thoát mã `0`.
- **Untracked files:** `14` file mới của M1 (gồm báo cáo này) + `docs/PROMPT-M1.01-IMPLEMENTATION-PLAN.md` từ bước M1.01.
- **Xác nhận không commit, không push:** Chưa chạy `git add`, `git commit` hay `git push`; dừng hoàn toàn tại đây chờ review độc lập.
