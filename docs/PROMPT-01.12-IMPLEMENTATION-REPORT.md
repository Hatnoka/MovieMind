# MovieMind — PROMPT 01.12 Technical Correction & Implementation Readiness Report (`v2.0.1`)

**Document ID:** `MM-RPT-01.12`
**Blueprint Release:** `v2.0.1` *(Targeted Technical Readiness Patch on Top of `v2.0.0`)*
**Date:** 2026-12-19
**Execution Mode:** Strictly **DOCUMENTATION-ONLY** (Zero source code, zero package installs, zero migrations, zero Docker/Git changes)
**Governance Check:** `AGENTS.md` và `PROMPT 0` hiện **không tồn tại** dưới dạng file trong `d:\NCKH PHASE 2- PROJECT 3` *(ghi nhận trung thực, không tự tạo hay suy đoán)*.
**Readiness Proposal:** **`READY FOR PHASE 01 — PROJECT SETUP`** *(chờ xác nhận mở Phase 01 từ trưởng nhóm; chưa viết code, chưa build/test)*

---

## 1. Các lỗi được phát hiện trên Blueprint `v2.0.0`

Vòng rà soát trước lập trình phát hiện **4 lỗi P1** (có thể gây lỗi dữ liệu, lỗi crash hoặc lỗ hổng bảo mật ngay khi code) và **3 điểm P2** (còn thiếu chi tiết hợp đồng kỹ thuật hoặc còn dư khối lượng làm chậm sản phẩm):

| Mã | Mức độ | Lỗi / Khoảng trống phát hiện trên `v2.0.0` |
| :---: | :---: | :--- |
| **`P1-01`** | **P1** | **MovieLens Dataset & Mapping chưa khóa chặt:** Còn liệt kê đồng thời `ml-1m`, chưa khóa ranh giới dev (`ml-latest-small`) vs. benchmark chính (`filtered ml-25m`), chưa quy định thứ tự tra cứu `links.csv` (`tmdbId`/`imdbId`), quy tắc xử lý xung đột `tmdb_id`/`imdb_id`, phim không có TMDb mapping và chống trộn dữ liệu dev–benchmark. |
| **`P1-02`** | **P1** | **Rating Aggregation thiếu provenance & có nguy cơ trộn batch:** `03-DATA-ACQUISITION.md` cập nhật `movies.movielens_avg_rating`/`movielens_rating_count` bằng 1 câu SQL sau import mà không khóa vào 1 batch duy nhất — dễ cộng gộp sai giữa `ml-latest-small` và `filtered ml-25m` hoặc ghi đè không rõ nguồn gốc. |
| **`P1-03`** | **P1** | **Thứ tự Pipeline & Khôi phục `import_batches` bị đứt giữa chừng:** Sơ đồ 7 bước cũ đặt Retry ở Bước 6 (sau khi ghi trạng thái `sync_jobs` ở Bước 5); chưa tách lỗi tạm thời vs. lỗi vĩnh viễn; chưa định nghĩa quy tắc xử lý `import_batches.file_checksum` (`UNIQUE`) khi batch trước đó ở trạng thái `FAILED` hoặc `IMPORTING` bị crash -> chạy lại sẽ lỗi duplicate constraint hoặc tạo batch/rating trùng. |
| **`P1-04`** | **P1** | **Cửa sổ API quản trị chưa được bảo vệ:** Roadmap `v2.0.0` mở Admin/Sync mutation APIs ở Phase 04 trước khi có Auth/RBAC ở Phase 05, tạo ra giai đoạn có mutation endpoint quản trị nhưng chưa có guard. |
| **`P2-01`** | **P2** | **Hợp đồng toán học ML & Hybrid còn chưa đủ chi tiết để 2 thành viên DS code đồng nhất:** Chưa khóa công thức tạo CBF user profile từ positive/negative ratings, cách ánh xạ điểm CBF & chuẩn hóa điểm CF, xử lý unknown user/item, luật chọn $\alpha$ chỉ trên `Validation`, định nghĩa lát cắt `WARM_ITEMS`/`COLD_START_ITEMS`/`COLD_START_USERS`, zero-overlap ở cấp interaction (không phải user/item rời nhau), và candidate set riêng của `Validation` vs. `Test`. |
| **`P2-02`** | **P2** | **Research Lab UI còn nặng trước khi có ML baseline:** Còn đặt giao diện chạy thí nghiệm qua Web làm luồng chính thay vì dùng Python CLI làm công cụ chạy experiment chính và giữ Web Research Lab gọn (xem/tạo snapshot, trạng thái, so sánh metric, tải CSV/JSON). |
| **`P2-03`** | **P2** | **Roadmap 11 phases còn chia mảnh:** Có thể gom gọn trực tiếp theo **7 milestone chạy được (`M0` – `M6`)** để giảm phân mảnh, ra Web Catalog thật sớm hơn (`M2`) và không bị tắc vì công cụ phụ. |

---

## 2. Quyết định xử lý chi tiết từng lỗi

### 2.1 `P1-01` — MovieLens Dataset & Canonical Movie Mapping *(0 bảng mapping mới!)*
- **Chốt phạm vi mặc định:**
  - `ml-latest-small` (`batch_purpose = 'DEV_FIXTURE'`): **CHỈ dùng cho development, CI và fixture**.
  - `filtered ml-25m` (`batch_purpose = 'BENCHMARK'`): **Benchmark chính cho nghiên cứu** (có `links.csv` chuẩn `tmdbId`/`imdbId`, cùng thang `0.5–5.0` bước `0.5`).
  - **Loại `ml-1m` khỏi đường găng MVP**; **không cần dense embedding trong MVP**.
- **Ánh xạ & Chống xung đột không cần bảng mới:** Vì `ml-latest-small` và `ml-25m` dùng **chung không gian `movieId` thống nhất của GroupLens**, 3 cột `UNIQUE` sẵn có trên `movies` (`movielens_id`, `tmdb_id`, `imdb_id`) đủ đảm bảo ánh xạ 1-1 an toàn mà không thêm bảng thứ 22:
  1. *Thứ tự tra cứu:* `movies.movielens_id` -> `links.csv` `tmdbId` (`movies.tmdb_id`, backfill `movielens_id` nếu `NULL`) -> `links.csv` `imdbId` (`"tt" + zero_pad 7/8`, `movies.imdb_id`) -> `INSERT` bản ghi phim mới.
  2. *Phát hiện xung đột:* Trùng `movieId` trong CSV -> từ chối dòng sau (`DUPLICATE_MOVIELENS_ID`). Nếu `links.csv` gắn `ml_movie_id = A` tới `tmdbId`/`imdbId` đang thuộc `movielens_id = B` khác -> **cấm ghi đè/gộp mù**, cách ly bản ghi lỗi (`MAPPING_CONFLICT_TMDB_ID` / `MAPPING_CONFLICT_IMDB_ID`) và không nạp rating cho dòng xung đột. Nếu `movielens_id` đã có `tmdb_id` khác -> giữ `tmdb_id` cũ và log cảnh báo `MAPPING_DRIFT_TMDB_ID`.
  3. *Phim không có `tmdbId` (hoặc TMDb `404`):* **Không xóa phim** — vẫn giữ dòng `movies` với `movielens_id`, `tmdb_id = NULL`, `title`, `release_year` và `movie_genres` ánh xạ từ MovieLens; `TMDB_ENRICH` bỏ qua `tmdb_id IS NULL`; CBF vẫn chấm điểm sạch bằng `title + genres`.
  4. *Chống trộn dev và benchmark:* Mọi truy vấn `external_ratings` trong `experiment_datasets` bắt buộc lọc theo đúng 1 `import_batch_id` (`WHERE import_batch_id = :batch_id`), phân tách rõ `batch_purpose = 'DEV_FIXTURE'` vs. `'BENCHMARK'`.

### 2.2 `P1-02` — Single Primary Stats Batch cho MovieLens Rating Aggregation
- **Sửa tối thiểu trên 21 bảng hiện hữu (0 bảng mới):**
  - Thêm `batch_purpose VARCHAR(20) CHECK IN ('DEV_FIXTURE','BENCHMARK')`, `is_primary_stats_source BOOLEAN DEFAULT FALSE`, `CHECK (NOT is_primary_stats_source OR status = 'COMPLETED')`, và partial unique index **`uq_import_batches_single_primary_stats ON import_batches ((1)) WHERE is_primary_stats_source = TRUE`** trên `import_batches`.
  - Thêm **`movielens_stats_batch_id UUID NULL FK -> import_batches(id)`** trên `movies`.
- **Nguyên tắc tính thống kê:** `movies.movielens_avg_rating`, `movielens_rating_count`, và `movielens_stats_batch_id` **CHỈ được tính từ đúng 1 `COMPLETED` batch duy nhất** (`is_primary_stats_source = TRUE`); tuyệt đối không aggregate xuyên batch; import thêm `DEV_FIXTURE` batch sau khi đã có `BENCHMARK` primary batch **không được ghi đè** thống kê trên `movies`. Đã bổ sung 4 kịch bản test logic (import lại, import batch thứ 2 không phải primary, dòng trùng CSV `ON CONFLICT DO NOTHING`, đổi primary batch).

### 2.3 `P1-03` — Sửa thứ tự Pipeline 7 bước & Crash-Safe Resume cho `import_batches`
- **Thứ tự 7 bước chính xác:** `(1) Fetch -> (2) Inline Retry ngay tại Fetch (tenacity trên 429 Retry-After, 5xx, timeout tối đa 3 lần; fail-fast trên 401/403) -> (3) Validate (Pydantic + xung đột links.csv) -> (4) Normalize -> (5) Upsert PostgreSQL -> (6) Ghi counters, errors & job status (COMPLETED | PARTIAL_SUCCESS | FAILED) -> (7) Chỉ cập nhật watermark/cursor khi đạt điều kiện thành công (cấm đẩy cursor nếu có page thất bại hoặc job FAILED)`.
- **Khôi phục `import_batches` có `file_checksum` đã tồn tại:**
  - `COMPLETED`: bỏ qua idempotent (`BATCH_ALREADY_IMPORTED`), 0 batch trùng, 0 rating trùng.
  - `FAILED`: **tái sử dụng đúng `import_batches.id` cũ** (`status -> 'IMPORTING'`), nạp tiếp bằng `INSERT INTO external_ratings ... ON CONFLICT (import_batch_id, external_user_id, movie_id) DO NOTHING`, cuối cùng tính lại chính xác `ratings_loaded_count = COUNT(*)` rồi chuyển `COMPLETED`.
  - `IMPORTING`: nếu có job đang `RUNNING`, `uq_sync_jobs_running_per_source` chặn `409`; khi FastAPI khởi động lại sau crash, startup hook tự chuyển cả `sync_jobs (RUNNING)` lẫn `import_batches (IMPORTING)` mồ côi sang `FAILED` để lần chạy tiếp theo resume an toàn.

### 2.4 `P1-04` — Bảo vệ API từ đầu (Zero Unprotected Admin/Sync Mutations)
- **Trong Phase 03 (`M2`, trước khi có Auth/RBAC):** Backend chỉ mở các route đọc công khai (`GET /health`, `GET /movies`, `GET /movies/:id`, `GET /genres`, `GET /people`, `GET /people/:id`). **Không tồn tại bất kỳ HTTP mutation endpoint nào của Admin hay Sync!** Mọi thao tác import MovieLens & sync TMDb chạy qua **Python CLI nội bộ (`services/ml-engine/app/cli.py`)**.
- **Từ Phase 04 (`M3`, sau khi có Auth/RBAC):** Mới mở `POST/PATCH/DELETE /movies`, `/genres`, `/data-sources`, `/sync/jobs`, `/admin/users` — gắn `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles(ADMIN)` ngay từ commit đầu tiên và kiểm chứng bằng Supertest `401`/`403`.

### 2.5 `P2-01` — Hợp đồng ML Evaluation & Hybrid 10 điểm (Code không cần đoán)
Khóa đầy đủ tại `01-SRS.md` (`FR-14.1`) và `06-DEVELOPMENT-STANDARDS.md`:
1. **Item vector CBF:** `Train`-fitted `TfidfVectorizer` (cấm `tmdb_popularity`/`vote_*`) + multi-hot canonical `genres`, chuẩn hóa unit $L_2$ ($\|\mathbf{v}_i\|_2 = 1$).
2. **User profile & Positive/Negative:** Trọng số mean-centered $w_{u,i} = r_{u,i} - \bar{r}_u^{\text{train}}$ (fallback $r_{u,i} - 3.0$ nếu mọi rating bằng nhau); rating dương kéo $\mathbf{p}_u$ về $\mathbf{v}_i$, rating âm đẩy ra xa với hệ số giảm chấn $\beta_{\text{neg}} = 0.5$; chuẩn hóa $L_2$ (fallback trung bình các phim điểm cao nhất nếu vector chuẩn $0$); live 0-rating user dùng `user_preferred_genres`.
3. **Điểm CBF:** $\hat{S}_{\text{CBF}}(u, i) = (\mathbf{p}_u^\top \mathbf{v}_i + 1) / 2 \in [0, 1]$.
4. **Điểm CF & Unknown user/item:** `Surprise` KNN/SVD fit chỉ trên `Train`, clip về $[0.5, 5.0]$. Pure CF giữ fallback mặc định của `Surprise` (phơi bày trung thực yếu điểm cold-start); Hybrid kiểm tra `cf_eligible = (u in U_train) and (i in I_train) and (n_u_train >= 5) and (n_i_train >= 5)` và chuyển hẳn sang Pure CBF khi `False`.
5. **Chuẩn hóa 2 nguồn điểm (0 leakage):** CBF dùng $(\cos+1)/2$; CF dùng thang cố định $[r_{\min}, r_{\max}]$ ($[0.5, 5.0]$): $\hat{S}_{\text{CF}}(u, i) = \text{clip}((\hat{r}_{u,i} - r_{\min})/(r_{\max} - r_{\min}), 0, 1)$.
6. **Chọn $\alpha$:** Quét $\alpha \in \{0.0, 0.1, \dots, 1.0\}$ **chỉ trên `Validation`**, chọn $\alpha^*$ đạt `Validation NDCG@10` cao nhất (tie-break `Recall@10`, rồi `Coverage`).
7. **Luật `Test` độc lập:** Đánh giá `Test` **đúng 1 lần** sau khi khóa tham số — tuyệt đối không tinh chỉnh theo `Test`.
8. **Lát cắt Cold-Start (tính theo số tương tác trong `Train`, $\tau_u = \tau_i = 5$):** `WARM_ITEMS` ($n_i^{\text{train}} \ge 5$), `COLD_START_ITEMS` ($0 \le n_i^{\text{train}} < 5$, gồm cả $0$), `COLD_START_USERS` ($0 \le n_u^{\text{train}} < 5$, ghi tách `zeroTrainUsersCount` cho $n_u^{\text{train}} = 0$).
9. **Zero-overlap ở cấp interaction:** Không cùng cặp `(user_id, movie_id)` ở 2 split ($D_{\text{train}} \cap D_{\text{val}} = \emptyset$, v.v.); user và movie vẫn xuất hiện chung giữa các split để CF dự đoán được.
10. **Candidate set theo từng split:** `Validation` xếp hạng $C_{\text{catalog}} \setminus I_u^{\text{train}}$ *(không loại item của `Test`!)*; `Test` xếp hạng $C_{\text{catalog}} \setminus (I_u^{\text{train}} \cup I_u^{\text{val}})$. Giữ nguyên bộ 7 metric: `RMSE`, `MAE`, `Precision@K`, `Recall@K`, `NDCG@K`, `Coverage`, `Diversity` (không thêm thuật toán mới).

### 2.6 `P2-02` — Đơn giản hóa Research Lab (Python CLI Primary + Lean Web UI)
- `services/ml-engine/app/cli.py` là công cụ chạy chính cho snapshot, experiment, $\alpha$-sweep và xuất CSV/JSON (lưu trực tiếp PostgreSQL + `manifest.json` SHA-256).
- Web Research Lab (`/research/*`) chỉ tập trung xem/tạo snapshot, xem trạng thái & cấu hình experiment, so sánh metric (`Chart.js` + `protocolMatch`) và tải CSV/JSON.

### 2.7 `P2-03` — Gom gọn Roadmap thành 7 Phase theo đúng 7 Milestone (`M0` – `M6`)
Rút từ 11 micro-phase thành **7 phase gắn chặt 7 milestone** tại `07-IMPLEMENTATION-ROADMAP.md`:
- **Phase 01 (`M0`)**: Local development environment hoạt động.
- **Phase 02 (`M1`)**: Database (21 bảng) và Backend foundation hoạt động.
- **Phase 03 (`M2`)**: Movie Data Pipeline (CLI) và Read-Only Web Catalog chạy với dữ liệu thật.
- **Phase 04 (`M3`)**: Auth, RBAC, Guarded Admin/Sync APIs và User Interaction hoạt động (Secure Web MVP).
- **Phase 05 (`M4`)**: CBF và CF (`KNN`, `SVD`) baseline có kết quả thực nghiệm qua Python CLI.
- **Phase 06 (`M5`)**: Hybrid Recommendation & tích hợp end-to-end lên Web chạy trực tuyến.
- **Phase 07 (`M6`)**: Lean Research Lab UI, thực nghiệm chính thức `filtered ml-25m`, Deployment & nghiệm thu.

---

## 3. Tài liệu và mục đã thay đổi (`v2.0.0 -> v2.0.1`)

| Tài liệu | Version | Các mục thay đổi thực chất |
| :--- | :---: | :--- |
| [docs/01-SRS.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/01-SRS.md) | `2.0.0 -> 2.0.1` | Sec. 1.2 (khóa `ml-latest-small` dev/CI, `filtered ml-25m` benchmark), `FR-08` (single primary stats batch), `FR-13` (thứ tự 7 bước, CLI trước Auth, batch resume), `FR-14` (hợp đồng ML/Hybrid 10 điểm), `FR-15` (CLI-first + lean Web Research Lab). |
| [docs/02-SYSTEM-ARCHITECTURE.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/02-SYSTEM-ARCHITECTURE.md) | `2.0.0 -> 2.0.1` | Sec. 2.5 (Mermaid sync mới: CLI trước Auth, Retry trong Fetch, single primary stats), Sec. 3.1/3.3 (`cli.py`, lean Research Lab), Sec. 4 (`ADR-004`, `ADR-005`, `ADR-007`). |
| [docs/03-DATA-ACQUISITION.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/03-DATA-ACQUISITION.md) | `2.0.0 -> 2.0.1` | Sec. 2.2 (khóa dataset, quy tắc `links.csv` & xung đột, giữ phim thiếu TMDb, single primary stats batch), Sec. 3 (sửa Mermaid & thứ tự 7 bước với Inline Retry ở Bước 2, lỗi transient vs. permanent, `PARTIAL_SUCCESS` & cursor, khôi phục `import_batches` `COMPLETED`/`FAILED`/`IMPORTING`, 5 bộ test pipeline). |
| [docs/04-DATABASE-DESIGN.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/04-DATABASE-DESIGN.md) | `2.0.0 -> 2.0.1` | Sec. 1.2, ERD 2.1/2.2, Table 4 `movies` (`movielens_stats_batch_id`), Table 15 `import_batches` (`batch_purpose`, `is_primary_stats_source`, `uq_import_batches_single_primary_stats`, crash-resume), Sec. 5 (đồng bộ Phase 07 `M6`). Giữ nguyên **21 bảng**. |
| [docs/05-API-SPECIFICATION.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/05-API-SPECIFICATION.md) | `2.0.0 -> 2.0.1` | Sec. 1.2 (cổng bảo mật M2 read-only vs. M3 guarded Admin/Sync), Sec. 2.3 (`movielensStatsBatchId`, gắn nhãn M3+ cho Admin CRUD), Sec. 2.6 (`batchPurpose`, `isPrimaryStatsSource`), Sec. 2.7 (CLI-first Research Lab). |
| [docs/06-DEVELOPMENT-STANDARDS.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/06-DEVELOPMENT-STANDARDS.md) | `2.0.0 -> 2.0.1` | Sec. 1 (bổ sung `app/cli.py`), Sec. 2 (quy tắc ML 10 điểm), Sec. 5 (bổ sung test cases cho `P1-01..03` & `P2-01`). |
| [docs/07-IMPLEMENTATION-ROADMAP.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/07-IMPLEMENTATION-ROADMAP.md) | `2.0.0 -> 2.0.1` | Tái cấu trúc gọn từ 11 phases thành **7 Milestone Phases (`Phase 01 [M0]` – `Phase 07 [M6]`)** kèm đủ 7 mục bắt buộc/phase, lệnh build/test thực tế, cổng bảo mật M2/M3 và CLI-first ML. |
| [docs/08-TOOLING-PLAN.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/08-TOOLING-PLAN.md) | `2.0.0 -> 2.0.1` | Đồng bộ cột phase trong bảng dependency từ 11 phases sang **7 Milestone Phases (`M0`–`M6`)**. |
| [docs/09-BLUEPRINT-REVIEW-AND-DECISIONS.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/09-BLUEPRINT-REVIEW-AND-DECISIONS.md) | `2.0.0 -> 2.0.1` | Tổng hợp bản vá `v2.0.1`, cập nhật `ADR-003..007`, `UNRES-05`, ma trận nhất quán chéo `v2.0.1` và đề xuất sẵn sàng Phase 01. |
| [docs/PROMPT-01.12-IMPLEMENTATION-REPORT.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/PROMPT-01.12-IMPLEMENTATION-REPORT.md) | *(Mới)* | Báo cáo kỹ thuật & đánh giá Implementation Readiness bắt buộc theo PROMPT 01.12 Sec. 11. |
| *Tài liệu lịch sử không sửa:* | — | `PROJECT_AUDIT.md` (`1.3.0`), `PROMPT-01.10-IMPLEMENTATION-REPORT.md` (`1.10.0`), `PROMPT-01.11-IMPLEMENTATION-REPORT.md` (`2.0.0`) giữ nguyên vẹn. |

---

## 4. Những vấn đề đã giải quyết hoàn chỉnh trong `v2.0.1`
- Toàn bộ **4/4 lỗi P1** (`P1-01` MovieLens mapping & dataset roles, `P1-02` single primary stats batch aggregation, `P1-03` inline Fetch retry + crash-safe `import_batches` resume, `P1-04` zero unprotected Admin/Sync APIs).
- Toàn bộ **3/3 mục P2** (`P2-01` hợp đồng toán học ML/Hybrid 10 điểm, `P2-02` CLI-first Research Lab + lean Web UI, `P2-03` Roadmap 7 Milestone Phases `M0`–`M6`).
- Không phát sinh thêm bất kỳ tầng kiến trúc mới hay bảng DB mới nào (giữ nguyên **21 bảng**, **8 module NestJS**, **1 FastAPI**, **PostgreSQL 16**, **0 Redis/APScheduler bắt buộc**).

---

## 5. Những vấn đề còn chờ người có thẩm quyền phê duyệt
- **`UNRES-04` (Trưởng nhóm):** Xác nhận xóa tệp ngoài đề tài `B03-TMĐT_NH-ĐHĐL_2025(1).docx` khi khởi tạo Phase 01 (`M0`).
- **`UNRES-05` (Trưởng nhóm / GVHD):** Các mặc định kỹ thuật MVP đã được khóa sạch (`filtered ml-25m` làm benchmark chính, không dùng `ml-1m`, không dùng dense embedding trong MVP); nếu hội đồng/GVHD muốn bổ sung thêm mở rộng ngoại tuyến nào ngoài phạm vi MVP cho khóa luận cuối cùng, cần xác nhận bằng văn bản trước Phase 05 (`M4`).
- **Quyết định mở Phase 01:** Trưởng nhóm phê duyệt chuyển từ giai đoạn Blueprint sang lập trình **Phase 01 (`M0`)**.

---

## 6. Những điểm chưa thể xác minh (Trung thực tuyệt đối)
- **`UNRES-01`:** Chưa chạy kiểm chứng thực tế Docker Desktop WSL2 daemon và chuyển sang Node 22 LTS (host hiện đang cài non-LTS Node `v26.15.0`).
- **`UNRES-02`:** Chưa build thực tế `scikit-surprise` + `numpy<2.0` trong Linux Docker `python:3.11-slim`.
- **`UNRES-03`:** Chưa viết code, chưa tạo `schema.prisma`/migration, chưa cài dependency và **chưa chạy bất kỳ lệnh build hay test nào** (`Vitest`, `Jest`, `Supertest`, `Pytest`, backup/restore drill đều mới ở trạng thái *Thiết kế*).

| Giai đoạn | Trạng thái hiện tại (`v2.0.1`) |
| :--- | :---: |
| Thiết kế & đồng bộ hợp đồng kỹ thuật (`01`–`09`) | ✅ **HOÀN TẤT (`v2.0.1`)** |
| Viết source code / `schema.prisma` / migration | ❌ **CHƯA THỰC HIỆN** |
| Chạy build / test tự động (`Jest`/`Vitest`/`Pytest`) | ❌ **CHƯA THỰC HIỆN** |
| Nghiệm thu chạy thực tế | ❌ **CHƯA THỰC HIỆN** |

---

## 7. Đánh giá Implementation Readiness

Toàn bộ **4 lỗi P1** và **3 mục P2** đã được xử lý triệt để, 9 tài liệu Blueprint sống (`01`–`09`) khớp hợp đồng 100% ở phiên bản `v2.0.1` trên **21 bảng DB / 8 module NestJS / 1 FastAPI / 7 Milestone Phases (`M0`–`M6`)** mà không phát sinh thêm bất kỳ lớp kiến trúc phức tạp nào. Hai nhóm SE và DS có đủ hợp đồng API, DB, pipeline, bảo mật và toán học ML để bắt tay vào code ngay mà không cần tự suy đoán.

**Đề xuất trạng thái kết thúc giai đoạn thiết kế:**

> **`READY FOR PHASE 01 — PROJECT SETUP`**

*(Dừng hoàn toàn tại đây — không viết code, không cài package, không tạo migration hay khởi tạo Git/Docker cho đến khi nhận lệnh bắt đầu Phase 01.)*
