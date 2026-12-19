# MovieMind — Blueprint Review, Strategic Rebaseline & Final Decisions

**Document ID:** `MM-REV-001`
**Version:** 2.0.1 *(Implementation Readiness Patch — All P1/P2 Blockers Closed — PROMPT 01.12)*
**Date:** 2026-12-19
**Current Gate:** Phase 00 — Blueprint Readiness *(Proposed Status: **`READY FOR PHASE 01 — PROJECT SETUP`** upon Team Lead Approval — Zero code, migrations, dependencies, or Docker services created)*
**Verification Scope:** Static cross-document & contract consistency audit ONLY. *No application build, migration, or automated test script has been implemented or executed.*

---

## 1. Executive Summary (`v1.10.0 -> v2.0.0 -> v2.0.1`)

1. **Strategic Rebaseline (`v2.0.0`, PROMPT 01.11):** Eliminated enterprise over-engineering (Archive Ledger/Catalog, Global Fencing, Redis Lease, Advisory Lock choreography, Dual Watchdog, OMDb/Scrapy/BS4/Playwright, mandatory Redis, 13 redundant tables, 7 fragmented NestJS modules, `SUPER_ADMIN`), consolidating onto a buildable **8-module NestJS Monolith + 1 FastAPI Service + 21-table PostgreSQL 16** architecture while preserving 100% of RQ1–RQ4 scientific rigor.
2. **Implementation Readiness Patch (`v2.0.1`, PROMPT 01.12):** Closed the remaining **4 P1 implementation traps** and **3 P2 specification gaps** without adding any new architectural layers:
   - **`P1-01` (MovieLens Dataset & Mapping):** Locked `ml-latest-small` strictly for dev/CI/fixtures (`DEV_FIXTURE`), `filtered ml-25m` as the primary research benchmark (`BENCHMARK`), removed `ml-1m` from critical path, excluded dense embeddings from MVP, defined exact `movielens_id`/`links.csv` lookup order, conflict quarantine (`MAPPING_CONFLICT_TMDB_ID`), non-dropping of unmapped movies, and strict batch isolation (zero new mapping table needed).
   - **`P1-02` (Batch-Scoped MovieLens Rating Aggregation):** Added `import_batches.{batch_purpose, is_primary_stats_source}` (`uq_import_batches_single_primary_stats` + `CHECK (NOT is_primary_stats_source OR status = 'COMPLETED')`) and `movies.movielens_stats_batch_id` so `movies.movielens_avg_rating`/`movielens_rating_count` ALWAYS derive from at most ONE `COMPLETED` primary batch — never blending multiple batches!
   - **`P1-03` (Corrected 7-Step Pipeline & Crash-Safe Import Resume):** Placed transient retry (`429 Retry-After`, `5xx`, timeouts) inline at Step 2 right inside Fetch (not after logging), separated transient vs. permanent errors (`401`/`403` fatal vs. `404`/validation item-level), locked `PARTIAL_SUCCESS` & conditional cursor advancement, and defined state-aware `import_batches(file_checksum)` reuse for `FAILED`/orphan-`IMPORTING` crash recovery (zero duplicate batches or ratings).
   - **`P1-04` (Security-First API From Day One):** Eliminated the unprotected Admin/Sync API window — Phase 03 (`M2`) exposes **READ-ONLY public catalog routes only** while ETL runs via internal Python CLI (`app/cli.py`); Admin/Sync HTTP mutations open strictly in Phase 04 (`M3`) guarded from commit #1 by `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles(ADMIN)`.
   - **`P2-01` (10-Point ML Evaluation & Hybrid Contract):** Fully specified `Train`-fitted CBF item vectors, signed mean-centered user profiles ($\beta_{\text{neg}}=0.5$), parameter-free CBF $[0,1]$ mapping, fixed-scale $[r_{\min}, r_{\max}]$ CF normalization, unknown user/item cold-start switching (`cf_eligible`), Validation-only $\alpha$ selection, single untouched `Test` evaluation, exact `WARM_ITEMS`/`COLD_START_ITEMS`/`COLD_START_USERS` definitions, interaction-level zero-overlap, and split-specific candidate exclusions (`Val` vs. `Test`).
   - **`P2-02` (CLI-First Experiments & Lean Web Research Lab):** Designated Python CLI (`app/cli.py`) as the primary experiment runner writing directly to PostgreSQL + SHA-256 manifests + CSV/JSON; streamlined Web Research Lab to snapshot view/create, experiment status, side-by-side metric comparison, and CSV/JSON export.
   - **`P2-03` (7 Milestone-Driven Phases `M0`–`M6`):** Consolidated the 11-phase schedule into 7 cohesive milestone phases (`Phase 01 [M0]` – `Phase 07 [M6]`) delivering real web movies by Week 3 (`M2`), secure interactive Web MVP by Week 5 (`M3`), CBF+CF baselines by Week 7 (`M4`), live Hybrid AI end-to-end by Week 10 (`M5`), and final benchmark/deploy/acceptance Weeks 11–14 (`M6`).

*(Full patch audit and readiness assessment: [docs/PROMPT-01.12-IMPLEMENTATION-REPORT.md](file:///d:/NCKH%20PHASE%202-%20PROJECT%203/docs/PROMPT-01.12-IMPLEMENTATION-REPORT.md).)*

---

## 2. Summary of Rebaseline Decisions (`KEEP / SIMPLIFY / DEFER / REMOVE`)

| Decision | Components in `v2.0.1` |
| :---: | :--- |
| **KEEP (3 Core Pillars)** | **Data Provenance** (3-way separation + single primary stats batch; zero unmapped user merging); **ML Evaluation** (`RMSE`, `MAE`, `Precision@K`, `Recall@K`, `NDCG@K`, `Coverage`, `Diversity`, Cold-Start slices); **Data Leakage Controls** (interaction-level zero-overlap, chronological splits, Train-only fit, fixed-scale normalization, Validation-only $\alpha$, untouched `Test`, no post-release crowd stats). |
| **SIMPLIFY (7 Core Subsystems)** | **Database Design** (21 lean tables, Prisma sole DDL owner); **API Specification** (~34 clean endpoints across 8 NestJS modules, RBAC from Day 1); **Authentication** (JWT 15m + HttpOnly rotating refresh cookie in PG + CSRF, 3 roles, no Redis blocklist); **Data Pipeline** (corrected 7-step CLI/API flow with inline Fetch retry & crash-safe batch reuse); **Raw Source Records** (`raw_source_snapshots` upsert by hash + `fetched_at`); **Sync Jobs** (`RUNNING/COMPLETED/PARTIAL_SUCCESS/FAILED` + PG guard + startup cleanup); **Research Lab** (Python CLI primary runner + lean Read/Compare/Export Web UI). |
| **DEFER (4 Optional Extensions)** | **Redis Cache** (MVP uses in-memory TTL cache); **APScheduler** (CLI + guarded Admin API first); **Adaptive Hybrid & MMR** (Baseline Weighted + Switching Hybrid first; never claim superiority without results); **Post-MVP Telemetry/Audit Tables** (`external_tags`, `user_interactions`, `audit_logs`). |
| **REMOVE (7 Over-Engineered Subsystems)** | **Archive Ledger**; **Archive Catalog & 9-Invariant Bijection**; **Global Archive Fencing**; **Redis Lease & Lua `PTTL`**; **PostgreSQL Advisory Lock Choreography**; **Dual `QUEUED`/`RUNNING` Watchdog**; **OMDb API, `ml-1m` on Critical Path, Dense Embeddings in MVP, Scrapy, BeautifulSoup4, Playwright & Public Web Crawlers**. |

---

## 3. Consolidated Architecture Decisions (`ADR-001` – `ADR-009` — `v2.0.1`)

| ADR ID | Final Decision (`v2.0.1`) | Governing Docs |
| :--- | :--- | :--- |
| **`ADR-001`** | **8-Module NestJS Modular Monolith + 1 Python FastAPI ML & Data Service** (No Microservices, No Kafka). | `02`, `06`, `07` |
| **`ADR-002`** | **PostgreSQL 16 Single Data Store for MVP; Redis Explicitly Deferred**. | `02`, `04`, `08` |
| **`ADR-003`** | **Prisma Sole DDL Owner + 21 Purpose-Driven Tables** (incl. `import_batches.{batch_purpose, is_primary_stats_source}` & `movies.movielens_stats_batch_id`). | `02`, `04`, `06`, `07` |
| **`ADR-004`** | **Strict 3-Way Provenance Separation & Single Primary Stats Batch** (`ml-latest-small` dev/CI ONLY; `filtered ml-25m` primary benchmark; zero cross-batch blending; zero unmapped user merging). | `01`, `03`, `04`, `05` |
| **`ADR-005`** | **Corrected 7-Step Pipeline (Inline Fetch Retry + Crash-Safe `import_batches` Reuse) & Security-First CLI Boundary** (Zero unprotected Admin/Sync HTTP mutations before Auth/RBAC). | `01`, `02`, `03`, `04`, `05`, `07` |
| **`ADR-006`** | **3-Role RBAC (`USER`, `RESEARCHER`, `ADMIN`) + HttpOnly Cookie Rotation Without Redis Blocklist**. | `01`, `02`, `05`, `06` |
| **`ADR-007`** | **Baseline-First ML + Exact 10-Point Hybrid Contract & CLI-First Experiments** (`app/cli.py` primary runner + lean Web Research Lab UI). | `01`, `02`, `05`, `06`, `07` |
| **`ADR-008`** | **Frozen Checksummed Parquet Snapshots + Strict Anti-Leakage Protocol + Honest Frozen-Catalog Metadata Disclosure**. | `01`, `02`, `04`, `05`, `06`, `07` |
| **`ADR-009`** | **TMDb Non-Mirroring Image Policy (Local SVG Offline Fallback) + 3s ML Timeout Graceful DB Fallback**. | `01`, `02`, `03`, `05`, `07` |

---

## 4. Unresolved Governance & Runtime Items (`UNRES-01` – `UNRES-05`)

| Item ID | Item | Why Unresolved in Phase 00 | Target Gate |
| :--- | :--- | :--- | :--- |
| **`UNRES-01`** | **Docker Desktop WSL2 Daemon & Node 22 LTS Compatibility** | No containers or packages installed yet; local host runs non-LTS Node `v26.15.0`. | **Phase 01 (`M0`)** |
| **`UNRES-02`** | **`scikit-surprise` Build in Linux Docker (`python:3.11-slim` + `numpy<2.0`)** | No Python packages installed yet. | **Phase 05 (`M4`)** |
| **`UNRES-03`** | **Live Runtime Execution of DB Constraints, Pipeline Mocks, RBAC E2E, 10-Point ML Tests, Fallback & Restore Drill** | Zero code/migrations/scripts implemented or executed yet (`TEST_CASES_DESIGNED` only). | **Phases 02–07 (`M1`–`M6`)** |
| **`UNRES-04`** | **Removal of Unrelated File `B03-TMĐT_NH-ĐHĐL_2025(1).docx`** | Requires team lead approval before deleting workspace files. | **Phase 01 (`M0`)** |
| **`UNRES-05`** | **Formal Team Lead / Advisor Confirmation of Thesis Scope Addendum (If Any)** | Engineering MVP defaults are locked to **`filtered ml-25m`** (primary benchmark) and **no dense embeddings in MVP**; any optional post-MVP extension for the final thesis still requires formal team lead / advisor sign-off. | **Before Phase 05 (`M4`)** |

---

## 5. Cross-Document Consistency Matrix (`v2.0.1`)

*Static audit across all 9 live Blueprint specs (`01`–`09` unified at `v2.0.1`; historical `PROJECT_AUDIT.md` [`v1.3.0`], `PROMPT-01.10-IMPLEMENTATION-REPORT.md` [`v1.10.0`], and `PROMPT-01.11-IMPLEMENTATION-REPORT.md` [`v2.0.0`] preserved untouched):*

| Consistency Dimension | `01-SRS` | `02-ARCH` | `03-DATA` | `04-DB` | `05-API` | `06-STD` | `07-ROAD` | `08-TOOL` | Status |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **MovieLens Roles (`ml-latest-small` Dev/CI, `filtered ml-25m` Benchmark) & `links.csv` Conflict Rules (`P1-01`)** | Aligned | Aligned | Source | Aligned | Aligned | Aligned | Aligned | Aligned | **Verified** |
| **Single Primary Stats Batch (`is_primary_stats_source` + `movies.movielens_stats_batch_id`, `P1-02`)** | Aligned | Aligned | Source | Source | Aligned | Aligned | Aligned | N/A | **Verified** |
| **Corrected 7-Step Pipeline (Inline Fetch Retry + `import_batches` Resume, `P1-03`)** | Aligned | Aligned | Source | Aligned | Aligned | Aligned | Aligned | N/A | **Verified** |
| **Security-First CLI Before Auth & Guarded Admin/Sync APIs From Day 1 (`P1-04`)** | Aligned | Aligned | Aligned | N/A | Source | Aligned | Source | Aligned | **Verified** |
| **10-Point CBF/CF/Hybrid & Anti-Leakage Evaluation Contract (`P2-01`)** | Source | Aligned | N/A | Aligned | Aligned | Aligned | Aligned | Aligned | **Verified** |
| **CLI-First Experiments & Lean Web Research Lab (`P2-02`)** | Aligned | Aligned | N/A | N/A | Source | Aligned | Source | Aligned | **Verified** |
| **7 Milestone Phases (`M0`–`M6`) & 21-Table Prisma Schema (`P2-03`)** | Aligned | Aligned | Aligned | Source (`21/21`) | Aligned | Aligned | Source (`7/7`) | Aligned | **Verified** |

---

## 6. Implementation Readiness Verdict

| Engineering Stage | Status (`v2.0.1`) |
| :--- | :---: |
| **Design Contracts & P1/P2 Blockers Resolved** | ✅ YES (`v2.0.1`) |
| **Application Code / Prisma Schema / Scripts Implemented** | ❌ NO |
| **Build / Migrations / Automated Tests Executed** | ❌ NO |
| **Readiness Proposal** | **`READY FOR PHASE 01 — PROJECT SETUP`** *(awaiting explicit go-ahead from Team Lead)* |
