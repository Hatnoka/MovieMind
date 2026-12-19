# MovieMind — PROMPT 01.10 Implementation Report

**Document ID:** `MM-RPT-01.10`
**Blueprint Release:** `v1.10.0` *(Month-Scoped Coverage, Archive Lease Fencing & Single Authoritative Global Ledger Tip — `R8-05..R8-07`)*
**Date:** 2026-12-19
**Execution Mode:** Strictly **DOCUMENTATION-ONLY** (Markdown files in `docs/` only)
**Phase 01 Status:** **`PENDING INDEPENDENT REVIEW`** *(NOT self-marked PASS; Phase 02 NOT started; no PROMPT 02 created)*

---

## 1. Danh sách tài liệu đã đọc & Governance Check

### 1.1 Governance Files Check
- **`AGENTS.md`:** **Không tồn tại** trong workspace `d:\NCKH PHASE 2- PROJECT 3` *(ghi nhận trung thực; không tự tạo hoặc suy đoán nội dung)*.
- **`PROMPT 0`:** **Không tồn tại** dưới dạng file trong workspace `d:\NCKH PHASE 2- PROJECT 3` *(ghi nhận trung thực; không tự tạo hoặc suy đoán nội dung)*.

### 1.2 Toàn bộ 10 tài liệu Blueprint v1.9.0 đã đọc trước khi hiệu chỉnh
1. [docs/PROJECT_AUDIT.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/PROJECT_AUDIT.md) (`v1.3.0`)
2. [docs/01-SRS.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/01-SRS.md) (`v1.9.0 -> v1.10.0`)
3. [docs/02-SYSTEM-ARCHITECTURE.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/02-SYSTEM-ARCHITECTURE.md) (`v1.9.0 -> v1.10.0`)
4. [docs/03-DATA-ACQUISITION.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/03-DATA-ACQUISITION.md) (`v1.9.0 -> v1.10.0`)
5. [docs/04-DATABASE-DESIGN.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/04-DATABASE-DESIGN.md) (`v1.9.0 -> v1.10.0`)
6. [docs/05-API-SPECIFICATION.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/05-API-SPECIFICATION.md) (`v1.9.0 -> v1.10.0`)
7. [docs/06-DEVELOPMENT-STANDARDS.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/06-DEVELOPMENT-STANDARDS.md) (`v1.9.0 -> v1.10.0`)
8. [docs/07-IMPLEMENTATION-ROADMAP.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/07-IMPLEMENTATION-ROADMAP.md) (`v1.9.0 -> v1.10.0`)
9. [docs/08-TOOLING-PLAN.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/08-TOOLING-PLAN.md) (`v1.3.0`)
10. [docs/09-BLUEPRINT-REVIEW-AND-DECISIONS.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/09-BLUEPRINT-REVIEW-AND-DECISIONS.md) (`v1.9.0 -> v1.10.0`)

---

## 2. Danh sách file đã sửa và Version Trước / Sau

Chỉ nâng version những tài liệu thực sự thay đổi nội dung kỹ thuật cho `R8-05`, `R8-06`, `R8-07`; **không nâng version hình thức** với 2 tài liệu không bị tác động (`PROJECT_AUDIT.md`, `08-TOOLING-PLAN.md`):

| Tài liệu | Version Trước | Version Sau | Trạng thái | Tóm tắt thay đổi kỹ thuật |
| :--- | :---: | :---: | :---: | :--- |
| `docs/03-DATA-ACQUISITION.md` | `1.9.0` | **`1.10.0`** | **Modified (Core Spec)** | Bổ sung `.fencing_epoch.json`, điều kiện `VERIFIED_EMPTY_MONTH` strictly month-scoped (`per_month_breakdown[M]`), per-scope interval union + **8 worked examples** (`R8-05`); giao thức lease acquisition/20s dual renewal/expiration/fencing + **6-case concurrency matrix** (`R8-06`); single authoritative `__ARCHIVE_LEDGER_GLOBAL__` row, 2-row lock order, mismatch recovery + **3-source interleaved example** (`R8-07`); cập nhật Sec. 6 thêm `SYSTEM_INTERNAL`. |
| `docs/04-DATABASE-DESIGN.md` | `1.9.0` | **`1.10.0`** | **Modified (Core Schema)** | Table 21 `data_sources`: bổ sung `source_type = 'SYSTEM_INTERNAL'`, `CHECK (source_type != 'SYSTEM_INTERNAL' OR is_enabled = FALSE)`, reserved row `code = '__ARCHIVE_LEDGER_GLOBAL__'`, tách rõ global `sync_cursor_json` vs. per-source `sync_cursor_json`; Table 22 `sync_jobs.resume_cursor`: tách `requested_slices_utc`, `completed_slices_utc` và bộ đếm theo tháng (`month_*_count`); Sec. 4 Retention & Archival Policy. **Giữ nguyên chính xác 34 bảng.** |
| `docs/01-SRS.md` | `1.9.0` | **`1.10.0`** | **Modified** | Đồng bộ `FR-17.3` mục 4 với `R8-05` (month-scoped `per_month_breakdown[M]` & exact per-scope interval union), `R8-06` (`archive_lease_epoch` + `.fencing_epoch.json` + local-only `flock`), và `R8-07` (single authoritative `__ARCHIVE_LEDGER_GLOBAL__` & `GLOBAL_TIP_INCONSISTENT`). |
| `docs/02-SYSTEM-ARCHITECTURE.md` | `1.9.0` | **`1.10.0`** | **Modified** | Đồng bộ Sec. 3.3 (`evaluation/` và `acquisition/`/`pipeline/`) và `ADR-011` với `R8-05..R8-07`. |
| `docs/05-API-SPECIFICATION.md` | `1.9.0` | **`1.10.0`** | **Modified** | Sec. 2.11: ẩn `__ARCHIVE_LEDGER_GLOBAL__` khỏi `GET /api/v1/data-sources` mặc định, chặn `POST`/`PATCH` tạo/bật/sửa `SYSTEM_INTERNAL` (`403`/`422`); Sec. 2.12: chặn `POST /api/v1/sync/jobs` trên `SYSTEM_INTERNAL` (`422 ERR_SYSTEM_INTERNAL_SOURCE_UNSYNCABLE`) và cập nhật contract `resumeCursor.coverage` theo `R8-05`; Sec. 2.14: cập nhật exporter diagnostics theo `R8-05..R8-07`. |
| `docs/06-DEVELOPMENT-STANDARDS.md` | `1.9.0` | **`1.10.0`** | **Modified** | Cập nhật Sec. 4 và Sec. 8.1 Testing Pyramid bổ sung test cases cho `R8-05` (8 month-scoped cases), `R8-06` (6 lease/fencing concurrency cases), `R8-07` (3-source interleaved & `GLOBAL_TIP_INCONSISTENT`); giữ nguyên trạng thái `TEST_CASES_DESIGNED` only trong Phase 01. |
| `docs/07-IMPLEMENTATION-ROADMAP.md` | `1.9.0` | **`1.10.0`** | **Modified** | Cập nhật header/Sec. 1.1–1.2 (`v1.10.0`, `PENDING INDEPENDENT REVIEW`), Phase 03 (`CHECK` cho `SYSTEM_INTERNAL` + seed disabled `__ARCHIVE_LEDGER_GLOBAL__`), Phase 06 & Phase 07 deliverables cho `R8-05..R8-07`. Giữ nguyên 12 phases & deadline `31/03/2027`. |
| `docs/09-BLUEPRINT-REVIEW-AND-DECISIONS.md` | `1.9.0` | **`1.10.0`** | **Modified** | Bổ sung Round 10 (`R8-05..R8-07`, tổng 57 findings), cập nhật `ADR-011`, `UNRES-03`, Cross-Document Consistency Matrix `v1.10.0`, 5-stage Regression Evidence Table và Gate #1. |
| `docs/08-TOOLING-PLAN.md` | `1.3.0` | **`1.3.0`** | **Unchanged** | Không bị tác động bởi `R8-05..R8-07`; giữ nguyên version, không nâng hình thức. |
| `docs/PROJECT_AUDIT.md` | `1.3.0` | **`1.3.0`** | **Unchanged** | Không bị tác động bởi `R8-05..R8-07`; giữ nguyên version, không nâng hình thức. |
| `docs/PROMPT-01.10-IMPLEMENTATION-REPORT.md` | *(Mới)* | **`1.10.0`** | **Created** | Báo cáo triển khai bắt buộc theo PROMPT 01.10 Sec. 6. |

---

## 3. R8-05 — Điều kiện `VERIFIED_EMPTY_MONTH` theo từng tháng & 8 Worked Examples

### 3.1 Giải quyết mâu thuẫn & Cấu trúc `per_month_breakdown[YYYY-MM]`
Mâu thuẫn của `v1.9.0` (kiểm tra tổng `fetched_count == 0` của job trong khi cho phép job phủ 2 tháng có `fetched = 120` ở tháng sau nhưng tháng đầu rỗng) được loại bỏ triệt để bằng cách **tách hoàn toàn toàn bộ chỉ số và cửa sổ thời gian vào `sync_jobs.resume_cursor.coverage.per_month_breakdown[M]`**:
- **Cửa sổ tháng UTC chuẩn:** Mỗi tháng $M = \text{YYYY-MM}$ có khoảng nửa mở $W_M = [t_M^{\text{start}}, t_M^{\text{end}}) = [\text{YYYY-MM-01T00:00:00Z}, \text{next\_month-01T00:00:00Z})$.
- **Phân biệt `requested_window_utc` và `completed_window_utc`:**
  - `requested_window_utc` / `requested_slices_utc[]`: phạm vi được lên kế hoạch quét.
  - `completed_window_utc` / `completed_slices_utc[]`: chỉ tăng tiến khi từng page/batch đã được quét và commit xong (`completed_slices_utc ⊆ requested_slices_utc`). **Chỉ `completed_slices_utc` mới được tính vào coverage; `requested_slices_utc` KHÔNG BAO GIỜ được dùng để chứng minh đã quét xong.**
- **Cấu trúc `per_month_breakdown[M]` (bắt buộc cho mọi tháng $M$ giao với `requested_window_utc`):**
  ```json
  {
    "requested_slices_utc": [["2026-08-01T00:00:00Z", "2026-09-01T00:00:00Z"]],
    "completed_slices_utc": [["2026-08-01T00:00:00Z", "2026-09-01T00:00:00Z"]],
    "endpoint_scopes_completed": ["changes", "details"],
    "pagination_complete": true,
    "month_fetched_count": 0,
    "month_inserted_count": 0,
    "month_skipped_count": 0,
    "month_failed_count": 0,
    "month_eligible_raw_record_count": 0
  }
  ```
- **Cấm tuyệt đối dùng tổng job nhiều tháng:** Các cột tổng `sync_jobs.records_fetched`, `records_inserted`, `records_failed` KHÔNG ĐƯỢC dùng để kết luận trạng thái của một tháng đơn lẻ $M$. Job phủ nhiều tháng gán từng bản ghi theo đúng tháng UTC của `fetched_at` vào `per_month_breakdown[M]`.

### 3.2 Quy tắc hợp nhất nhiều job & 5 điều kiện bắt buộc cho `VERIFIED_EMPTY_MONTH`
Gọi $J_M$ là tập tất cả các `sync_jobs` của `data_source_id` có giao với tháng $M$, và $S_{\text{req}}(\text{source})$ là tập đầy đủ các endpoint scope bắt buộc của nguồn:
1. **Tập job đủ điều kiện đóng góp coverage cửa sổ ($J_M^{\text{ok}} \subseteq J_M$):** Job $j$ đóng góp vào phủ cửa sổ cho scope $s \in S_{\text{req}}$ **CHỈ KHI**: `j.status == 'COMPLETED'` AND `b_j.pagination_complete == true` AND `b_j.month_failed_count == 0` AND `s ∈ b_j.endpoint_scopes_completed` (với $b_j = j.\text{per\_month\_breakdown}[M]$). Chỉ lấy các đoạn `b_j.completed_slices_utc` đã cắt gọn trong $W_M$.
2. **Hợp nhất khoảng theo từng scope độc lập (Per-Scope Exact Closed Interval Union):** Với **TỪNG** scope $s \in S_{\text{req}}$ riêng rẽ, sắp xếp các khoảng tăng dần theo `start` và hợp nhất CHỈ khi chạm hoặc chồng lấn (`next.start <= cur.end -> cur.end = max(cur.end, next.end)`):
   - *Overlap / Duplicate coverage:* Gộp sạch thành 1 khoảng duy nhất mà không đếm trùng.
   - *Gap (dù chỉ 1 giây hoặc 1 giờ):* Cho ra $\ge 2$ khoảng rời nhau $\neq [[t_M^{\text{start}}, t_M^{\text{end}})]$ -> **THẤT BẠI** (`PARTIAL_COLLECTION`). **KHÔNG BAO GIỜ cộng tổng độ dài các khoảng chồng lấn để ngụy tạo 100% coverage!**
   - *Missing scope / Failed page / Pagination incomplete:* Job vi phạm bị loại khỏi $J_M^{\text{ok}}$ (hoặc thiếu trong scope đó) nên scope không đạt $W_M$ trừ khi có job backfill hoàn chỉnh khác quét lại 100% khoảng lỗi sạch hoàn toàn (`month_failed_count == 0`, `pagination_complete == true`).
3. **5 Điều kiện bắt buộc đồng thời cho `VERIFIED_EMPTY_MONTH` trên tháng $M$:**
   - **(i) Closed Month:** `NOW() >= t_M^{end}`.
   - **(ii) 100% Per-Scope Window Union:** Với mọi $s \in S_{\text{req}}$, hợp khoảng của $J_M^{\text{ok}}$ bằng chính xác `[[t_M^{start}, t_M^{end})]`.
   - **(iii) Strictly Month-Scoped Zero Capture Across ALL $j \in J_M$ (kể cả job `FAILED`/`PARTIAL_SUCCESS`/retry cũ!):**
     $$\sum_{j \in J_M} b_j.\text{month\_fetched\_count} = 0 \;\land\; \sum_{j \in J_M} b_j.\text{month\_inserted\_count} = 0 \;\land\; \sum_{j \in J_M} b_j.\text{month\_eligible\_raw\_record\_count} = 0$$
   - **(iv) Zero Live PG & No Prior Archive:** Đếm live PostgreSQL `raw_source_records` cho `(data_source_id, M)` bằng `0` **VÀ** không có bất kỳ entry `ARCHIVED_COMPLETE` / `ARCHIVING_PREPARED` nào trước đó cho `(data_source_id, M)` *(bảo đảm 0 dòng PostgreSQL sau pruning KHÔNG BAO GIỜ bị hiểu nhầm là bằng chứng tháng rỗng!)*.
   - **(v) Durable Ledger Commit:** Ghi sự kiện `VERIFIED_EMPTY_MONTH` (kèm `collection_evidence` theo tháng) qua giao thức commit có PostgreSQL Authority + `pending_fs_finalize` -> Phase 3.

### 3.3 Bảng 8 Worked Examples Bắt Buộc (`M = 2026-08`, $W_M = [\text{2026-08-01T00:00:00Z}, \text{2026-09-01T00:00:00Z})$, $S_{\text{req}} = \{\text{changes}, \text{details}\}$)

| # | Kịch bản kiểm chứng | Dữ liệu đầu vào `per_month_breakdown["2026-08"]` & Phép hợp nhất khoảng | Trạng thái Tháng / Ledger | Kết quả Exporter |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **1 job phủ 2 tháng (`2026-08` rỗng, `2026-09` có 120 bản ghi)** | `J1` (`COMPLETED`, tổng job `records_fetched = 120`): `2026-08` có `completed_slices_utc = [W_M]`, đủ `["changes","details"]`, `pagination_complete = true`, `month_fetched = 0`, `month_failed = 0`, PG `2026-08` = `0`, chưa từng archive; `2026-09` có `month_fetched = 120`. | `2026-08` -> **`VERIFIED_EMPTY_MONTH`**; `2026-09` -> `ARCHIVED_COMPLETE`. | `2026-08` được xác nhận rỗng hợp lệ -> **`UNAVAILABLE_AT_CUTOFF`** *(tổng 120 của job nhiều tháng KHÔNG làm sai lệch tháng đầu)*. |
| **2** | **2 job phủ nối tiếp 1 tháng** | `J2a` (`COMPLETED`, `[Aug-01T00:00Z..Aug-16T00:00Z)`) + `J2b` (`COMPLETED`, `[Aug-16T00:00Z..Sep-01T00:00Z)`), cả 2 đủ 2 scope, `pagination_complete = true`, `month_failed = 0`, `month_fetched = 0`. Hợp khoảng: `Aug-16 <= Aug-16` -> `[[Aug-01..Sep-01)]` cho cả 2 scope; PG = `0`. | **`VERIFIED_EMPTY_MONTH`** | **`UNAVAILABLE_AT_CUTOFF`** |
| **3** | **2 job có khoảng trống 1 giờ** | `J3a` (`COMPLETED`, `[Aug-01T00:00Z..Aug-15T12:00Z)`) + `J3b` (`COMPLETED`, `[Aug-15T13:00Z..Sep-01T00:00Z)`), cả 2 `month_fetched = 0`. Hợp khoảng ra 2 đoạn rời nhau, hổng `[Aug-15T12:00Z..Aug-15T13:00Z)`. | **`PARTIAL_COLLECTION`** *(cấm chuyển thành `VERIFIED_EMPTY_MONTH`)* | **`ARCHIVE_INTEGRITY_ERROR`** |
| **4** | **2 job overlap cùng khoảng thời gian *(4a phủ đủ vs. 4b phủ thiếu dù tổng giờ > 31 ngày)*** | *4a:* `[Aug-01..Aug-20)` + `[Aug-10..Sep-01)` (đủ scope, `pagination_complete = true`, `month_failed = 0`, `month_fetched = 0`) -> hợp khoảng khử trùng `[Aug-10..Aug-20)` ra đúng `[W_M]`. *4b:* `[Aug-01..Aug-20)` (19 ngày) + `[Aug-05..Aug-25)` (20 ngày) -> tổng độ dài 39 ngày `> 31`, nhưng hợp khoảng chỉ là `[Aug-01..Aug-25) != W_M` (thiếu Aug 25–31!). | *4a:* **`VERIFIED_EMPTY_MONTH`** \| *4b:* **`PARTIAL_COLLECTION`** | *4a:* **`UNAVAILABLE_AT_CUTOFF`** \| *4b:* **`ARCHIVE_INTEGRITY_ERROR`** *(chứng minh không cộng dồn duration overlap)*. |
| **5** | **Job có `month_fetched = 0` nhưng `month_failed_count > 0`** | `J5` (`PARTIAL_SUCCESS` hoặc `COMPLETED`) quét tháng `2026-08` với `month_fetched = 0`, `month_failed_count = 3` (3 trang HTTP 500 thất bại). `J5` bị loại khỏi $J_M^{\text{ok}}$ nên coverage = `0%`. | **`PARTIAL_COLLECTION`** | **`ARCHIVE_INTEGRITY_ERROR`** |
| **6** | **Job có `month_fetched = 0` nhưng thiếu 1 endpoint scope** | `J6` (`COMPLETED`, full `W_M`, `pagination_complete = true`, `month_failed = 0`, `month_fetched = 0`) chỉ có `endpoint_scopes_completed = ["changes"]` (thiếu `"details"`). Hợp khoảng của `"details"` = $\emptyset \neq W_M$. | **`PARTIAL_COLLECTION`** | **`ARCHIVE_INTEGRITY_ERROR`** |
| **7** | **Job `COMPLETED` nhưng `pagination_complete = false`** | `J7` (`status = 'COMPLETED'`, `requested_slices_utc = [W_M]`, `pagination_complete = false` do trang cuối bị cắt/truncated, `month_fetched = 0`). Bị loại khỏi $J_M^{\text{ok}}$; không chấp nhận `requested_slices_utc`. | **`PARTIAL_COLLECTION`** | **`ARCHIVE_INTEGRITY_ERROR`** |
| **8** | **Job retry sau khi 1 phần dữ liệu đã được thu thập trước đó** | `J8a` (`FAILED` ngày Aug-15) đã thu được `month_fetched = 15, month_inserted = 15, month_eligible = 15, month_failed = 2`. Sau đó `J8b` (`COMPLETED`, full `W_M`, đủ scope, `month_failed = 0`) thu `month_fetched = 0`. Tổng trên TOÀN BỘ $J_M$ (`J8a + J8b`): $\sum \text{month\_fetched} = 15 > 0$! | **Cấm `VERIFIED_EMPTY_MONTH`!** Nếu 15 dòng còn trong PG -> bắt buộc archive (`ARCHIVED_COMPLETE`); nếu PG = `0` mà chưa có `ARCHIVED_COMPLETE` -> **`MISSING_OR_UNVERIFIED`**. | Nếu PG = `0` & chưa archive -> **`ARCHIVE_INTEGRITY_ERROR`** *(dữ liệu đã mất/prune không bao giờ qua mặt thành tháng rỗng)*. |

---

## 4. R8-06 — Giao thức Archive Lease Renewal, Monotonic Fencing & Concurrency Matrix

### 4.1 Phạm vi rõ ràng của `flock` và Nguồn Fencing Token
- **KHÔNG xem `flock` là fencing liên máy:** OS `flock(storage/archive/raw/.archive_ledger.lock)` được khóa rõ là **chỉ phục vụ local file serialization trên cùng 1 host** (tránh hai process local chen byte khi append file). Nó **KHÔNG BAO GIỜ** được xem là cơ chế fencing liên máy hoặc thay thế fencing token!
- **Nguồn Fencing Monotonic duy nhất (`archive_lease_epoch`):** Lưu tại PostgreSQL `data_sources` (dòng `__ARCHIVE_LEDGER_GLOBAL__`, trường `sync_cursor_json.archive_lease_epoch`, kiểu `BIGINT` tăng đơn điệu nghiêm ngặt `1, 2, 3, ...`), phản chiếu xuống đĩa tại `storage/archive/raw/.fencing_epoch.json` (`tmp -> fsync -> rename`, chỉ tăng `new_epoch > disk_epoch`), và gắn trực tiếp vào từng sự kiện ledger (`"fencing_epoch": my_epoch`).

### 4.2 Vòng đời Lease & Kiểm tra Fencing (9 điểm kỹ thuật bắt buộc)
1. **Lease Acquisition:** Worker chạy Redis `SET lock:archive:ledger <owner_token> NX PX 60000` (`TTL = 60s`, `<owner_token> = <hostname>:<pid>:<uuid_nonce>`), sau đó thực thi nguyên tử PostgreSQL:
   ```sql
   UPDATE data_sources
   SET sync_cursor_json = jsonb_set(
         jsonb_set(
           jsonb_set(sync_cursor_json, '{archive_lease_epoch}', to_jsonb((sync_cursor_json->>'archive_lease_epoch')::bigint + 1)),
           '{lease_owner_token}', to_jsonb(:owner_token::text)
         ),
         '{lease_expires_at}', to_jsonb((NOW() + INTERVAL '60 seconds')::text)
       ),
       updated_at = NOW()
   WHERE code = '__ARCHIVE_LEDGER_GLOBAL__'
     AND (
       sync_cursor_json->>'lease_expires_at' IS NULL
       OR (sync_cursor_json->>'lease_expires_at')::timestamptz < NOW()
     )
   RETURNING (sync_cursor_json->>'archive_lease_epoch')::bigint AS my_epoch;
   ```
   Nhận được `my_epoch` xong, worker ghi nguyên tử `storage/archive/raw/.fencing_epoch.json` (`current_epoch = my_epoch`).
2. **Lease Renewal (mỗi `20s`):** Thực thi đồng thời (a) Redis Lua compare-and-pexpire (`GET == owner_token -> PEXPIRE 60000`) **VÀ** (b) PostgreSQL conditional `UPDATE ... SET lease_expires_at = NOW() + INTERVAL '60 seconds' WHERE code = '__ARCHIVE_LEDGER_GLOBAL__' AND (sync_cursor_json->>'archive_lease_epoch')::bigint = :my_epoch AND sync_cursor_json->>'lease_owner_token' = :owner_token RETURNING id`. Nếu **MỘT TRONG HAI** thất bại hoặc trả `0` rows -> đặt ngay `abort_flag = true`, dừng mọi thao tác I/O và DB!
3. **Lease Expiration:** Khi worker chết hoặc bị treo quá `60s`, cả Redis key `PX 60000` và PG `lease_expires_at` đều hết hạn, mở khóa sạch sẽ cho worker mới chiếm `epoch + 1`.
4. **Lease Ownership Verification:** Mọi thao tác gia hạn, ghi file, commit DB và giải phóng lock (Lua compare-and-delete) đều xác minh cặp `(archive_lease_epoch == my_epoch, lease_owner_token == my_token)`.
5. **Monotonic Fencing Token:** `archive_lease_epoch` tăng đơn điệu tuyệt đối trong PostgreSQL; mọi epoch cũ `< current_epoch` bị từ chối vĩnh viễn ở cả PostgreSQL lẫn `.fencing_epoch.json`.
6. **Hành vi process cũ sau khi mất lease:** Đặt `abort_flag = true`, tự hủy ngay khi phát hiện renewal fail, pre-write PG check fail, `.fencing_epoch.json` check fail, hoặc Phase 2 PG trả `0` rows (`STALE_FENCING_EPOCH`). Không được ghi tiếp ledger/catalog và không được xóa lock Redis không thuộc mình.
7. **Hành vi process mới sau khi nhận lease:** Nâng `archive_lease_epoch -> epoch + 1`, cập nhật `.fencing_epoch.json`, rồi chạy **Startup Recovery** (hoàn tất `pending_fs_finalize` còn dở, hoặc dọn/abort mọi `ARCHIVING_PREPARED` có `fencing_epoch < new_epoch` bằng sự kiện `ARCHIVE_ABORTED` hợp lệ trước khi bắt đầu partition mới).
8. **Kiểm tra fencing trước MỌI thao tác ghi ledger, catalog, finalize và DB Commit:**
   - Trước ghi ledger / `.sha256` / catalog / Phase 3 finalize: kiểm tra `abort_flag == false`, truy vấn lại PG `__ARCHIVE_LEDGER_GLOBAL__` (`archive_lease_epoch == my_epoch AND lease_expires_at > NOW() + 5s`), và bên trong local `flock` kiểm tra `.fencing_epoch.json.current_epoch == my_epoch` + `last_ledger_entry.fencing_epoch <= my_epoch`.
   - Trong Phase 2 PG Commit (`FOR UPDATE` trên `__ARCHIVE_LEDGER_GLOBAL__`): kiểm tra nguyên tử `archive_lease_epoch == :my_epoch AND lease_owner_token == :my_token AND lease_expires_at > NOW()` -> sai là rollback ngay, **0 dòng bị prune**!
9. **Xử lý Pause, Network Partition, Redis Restart & Leader Failover:**
   - *Process pause / GC stall `> 60s`:* Mất cả Redis + PG lease; bị chặn tuyệt đối bởi `epoch_B > epoch_A`.
   - *Network partition:* Renewal fail ở 20s -> `abort_flag = true`; dù tiếp tục chạy cục bộ vẫn bị chặn ở PG commit & `.fencing_epoch.json`.
   - *Redis restart (mất key sớm trước 60s):* Dù Process B chiếm được key Redis mới sớm ở `t = 25s`, điều kiện PG `WHERE lease_expires_at IS NULL OR lease_expires_at < NOW()` **CHẶN đứng Process B cho tới hết 60s**, đồng thời Process A fail renewal Redis ở chu kỳ 20s và dừng sạch -> **chống split-brain qua Redis restart!**
   - *Scheduler Leader failover:* Leader mới chiếm `lock:scheduler:leader`, chờ PG `lease_expires_at < NOW()`, chiếm `epoch + 1`, và chạy recovery theo 12-point crash matrix.

### 4.3 Crash & Concurrency Matrix (6 Kịch bản Bắt Buộc)

| # | Kịch bản Concurrency / Lỗi | Cơ chế Lease & Fencing thực thi | Kết quả an toàn được bảo đảm |
| :-: | :--- | :--- | :--- |
| **1** | **Process A giữ lease (`epoch = 10`) rồi bị pause quá TTL (`> 60s`)** | Heartbeat `20s` bỏ lỡ; tại `60s`, cả Redis `lock:archive:ledger` lẫn PG `lease_expires_at` đồng thời hết hạn. | Lease hết hạn sạch; không xảy ra deadlock vĩnh viễn; tài nguyên sẵn sàng cho takeover. |
| **2** | **Process B nhận lease mới (`epoch = 11`)** | B chạy Redis `SET NX PX 60000`, tăng nguyên tử PG `archive_lease_epoch: 10 -> 11` (`WHERE lease_expires_at < NOW()`), ghi `.fencing_epoch.json = 11`, chạy startup recovery. | Epoch tăng đơn điệu lên `11`; mọi `ARCHIVING_PREPARED` dở dang của `epoch = 10` được tiếp tục hoặc đóng sạch bằng `ARCHIVE_ABORTED`. |
| **3** | **Stale Process A (`epoch = 10`) tỉnh dậy và cố ghi ledger / catalog / DB commit** | Pre-write PG check thấy `11 != 10`; trong local `flock` thấy `.fencing_epoch.json == 11 > 10`; Phase 2 PG `WHERE archive_lease_epoch = 10` trả `0` rows (`STALE_FENCING_EPOCH`). | Process A đặt `abort_flag = true` và dừng ngay: **không ghi đè ledger/catalog, không commit DB, không prune dữ liệu gốc**. |
| **4** | **Process A (`epoch = 10`) và Process B (`epoch = 11`) đồng thời finalize cùng một partition (`seq S+2`)** | Stale A bị từ chối ở PG check, `.fencing_epoch.json` (`10 < 11`), và PG clear (`WHERE archive_lease_epoch = 10` trả `0` rows). Valid B vào `flock`, kiểm tra tail `archive_ledger.jsonl`, chỉ append `S+2` khi chưa có, cập nhật `.sha256` & catalog, rồi xóa `pending_fs_finalize` (`WHERE archive_lease_epoch = 11`). | **Không trùng lặp sự kiện `S+2`**; finalize đúng 1 lần idempotent. |
| **5** | **Redis lease renewal thất bại trong lúc đang archive *(gồm cả Redis restart / network partition / leader failover)*** | Vòng lặp 20s bắt buộc thành công **CẢ** Redis Lua `PEXPIRE` **LẪN** PG conditional `UPDATE`; hỏng 1 trong 2 -> `abort_flag = true` ngay lập tức. Nếu Redis restart sớm, PG `lease_expires_at` chặn B takeover sớm trước 60s trong khi A dừng ở mốc 20s. | **Không split-brain**, không ghi nửa vời, không prune PG trước Phase 2. |
| **6** | **Process chết sau Phase 2 `DB_COMMIT` (`S+2` đã commit, đã prune, có `pending_fs_finalize`) nhưng trước Phase 3 `FS_FINALIZE`** | Lease hết hạn tại `60s`; Process B chiếm `epoch_B = epoch_A + 1`, cập nhật `.fencing_epoch.json = epoch_B`, đọc `pending_fs_finalize != null` từ PG, chạy Phase 3 idempotent (`append S+2 -> .sha256 -> catalog COMPLETED -> clear pending_fs_finalize`). | **Không mất dữ liệu, không ghi trùng ledger**; đĩa hội tụ chính xác về commit chuẩn `S+2` của PostgreSQL. |

---

## 5. R8-07 — Single Authoritative Global Ledger Tip (`__ARCHIVE_LEDGER_GLOBAL__`)

### 5.1 Vị trí lưu duy nhất (KHÔNG thêm bảng DB mới — Giữ nguyên chính xác 34 bảng!)
- Thay vì sao chép `global_ledger_seq_no` và `global_ledger_head_chain_hash` lên nhiều dòng nguồn dữ liệu khác nhau (gây phân tán thẩm quyền) hoặc tạo bảng thứ 35 (phá vỡ ràng buộc 34 bảng), MovieMind chỉ định **DUY NHẤT một bản ghi điều phối nội bộ bị vô hiệu hóa vĩnh viễn** trong bảng hiện hữu `data_sources`:
  - `code = '__ARCHIVE_LEDGER_GLOBAL__'`
  - `source_type = 'SYSTEM_INTERNAL'`
  - `is_enabled = FALSE`, `sync_cron = NULL`
  - **Bảo vệ cấp Schema:** `CHECK (source_type != 'SYSTEM_INTERNAL' OR is_enabled = FALSE)` trong `04-DATABASE-DESIGN.md` Table 21 (seed tự động ở Phase 03 với `{ archive_lease_epoch: 0, lease_owner_token: null, lease_expires_at: null, global_ledger_seq_no: 0, global_ledger_head_chain_hash: "GENESIS" }`).
  - **Bảo vệ cấp API:** Loại khỏi `GET /api/v1/data-sources` mặc định; từ chối `POST`/`PATCH /api/v1/data-sources` (`403`/`422`) và `POST /api/v1/sync/jobs` (`422 ERR_SYSTEM_INTERNAL_SOURCE_UNSYNCABLE`).

### 5.2 Phân biệt Global Tip vs. Per-Source Tip
- **Global Tip (CHỈ tồn tại trên `__ARCHIVE_LEDGER_GLOBAL__.sync_cursor_json`):**
  - `global_ledger_seq_no`, `global_ledger_head_chain_hash` (đỉnh toàn cục của chuỗi `archive_ledger.jsonl` duy nhất), cộng với `archive_lease_epoch`, `lease_owner_token`, `lease_expires_at`.
- **Per-Source Tip (trên từng dòng nguồn thường `TMDB_V3`, `OMDB_V1`, `PUBLIC_WEB_*`):**
  - `source_last_ledger_seq_no`, `source_last_chain_hash` (đỉnh riêng của nguồn đó trong chuỗi toàn cục), cộng với `archive_timeline_start_month`, `raw_archive_watermark_at`, `archived_partitions`, `pending_fs_finalize`.
  - **Bất biến toàn cục:** `global_ledger_seq_no == max(tất cả source_last_ledger_seq_no)` VÀ mỗi per-source `(source_last_ledger_seq_no, source_last_chain_hash)` khớp chính xác entry cuối cùng của nguồn đó trên chuỗi toàn cục.

### 5.3 Transaction cập nhật hai loại Tip, Lock Scope & Thứ tự Lock (Deadlock-Free)
- Mọi Phase 2 Commit (cả `ARCHIVED_COMPLETE` lẫn `VERIFIED_EMPTY_MONTH` / `ARCHIVE_ABORTED`) thực hiện trong **1 PostgreSQL ACID Transaction duy nhất** với thứ tự lock cứng tuyệt đối để triệt tiêu deadlock:
  1. **Lock #1 (LUÔN ĐẦU TIÊN):** `SELECT id, sync_cursor_json FROM data_sources WHERE code = '__ARCHIVE_LEDGER_GLOBAL__' FOR UPDATE`
     - Xác minh `archive_lease_epoch == :my_epoch`, `lease_owner_token == :my_token`, `lease_expires_at > NOW()`, và `global_ledger_seq_no == :expected_S`.
  2. **Lock #2 (LUÔN THỨ HAI):** `SELECT id, sync_cursor_json FROM data_sources WHERE id = :target_source_id FOR UPDATE`
  3. **Cập nhật nguyên tử cả 2 dòng + Prune (nếu `ARCHIVED_COMPLETE`):**
     - Cập nhật `__ARCHIVE_LEDGER_GLOBAL__`: `global_ledger_seq_no = :new_seq`, `global_ledger_head_chain_hash = :new_hash`.
     - Cập nhật `:target_source_id`: `source_last_ledger_seq_no = :new_seq`, `source_last_chain_hash = :new_hash`, `archived_partitions`, `raw_archive_watermark_at`, `pending_fs_finalize = <exact ledger event JSON>`.
     - Nếu là `ARCHIVED_COMPLETE`: `DELETE FROM raw_source_records WHERE id = ANY(:verified_raw_record_ids) AND is_latest = FALSE AND status = 'PROCESSED'`.
     - `COMMIT`.
- **Phát hiện 2 nguồn cùng cập nhật Global Tip:** Hai nguồn bất kỳ cố commit đồng thời đều bị tuần tự hóa (serialized) tại **Lock #1 (`__ARCHIVE_LEDGER_GLOBAL__`)** — tiến trình thứ hai đọc thấy `global_ledger_seq_no != :expected_S` hoặc `archive_lease_epoch != :my_epoch` và rollback sạch không gây lost update hay fork chuỗi hash!

### 5.4 Phục hồi khi Per-Source Tip đúng nhưng Global Tip sai
- Vì cả hai dòng được cập nhật trong **cùng 1 ACID transaction**, tình huống per-source tip đúng nhưng global tip sai **KHÔNG THỂ xảy ra do crash tiến trình bình thường** — đây là dấu hiệu sửa tay DB trái phép, restore bộ phận bị lệch, hoặc lỗi phần mềm.
- **Quy tắc bắt buộc:** **KHÔNG BAO GIỜ tự động ghi đè lặng lẽ `__ARCHIVE_LEDGER_GLOBAL__`!** Startup / Exporter lập tức phát **`ARCHIVE_INTEGRITY_ERROR (GLOBAL_TIP_INCONSISTENT)`**, khóa toàn bộ thao tác ghi archive mới, và yêu cầu `SUPER_ADMIN` chạy quy trình kiểm chứng đầy đủ (xác minh toàn bộ chuỗi hash `archive_ledger.jsonl`, tất cả `archive_manifest_*.json`, và đối chiếu mọi per-source tip — hoặc khôi phục từ backup đã kiểm chứng), sau đó ghi vết bắt buộc **`ARCHIVE_GLOBAL_TIP_RECONCILED`** vào `audit_logs`.

### 5.5 Ví dụ 3 Data Sources ghi Archive xen kẽ (`TMDB_V3`, `OMDB_V1`, `PUBLIC_WEB_WIKI`)
*Trạng thái khởi tạo (Seed Phase 03):* `__ARCHIVE_LEDGER_GLOBAL__ = (epoch=0, global_seq=0, head="GENESIS")`; cả 3 nguồn ở `(source_seq=0, hash=null)`.

| Bước | Nguồn & Tháng | `epoch` | Chuỗi sự kiện ghi vào `archive_ledger.jsonl` | Thứ tự Lock Phase 2 | Global Tip (`__ARCHIVE_LEDGER_GLOBAL__`) | Per-Source Tips (`TMDB_V3` / `OMDB_V1` / `PUBLIC_WEB_WIKI`) |
| :-: | :--- | :-: | :--- | :--- | :--- | :--- |
| **1** | `TMDB_V3` (`2026-06`) | `1` | `seq=1 PREPARED (prev=GENESIS -> H1)` -> `seq=2 ARCHIVED_COMPLETE (prev=H1 -> H2)` | (1) Global -> (2) `TMDB_V3` | `(seq=2, H2)` | `(2, H2)` / `(0, null)` / `(0, null)` |
| **2** | `OMDB_V1` (`2026-06`, empty) | `2` | `seq=3 VERIFIED_EMPTY_MONTH (prev=H2 -> H3)` *(PG `pending_fs_finalize` -> Phase 3)* | (1) Global -> (2) `OMDB_V1` | `(seq=3, H3)` | `(2, H2)` / `(3, H3)` / `(0, null)` |
| **3** | `PUBLIC_WEB_WIKI` (`2026-06`) | `3` | `seq=4 PREPARED (prev=H3 -> H4)` -> `seq=5 ARCHIVED_COMPLETE (prev=H4 -> H5)` | (1) Global -> (2) `PUBLIC_WEB_WIKI` | `(seq=5, H5)` | `(2, H2)` / `(3, H3)` / `(5, H5)` |
| **4** | `TMDB_V3` (`2026-07`, xen kẽ lại) | `4` | `seq=6 PREPARED (prev=H5 -> H6)` -> `seq=7 ARCHIVED_COMPLETE (prev=H6 -> H7)` | (1) Global -> (2) `TMDB_V3` | **`(seq=7, H7)`** | **`(7, H7)`** / **`(3, H3)`** / **`(5, H5)`** |

*Kiểm chứng bất biến sau Bước 4:* `global_ledger_seq_no (7) == max(7, 3, 5)` và `H7 == ledger[7].entry_chain_hash`; mỗi nguồn giữ đúng dấu mốc cuối của chính mình (`TMDB_V3 -> 7`, `OMDB_V1 -> 3`, `PUBLIC_WEB_WIKI -> 5`). Nếu chỉnh sửa lỗi làm `global` tụt về `(5, H5)` trong khi `TMDB_V3` ở `(7, H7)` -> hệ thống lập tức báo **`ARCHIVE_INTEGRITY_ERROR (GLOBAL_TIP_INCONSISTENT)`** và ngừng ghi chờ `SUPER_ADMIN` xử lý.

---

## 6. Cross-Document Consistency Matrix & Tình trạng kiểm chứng thực tế

### 6.1 Ma trận nhất quán trên toàn bộ 10 tài liệu Blueprint (`v1.10.0`)
*(Phạm vi: Static documentation audit ONLY — không có script hay test runtime nào được tạo hoặc chạy trong Phase 01.)*

| Hạng mục đối chiếu | `AUDIT` (`1.3.0`) | `01-SRS` (`1.10.0`) | `02-ARCH` (`1.10.0`) | `03-DATA` (`1.10.0`) | `04-DB` (`1.10.0`) | `05-API` (`1.10.0`) | `06-STD` (`1.10.0`) | `07-ROAD` (`1.10.0`) | `08-TOOL` (`1.3.0`) | `09-REV` (`1.10.0`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Kiến trúc Modular Monolith NestJS + FastAPI, PG 16, Redis 7** | Aligned | Aligned | Source | Aligned | Aligned | Aligned | Aligned | Aligned | Aligned | Aligned |
| **Số bảng cố định = 34 bảng (27 Core + 7 Supporting, 0 bảng mới)** | N/A | Aligned | Aligned | Aligned | Source (`34/34`) | Aligned | Aligned | Aligned | Aligned | Aligned |
| **`R8-05`: `per_month_breakdown[M]`, `completed_slices_utc`, per-scope union & 8 worked examples** | N/A | Aligned | Aligned | Source | Source | Aligned | Aligned | Aligned | N/A | Aligned |
| **`R8-06`: Lease 60s/20s dual renewal, PG `archive_lease_epoch`, `.fencing_epoch.json`, local-only `flock` & 6-case matrix** | N/A | Aligned | Aligned | Source | Source | Aligned | Aligned | Aligned | N/A | Aligned |
| **`R8-07`: Single `__ARCHIVE_LEDGER_GLOBAL__` (`SYSTEM_INTERNAL`, `is_enabled=FALSE`), 2-row lock order, `GLOBAL_TIP_INCONSISTENT` & 3-source example** | N/A | Aligned | Aligned | Source | Source | Aligned | Aligned | Aligned | N/A | Aligned |
| **12 Phases, Phase 02 Sub-Gates & `PENDING INDEPENDENT REVIEW` sign-off** | N/A | Aligned | Aligned | Aligned | Aligned | Aligned | Aligned | Source | Aligned | Aligned |

### 6.2 Tình trạng thực tế các bộ kiểm thử hồi quy (Trung thực tuyệt đối theo `R8-04`)
**Không tuyên bố bất kỳ test nào đã thực thi hoặc đã pass trong Phase 01:**

| Bộ kiểm thử thiết kế | `TEST_CASES_DESIGNED` | `SCRIPT_IMPLEMENTED` | `TEST_EXECUTED` | `TEST_PASSED` | `EVIDENCE_RECORDED` | Giai đoạn chạy thực tế |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **10 Watchdog Gate & `PTTL` Cases (`R6-03`, `R6-06`, `R7-01`)** | ✅ YES | ❌ NO | ❌ NO | ❌ NO | ❌ NO | Phase 06 |
| **Split Allocation & Per-View Coverage (`R5-01..R6-02`)** | ✅ YES | ❌ NO | ❌ NO | ❌ NO | ❌ NO | Phase 07 |
| **8 Month-Scoped `VERIFIED_EMPTY_MONTH` Cases (`R8-05`)** | ✅ YES | ❌ NO | ❌ NO | ❌ NO | ❌ NO | Phase 06 & 07 |
| **6 Archive Lease & Monotonic Fencing Cases (`R8-06`)** | ✅ YES | ❌ NO | ❌ NO | ❌ NO | ❌ NO | Phase 06 |
| **3-Source Interleaved Global Tip & `GLOBAL_TIP_INCONSISTENT` (`R8-07`)** | ✅ YES | ❌ NO | ❌ NO | ❌ NO | ❌ NO | Phase 06 & 07 |
| **12 Archive Crash Points & 9 Bijection Invariants (`R7-03`, `R8-02`)** | ✅ YES | ❌ NO | ❌ NO | ❌ NO | ❌ NO | Phase 06 & 07 |
| **Backup Verification & Clean-Slate Restore Drill (`R6-05`)** | ✅ YES | ❌ NO | ❌ NO | ❌ NO | ❌ NO | Phase 12 |

---

## 7. Các vấn đề chưa giải quyết (Giữ nguyên Governance Items)

Toàn bộ 5 mục `UNRES-01` – `UNRES-05` trong [09-BLUEPRINT-REVIEW-AND-DECISIONS.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/09-BLUEPRINT-REVIEW-AND-DECISIONS.md) Sec. 5 được **giữ nguyên chưa giải quyết** (không tự ý quyết định thay người có thẩm quyền):
- **`UNRES-01`:** Runtime verification của Docker Desktop WSL2 daemon và Node 22 LTS (Phase 02).
- **`UNRES-02`:** Build compatibility của `scikit-surprise` + `numpy<2.0` trong Linux Dockerfile Python 3.11/3.12 (Phase 08).
- **`UNRES-03`:** Thực thi kiểm chứng live trên PostgreSQL 16 + Redis 7 cho toàn bộ CHECK constraints (bao gồm `SYSTEM_INTERNAL` `is_enabled=FALSE`), junction ownership transfer, `A -> B -> A`, Watchdog gate, 8 month-scoped cases, 6 fencing cases, 3-source global tip, 12 crash points, 9 bijection invariants, backup/restore drill và SQLAlchemy parity (Phases 03, 06, 07, 12).
- **`UNRES-04`:** Chờ team lead quyết định xử lý file ngoài phạm vi `B03-TMĐT_NH-ĐHĐL_2025(1).docx` (Phase 02).
- **`UNRES-05`:** Chờ team lead / GVHD ký duyệt bằng văn bản: (a) lựa chọn scaled MovieLens benchmark (`filtered ml-25m` khuyến nghị vs. `ml-1m`), (b) phạm vi so sánh offline dense-embedding bổ sung cho RQ2 (ngoài runtime stack), (c) có kích hoạt `Scrapy` tùy chọn cho nguồn web công khai hợp lệ hay không.

---

## 8. Xác nhận tuân thủ ranh giới DOCUMENTATION-ONLY

Xác nhận đã kiểm tra sạch workspace `d:\NCKH PHASE 2- PROJECT 3`:
- **KHÔNG** viết hoặc sửa bất kỳ mã nguồn ứng dụng nào (`apps/`, `services/` không tồn tại).
- **KHÔNG** tạo bất kỳ script kiểm thử, script backup, script migration hay scratch script nào.
- **KHÔNG** tạo hoặc sửa `schema.prisma`, SQL schema hay migration.
- **KHÔNG** cài đặt package/dependency (`package.json`, `pyproject.toml` không tồn tại).
- **KHÔNG** khởi tạo PostgreSQL, Redis, Docker hay môi trường chạy.
- **KHÔNG** chạy `git init`, `git commit`, `git push` (`.git/` không tồn tại).
- **KHÔNG** xóa, di chuyển hoặc đổi tên bất kỳ file gốc nào.
- **Giữ nguyên 100% kiến trúc đã khóa:** NestJS Modular Monolith + 1 FastAPI ML & Data Service, PostgreSQL 16, Redis 7, chính xác **34 bảng**, **12 phases**, tech stack và deadline `31/03/2027`.

---

## 9. Xác nhận trạng thái Phase 01 & Điểm dừng

- Trạng thái Phase 01 hiện tại vẫn là **`PENDING INDEPENDENT REVIEW`** *(đồng bộ trên cả `07-IMPLEMENTATION-ROADMAP.md` và `09-BLUEPRINT-REVIEW-AND-DECISIONS.md`)*.
- **KHÔNG** tự kết luận Phase 01 `PASS`.
- **KHÔNG** mở hoặc triển khai Phase 02.
- **KHÔNG** tạo PROMPT 02.
- Dừng hoàn toàn tại đây và bàn giao toàn bộ Blueprint `v1.10.0` cùng báo cáo này cho vòng **Independent Review**.
