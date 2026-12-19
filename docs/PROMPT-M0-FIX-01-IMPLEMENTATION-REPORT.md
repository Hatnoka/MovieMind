# MovieMind — PROMPT M0-FIX-01 Implementation Report

**Document ID:** `MM-RPT-M0-FIX-01`
**Milestone:** Phase 01 (`M0`) — Targeted Patch: PostgreSQL Port Configuration Sync
**Date:** 2026-12-19
**Scope:** Chỉ đồng bộ cấu hình cổng PostgreSQL host (`5433`) và giữ nguyên cổng nội bộ Docker (`5432`). Không sửa schema, migration, dependency, code nghiệp vụ hay cấu hình dự án khác; không commit/push Git; không mở M1.

---

## 1. Danh sách file đã sửa

| # | File | Phạm vi Git | Trạng thái |
| :-: | :--- | :---: | :---: |
| 1 | [docker-compose.yml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docker-compose.yml) | Tracked (chưa commit) | **Updated** |
| 2 | [.env.example](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/.env.example) | Tracked (chưa commit) | **Updated** |
| 3 | `.env` *(local environment file)* | **Git-ignored** (`.gitignore:2:.env`) | **Updated** *(không ghi secret vào báo cáo)* |
| 4 | [docs/PROMPT-M0-FIX-01-IMPLEMENTATION-REPORT.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/PROMPT-M0-FIX-01-IMPLEMENTATION-REPORT.md) | Tracked (chưa commit) | **Created** |

---

## 2. Nội dung thay đổi

### 2.1 `docker-compose.yml`
- **Trước:** Hardcode `- "5433:5432"` tại `services.postgres.ports`.
- **Sau:** Tham số hóa bằng biến môi trường:
  ```yaml
  ports:
    - "${POSTGRES_PORT:-5433}:5432"
  ```
- **Internal Docker Networking:** Giữ nguyên cổng nội bộ PostgreSQL `5432` và giữ nguyên `services.ml-engine.environment.DATABASE_URL` trỏ về `@postgres:5432/${POSTGRES_DB:-moviemind}`. Đã rà soát toàn bộ `apps/`, `services/`, `infra/` — không có service nội bộ nào sử dụng cổng `5433`.

### 2.2 `.env.example`
- Cập nhật `POSTGRES_PORT=5432` -> `POSTGRES_PORT=5433`.
- Cập nhật `DATABASE_URL` cho kết nối từ host: `localhost:5432` -> `localhost:5433` (`postgresql://moviemind:change_me_local_dev_only@localhost:5433/moviemind?schema=public`).
- Giữ nguyên username (`moviemind`), tên DB (`moviemind`) và placeholder password hiện tại.

### 2.3 `.env` (Local — Git-ignored)
- Chỉ cập nhật `POSTGRES_PORT` thành `5433` và điều chỉnh phần cổng host trong `DATABASE_URL` sang `localhost:5433`.
- **Không hiển thị hoặc ghi giá trị mật khẩu/secrets vào báo cáo**; đã kiểm chứng `.env` nằm trong `.gitignore` (`git check-ignore -v .env` -> `.gitignore:2:.env`).

---

## 3. Lý do thay đổi

1. Container `moviemind-postgres` đang chạy ổn định với ánh xạ `localhost:5433 -> container:5432` để tránh xung đột cổng `5432` trên máy host.
2. Việc hardcode `"5433:5432"` trong `docker-compose.yml` trong khi `.env.example` và `.env` vẫn để `POSTGRES_PORT=5432` và `localhost:5432` sẽ khiến Prisma/NestJS (khi chạy trên host từ M1) kết nối sai cổng hoặc ghi đè cấu hình không nhất quán giữa các máy thành viên.
3. Giữ nguyên hostname `postgres` và cổng `5432` cho kết nối nội bộ giữa các container trong mạng Docker Compose (`ml-engine -> postgres:5432`) là bắt buộc vì ánh xạ `5433` chỉ áp dụng ở phía host.

---

## 4. Kết quả từng kiểm thử bắt buộc

| # | Kiểm thử | Lệnh đã chạy | Kết quả thực tế | Trạng thái |
| :-: | :--- | :--- | :--- | :---: |
| 1 | Kiểm tra cú pháp Compose | `docker compose config -q` | Exit `0` | **PASS** |
| 2 | Kiểm tra port mapping & internal URL sau khi render | `docker compose config` *(lọc `published`/`target`/`postgres:5432`)* | `postgres`: `published: "5433"` -> `target: 5432` (`tcp`); `ml-engine`: giữ nguyên `@postgres:5432/moviemind` | **PASS** |
| 3 | Khởi chạy / giữ nguyên PostgreSQL | `docker compose up -d postgres` | `Container moviemind-postgres Running` (Exit `0`, không tái tạo container) | **PASS** |
| 4 | Kiểm tra trạng thái container | `docker compose ps` | `moviemind-postgres` (`postgres:16-alpine`), `Up 5 minutes (healthy)`, `0.0.0.0:5433->5432/tcp, [::]:5433->5432/tcp` | **PASS** |
| 5 | Kiểm tra sẵn sàng kết nối PostgreSQL | `docker compose exec -T postgres pg_isready -U moviemind -d moviemind` | `/run/postgresql:5432 - accepting connections` (Exit `0`) | **PASS** |
| 6 | Kiểm tra extensions `pg_trgm` & `pgcrypto` | `docker compose exec -T postgres psql -U moviemind -d moviemind -c "SELECT extname, extversion FROM pg_extension WHERE extname IN ('pg_trgm', 'pgcrypto') ORDER BY extname;"` | `pg_trgm 1.6`, `pgcrypto 1.3` (`2 rows`, Exit `0`) | **PASS** |
| 7 | Kiểm tra bảo vệ `.env` trong Git | `git check-ignore -v .env` | `.gitignore:2:.env` (Exit `0`, `.env` không nằm trong `git status`) | **PASS** |

---

## 5. Xác nhận giữ nguyên dữ liệu PostgreSQL

- **KHÔNG** xóa container `moviemind-postgres`, **KHÔNG** chạy `docker compose down -v`, **KHÔNG** xóa hay tạo lại volume dữ liệu.
- Xác minh thực tế bằng `docker inspect moviemind-postgres`:
  - `Status=running`, `StartedAt=2026-12-19T04:19:22Z` *(container chạy liên tục từ trước khi áp dụng bản vá, không bị recreate)*.
  - Persistent volume `nckhphase2-project3_moviemind_pgdata` vẫn gắn nguyên vẹn tới `/var/lib/postgresql/data`.

---

## 6. Những kiểm thử chưa thực hiện

Trong phạm vi giới hạn của **PROMPT M0-FIX-01** (chỉ sửa cấu hình PostgreSQL port):
- **Chưa chạy** kiểm thử kết nối TCP trực tiếp từ tiến trình Prisma/NestJS trên host vào `localhost:5433` *(Prisma schema và kết nối DB sẽ được triển khai ở M1)*.
- **Chưa chạy** `docker compose run --rm ml-engine ruff check app tests` và `docker compose run --rm ml-engine pytest` *(build image `ml-engine` + `scikit-surprise` nằm ngoài phạm vi sửa port PostgreSQL của patch này)*.
- **Chưa chạy lại** `pnpm lint` / `pnpm test` / `pnpm build` vì không có bất kỳ file code TypeScript/Vue/Python nào bị thay đổi trong patch này.

---

**Điểm dừng:** Đã hoàn tất đầy đủ **PROMPT M0-FIX-01**. Không tự chuyển sang M1, không tự commit hoặc push Git; dừng và chờ đánh giá/chỉ đạo tiếp theo.
