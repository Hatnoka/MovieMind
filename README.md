# MovieMind

**MovieMind** is an end-to-end scientific research information system for automated movie metadata & benchmark data acquisition (TMDb Official API + MovieLens) and reproducible Content-Based Filtering (CBF), Collaborative Filtering (CF — KNN & SVD), and Hybrid movie recommendation evaluation.

> **Current Stage:** Phase 01 (`M0`) — Project Setup & Workspace Initialization (Blueprint `v2.0.1`). Business logic, database migrations, authentication, ETL pipelines, and ML training are implemented in milestones `M1`–`M6`.

---

## 1. Architecture Overview (`v2.0.1`)

- **Frontend (`apps/web`):** Vue 3, TypeScript, Vite, Tailwind CSS, PrimeVue, Pinia, Vue Router, Axios, Vitest.
- **Backend (`apps/api`):** NestJS Modular Monolith, TypeScript, Prisma ORM *(M1)*, REST `/api/v1`, Swagger `/api/docs`, Jest.
- **ML & Data Service (`services/ml-engine`):** Python, FastAPI (`/internal/v1`), Pandas, NumPy (`<2.0`), Scikit-learn, Surprise, HTTPX, Pytest, Ruff.
- **Database (`postgres`):** PostgreSQL 16 via Docker Compose (`pg_trgm`, `pgcrypto`). *(Redis is intentionally deferred until proven needed by benchmarks.)*

---

## 2. Prerequisites

- **Git** (`>= 2.40`)
- **Node.js 22 LTS** (pinned in `.nvmrc`) + **pnpm** (`>= 9`, tested with `12.6.0`)
- **Python 3.11 / 3.12** (`< 3.13`)
- **Docker Desktop** (running WSL 2 Linux engine on Windows) with **Docker Compose**

---

## 3. Initial Setup

1. **Create your local `.env` file** (never commit `.env` to Git):
   ```powershell
   Copy-Item .env.example .env
   ```
   Edit `.env` to set a local `POSTGRES_PASSWORD` (and later `TMDB_API_KEY` in `M2`).

2. **Install Frontend & Backend JS/TS dependencies:**
   ```powershell
   pnpm install
   ```

3. **Set up Python virtual environment for `services/ml-engine` (local dev):**
   ```powershell
   python -m venv services/ml-engine/.venv
   services/ml-engine/.venv/Scripts/python.exe -m pip install --upgrade pip
   services/ml-engine/.venv/Scripts/pip.exe install -e "services/ml-engine[dev]"
   ```
   *(For full Linux `scikit-surprise` compilation, use Docker Compose `ml-engine` below.)*

---

## 4. Running PostgreSQL 16 (Docker Compose)

Ensure **Docker Desktop** is started first, and `.env` exists at the repository root.

- **Start PostgreSQL 16:**
  ```powershell
  docker compose up -d postgres
  docker compose exec postgres pg_isready -U moviemind -d moviemind
  ```
- **Verify extensions (`pg_trgm`, `pgcrypto`):**
  ```powershell
  docker compose exec postgres psql -U moviemind -d moviemind -c "SELECT extname FROM pg_extension WHERE extname IN ('pg_trgm','pgcrypto');"
  ```
- **Stop PostgreSQL (preserving data volume):**
  ```powershell
  docker compose down
  ```

---

## 5. Running Each Application Locally

- **Backend API (`http://localhost:3000` | Swagger `http://localhost:3000/api/docs`):**
  ```powershell
  pnpm dev:api
  # Health probe: http://localhost:3000/api/v1/health
  ```
- **Frontend Web (`http://localhost:5173`):**
  ```powershell
  pnpm dev:web
  # System Health page: http://localhost:5173/health
  ```
- **ML Service (Local venv — `http://localhost:8000`):**
  ```powershell
  services/ml-engine/.venv/Scripts/uvicorn.exe app.main:app --app-dir services/ml-engine --host 0.0.0.0 --port 8000 --reload
  # Health probe: http://localhost:8000/internal/v1/health
  ```
- **ML Service (Docker Compose — includes Linux `scikit-surprise`):**
  ```powershell
  docker compose up -d --build ml-engine
  ```

---

## 6. Lint, Test & Build Commands

### Frontend & Backend (`pnpm`)
```powershell
pnpm lint          # ESLint across apps/api and apps/web
pnpm test          # Jest (apps/api) + Vitest (apps/web)
pnpm build         # nest build + vue-tsc + vite build
```

### ML Service (`services/ml-engine`)
- **Via local Python `.venv`:**
  ```powershell
  services/ml-engine/.venv/Scripts/ruff.exe check services/ml-engine/app services/ml-engine/tests
  services/ml-engine/.venv/Scripts/pytest.exe services/ml-engine/tests
  ```
- **Via Docker Compose (aligned with `docker-compose.yml` & `R-04`):**
  ```powershell
  docker compose run --rm ml-engine ruff check app tests
  docker compose run --rm ml-engine pytest
  ```

---

## 7. Environment Variables Summary (See `.env.example`)

| Group | Variables | Purpose |
| :--- | :--- | :--- |
| **App** | `NODE_ENV`, `API_PORT`, `CORS_ORIGIN`, `CSRF_TRUSTED_ORIGINS` | Runtime mode, API port, CORS/CSRF allowlist |
| **PostgreSQL** | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`, `DATABASE_URL` | Docker Compose DB & Prisma/SQLAlchemy URL |
| **Auth *(M3)*** | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL_SEC`, `JWT_REFRESH_TTL_SEC`, `BCRYPT_ROUNDS`, `ALLOW_REFRESH_TOKEN_BODY` | Token signing & cookie policy |
| **ML Service** | `ML_ENGINE_PORT`, `ML_SERVICE_URL`, `INTERNAL_API_KEY` | Internal FastAPI connectivity |
| **TMDb *(M2)*** | `TMDB_API_KEY`, `TMDB_BASE_URL`, `TMDB_RATE_LIMIT_REQUESTS`, `TMDB_RATE_LIMIT_WINDOW_SEC`, `TMDB_MAX_CONCURRENCY` | External TMDb API config |
| **Frontend** | `VITE_API_BASE_URL` | Public build-time API URL (zero secrets!) |

---

## 8. Common Environment Issues & Troubleshooting

1. **Docker Desktop Not Running (`dockerDesktopLinuxEngine: The system cannot find the file specified`):** Start Docker Desktop and wait until the Linux/WSL 2 engine reports ready before running `docker compose up -d postgres`.
2. **Non-LTS Node.js on Host (e.g., Node `v26.x`):** Standardize on **Node 22 LTS** (`.nvmrc`) using `nvm`/`fnm` or Docker (`node:22-alpine`) to avoid native binary mismatches with Prisma/NestJS.
3. **`scikit-surprise` Build Failure on Windows:** `scikit-surprise` compiles Cython/C extensions requiring MSVC Build Tools on Windows and `numpy<2.0`. Always build/run CF workloads inside the Linux Docker container (`services/ml-engine/Dockerfile`, `python:3.11-slim` + `build-essential`).
4. **Spaces in Windows Folder Path:** Always quote paths containing spaces (e.g., `"d:\NCKH PHASE 2- PROJECT 3"`) in shell commands and scripts.
