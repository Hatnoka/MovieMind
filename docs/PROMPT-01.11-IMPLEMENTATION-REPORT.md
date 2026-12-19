# MovieMind — PROMPT 01.11 Strategic Rebaseline Implementation Report

**Document ID:** `MM-RPT-01.11`
**Blueprint Release:** `v2.0.0` *(MVP-First, Buildable-First Strategic Rebaseline)*
**Date:** 2026-12-19
**Execution Mode:** Strictly **DOCUMENTATION-ONLY** (Markdown files in `docs/` only; zero code, zero installs, zero migrations, zero Docker/Git changes)
**Project Gate Status:** **Phase 00 Blueprint Rebaseline — `PENDING REVIEW & APPROVAL`** *(Phase 01 Project Setup NOT started; zero code written)*

---

## 1. Hiện trạng Repository & Governance Check

### 1.1 Kiểm tra tệp Governance
- **`AGENTS.md`:** **Không tồn tại** trong `d:\NCKH PHASE 2- PROJECT 3` *(báo rõ trung thực, không tự tạo nội dung thay thế)*.
- **`PROMPT 0`:** **Không tồn tại** dưới dạng file trong `d:\NCKH PHASE 2- PROJECT 3` *(báo rõ trung thực, không tự tạo nội dung thay thế)*.

### 1.2 Kiểm tra trực tiếp cấu trúc Repository hiện tại (`d:\NCKH PHASE 2- PROJECT 3`)
- **Workspace root** chỉ gồm các tệp ban đầu:
  - `Thuyết minh đề tài SV NCKH Đợt 2 năm 2026 - [Hoàng Nam Khánh].docx` (thuyết minh chính thức ĐH Điện lực — 6 sinh viên, ngân sách 3.000.000 VNĐ, hạn chót `31/03/2027`).
  - `B03-TMĐT_NH-ĐHĐL_2025(1).docx` (file mẫu ngoài phạm vi — giữ nguyên chưa xóa chờ xác nhận `UNRES-04`).
  - `docs.rar` (bản nén tài liệu sẵn có).
  - Thư mục `docs/` chứa bộ tài liệu Blueprint.
- **Chưa tồn tại:** `.git/`, `apps/`, `services/`, `infra/`, `prisma/`, `package.json`, `pyproject.toml`, `docker-compose.yml`, `.env`, hoặc bất kỳ source code / script / dependency nào.
- **Công cụ host đã ghi nhận (từ `PROJECT_AUDIT.md`):** Git `2.56.1`, Node `v26.15.0` *(non-LTS — cần chuẩn hóa sang Node 22 LTS khi sang Phase 01)*, pnpm `12.6.0`, Python `3.12.10`, Docker Desktop CLI *(daemon chưa xác minh thực tế)*.

---

## 2. Các vấn đề lớn trong thiết kế cũ (`v1.10.0`)

Đánh giá thẳng thắn toàn bộ 10 tài liệu `v1.10.0` cho thấy qua 10 vòng vá lỗi phòng thủ, Blueprint cũ đã trượt sang **over-engineering mức hệ thống phân tán doanh nghiệp**, đe dọa trực tiếp khả năng hoàn thành sản phẩm chạy thực tế của nhóm 6 sinh viên trong ~14 tuần:

1. **Thiết kế hệ thống Archive phân tán chỉ để dọn ~50 MB dữ liệu JSON:** `v1.10.0` xây dựng `archive_ledger.jsonl` hash-chain, `archive_catalog.json`, `archive_inventory.parquet`, chứng minh song ánh 9 bất biến, `.fencing_epoch.json`, dòng ẩn `SYSTEM_INTERNAL` `__ARCHIVE_LEDGER_GLOBAL__`, giao thức commit 3 pha giữa filesystem & PostgreSQL, và ma trận khôi phục 12 điểm crash — trong khi toàn bộ raw JSON TMDb cho ~10.000 phim chỉ nặng **~50 MB**, nằm gọn lâu dài trong PostgreSQL mà **không bao giờ cần pruning 90 ngày hay lưu trữ đĩa phân tán**.
2. **Cơ chế hàng đợi & lease phân tán thừa thãi trên 1 máy Docker Compose:** `v1.10.0` đưa vào Redis leader lease, token khóa `300_000ms`, Lua `{GET, PTTL}` 7 trạng thái, cổng quyết định Watchdog 3 trạng thái (`DEFER`/`NOT_DEFERRED`/`FOREIGN_LOCK`), `redispatch_count` fencing, `queued_at`/`last_dispatched_at`, và dual `QUEUED`/`RUNNING` watchdog — trong khi 1 worker FastAPI đơn chỉ cần **1 partial unique index PostgreSQL (`WHERE status = 'RUNNING'`)** và vài dòng dọn `RUNNING` cũ khi container khởi động lại.
3. **Phình to cơ sở dữ liệu và module nghiệp vụ (34 bảng, 15 module NestJS, 4 vai trò RBAC):**
   - Tách riêng `actors`/`movie_actors` và `directors`/`movie_directors` (4 bảng cho cùng khái niệm người làm phim); tách `roles` + `user_roles` cho chỉ 3–4 vai trò cố định; thêm bảng đa hình `external_id_mappings` dù `movies` chỉ cần cột unique `tmdb_id`/`imdb_id`/`movielens_id`; thêm bảng EAV `experiment_parameters`, bảng con `recommendation_items`, `keywords`/`movie_keywords`, `sync_logs`, và 4 cột provenance `origin_type` + lock-row choreography cho junction tables.
   - Chia nhỏ NestJS thành 15 module rời rạc và tách `ADMIN` vs. `SUPER_ADMIN` làm tăng mạnh boilerplate CRUD/guard/test trước khi có tính năng cốt lõi.
4. **Tái dựng metadata lịch sử quá mức (`POINT_IN_TIME_RAW_HISTORY`):** Xây 5 view Parquet theo nhiều mốc cutoff, `per_month_breakdown[M]`, thuật toán `ATOMIC_TIMESTAMP_BLOCK` vs. `DETERMINISTIC_TIE_BREAK` và cơ chế phân loại `HISTORY_ARCHIVED` vs. `ARCHIVE_INTEGRITY_ERROR` cho bài toán mà thực tế MovieLens lịch sử (1995–2018) vốn luôn được làm giàu bằng metadata TMDb thu thập ở thời điểm hiện tại (2026–2027).
5. **Phụ thuộc hạ tầng & nguồn dữ liệu sớm không cần thiết:** Bắt buộc Redis cho auth blocklist/lock/cache và bổ sung OMDb API (chỉ 1.000 req/ngày), Scrapy, BeautifulSoup4, Public Web Crawler dù TMDb Official API + MovieLens đã giải quyết 100% mục tiêu RQ1–RQ4.
6. **Lộ trình chậm ra sản phẩm:** Thiết kế cũ phải mất tới 5–6 tuần hạ tầng/ETL phức tạp và tuần 10 mới thấy gợi ý chạy trên UI.

---

## 3. Bảng quyết định `KEEP / SIMPLIFY / DEFER / REMOVE`

Rà soát đầy đủ toàn bộ 17 hạng mục yêu cầu tại PROMPT 01.11 Mục 4 cùng 3 hạng mục trọng yếu liên quan:

| # | Thành phần | Quyết định | Lý do kỹ thuật | Ảnh hưởng triển khai |
| :-: | :--- | :---: | :--- | :--- |
| 1 | **Archive Ledger** (`archive_ledger.jsonl`, hash-chain, 7 trạng thái tháng) | **REMOVE** | ~10k phim raw JSON TMDb chỉ chiếm ~50 MB trong PostgreSQL; không cần pruning 90 ngày hay sổ cái đĩa. | Cắt bỏ hàng nghìn dòng code crash-recovery & toàn bộ nhóm lỗi lệch đĩa/DB. |
| 2 | **Archive Catalog** (`archive_catalog.json`, Parquet inventory, song ánh 9 bất biến) | **REMOVE** | Không có phân vùng archive đĩa thì không cần catalog hay kiểm tra song ánh JSONL↔Parquet. | Loại bỏ toàn bộ đường ống staging/quarantine/bijection khỏi ETL và Exporter. |
| 3 | **Global Archive Fencing** (`__ARCHIVE_LEDGER_GLOBAL__`, `archive_lease_epoch`, `.fencing_epoch.json`, `flock`) | **REMOVE** | Hệ thống chạy single-host Docker Compose và không có multi-host archive writer. | Bỏ bản ghi ẩn `SYSTEM_INTERNAL`, bỏ lọc ngoại lệ trên API, bỏ cơ chế lock 2 dòng. |
| 4 | **Redis Lease** (`lock:scheduler:leader`, `lock:sync:*`, Lua `PTTL`) | **REMOVE** | PostgreSQL partial unique index (`WHERE status = 'RUNNING'`) đã chống chạy trùng nguồn với tính ACID mà không phụ thuộc Redis. | Bỏ toàn bộ Lua script, bảng miền `PTTL` và lỗi mất đồng bộ khi Redis restart. |
| 5 | **PostgreSQL Advisory Lock** (`pg_advisory_xact_lock` & `movies FOR UPDATE` junction choreography) | **REMOVE** | Pipeline đơn luồng dùng `INSERT ... ON CONFLICT DO UPDATE` (upsert) chuẩn PostgreSQL là đủ an toàn và sạch. | Giảm hẳn raw SQL phức tạp và nguy cơ deadlock trong NestJS/FastAPI. |
| 6 | **Watchdog** (Dual `QUEUED`/`RUNNING` Watchdog, `DEFER`/`FOREIGN_LOCK`, `redispatch_count`) | **REMOVE** | Không cần hàng đợi `QUEUED` phân tán; FastAPI chạy nền trực tiếp và có hook 5 dòng lúc khởi động chuyển `RUNNING` sót sang `FAILED (PROCESS_RESTARTED)`. | Cắt bỏ 6 cột timing thừa trên `sync_jobs` và 10 test case watchdog phức tạp. |
| 7 | **APScheduler** (Cron nền + Leader Election) | **DEFER** | Giai đoạn MVP và thực nghiệm dùng trigger thủ công từ Admin API / CLI ổn định, kiểm soát quota TMDb dễ hơn; chỉ cân nhắc thêm 1 cron nhẹ ở Phase 09/11 nếu buổi bảo vệ cần demo tự động chạy đêm. | Tránh lỗi chạy nền ngoài ý muốn và cắt bỏ dependency không cần thiết cho MVP. |
| 8 | **Raw Source Records** (`A -> B -> A` multi-versioning + lifecycle states) | **SIMPLIFY** | Giữ khả năng truy xuất payload gốc cho RQ1 bằng bảng đơn giản `raw_source_snapshots` (`data_source_id`, `entity_type`, `external_id`, `payload_hash`, `raw_payload JSONB`, `fetched_at`) upsert khi `payload_hash` đổi. | Giữ 100% provenance JSON gốc (~50 MB) với độ phức tạp giảm ~90%. |
| 9 | **Data Provenance** (Tách bạch 3 lớp: TMDb vs. MovieLens vs. MovieMind) | **KEEP** | **Cốt lõi khoa học:** bảo toàn nguyên gốc `external_ratings.raw_score` (không giả định chung thang điểm), tách biệt hoàn toàn với `ratings` MovieMind, **tuyệt đối không ghép user ID chưa có mapping**. | Đảm bảo tính liêm chính và giá trị khoa học cho RQ1–RQ4. |
| 10 | **Metadata Snapshot** (5-protocol multi-cutoff Parquet views, `feature_lineage_json`, `ATOMIC_TIMESTAMP_BLOCK`) | **SIMPLIFY** | Thay bằng 1 **Frozen Dataset Snapshot** rõ ràng (`train/val/test/movies_metadata.parquet` + `manifest.json` SHA-256 + `random_seed`), ghi minh bạch trong phương pháp luận rằng metadata TMDb là catalog snapshot hiện tại làm giàu cho MovieLens lịch sử. | Giảm ~70% code Dataset Exporter mà vẫn bảo toàn 100% tái lập thực nghiệm. |
| 11 | **Sync Jobs** (`sync_jobs` + `sync_logs` + `import_batches`) | **SIMPLIFY** | Giữ `sync_jobs` gọn (`RUNNING \| COMPLETED \| PARTIAL_SUCCESS \| FAILED`, counters, `error_summary`, `error_details_json`) + `import_batches` (checksum + native scale); **loại `sync_logs`** (dùng structured stdout JSON logs). | Theo dõi đủ kết quả ETL cho RQ1 với 2 bảng sạch gọn. |
| 12 | **Database Design** (34 bảng, 4 bảng diễn viên/đạo diễn, EAV, đa hình) | **SIMPLIFY** | Tái thiết kế theo đúng nghiệp vụ thực tế còn **21 bảng chuẩn hóa** (giảm 13 bảng = 38%); **Prisma là nguồn quản lý schema duy nhất**. | Rút ngắn gần một nửa thời gian làm schema, migration, seed, service và DTO. |
| 13 | **API Specification** (~65+ endpoints, 16 nhóm, replay/cancel/cache-flush/audit) | **SIMPLIFY** | Tinh gọn còn **~34 REST endpoints** trên 8 module NestJS + **7 internal endpoints** FastAPI. | Đẩy nhanh tốc độ phát triển & ghép nối Frontend–Backend rõ rệt. |
| 14 | **Authentication** (4 vai trò `SUPER_ADMIN`, Redis `jti` blocklist, family audit) | **SIMPLIFY** | Giữ chuẩn an toàn thực tế: `bcrypt >= 12`, JWT `15m`, `HttpOnly; SameSite=Lax` refresh cookie rotation lưu trong PostgreSQL `refresh_tokens`, logout revoke DB, CSRF `Origin` + `X-Requested-With`, **3 vai trò (`USER`, `RESEARCHER`, `ADMIN`)**; bỏ Redis blocklist. | Bảo mật chuẩn sản xuất nhưng không phụ thuộc Redis và không rườm rà `SUPER_ADMIN`. |
| 15 | **ML Evaluation** (`RMSE`, `MAE`, `Precision@K`, `Recall@K`, `NDCG@K`, `Coverage`, `Diversity`, Cold-Start) | **KEEP** | **Cốt lõi nghiên cứu:** giữ trọn bộ đo dự đoán điểm, xếp hạng Top-K, đa dạng/độ phủ và lát cắt Cold-Start trên tập `VALIDATION` và `TEST` độc lập. | Đáp ứng trực tiếp yêu cầu định lượng của thuyết minh NCKH. |
| 16 | **Data Leakage Controls** (Zero-overlap, split thời gian, Train-only fit, cấm crowd stats) | **KEEP** | **Không thỏa hiệp:** assert zero-overlap, split theo thời gian (`TEMPORAL_70_15_15`), cố định seed, chỉ `.fit()` TF-IDF/SVD/KNN/scaler trên `Train`, cấm dùng `tmdb_popularity`/`vote_*` trong CBF offline. | Bảo vệ tuyệt đối tính đúng đắn học thuật. |
| 17 | **Data Pipeline** (14 thành phần, multi-source crawler, replay engine) | **SIMPLIFY** | Rút gọn về quy trình **7 bước thực dụng** (Fetch -> Validate -> Normalize -> Upsert PG -> Log -> Retry `tenacity` -> Track `last_synced_at`) chỉ cho TMDb và MovieLens. | Hoàn thành ETL chạy thật trong ~1–2 tuần thay vì sa lầy hạ tầng. |
| 18 | **Redis Cache** *(Đánh giá theo Mục 3)* | **DEFER** | Mục 3 yêu cầu *chỉ dùng Redis khi có nhu cầu thực tế*. MVP chạy với PostgreSQL + cache TTL trong bộ nhớ (`@nestjs/cache-manager`); chỉ bật Redis ở Phase 09/10 nếu benchmark độ trễ chứng minh cần thiết. | Giảm 1 container, bỏ `ioredis`/`redis-py` khỏi đường găng MVP. |
| 19 | **OMDb API, Scrapy, BeautifulSoup4 & Public Web Crawlers** | **REMOVE** | TMDb Official API + MovieLens cung cấp đủ 100% dữ liệu hợp pháp, miễn phí; OMDb bị giới hạn 1.000 req/ngày; scraping dễ vỡ và tốn công bảo trì. | Loại bỏ hoàn toàn `beautifulsoup4`, `lxml`, `scrapy` khỏi MVP. |
| 20 | **Adaptive Hybrid & MMR Re-ranking** | **DEFER** *(Baseline Trước)* | Xây **Baseline Weighted Hybrid + Cold-Start Switching** ($\alpha$-sweep `0.0..1.0`) trước; chỉ thử nghiệm Adaptive Hybrid nếu còn thời gian và **không khẳng định tốt hơn nếu chưa có số liệu thực nghiệm**. | Ra mô hình lai chạy chuẩn sớm và bảo đảm khách quan khoa học. |

---

## 4. Kiến trúc mục tiêu sau tái định hướng (`v2.0.0`)

Chi tiết đầy đủ sơ đồ Mermaid và hợp đồng tích hợp tại [02-SYSTEM-ARCHITECTURE.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/02-SYSTEM-ARCHITECTURE.md):

- **Frontend (`apps/web`):** Vue 3 + TypeScript + Vite + Tailwind CSS + PrimeVue + Pinia + Vue Router + Axios + Vitest. Một SPA duy nhất phục vụ User App, Research Lab và Admin Panel; chỉ giao tiếp qua NestJS `/api/v1/*`.
- **Backend (`apps/api`):** NestJS Modular Monolith tinh gọn thành **8 module gắn kết** (`Auth`, `Users`, `Catalog`, `Interactions`, `Recommendations`, `Sync`, `Research`, `HealthAnalytics`), **Prisma ORM** là chủ sở hữu schema duy nhất, **3 vai trò (`USER`, `RESEARCHER`, `ADMIN`)**, cache TTL trong bộ nhớ (`@nestjs/cache-manager`), timeout gọi ML `3s` kèm SQL fallback (`fallbackUsed: true`).
- **Database (`postgres:16-alpine`):** Một PostgreSQL 16 duy nhất (**21 bảng** + `JSONB` + `pg_trgm`/FTS + partial unique guards). **Redis được hoãn** sang tùy chọn mở rộng khi benchmark thực tế yêu cầu.
- **ML & Data Service (`services/ml-engine`):** Một service Python FastAPI nội bộ (`http://ml-engine:8000/internal/v1`, khóa bằng `X-Internal-API-Key`, chặn ngoài ở Nginx) đảm nhiệm TMDb/MovieLens ETL, xuất Parquet snapshot, huấn luyện/đánh giá CBF/CF/Hybrid (`Pandas`, `NumPy<2.0`, `Scikit-learn`, `Surprise`), và chấm điểm gợi ý trực tuyến. Truy cập PostgreSQL bằng SQLAlchemy Core / `psycopg` (tuyệt đối không dùng Alembic/DDL).
- **Deployment:** Docker Compose gọn nhẹ (`postgres`, `api`, `ml-engine`, `web`/`nginx`) + GitHub Actions CI (`Vitest`, `Jest`, `Pytest`).

---

## 5. Database Design sau đơn giản hóa (`34 -> 21 Bảng`)

Chi tiết ERD 21/21 bảng và toàn bộ cột/ràng buộc tại [04-DATABASE-DESIGN.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/04-DATABASE-DESIGN.md). **Prisma (`apps/api/prisma/schema.prisma`) là nguồn quản lý schema duy nhất.**

| Nhóm | Số bảng | Danh sách 21 bảng (`v2.0.0`) | Bảng cũ đã loại bỏ / gộp / hoãn (`13 bảng`) |
| :--- | :-: | :--- | :--- |
| **1. Identity & Preferences** | 3 | `users` *(có `role` enum)*, `refresh_tokens`, `user_preferred_genres` | Gộp `roles`, `user_roles` vào `users.role` |
| **2. Movie Catalog** | 5 | `movies` *(có `tmdb_id`, `imdb_id`, `movielens_id`, `keywords TEXT[]`)*, `genres`, `movie_genres`, `people`, `movie_credits` | Gộp `actors`, `directors`, `movie_actors`, `movie_directors` (4 -> 2); gộp `keywords`, `movie_keywords` vào `movies.keywords`; bỏ `external_id_mappings` |
| **3. First-Party Behavior** | 3 | `ratings` *(0.5–5.0)*, `favorites`, `watch_history` | Hoãn `user_interactions`, `audit_logs` |
| **4. Data Pipeline & MovieLens** | 5 | `data_sources`, `sync_jobs` *(`uq_sync_jobs_running_per_source`)*, `raw_source_snapshots`, `import_batches`, `external_ratings` *(bảo toàn `raw_score`)* | Bỏ `sync_logs`, hoãn `external_tags`; đơn giản hóa `raw_source_records` -> `raw_source_snapshots` |
| **5. Research Lab & Serving** | 5 | `experiment_datasets`, `experiments` *(`parameters_json`)*, `experiment_metrics`, `model_versions` *(`uq_model_versions_single_active`)*, `recommendation_logs` *(`items_json`, `clicked_movie_ids`)* | Gộp `experiment_parameters` vào `experiments`; gộp `recommendation_items` vào `recommendation_logs` |
| **Tổng cộng** | **21** | **100% có API / Pipeline / ML sử dụng trực tiếp** | **Giảm 13 bảng (-38%) so với 34 bảng cũ** |

---

## 6. Data Pipeline sau đơn giản hóa

Chi tiết tại [03-DATA-ACQUISITION.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/03-DATA-ACQUISITION.md):
1. **Nguồn dữ liệu:** Chỉ **TMDb Official API v3** (`HTTPX` + `append_to_response=credits,keywords,videos`, rate limit cấu hình động qua `.env`, không tải/mirror file ảnh poster bản quyền) và **MovieLens Open Datasets** (`Pandas` đọc chunk 10.000 dòng, kiểm tra SHA-256 `import_batches`, bảo toàn nguyên thang điểm gốc vào `external_ratings.raw_score`).
2. **Quy trình 7 bước:** `(1) Fetch -> (2) Validate (Pydantic v2) -> (3) Normalize -> (4) PostgreSQL Upsert + raw_source_snapshots (upsert khi đổi payload_hash, giữ fetched_at) -> (5) Log kết quả vào sync_jobs -> (6) Retry lỗi tạm thời 429/5xx bằng tenacity (tôn trọng Retry-After) -> (7) Cập nhật data_sources.last_synced_at & sync_cursor_json`.
3. **An toàn đồng thời & crash:** Partial unique index `uq_sync_jobs_running_per_source` chặn chạy trùng nguồn (`409`); startup hook 5 dòng trên FastAPI tự đóng `RUNNING` cũ thành `FAILED (PROCESS_RESTARTED)` nếu container từng restart.

---

## 7. Kiến trúc ML & Đánh giá nghiên cứu (`RQ2` – `RQ4`)

1. **Ba trục thuật toán theo nguyên tắc Baseline-First:**
   - **CBF (`Scikit-learn`):** `TfidfVectorizer` trên metadata phim (`title`, `overview`, `keywords`, top-5 `ACTOR`, `DIRECTOR`) + multi-hot canonical `genres` + Cosine Similarity (tùy chọn so sánh `TruncatedSVD` cho RQ2); phục vụ ngay Similar Movies và Cold-Start User (`user_preferred_genres`).
   - **CF (`Surprise`):** Neighborhood `KNNWithMeans`/`KNNBaseline` và Matrix Factorization `SVD` (chạy trong Linux Docker `python:3.11-slim` với `numpy<2.0`).
   - **Hybrid:** Xây **Baseline Weighted Hybrid + Cold-Start Switching** ($\alpha$-sweep `0.0..1.0`, tự chuyển sang CBF khi user/item `< min_ratings`) trước; Adaptive Hybrid chỉ là thực nghiệm mở rộng tùy chọn — **tuyệt đối không khẳng định Adaptive tốt hơn Weighted trước khi có số liệu thực nghiệm**.
2. **Tách bạch nguồn & chống Data Leakage:**
   - Phân tách cứng MovieLens benchmark (`external_ratings`), TMDb metadata (`movies`), và MovieMind behavior (`ratings`); **không ghép các user ID chưa có mapping hợp lệ** (`source_scope IN ('MOVIELENS_ONLY', 'MOVIEMIND_ONLY')`).
   - Đóng băng snapshot Parquet (`train/val/test/movies_metadata.parquet` + SHA-256 `manifest.json`), cố định `random_seed`, assert zero-overlap, split thời gian (`TEMPORAL_70_15_15` làm chuẩn chính + `PER_USER_TEMPORAL_70_15_15` / `KFOLD_5_WITH_TEST`), fit TF-IDF/SVD/KNN/scaler **chỉ trên Train**, loại bỏ `tmdb_popularity`/`vote_*` khỏi CBF offline, và công bố minh bạch trong báo cáo rằng TMDb metadata là frozen catalog snapshot làm giàu cho MovieLens lịch sử.
   - Đánh giá đầy đủ `RMSE`, `MAE`, `Precision@K`, `Recall@K`, `NDCG@K` (`K=5,10,20`, $\theta_{\text{rel}} = 4.0$, `FULL_CATALOG_UNSEEN`), `Coverage`, `Diversity` trên các lát cắt `ALL`, `WARM_ITEMS`, `COLD_START_ITEMS`, `COLD_START_USERS`.

---

## 8. Roadmap triển khai mới (11 Phases Buildable-First)

Toàn bộ đặc tả đầy đủ 7 mục bắt buộc cho từng phase (Mục tiêu, Chức năng cụ thể, File/module, Dependencies, Tiêu chí nghiệm thu, Lệnh build/test, Điều kiện chuyển phase) được khóa tại [07-IMPLEMENTATION-ROADMAP.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/07-IMPLEMENTATION-ROADMAP.md):

| Phase | Tên Phase | Tuần mục tiêu | Đầu ra cốt lõi & Điều kiện chuyển phase |
| :-: | :--- | :---: | :--- |
| **00** | **Blueprint Rebaseline Gate *(Hiện tại)*** | *Pre-W1* | Phê duyệt `v2.0.0` + xác nhận `UNRES-04`/`UNRES-05` trước khi mở Phase 01. |
| **01** | **Project Setup và Development Environment** | Tuần 1 | Git, monorepo, Docker PG 16, Node 22 LTS, 3 app shells & 3 CI xanh. |
| **02** | **Database và Backend Foundation** | Tuần 1 | 21 bảng Prisma migrated + seeded + negative constraint tests + NestJS core `/health` + Swagger. |
| **03** | **Frontend Foundation** | Tuần 1 *(song song FE)* | Vue 3 + Vite + PrimeVue + Pinia + Axios refresh client + layout + Vitest xanh. |
| **04** | **Movie Data Pipeline và Catalog *(RQ1)*** | Tuần 2–3 | ETL 7 bước TMDb + MovieLens, `CatalogModule`/`SyncModule`, Catalog/Search/Detail UI chạy trên dữ liệu thật. |
| **05** | **Authentication và User Interaction** | Tuần 4–5 | JWT + HttpOnly cookie + 3-role RBAC (khóa toàn bộ Admin/Sync routes Phase 04), Ratings/Favorites/History -> **Web MVP Chạy Thực Tế!** |
| **06** | **Content-Based Recommendation *(RQ2)*** | Tuần 6 | Frozen Snapshot Exporter, Anti-Leakage Evaluator, TF-IDF + Genres CBF, Similar Movies & Cold-Start baseline. |
| **07** | **Collaborative Filtering** | Tuần 7 | `scikit-surprise` KNN & SVD trên Linux Docker + cùng snapshot Phase 06 (`RMSE`/`MAE` + Top-K + Cold-Start). |
| **08** | **Hybrid Recommendation *(RQ3)*** | Tuần 8 | Baseline Weighted + Cold-Start Switching Hybrid ($\alpha$-sweep `0.0..1.0`) + Explanations. |
| **09** | **System Integration *(RQ4)*** | Tuần 9–10 | Live `/recommendations/personalized` & `/similar`, 3s DB fallback, in-memory cache, click CTR, model promotion -> **Full AI MVP Live!** |
| **10** | **Research Evaluation và Testing** | Tuần 11–12 | Research Lab UI (Snapshot/Run/Compare/CSV-JSON Export), bộ thực nghiệm chính thức RQ1–RQ4, full QA & security audit. |
| **11** | **Deployment và Acceptance** | Tuần 13–14 *(hạn `31/03/2027`)* | Prod Docker Compose + Nginx (chặn `/internal/v1`), script backup/restore + 1 lần clean-slate restore drill, UAT 3 vai trò & hồ sơ bảo vệ. |

---

## 9. Các rủi ro chính và Quyết định chờ phê duyệt

### 9.1 Quyết định Governance chờ người có thẩm quyền (`UNRES-04`, `UNRES-05` — Không tự quyết định)
- **`UNRES-04`:** Xác nhận của trưởng nhóm để xóa file ngoài đề tài `B03-TMĐT_NH-ĐHĐL_2025(1).docx` ở Phase 01.
- **`UNRES-05`:** Xác nhận bằng văn bản của trưởng nhóm / GVHD về:
  1. Bộ dữ liệu MovieLens mở rộng cho thí nghiệm quy mô lớn (**khuyến nghị `filtered ml-25m`** vì có sẵn `links.csv` chuẩn TMDb, so với `ml-1m`).
  2. Có cần thêm một thử nghiệm ngoại tuyến so sánh dense-embedding cho RQ2 ngoài runtime stack MVP hay không.

### 9.2 Rủi ro kỹ thuật & vận hành cần kiểm soát (`UNRES-01..03`)
- **Node host `v26.15.0` non-LTS (`UNRES-01`):** Chuẩn hóa sang Node 22 LTS trong `.nvmrc` và Dockerfiles ở Phase 01.
- **Biên dịch `scikit-surprise` trên Windows (`UNRES-02`):** Cố định `numpy<2.0` và build trong Linux Docker `python:3.11-slim` ở Phase 07.
- **Nén tiến độ 14 tuần (có kỳ nghỉ Tết `06–12/02/2027`):** Nhờ cắt bỏ toàn bộ phần over-engineering (Archive Ledger/Fencing/Watchdog/Redis/Scrapy/13 bảng thừa), khối lượng công việc đã giảm xuống mức thực tế cho 6 sinh viên, đạt Web MVP ở Tuần 5 và AI MVP ở Tuần 10.
- **Mạng TMDb không ổn định ngày bảo vệ:** Dữ liệu metadata đã lưu sẵn trong PostgreSQL + MovieLens cục bộ + model artifacts sẵn có + SVG poster placeholder cục bộ giúp hệ thống demo ổn định cả khi mất mạng mà không vi phạm bản quyền ảnh TMDb.

---

## 10. Danh sách tài liệu đã cập nhật và chưa cập nhật

| Tài liệu | Version Trước | Version Sau | Trạng thái & Lý do |
| :--- | :---: | :---: | :--- |
| [docs/01-SRS.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/01-SRS.md) | `1.10.0` | **`2.0.0`** | **Cập nhật thực chất** — tinh gọn yêu cầu theo MVP 3 vai trò, 2 nguồn dữ liệu, pipeline 7 bước, bỏ archive/fencing/watchdog/Redis bắt buộc. |
| [docs/02-SYSTEM-ARCHITECTURE.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/02-SYSTEM-ARCHITECTURE.md) | `1.10.0` | **`2.0.0`** | **Cập nhật thực chất** — 5 sơ đồ Mermaid mới, 8 module NestJS, 1 FastAPI, PostgreSQL 16 (Redis hoãn), `ADR-001..009`. |
| [docs/03-DATA-ACQUISITION.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/03-DATA-ACQUISITION.md) | `1.10.0` | **`2.0.0`** | **Cập nhật thực chất** — quy trình 7 bước cho TMDb + MovieLens, `raw_source_snapshots`, bỏ Archive Ledger/Catalog/Fencing/Watchdog/OMDb/Crawlers. |
| [docs/04-DATABASE-DESIGN.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/04-DATABASE-DESIGN.md) | `1.10.0` | **`2.0.0`** | **Cập nhật thực chất** — tái thiết kế 21 bảng sạch gọn, 2 ERD khớp 21/21 bảng, Prisma sole DDL owner, bảng ánh xạ 34 -> 21. |
| [docs/05-API-SPECIFICATION.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/05-API-SPECIFICATION.md) | `1.10.0` | **`2.0.0`** | **Cập nhật thực chất** — tinh gọn còn ~34 public endpoints + 7 internal endpoints đồng bộ với 8 module, 3 vai trò, 21 bảng. |
| [docs/06-DEVELOPMENT-STANDARDS.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/06-DEVELOPMENT-STANDARDS.md) | `1.10.0` | **`2.0.0`** | **Cập nhật thực chất** — monorepo tree gọn, `.env.example` sạch, bộ test pyramid mới theo đúng MVP `v2.0.0`. |
| [docs/07-IMPLEMENTATION-ROADMAP.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/07-IMPLEMENTATION-ROADMAP.md) | `1.10.0` | **`2.0.0`** | **Cập nhật thực chất** — lộ trình mới 11 phases MVP-First kèm đầy đủ 7 mục bắt buộc/phase và cổng Phase 00. |
| [docs/08-TOOLING-PLAN.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/08-TOOLING-PLAN.md) | `1.3.0` | **`2.0.0`** | **Cập nhật thực chất** — đồng bộ 11 phases; chuyển Redis & APScheduler sang `DEFER`, loại BS4/Scrapy/Playwright/MLflow. |
| [docs/09-BLUEPRINT-REVIEW-AND-DECISIONS.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/09-BLUEPRINT-REVIEW-AND-DECISIONS.md) | `1.10.0` | **`2.0.0`** | **Cập nhật thực chất** — ghi nhận Strategic Rebaseline `v2.0.0`, tổng hợp KEEP/SIMPLIFY/DEFER/REMOVE, `ADR-001..009`, `UNRES-01..05` và ma trận đồng bộ mới. |
| [docs/PROMPT-01.11-IMPLEMENTATION-REPORT.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/PROMPT-01.11-IMPLEMENTATION-REPORT.md) | *(Mới)* | **`2.0.0`** | **Tạo mới** — báo cáo Strategic Rebaseline bắt buộc theo PROMPT 01.11 Mục 9. |
| [docs/PROJECT_AUDIT.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/PROJECT_AUDIT.md) | `1.3.0` | **`1.3.0`** | **Không cập nhật** — là bản ghi kiểm toán hiện trạng ban đầu theo thời điểm (`2026-12-18`), giữ nguyên tính lịch sử. |
| [docs/PROMPT-01.10-IMPLEMENTATION-REPORT.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/PROMPT-01.10-IMPLEMENTATION-REPORT.md) | `1.10.0` | **`1.10.0`** | **Không cập nhật** — là báo cáo lịch sử của vòng `v1.10.0`, đã được thay thế hiệu lực kiến trúc bởi báo cáo `v2.0.0` này. |

---

## 11. Những điểm chưa thể xác minh & Xác nhận trạng thái

Phân tách minh bạch 4 cấp độ trạng thái theo tiêu chí PROMPT 01.11 Mục 10:

| Hạng mục | Đã thiết kế (Blueprint `v2.0.0`) | Đã triển khai code / schema | Đã chạy build / test thực tế | Đã nghiệm thu |
| :--- | :---: | :---: | :---: | :---: |
| **Kiến trúc `v2.0.0`, 21 bảng DB, ~34 REST API, 7-step Pipeline, ML & 11-Phase Roadmap** | ✅ CÓ | ❌ CHƯA | ❌ CHƯA | ⏳ CHỜ DUYỆT |
| **Docker Desktop WSL2 daemon & Node 22 LTS trên máy thực (`UNRES-01`)** | ✅ CÓ | ❌ CHƯA | ❌ CHƯA | ❌ CHƯA |
| **Build `scikit-surprise` + `numpy<2.0` trong Linux Docker (`UNRES-02`)** | ✅ CÓ | ❌ CHƯA | ❌ CHƯA | ❌ CHƯA |
| **Prisma Migrations, Negative SQL Constraints, Jest/Vitest/Pytest, Load Test & Restore Drill (`UNRES-03`)** | ✅ CÓ | ❌ CHƯA | ❌ CHƯA | ❌ CHƯA |

### Xác nhận tuân thủ giới hạn
- **KHÔNG** viết mã nguồn ứng dụng, **KHÔNG** tạo `schema.prisma`/migration, **KHÔNG** cài đặt dependency, **KHÔNG** khởi tạo DB/Docker, **KHÔNG** chạy Git init/commit/push, **KHÔNG** tự ý xóa file gốc hay giải quyết `UNRES-04`/`UNRES-05`.
- **KHÔNG** tự mở Phase 01 lập trình; dừng hoàn toàn và chờ phê duyệt vòng **Strategic Rebaseline `v2.0.0`**.
