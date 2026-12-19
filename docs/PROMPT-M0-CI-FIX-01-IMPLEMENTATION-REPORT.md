# MovieMind — PROMPT M0-CI-FIX-01 Implementation Report

- **Document ID:** `MM-RPT-M0-CI-FIX-01`
- **Repository:** `Hatnoka/MovieMind`
- **Base Branch (`develop`):** `8bf5732`
- **Feature Branch (`feat/m0-project-bootstrap`):** `7a67c33` *(commit trước khi áp dụng CI fix)*
- **Date:** 2026-12-19
- **Scope:** Sửa lỗi khai báo trùng phiên bản `pnpm` trong GitHub Actions cho Backend & Frontend CI. Không commit, không push, không thay đổi `package.json`, `pnpm-lock.yaml`, ML CI hay source code.

---

## 1. Nguyên nhân lỗi

Root `package.json` đã khai báo nguồn phiên bản chính thức:

```json
"packageManager": "pnpm@12.6.0"
```

Tuy nhiên, cả `.github/workflows/ci-backend.yml` và `.github/workflows/ci-frontend.yml` đều đồng thời truyền `with: version: 12` vào `pnpm/action-setup@v4`. Từ `pnpm/action-setup@v4`, việc khai báo phiên bản ở cả hai nơi (`with.version` và `package.json#packageManager`) bị từ chối với lỗi:

> `Multiple versions of pnpm specified: version 12 in the GitHub Action config with the key "version" - version pnpm@12.6.0 in the package.json with the key "packageManager"`

---

## 2. File đã sửa

| # | File | Trạng thái | Ghi chú |
| :-: | :--- | :---: | :--- |
| 1 | [.github/workflows/ci-backend.yml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/.github/workflows/ci-backend.yml) | **Modified** | Gỡ `with: version: 12` khỏi `pnpm/action-setup@v4` |
| 2 | [.github/workflows/ci-frontend.yml](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/.github/workflows/ci-frontend.yml) | **Modified** | Gỡ `with: version: 12` khỏi `pnpm/action-setup@v4` |
| 3 | [docs/PROMPT-M0-CI-FIX-01-IMPLEMENTATION-REPORT.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/PROMPT-M0-CI-FIX-01-IMPLEMENTATION-REPORT.md) | **Created** | Báo cáo triển khai |

**Xác nhận không sửa các file ngoài phạm vi:** `.github/workflows/ci-ml.yml`, `package.json`, `pnpm-lock.yaml`, `docker-compose.yml`, mã nguồn `apps/` và `services/` đều giữ nguyên 100% (`git diff` rỗng).

---

## 3. Nội dung trước và sau khi sửa

Áp dụng giống nhau trên cả `.github/workflows/ci-backend.yml` và `.github/workflows/ci-frontend.yml`:

### Trước khi sửa
```yaml
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup pnpm
        uses: pnpm/action-setup@v4
        with:
          version: 12

      - name: Setup Node.js 22 LTS
        uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: 'pnpm'
```

### Sau khi sửa
```yaml
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup pnpm
        uses: pnpm/action-setup@v4

      - name: Setup Node.js 22 LTS
        uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: 'pnpm'
```

**Kiểm tra thứ tự & cache:** `actions/checkout@v4` -> `pnpm/action-setup@v4` (tự đọc `"packageManager": "pnpm@12.6.0"` từ `package.json` và đưa `pnpm` vào `PATH`) -> `actions/setup-node@v4` (`node-version: '22'` khớp `.nvmrc`, `cache: 'pnpm'` tìm đúng `pnpm` đã cài trước đó và cache theo `pnpm-lock.yaml`).

---

## 4. Kết quả kiểm tra YAML & cấu hình

| Kiểm tra | Kết quả thực tế | Trạng thái |
| :--- | :--- | :---: |
| `package.json` `packageManager` | `"pnpm@12.6.0"` (không đổi) | **PASS** |
| `yaml.safe_load` trên `ci-backend.yml` | `YAML_OK`; `pnpm/action-setup@v4` không còn `with.version`; `setup-node@v4` giữ `node-version: '22'`, `cache: 'pnpm'` | **PASS** |
| `yaml.safe_load` trên `ci-frontend.yml` | `YAML_OK`; `pnpm/action-setup@v4` không còn `with.version`; `setup-node@v4` giữ `node-version: '22'`, `cache: 'pnpm'` | **PASS** |
| `yaml.safe_load` trên `ci-ml.yml` & xác nhận không sửa | `YAML_OK`; `git diff -- .github/workflows/ci-ml.yml` rỗng | **PASS** |
| `git --no-pager diff --check` | Exit `0` (0 lỗi whitespace) | **PASS** |

---

## 5. Kết quả kiểm thử local

> **Lưu ý:** Kiểm thử local xác nhận dự án vẫn lint/test/build sạch sau khi sửa workflow, nhưng **không thay thế kết quả thực thi thực tế trên GitHub Actions** sau khi push PR.

| Lệnh kiểm thử local | Kết quả thực tế | Trạng thái |
| :--- | :--- | :---: |
| `pnpm lint` (`@moviemind/api` + `@moviemind/web`) | Exit `0` (0 errors, 0 warnings) | **PASS** |
| `pnpm --filter @moviemind/api typecheck` | Exit `0` (`tsc --noEmit` sạch) | **PASS** |
| `pnpm test` | Exit `0` — Jest `3/3 passed`, Vitest `2/2 passed` | **PASS** |
| `pnpm build` | Exit `0` — `nest build` + `vue-tsc --noEmit && vite build` (`227 modules`, `2.06s`) | **PASS** |

---

## 6. Git Diff & Danh sách file thay đổi

### `git status --short`
```text
 M .github/workflows/ci-backend.yml
 M .github/workflows/ci-frontend.yml
?? docs/PROMPT-M0-CI-FIX-01-IMPLEMENTATION-REPORT.md
```

### `git --no-pager diff`
```diff
diff --git a/.github/workflows/ci-backend.yml b/.github/workflows/ci-backend.yml
index ea9db78..de91814 100644
--- a/.github/workflows/ci-backend.yml
+++ b/.github/workflows/ci-backend.yml
@@ -27,8 +27,6 @@ jobs:

       - name: Setup pnpm
         uses: pnpm/action-setup@v4
-        with:
-          version: 12

       - name: Setup Node.js 22 LTS
         uses: actions/setup-node@v4
diff --git a/.github/workflows/ci-frontend.yml b/.github/workflows/ci-frontend.yml
index 01156b5..d9e0bd6 100644
--- a/.github/workflows/ci-frontend.yml
+++ b/.github/workflows/ci-frontend.yml
@@ -27,8 +27,6 @@ jobs:

       - name: Setup pnpm
         uses: pnpm/action-setup@v4
-        with:
-          version: 12

       - name: Setup Node.js 22 LTS
         uses: actions/setup-node@v4
```

---

## 7. Các vấn đề còn tồn tại & Bước tiếp theo

1. **Chưa xác minh chạy thực tế trên GitHub Actions:** Sau khi review độc lập đồng ý, cần commit và push lên branch `feat/m0-project-bootstrap` để kiểm chứng cả `CI — Backend (NestJS)` và `CI — Frontend (Vue 3)` thực sự chuyển xanh trên PR (hiện chưa tự commit hay push).
2. **Các mục backlog/governance ngoài phạm vi M0-CI-FIX-01 giữ nguyên trạng thái:** `R-01` (trước M2), `R-02` (trước M4), `R-03` (trước M1), `UNRES-01`..`UNRES-05`.

**Xác nhận Git:** Không tự commit, không tự push; dừng tại đây chờ review độc lập.
