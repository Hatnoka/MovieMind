# MovieMind — Project & Repository Audit Report

**Document ID:** `MM-AUDIT-001`
**Version:** 1.3.0 *(Final Schema & Evaluation Consistency Patch — R3-01..R3-05)*
**Date:** 2026-12-18
**Phase:** Phase 01 — Project Blueprint
**Workspace Root:** `D:\NCKH PHASE 2- PROJECT 3`
**Audit Scope:** Full read-only inspection of repository structure, documentation, configuration, Git state, dependencies, and local workstation toolchain prior to architecture and development.

---

## 1. Executive Summary

The workspace `D:\NCKH PHASE 2- PROJECT 3` is currently a **greenfield, uninitialized directory** containing only two Microsoft Word (`.docx`) academic documents. There is **no Git repository**, **no source code** (Frontend, Backend, or ML Service), **no database schema**, **no Docker/infrastructure configuration**, **no environment templates**, **no agent governance files (`AGENTS.md`, `PROMPT 0`)**, and **no installed project dependencies**.

Crucially, the audit uncovered two important findings:
1. **Official Research Proposal Present:** `Thuyết minh đề tài SV NCKH Đợt 2 năm 2026 - [Hoàng Nam Khánh].docx` contains the official approved research specification from Electric Power University (EPU), including team members, 6-month timeline (09/2026–03/2027), 3,000,000 VND budget, 4 Research Questions (RQ1–RQ4), and evaluation metrics (`RMSE`, `MAE`, `Precision@K`, `Recall@K`, `NDCG@K`).
2. **Unrelated File & Tech-Stack Drift Detected:** A second file, `B03-TMĐT_NH-ĐHĐL_2025(1).docx`, belongs to an unrelated e-commerce sentiment analysis proposal (PhoBERT / Shopee / Lazada) and appears to be a stray formatting template. In addition, the MovieMind proposal casually mentions `MongoDB` and `PyTorch` as example ecosystem tools, whereas the locked project tech stack strictly uses **PostgreSQL + Redis** and **Python + FastAPI + Pandas + NumPy + Scikit-learn + Surprise**. This discrepancy is explicitly documented and reconciled in the architectural blueprint.

**Overall Readiness Verdict:** **NOT READY FOR IMPLEMENTATION** until Phase 01 blueprint documents are approved and Phase 02 initializes Git, monorepo scaffolding, environment management, and Dockerized PostgreSQL/Redis infrastructure.

---

## 2. Detailed Inspection Results (7 Audit Questions)

### 2.1 What Currently Exists in the Repository?

| File / Path | Type | Size (Bytes) | Relevance to MovieMind | Audit Status |
| :--- | :--- | ---: | :--- | :--- |
| `Thuyết minh đề tài SV NCKH Đợt 2 năm 2026 - [Hoàng Nam Khánh].docx` | Word Document | 2,672,665 | **Official Research Proposal** (MovieMind, EPU 2026, Lead: Hoàng Nam Khánh, Advisor: ThS. Lê Thị Thanh Sơn) | Existing (Needs archival under `docs/references/` in Phase 02) |
| `B03-TMĐT_NH-ĐHĐL_2025(1).docx` | Word Document | 47,995 | **Unrelated Proposal Template** (E-commerce sentiment analysis using PhoBERT; Advisor: Quách Thị Tuyết) | **Incorrect / Out-of-Scope** (Do not delete in Phase 01; recommend removal in Phase 02) |

*Note: No hidden files (`.git`, `.gitignore`, `.env`, `.editorconfig`, `.vscode/`) or subdirectories existed at the time of inspection.*

### 2.2 Does Source Code Exist?
- **Frontend (`Vue 3 / Vite / TypeScript`):** None.
- **Backend (`NestJS / TypeScript / Prisma`):** None.
- **ML & Data Pipeline (`Python / FastAPI`):** None.
- **Scripts / Tests / CI Workflows:** None.

### 2.3 Does Environment Configuration Exist?
- `.env`, `.env.example`, `.env.local`: **Missing**.
- `docker-compose.yml`, `Dockerfile`, `nginx.conf`: **Missing**.
- `.gitignore`, `.gitattributes`, `.editorconfig`: **Missing**.
- `.github/workflows/`: **Missing**.

### 2.4 Does Database Schema Exist?
- Prisma schema (`schema.prisma`), SQL migrations, seed scripts, ERD: **Missing**.
- PostgreSQL / Redis container definitions: **Missing**.

### 2.5 Does Architectural & Governance Documentation Exist?
- `AGENTS.md`: **Missing**.
- `PROMPT 0` / agent rules files: **Missing**.
- `README.md`: **Missing**.
- `docs/` folder (SRS, System Architecture, Data Acquisition, DB Design, API Spec, Dev Standards, Roadmap, Tooling Plan): **Missing** prior to Phase 01 execution (created as outputs of this phase).
- Academic source material: `Thuyết minh đề tài...docx` exists and provides high-level academic goals, 4 research questions, and a 5-stage academic schedule, but lacks software engineering specifications.

### 2.6 What Dependencies Are Installed?
- **Project-level dependencies:** None (`package.json`, `pnpm-lock.yaml`, `pyproject.toml`, `requirements.txt` do not exist).
- **Host workstation toolchain (read-only verification):**

| Tool | Detection Status | Observed Location / Version | Notes / Risks |
| :--- | :--- | :--- | :--- |
| `git` | **Installed** | `D:\Git\cmd\git.exe` — `2.56.1.windows.2` | Ready; repository not yet initialized (`git init` pending Phase 02). |
| `node` | **Installed** | `D:\Learn\node.js\node.exe` — `v26.15.0` | **Risk:** Node v26 is a non-LTS/bleeding-edge version; verify NestJS 10/11, Prisma, and Vite compatibility or standardize on Node 22 LTS via `nvm`/`fnm`/Docker. |
| `npm` | **Installed** | `D:\Learn\node.js\npm.ps1` — `11.21.3` | Available; project will standardize on `pnpm`. |
| `pnpm` | **Installed** | `C:\Users\Dell\AppData\Roaming\npm\pnpm.ps1` — `12.6.0` | Ready for monorepo workspace management in Phase 02+. |
| `python` | **Installed** | `...\Python312\python.exe` — `Python 3.12.10` | **Risk:** `scikit-surprise` may require C++ Build Tools (MSVC) or prebuilt wheels on Windows + Python 3.12; Dockerizing ML service on Linux Python 3.11/3.12 mitigates native build issues. |
| `pip` | **Installed** | `...\Python312\Scripts\pip.exe` — `pip 25.0.1` | Available. |
| `py` launcher | **Installed (misconfigured)** | `Python\Launcher\py.exe` -> `No installed Python found!` | Minor Windows PATH/registry quirk; invoke `python` directly or via virtualenv/`uv`. |
| `uv` | **Not Installed** | N/A | Recommended optional upgrade over `pip` for deterministic Python lockfiles in Phase 06/07. |
| `docker` | **Installed** | `...\DockerDesktop\resources\bin\docker.exe` | Binary present; daemon health cannot be verified from restricted sandbox (`Access is denied` on `.docker/config.json`). Verify in Phase 02. |
| `psql` | **Not Installed** | N/A | Not required locally if PostgreSQL runs in Docker Compose. |
| `redis-cli` | **Not Installed** | N/A | Not required locally if Redis runs in Docker Compose. |
| `code` (VS Code) | **Installed** | `D:\Learn\Microsoft VS Code\bin\code.cmd` — `1.149.1` | Ready. |

### 2.7 Missing or Conflicting Configuration & Specification Items

| Issue ID | Category | Finding | Impact | Recommended Resolution |
| :--- | :--- | :--- | :--- | :--- |
| `AUD-01` | Git State | Directory is not a Git repository (`fatal: not a git repository`). | No version control, branching, or rollback safety. | Initialize Git (`main`/`develop` strategy) + `.gitignore` in Phase 02. |
| `AUD-02` | Workspace Hygiene | Workspace path `D:\NCKH PHASE 2- PROJECT 3` contains spaces. | Some Docker volume mounts, Python scripts, or shell tools break on unquoted spaces. | Always quote paths in scripts/Dockerfiles; consider renaming/symlink if CI/build tools fail. |
| `AUD-03` | Out-of-Scope File | `B03-TMĐT_NH-ĐHĐL_2025(1).docx` is an e-commerce PhoBERT proposal unrelated to MovieMind. | Causes confusion about project scope and inflates repo noise. | Do not delete in Phase 01; confirm with team lead and remove in Phase 02. |
| `AUD-04` | Spec Conflict (DB) | Research proposal Section 4.3.5/6.2.2 mentions `MongoDB` alongside `PostgreSQL` and `Redis`, whereas the locked stack specifies only **PostgreSQL + Redis**. | Risk of scope creep and unnecessary operational complexity for a 6-student team. | Standardize strictly on **PostgreSQL** (using relational tables + `JSONB` for raw/semi-structured data) + **Redis**. Document rationale in `docs/02-SYSTEM-ARCHITECTURE.md`. |
| `AUD-05` | Spec Conflict (ML) | Research proposal RQ2 mentions semantic embeddings (`Sentence-BERT` / `PyTorch`), while the locked ML stack is `Pandas, NumPy, Scikit-learn, Surprise`. | Uncontrolled PyTorch install (~2–4 GB) bloats Docker images and slows CPU-only training. | Implement **TF-IDF + multi-hot metadata + TruncatedSVD (LSA)** as the baseline in Scikit-learn; keep dense transformer embeddings as a clearly bounded optional comparative experiment subject to team decision. |
| `AUD-06` | Runtime Risk (Node) | Local Node.js is `v26.15.0` (non-LTS). | Potential incompatibility with Prisma native engines or NestJS packages. | Pin LTS Node (`22.x LTS`) in `.nvmrc`, `engines`, and Dockerfiles in Phase 02. |
| `AUD-07` | Runtime Risk (Surprise) | `scikit-surprise` requires Cython/C compiler on Windows if wheels are unavailable for Python 3.12 + NumPy 2.x. | Blocks Phase 08 installation if NumPy 2.x is installed blindly. | Pin `numpy<2.0` (or verify Surprise wheel compatibility) and build ML service inside Linux Docker container (`python:3.11-slim` or `3.12-slim` with `gcc`). |
| `AUD-08` | Missing Governance | No `AGENTS.md`, `README.md`, or unified `.env.example` exists. | Contributors and AI agents lack single-source repo conventions. | Establish `docs/06-DEVELOPMENT-STANDARDS.md` now; create `README.md`, `AGENTS.md`, and `.env.example` in Phase 02. |

---

## 3. Classification Summary

### 3.1 Existing
- Official MovieMind Research Proposal: `Thuyết minh đề tài SV NCKH Đợt 2 năm 2026 - [Hoàng Nam Khánh].docx` (defines academic scope, 4 research questions, 6-student team, 6-month timeline, 3M VND budget, evaluation metrics).
- Core developer binaries on host machine: Git (`2.56.1`), Node.js (`v26.15.0`), pnpm (`12.6.0`), Python (`3.12.10`), pip (`25.0.1`), Docker Desktop CLI, VS Code (`1.149.1`).

### 3.2 Missing
- Git repository initialization (`.git`, `.gitignore`, branch structure, commit hooks).
- Root documentation and governance (`README.md`, `AGENTS.md`, `LICENSE`).
- All Phase 01 system blueprint artifacts under `docs/` (being produced in this phase).
- Monorepo directory scaffold (`apps/web`, `apps/api`, `services/ml-engine`, `infra/`, `storage/`).
- Environment configuration templates (`.env.example`) and secret management guidelines.
- Docker Compose definitions for PostgreSQL, Redis, API, Web, ML Service, and Nginx.
- Database schema (Prisma), migrations, and seed scripts.
- CI/CD workflows (`.github/workflows/`).
- API keys / dataset provisioning checklist (TMDb API key, MovieLens dataset archive).

### 3.3 Incorrect
- `B03-TMĐT_NH-ĐHĐL_2025(1).docx`: Unrelated e-commerce sentiment analysis proposal sitting in the MovieMind project root.
- Windows `py` launcher reports `No installed Python found!` despite Python 3.12.10 being installed directly on `PATH`.

### 3.4 Needs Improvement
- **Proposal-to-Stack Alignment:** Reconcile casual mentions of MongoDB, PyTorch, and Meilisearch/Elasticsearch in the academic proposal against the locked Phase 01–12 tech stack (PostgreSQL + Redis + Scikit-learn + Surprise).
- **Runtime Version Standardization:** Replace reliance on host Node `v26.15.0` with pinned LTS Node (`22.x`) and containerized Python (`3.11/3.12`) to ensure reproducibility across all 6 team members' machines.
- **Directory Naming Hygiene:** Plan for safe quoting of spaces in `D:\NCKH PHASE 2- PROJECT 3` or adopt a clean slug directory (`moviemind`) when initializing the remote GitHub repository.
- **Document Organization:** Move reference `.docx` files out of repository root into `docs/references/` (or exclude large binaries via `.gitignore` / Git LFS) during Phase 02.

### 3.5 Ready for Development
- **Research Problem Definition & Objectives:** Clear, academically approved, and well-scoped (RQ1–RQ4, 6-month timeline).
- **Tech Stack Selection:** Explicitly locked across Frontend, Backend, Database, ML, Data Acquisition, and Infrastructure.
- **Host Baseline Prerequisites:** Git, pnpm, Python 3.12, Docker Desktop, and VS Code are already present on the workstation.
- **Phase 01 Blueprint Production:** Workspace is clean and safe to initialize the complete `docs/` specification suite without risk of overwriting prior source code.

---

## 4. Constraints Extracted from the Official Research Proposal

To keep all downstream documents grounded in reality, the following real constraints from `Thuyết minh đề tài SV NCKH Đợt 2 năm 2026 - [Hoàng Nam Khánh].docx` are locked into the blueprint:

| Constraint | Official Proposal Value | Engineering Implication |
| :--- | :--- | :--- |
| **Institution & Program** | Electric Power University (EPU) — Faculty of Computing & Digital Energy Technology | Academic software artifact + formal experimental validation report required. |
| **Project Duration** | 6 months (01/09/2026 – 31/03/2027) | Architecture must stay Modular Monolith + 1 ML Service; avoid microservices over-engineering. |
| **Team Size** | 6 students (4 Software Engineering `D18CNPM1`, 2 Data Science `D20KHDL`) | Clean separation between Web/API (`apps/`) and ML/Data (`services/ml-engine`) enables parallel team execution. |
| **Budget** | 3,000,000 VND (~$120 USD total) | Strictly open-source stack, free-tier APIs (TMDb non-commercial API, MovieLens open datasets), self-hosted Docker Compose; no paid APIs or expensive cloud clusters. |
| **Core Evaluation Metrics** | `RMSE`, `MAE`, `Precision@K`, `Recall@K`, `NDCG@K`, online latency | Research Lab & ML evaluation pipeline must compute, store, and compare all of these deterministically. |
| **Research Questions** | RQ1 (Automated Acquisition & Storage), RQ2 (CBF Feature Representation), RQ3 (Hybrid Weighting & Cold-Start), RQ4 (End-to-End Web System & Evaluation) | Every system module and experiment must map directly back to RQ1–RQ4. |

---

## 5. Audit Sign-Off & Action Items for Phase 02

No source code was created or modified during this audit, and all Round 1, Round 2, and Round 3 Phase 01 blueprint technical corrections (`v1.3.0`) & architectural decisions (`ADR-001`–`ADR-012`) have been reconciled in `docs/09-BLUEPRINT-REVIEW-AND-DECISIONS.md` pending independent sign-off. The following actions are deferred to **Phase 02 (Development Environment)**:
1. Confirm deletion/relocation of unrelated file `B03-TMĐT_NH-ĐHĐL_2025(1).docx`.
2. Archive `Thuyết minh đề tài...docx` under `docs/references/` (or keep outside Git if binary bloat is unwanted).
3. Run `git init`, create `.gitignore`, `.editorconfig`, `README.md`, `AGENTS.md`, and `.env.example`.
4. Verify Docker Desktop daemon execution and containerize PostgreSQL 16 + Redis 7.
5. Pin Node.js 22 LTS and Python 3.11/3.12 runtime versions for cross-machine consistency.
