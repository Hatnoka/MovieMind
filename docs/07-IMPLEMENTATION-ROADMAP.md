# MovieMind — Milestone-Driven Implementation Roadmap (`M0` – `M6`)

**Document ID:** `MM-ROAD-001`
**Version:** 2.0.1 *(Implementation Readiness Patch — 7 Cohesive Milestone Phases `M0`–`M6`, Security-First CLI/API Gate & CLI-First ML — PROMPT 01.12)*
**Date:** 2026-12-19
**Academic Deadline:** `31/03/2027` (~14 Weeks Remaining, EPU Student Scientific Research)
**Team Composition:** 6 Students — 4 Software Engineering (`D18CNPM1`: Backend, Frontend, Infra) + 2 Data Science (`D20KHDL`: Data Pipeline, ML, Evaluation)

---

## 1. Milestone Overview & Pre-Coding Gate

### Phase 00 — Blueprint Readiness Gate *(Current Status: `READY FOR PHASE 01 — PROJECT SETUP` upon Team Lead Approval)*
- **Status:** Blueprint `v2.0.1` has resolved all P1/P2 technical blockers (`PROMPT-01.12-IMPLEMENTATION-REPORT.md`). **ZERO application code, migrations, dependencies, or Docker services have been created.**
- **Entry Condition to Phase 01 (`M0`):** Team lead authorizes start of Phase 01 (and confirms `UNRES-04` stray `.docx` cleanup; `filtered ml-25m` primary benchmark & zero dense embeddings in MVP are locked as defaults pending any optional advisor addendum under `UNRES-05`).

### 1.1 Streamlined 7-Phase / 7-Milestone Delivery Plan (`~20/12/2026 – 31/03/2027`, incl. Tết `06–12/02/2027`)

| Milestone | Phase | Target Window | Core Working Outcome | Key Security & Engineering Guardrail |
| :---: | :--- | :---: | :--- | :--- |
| **`M0`** | **Phase 01 — Project Setup & Local Dev Env** | Week 1 | Clean monorepo, Docker PG 16, Node 22 LTS, Python 3.11/3.12 Docker shell, 3 green CI skeletons | Zero secrets in Git; pinned LTS Node & `numpy<2.0` Linux Python |
| **`M1`** | **Phase 02 — Database & Backend Foundation** | Week 1–2 | 21-table Prisma schema migrated + seeded, NestJS `/health` & Swagger, Python SQLAlchemy Core DB check | Prisma sole DDL owner; negative SQL constraint tests green |
| **`M2`** | **Phase 03 — Movie Data Pipeline (CLI) & Read-Only Web Catalog** | Weeks 2–3 | 7-step CLI ETL (`ml-latest-small` dev / `filtered ml-25m` benchmark + TMDb), Read-Only Catalog API & Vue 3 Web Catalog running on **REAL movies** | **ZERO unprotected Admin/Sync HTTP mutations** (CLI only until Auth is live!) |
| **`M3`** | **Phase 04 — Auth, RBAC, Guarded Admin/Sync APIs & User Interaction** | Weeks 4–5 | JWT + HttpOnly cookie + 3-role RBAC, Ratings (`0.5–5.0`), Favorites, Watch History, Onboarding Genres + **RBAC-guarded Admin/Sync APIs** -> **Working Secure Web MVP!** | Every Admin/Sync mutation guarded from commit #1 (`401`/`403` E2E verified) |
| **`M4`** | **Phase 05 — CBF & CF (`KNN`, `SVD`) Offline Baselines via CLI** | Weeks 6–7 *(incl. Tết buffer)* | Frozen Parquet snapshots, exact 10-point Anti-Leakage Evaluator, CBF + CF-KNN + CF-SVD baseline metrics recorded in PostgreSQL via Python CLI | Zero blocker on Web Research Lab UI; strict Train-only fit & untouched `Test` |
| **`M5`** | **Phase 06 — Hybrid Recommendation & End-to-End Web Integration** | Weeks 8–10 | Baseline Weighted + Cold-Start Switching Hybrid ($\alpha$ tuned on `Validation`), live `/recommendations/{personalized,similar}`, 3s DB fallback, in-memory cache, `ADMIN` model promotion -> **Full Hybrid AI MVP Live!** | Never tune $\alpha$ on `Test`; `fallbackUsed: true` verified on ML outage |
| **`M6`** | **Phase 07 — Lean Research Lab UI, Final Experiments, Deployment & Acceptance** | Weeks 11–14 *(to `31/03`)* | Lean Web Research Lab UI (view/create snapshots, statuses, compare charts, CSV/JSON export), official `filtered ml-25m` RQ1–RQ4 runs, full QA, Prod Docker Compose + Nginx, simple backup/restore drill & EPU acceptance | `/internal/v1` blocked externally; clean-slate restore drill + offline SVG poster UAT green |

---

## 2. Detailed Specifications of the 7 Milestone Phases (`Phase 01 [M0]` – `Phase 07 [M6]`)

---

### Phase 01 (`M0`): Project Setup và Local Development Environment
- **Mục tiêu:** Dựng môi trường phát triển cục bộ chạy đồng nhất cho cả 6 sinh viên (Git, monorepo, Docker PostgreSQL 16, Node 22 LTS, Python 3.11/3.12 Docker shell, `.env.example`, CI shells).
- **Các chức năng cụ thể:**
  1. Xử lý file thừa ở workspace root theo xác nhận `UNRES-04`; khởi tạo Git (`main`/`develop`), `.gitignore`, `.editorconfig`, `.nvmrc` (`22`), `pnpm-workspace.yaml`, `.env.example`, `README.md`.
  2. Tạo `docker-compose.yml` cho `postgres:16-alpine` (bật `pg_trgm`, `pgcrypto`) kèm healthcheck và persistent volume.
  3. Tạo app shell tối thiểu cho `apps/api` (NestJS), `apps/web` (Vue 3 + Vite), `services/ml-engine` (FastAPI + Linux `Dockerfile` sẵn `build-essential`) và 3 GitHub Actions workflows.
- **File / module cần tạo:** `.gitignore`, `.nvmrc`, `.env.example`, `pnpm-workspace.yaml`, `docker-compose.yml`, `apps/api/package.json`, `apps/web/package.json`, `services/ml-engine/{pyproject.toml,Dockerfile,app/main.py}`, `.github/workflows/ci-{backend,frontend,ml}.yml`, `storage/{imports,datasets,models}/.gitkeep`.
- **Dependencies:** Phê duyệt Blueprint `v2.0.1` (`Phase 00`); cài sẵn Git, Docker Desktop, Node 22 LTS, pnpm, Python 3.11/3.12.
- **Tiêu chí nghiệm thu (`M0`):** Clone mới dựng xong PostgreSQL 16 (`pg_trgm`, `pgcrypto`) + 3 app shells trong `< 5 phút`; 3 CI workflows chạy xanh; không commit secret/file rác.
- **Lệnh build / test cần chạy:**
  ```powershell
  docker compose up -d postgres
  docker compose exec postgres pg_isready -U moviemind
  pnpm --filter api exec tsc --noEmit
  pnpm --filter web exec vue-tsc --noEmit
  docker compose run --rm ml-engine ruff check app tests
  docker compose run --rm ml-engine pytest
  ```
- **Điều kiện được chuyển phase:** PR Phase 01 merge vào `develop` với 3 CI xanh và bằng chứng Docker PostgreSQL healthy trên Node 22 LTS.

---

### Phase 02 (`M1`): Database và Backend Foundation
- **Mục tiêu:** Hoàn thiện schema PostgreSQL **21 bảng** bằng Prisma (sole DDL owner), migration/seed sạch và khung lõi NestJS sẵn sàng cho toàn bộ các module nghiệp vụ.
- **Các chức năng cụ thể:**
  1. Định nghĩa đầy đủ **21 bảng** trong `apps/api/prisma/schema.prisma` theo `docs/04-DATABASE-DESIGN.md` (`v2.0.1`), bao gồm `movies.movielens_stats_batch_id`, `import_batches.{batch_purpose, is_primary_stats_source}`, GIN trigram/FTS indexes, `CHECK` constraints (`ratings.score`, `users.role`, `import_batches` primary-must-be-completed) và 3 partial unique indexes (`uq_sync_jobs_running_per_source`, `uq_model_versions_single_active`, `uq_import_batches_single_primary_stats`).
  2. Viết `prisma/seed.ts` nạp danh mục canonical TMDb `genres` (kèm `aliases`), 2 nguồn `data_sources` (`TMDB_V3`, `MOVIELENS`) và tài khoản dev `ADMIN` / `RESEARCHER`.
  3. Xây dựng lõi NestJS: `ConfigModule` fail-fast env validation, `PrismaService`, global `ValidationPipe`, `HttpExceptionFilter`, standard response envelope, `X-Request-Id`, `Helmet`, Swagger `/api/docs`, và `GET /api/v1/health`.
  4. Cấu hình kết nối SQLAlchemy Core (`services/ml-engine/app/db/session.py`) đọc/ghi PostgreSQL đã migrate (không Alembic, không DDL).
- **File / module cần tạo:** `apps/api/prisma/{schema.prisma,migrations/*,seed.ts}`, `apps/api/src/config/env.validation.ts`, `apps/api/src/common/{prisma,filters,interceptors}/*`, `apps/api/src/modules/health-analytics/health.controller.ts`, `services/ml-engine/app/db/session.py`, `apps/api/test/db-constraints.spec.ts`.
- **Dependencies:** Phase 01 (`M0`).
- **Tiêu chí nghiệm thu (`M1`):** `prisma migrate reset --force` + `prisma db seed` chạy sạch; negative SQL tests chứng minh DB chặn `ratings.score = 4.3`, chặn 2 `ACTIVE` model, chặn 2 `RUNNING` sync job cùng nguồn, chặn 2 `is_primary_stats_source = TRUE` batch và chặn `IMPORTING` batch làm primary stats; `GET /api/v1/health` trả `200 OK`; Swagger mở tại `/api/docs`.
- **Lệnh build / test cần chạy:**
  ```powershell
  pnpm --filter api exec prisma migrate deploy
  pnpm --filter api exec prisma db seed
  pnpm --filter api build
  pnpm --filter api test
  ```
- **Điều kiện được chuyển phase:** 21 bảng migrated + seeded + negative SQL tests và NestJS health/foundation tests xanh trên CI.

---

### Phase 03 (`M2`): Movie Data Pipeline (CLI) và Read-Only Web Catalog *(Trả lời RQ1)*
- **Mục tiêu:** Đưa dữ liệu thật (TMDb + MovieLens) vào PostgreSQL bằng Python CLI an toàn và chạy được ứng dụng Web duyệt/tìm kiếm/xem chi tiết phim thật — **tuyệt đối không mở Admin/Sync HTTP mutation trước khi có Auth/RBAC**.
- **Các chức năng cụ thể:**
  1. **Python CLI ETL (`services/ml-engine` — 7 bước chuẩn `v2.0.1`):** Xây dựng `app/cli.py` (`import-movielens`, `sync-tmdb`) thực thi đúng thứ tự: (1) Fetch -> (2) Inline Retry `tenacity` (`429 Retry-After`, `5xx`; fail-fast `401`/`403`) -> (3) Validate (Pydantic v2 + phát hiện xung đột `links.csv` không ghi đè + giữ nguyên phim không có `tmdbId`) -> (4) Normalize -> (5) Upsert PostgreSQL (`raw_source_snapshots`, catalog, chunked `external_ratings` `ON CONFLICT DO NOTHING`, tái sử dụng đúng `import_batches.id` khi resume batch `FAILED`/`IMPORTING`, cập nhật `movies.movielens_*` **chỉ từ 1 primary stats batch duy nhất**) -> (6) Ghi counters/status vào `sync_jobs` -> (7) Chỉ đẩy watermark khi đạt điều kiện thành công. Thêm startup hook dọn `RUNNING` & orphan `IMPORTING` -> `FAILED`.
  2. **Backend Read-Only Public Catalog (`CatalogModule`):** Chỉ mở các route đọc công khai: `GET /api/v1/movies` (FTS + trigram search + faceted filters), `GET /api/v1/movies/:id` (kèm `movielensStatsBatchId`, điểm TMDb/MovieLens/MovieMind tách bạch, TMDb attribution), `GET /api/v1/genres`, `GET /api/v1/people`, `GET /api/v1/people/:id`. **KHÔNG mở `POST/PATCH/DELETE` Admin hay `POST /sync/jobs` trong phase này!**
  3. **Frontend Foundation & Catalog UI (`apps/web`):** Cấu hình Vue 3 + Vite + Tailwind + PrimeVue + Pinia + Vue Router + Axios (`X-Requested-With`), Layout + Footer có TMDb attribution + `PosterFallback.vue` (SVG cục bộ khi offline), trang Danh mục/Tìm kiếm phim và trang Chi tiết phim chạy dữ liệu thật.
  4. **Nạp dữ liệu thật lần đầu qua CLI:** Import `ml-latest-small` (`DEV_FIXTURE`, primary stats dev) + enrich bằng TMDb API + discover phim mới `now_playing` (0 rating cho Cold-Start).
- **File / module cần tạo:** `services/ml-engine/app/cli.py`, `services/ml-engine/app/acquisition/{tmdb_collector,movielens_importer}.py`, `services/ml-engine/app/pipeline/{validator,normalizer,upserter}.py`, `services/ml-engine/tests/test_pipeline.py`, `apps/api/src/modules/catalog/{movies,genres,people}.controller.ts` *(GET only)*, `apps/web/src/{services/api.ts,router/index.ts,layouts/MainLayout.vue,components/PosterFallback.vue}`, `apps/web/src/features/user/{CatalogView,MovieDetailView}.vue`.
- **Dependencies:** Phase 02 (`M1`), `TMDB_API_KEY` trong `.env`, `ml-latest-small.zip` trong `storage/imports/movielens/`.
- **Tiêu chí nghiệm thu (`M2`):** Web Catalog hiển thị & tìm kiếm mượt trên hàng nghìn phim TMDb + MovieLens thật (`p95 <= 350ms`); 5 bộ Pytest pipeline (idempotent `COMPLETED`, resume `FAILED`/`IMPORTING` 0 trùng rating, single primary stats isolation, duplicate CSV & `links.csv` conflict quarantine, inline `429`/`401` retry) xanh 100%; xác minh 0 mutation endpoint Admin/Sync công khai.
- **Lệnh build / test cần chạy:**
  ```powershell
  docker compose run --rm ml-engine pytest tests/test_pipeline.py
  pnpm --filter api test
  pnpm --filter web exec vue-tsc --noEmit
  pnpm --filter web build
  pnpm --filter web test
  ```
- **Điều kiện được chuyển phase:** Web Catalog chạy mượt với dữ liệu thật, toàn bộ Pytest pipeline + Jest catalog read + Vitest frontend pass 100%.

---

### Phase 04 (`M3`): Authentication, RBAC, Guarded Admin/Sync APIs & User Interaction *(Mốc Secure Web MVP!)*
- **Mục tiêu:** Xây dựng Auth + 3-role RBAC hoàn chỉnh, mở các API quản trị/đồng bộ **được bảo vệ ngay từ commit đầu tiên**, và hoàn thiện đầy đủ tương tác người dùng thật (Rating, Favorite, Watch History, Onboarding Genres).
- **Các chức năng cụ thể:**
  1. **Auth & 3-Role RBAC (`AuthModule`, `UsersModule`):** Register, Login (`bcrypt >= 12`), JWT 15m + `HttpOnly; SameSite=Lax` refresh cookie rotation trong `refresh_tokens`, logout revoke DB, kiểm tra CSRF (`Origin` + `X-Requested-With`), `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles('USER' | 'RESEARCHER' | 'ADMIN')`; Profile, đổi mật khẩu, `PUT /users/me/preferences` (`user_preferred_genres`), `GET/PATCH /admin/users` (chặn hạ quyền `ADMIN` cuối cùng).
  2. **Mở API Admin Catalog & Sync Đã Bảo Vệ (`CatalogModule`, `SyncModule`):** Triển khai `POST/PATCH/DELETE /movies`, `/genres`, `GET/PATCH /data-sources`, `POST/GET /sync/jobs`, `GET /sync/import-batches` + internal FastAPI `POST /internal/v1/pipeline/sync` — **100% gắn `@UseGuards(JwtAuthGuard, RolesGuard)` ngay từ đầu**.
  3. **First-Party Interactions (`InteractionsModule`):** `PUT/DELETE /ratings` (`0.5–5.0` bước `0.5`, cập nhật nguyên tử `movies.moviemind_avg_rating`/`moviemind_rating_count`), `GET/POST/DELETE /favorites`, `GET/POST/DELETE /history`.
  4. **Frontend UI:** Axios single-flight `401` refresh interceptor, Login/Register, Onboarding Genre Picker (`>= 3` thể loại), widget chấm sao & review, Favorites, Watch History, Profile, và trang Admin Users/Catalog/Sync Monitor.
- **File / module cần tạo:** `apps/api/src/modules/{auth,users,interactions,sync}/*`, `apps/api/test/{auth,rbac,interactions}.e2e-spec.ts`, `services/ml-engine/app/api/pipeline_router.py`, `apps/web/src/stores/auth.store.ts`, `apps/web/src/features/auth/*`, `apps/web/src/features/user/{ProfileView,FavoritesView,HistoryView}.vue`, `apps/web/src/features/admin/*`.
- **Dependencies:** Phase 03 (`M2`).
- **Tiêu chí nghiệm thu (`M3`):** User thật đăng ký -> chọn 3 thể loại -> tìm phim thật -> chấm 4.5 sao -> favorite -> mark watched thành công end-to-end; `GUEST`/`USER` gọi mọi Admin/Sync route bị từ chối `401`/`403`; token cũ sau rotation trả `401`; `moviemind_avg_rating` chính xác khi thêm/sửa/xóa đồng thời.
- **Lệnh build / test cần chạy:**
  ```powershell
  pnpm --filter api test
  pnpm --filter api test:e2e
  pnpm --filter web test
  ```
- **Điều kiện được chuyển phase:** Toàn bộ Auth, negative RBAC (`401`/`403`), Interactions và Admin/Sync E2E tests xanh 100%.

---

### Phase 05 (`M4`): CBF & CF (`KNN`, `SVD`) Offline Baselines via Python CLI *(Trả lời RQ2 & cơ sở RQ3)*
- **Mục tiêu:** Đóng băng dataset snapshot chuẩn chống data leakage và chạy ra **số liệu thực nghiệm đầu tiên** cho cả CBF, CF-KNN và CF-SVD qua Python CLI — không bị chặn bởi giao diện Web Research Lab.
- **Các chức năng cụ thể:**
  1. **Frozen Snapshot Exporter (`training/dataset_snapshot.py` + `cli.py create-snapshot`):** Pin đúng 1 `import_batch_id` (`ml-latest-small` cho dev/CI tests; `filtered ml-25m` cho benchmark chính thức), xuất `storage/datasets/<id>/{train,val,test,movies_metadata}.parquet` + `manifest.json` (SHA-256, `random_seed`, `metadataDisclosureNote`) hỗ trợ `TEMPORAL_70_15_15` (chính), `PER_USER_TEMPORAL_70_15_15`, `KFOLD_5_WITH_TEST`. Assert **interaction-level zero-overlap** (cùng `(user_id, movie_id)` không ở 2 split).
  2. **10-Point Anti-Leakage Evaluator (`evaluation/metrics.py`):** Cài đúng hợp đồng `01-SRS.md` `FR-14.1`: `RMSE`, `MAE`, `Precision@K`, `Recall@K`, `NDCG@K` (`K=5,10,20`, $\theta_{\text{rel}}=4.0$), `Coverage`, `Diversity`; candidate set tách bạch **`Validation` ($C_{\text{catalog}} \setminus I_u^{\text{train}}$)** vs. **`Test` ($C_{\text{catalog}} \setminus (I_u^{\text{train}} \cup I_u^{\text{val}})$)**; lát cắt `ALL`, `WARM_ITEMS`, `COLD_START_ITEMS`, `COLD_START_USERS` tính bằng $n_u^{\text{train}}, n_i^{\text{train}}$ ($\tau_u=\tau_i=5$).
  3. **CBF Baseline (`recommenders/cbf/cbf_model.py`):** `Train`-fitted `TfidfVectorizer` (cấm `tmdb_popularity`/`vote_*`) + multi-hot canonical genres -> unit $L_2$ item vectors; user profile trọng số có dấu mean-centered ($\beta_{\text{neg}}=0.5$); điểm $\hat{S}_{\text{CBF}} = (\mathbf{p}_u^\top \mathbf{v}_i + 1)/2$; Top-N Similar Movies cho cả phim 0 rating.
  4. **CF Baselines (`recommenders/cf/{knn,svd}.py`):** Build `scikit-surprise` + `numpy<2.0` trong Linux Docker; cài `KNNWithMeans`/`KNNBaseline` và `SVD` (`random_state` cố định), xử lý an toàn unknown user/item; ghi kết quả vào `experiments`, `experiment_metrics`, `model_versions` + xuất CSV/JSON qua CLI (`cli.py run-experiment`, `cli.py export-results`).
- **File / module cần tạo:** `services/ml-engine/app/training/{dataset_snapshot,artifact_store,trainer}.py`, `services/ml-engine/app/evaluation/metrics.py`, `services/ml-engine/app/recommenders/cbf/cbf_model.py`, `services/ml-engine/app/recommenders/cf/{knn,svd}.py`, `services/ml-engine/tests/{test_snapshot,test_metrics,test_cbf,test_cf}.py`.
- **Dependencies:** Phase 03 (`M2` dữ liệu đã nạp).
- **Tiêu chí nghiệm thu (`M4`):** `docker compose build ml-engine` biên dịch `scikit-surprise` sạch; Pytest xác nhận interaction-level zero-overlap, Train-only TF-IDF, signed CBF profile, `Validation` không loại `Test` items, và metric khớp tính tay 100%; có số liệu thực nghiệm thật của CBF, CF-KNN và CF-SVD lưu trong PostgreSQL + CSV/JSON.
- **Lệnh build / test cần chạy:**
  ```powershell
  docker compose build ml-engine
  docker compose run --rm ml-engine pytest tests/test_snapshot.py tests/test_metrics.py tests/test_cbf.py tests/test_cf.py
  docker compose run --rm ml-engine python -m app.cli run-experiment --dataset <id> --algo CBF
  docker compose run --rm ml-engine python -m app.cli run-experiment --dataset <id> --algo CF_SVD
  ```
- **Điều kiện được chuyển phase:** Đã có kết quả baseline tái lập được (sai số `<= 1e-4`) cho CBF, CF-KNN và CF-SVD trên cùng frozen snapshot và toàn bộ Pytest ML xanh 100%.

---

### Phase 06 (`M5`): Hybrid Recommendation và End-to-End Integration *(Trả lời RQ3 & cốt lõi RQ4 — Full AI MVP Live!)*
- **Mục tiêu:** Xây dựng mô hình lai **Baseline Weighted + Cold-Start Switching Hybrid**, chọn $\alpha^*$ chuẩn trên `Validation`, đánh giá cuối trên `Test`, và tích hợp gợi ý trực tuyến end-to-end lên Web App kèm graceful fallback.
- **Các chức năng cụ thể:**
  1. **Hybrid Engine (`recommenders/hybrid/hybrid_model.py`):** Chuẩn hóa điểm cố định theo thang rating $[r_{\min}, r_{\max}]$ ($\hat{S}_{\text{CF}} = \text{clip}((\hat{r}-0.5)/4.5, 0, 1)$) và $(\cos+1)/2$ cho CBF; chuyển hẳn về Pure CBF khi `not cf_eligible` (unknown user/item hoặc $n_u^{\text{train}} < 5$ hoặc $n_i^{\text{train}} < 5$); chạy lưới $\alpha \in \{0.0, 0.1, \dots, 1.0\}$ chọn $\alpha^*$ **chỉ trên `Validation` `NDCG@10`**, rồi đánh giá **đúng 1 lần trên `Test`**; sinh `explanation` cho 100% phim gợi ý. *(Không khẳng định Adaptive tốt hơn Weighted nếu chưa đo.)*
  2. **FastAPI Live Serving (`api/{recommend_router,models_router}.py`):** `/internal/v1/recommend/personalized`, `/internal/v1/recommend/similar`, `/internal/v1/models/:id/load` (verify SHA-256 trước khi nạp RAM), `/internal/v1/health` khóa bằng `X-Internal-API-Key`.
  3. **NestJS Integration (`RecommendationsModule`, `ResearchModule` model activation, `HealthAnalyticsModule`):** Gọi FastAPI timeout `3s`, fallback SQL (`fallbackUsed: true`, `200 OK`) khi ML lỗi, cache TTL 10 phút trong bộ nhớ (`@nestjs/cache-manager`, xóa cache khi user rate/favorite/watch/đổi preferences/đổi model), ghi `recommendation_logs` + `POST /recommendations/:logId/click` đo CTR, và `ADMIN` kích hoạt/rollback `ACTIVE` model (`POST /models/:id/activate`).
  4. **Frontend AI UI:** Kệ **"For You"** (có `ExplanationBadge`), kệ **"Similar Movies"** trên Movie Detail, nút quản trị kích hoạt model cho `ADMIN`.
- **File / module cần tạo:** `services/ml-engine/app/recommenders/hybrid/hybrid_model.py`, `services/ml-engine/app/api/{recommend_router,models_router}.py`, `services/ml-engine/tests/test_hybrid.py`, `apps/api/src/modules/recommendations/*`, `apps/api/src/modules/health-analytics/analytics.service.ts`, `apps/api/test/recommendations.e2e-spec.ts`, `apps/web/src/features/user/ForYouView.vue`, `apps/web/src/components/{RecommendationShelf,ExplanationBadge}.vue`.
- **Dependencies:** Phase 04 (`M3`) và Phase 05 (`M4`).
- **Tiêu chí nghiệm thu (`M5`):** Hybrid $\alpha$-sweep hoàn tất đúng luật Validation-only -> single Test eval; live `/recommendations/personalized` đạt `p95 <= 600ms` (miss) / `<= 100ms` (hit); tắt `ml-engine` vẫn trả `200 OK` (`fallbackUsed: true`, UI không crash); chấm sao mới làm mới gợi ý; kích hoạt/rollback `ACTIVE` model diễn ra nguyên tử.
- **Lệnh build / test cần chạy:**
  ```powershell
  docker compose run --rm ml-engine pytest tests/test_hybrid.py
  pnpm --filter api test:e2e
  pnpm --filter web test
  ```
- **Điều kiện được chuyển phase:** Hệ thống gợi ý lai chạy trực tuyến hoàn chỉnh từ Frontend -> NestJS -> FastAPI -> PostgreSQL kèm bài test fallback và đổi model xanh 100%.

---

### Phase 07 (`M6`): Lean Research Lab UI, Final Benchmark Evaluation, Deployment & Acceptance
- **Mục tiêu:** Bổ sung giao diện Research Lab gọn nhẹ (xem/tạo snapshot, trạng thái thí nghiệm, so sánh metric & tải CSV/JSON), chốt bộ thực nghiệm chính thức trên `filtered ml-25m`, đóng gói Docker Compose + Nginx production, diễn tập backup/restore và nghiệm thu NCKH trước `31/03/2027`.
- **Các chức năng cụ thể:**
  1. **Lean Web Research Lab (`ResearchModule` + Vue `/research/*`):** Hiển thị & tạo snapshot (`GET/POST /research/datasets`), xem danh sách & trạng thái thí nghiệm do CLI/API ghi (`GET /research/experiments`), bảng & biểu đồ `Chart.js` so sánh metric (`GET /research/experiments/compare` kèm cảnh báo `protocolMatch: false`), và tải file CSV/JSON (`GET /research/experiments/export`).
  2. **Chạy bộ thực nghiệm chính thức RQ1–RQ4 (`filtered ml-25m`):** Import `filtered ml-25m` (`BENCHMARK`, `is_primary_stats_source = TRUE`), đóng băng snapshot chính thức, chạy đầy đủ CBF, CF-KNN, CF-SVD, Weighted Hybrid ($\alpha$-sweep) qua Python CLI, xuất bộ CSV/JSON khớp checksum đưa vào báo cáo NCKH.
  3. **Production Deployment & Backup/Restore Drill:** Hoàn thiện multi-stage Dockerfiles, `docker-compose.prod.yml`, `infra/nginx/default.conf` (**chặn ngoài `/internal/v1`** và cổng PostgreSQL), viết & chạy thử `infra/scripts/backup_moviemind.sh` (`pg_dump -Fc` + `storage/{datasets,models}` + `checksums.sha256`) và diễn tập **1 lần Restore sạch** xác minh DB + SHA-256 + nạp model.
  4. **QA, Security & UAT Acceptance:** Chạy toàn bộ CI (`Vitest`, `Jest` + `Supertest`, `Pytest`), đo tải 50 concurrent requests (RQ4), kiểm tra RBAC âm tính, diễn tập UAT đủ 3 vai trò (`USER`, `RESEARCHER`, `ADMIN`) cả khi online lẫn khi ngắt mạng TMDb (xác nhận SVG poster placeholder).
- **File / module cần tạo:** `apps/api/src/modules/research/*`, `apps/web/src/features/research/{DatasetsView,CompareView}.vue`, `apps/{api,web}/Dockerfile`, `docker-compose.prod.yml`, `infra/nginx/default.conf`, `infra/scripts/{backup_moviemind,restore_moviemind}.sh`.
- **Dependencies:** Phase 06 (`M5`).
- **Tiêu chí nghiệm thu (`M6`):** Một lệnh `docker compose -f docker-compose.prod.yml up -d --build` khởi chạy toàn bộ stack healthy; `/internal/v1` bị chặn từ bên ngoài; toàn bộ CI xanh 100%; có bộ số liệu `filtered ml-25m` RQ1–RQ4 đã đóng băng + CSV/JSON; diễn tập backup & restore sạch đạt 100%; UAT 3 vai trò pass cả online & offline fallback.
- **Lệnh build / test cần chạy:**
  ```powershell
  pnpm --filter api test
  pnpm --filter api test:e2e
  pnpm --filter web test
  docker compose run --rm ml-engine pytest --cov=app
  docker compose -f docker-compose.prod.yml up -d --build
  curl -fsS http://localhost/api/v1/health
  ./infra/scripts/backup_moviemind.sh
  ./infra/scripts/restore_moviemind.sh <backup_dir>
  ```
- **Điều kiện hoàn tất nghiệm thu:** Hồ sơ thực nghiệm NCKH, bằng chứng restore drill, kết quả CI/UAT và hệ thống chạy thực tế được GVHD & trưởng nhóm ký duyệt.
