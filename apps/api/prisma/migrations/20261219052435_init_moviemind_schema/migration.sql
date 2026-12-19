-- PostgreSQL 16 Extensions (Idempotent — ensures clean shadow & fresh DBs work)
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(255) NOT NULL,
    "username" VARCHAR(64) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "avatar_url" VARCHAR(500),
    "preferred_language" VARCHAR(10) NOT NULL DEFAULT 'vi',
    "role" VARCHAR(20) NOT NULL DEFAULT 'USER',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(128) NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_preferred_genres" (
    "user_id" UUID NOT NULL,
    "genre_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_preferred_genres_pkey" PRIMARY KEY ("user_id","genre_id")
);

-- CreateTable
CREATE TABLE "movies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tmdb_id" INTEGER,
    "imdb_id" VARCHAR(20),
    "movielens_id" INTEGER,
    "title" VARCHAR(500) NOT NULL,
    "original_title" VARCHAR(500),
    "overview" TEXT,
    "release_date" DATE,
    "release_year" SMALLINT,
    "runtime_minutes" SMALLINT,
    "original_language" VARCHAR(10),
    "poster_path" VARCHAR(500),
    "backdrop_path" VARCHAR(500),
    "trailer_url" VARCHAR(500),
    "keywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "tmdb_popularity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tmdb_vote_average" DECIMAL(4,2),
    "tmdb_vote_count" INTEGER NOT NULL DEFAULT 0,
    "movielens_avg_rating" DECIMAL(4,2),
    "movielens_rating_count" INTEGER NOT NULL DEFAULT 0,
    "movielens_stats_batch_id" UUID,
    "moviemind_avg_rating" DECIMAL(3,2),
    "moviemind_rating_count" INTEGER NOT NULL DEFAULT 0,
    "last_synced_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "movies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "genres" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" VARCHAR(64) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "tmdb_genre_id" INTEGER,
    "aliases" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "genres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movie_genres" (
    "movie_id" UUID NOT NULL,
    "genre_id" UUID NOT NULL,

    CONSTRAINT "movie_genres_pkey" PRIMARY KEY ("movie_id","genre_id")
);

-- CreateTable
CREATE TABLE "people" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tmdb_person_id" INTEGER,
    "name" VARCHAR(200) NOT NULL,
    "profile_path" VARCHAR(500),
    "biography" TEXT,
    "birth_date" DATE,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "people_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movie_credits" (
    "movie_id" UUID NOT NULL,
    "person_id" UUID NOT NULL,
    "credit_type" VARCHAR(20) NOT NULL,
    "character_name" VARCHAR(255),
    "cast_order" SMALLINT NOT NULL DEFAULT 999,

    CONSTRAINT "movie_credits_pkey" PRIMARY KEY ("movie_id","person_id","credit_type")
);

-- CreateTable
CREATE TABLE "ratings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "movie_id" UUID NOT NULL,
    "score" DECIMAL(2,1) NOT NULL,
    "review_text" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ratings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "favorites" (
    "user_id" UUID NOT NULL,
    "movie_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorites_pkey" PRIMARY KEY ("user_id","movie_id")
);

-- CreateTable
CREATE TABLE "watch_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "movie_id" UUID NOT NULL,
    "progress_percent" SMALLINT NOT NULL DEFAULT 100,
    "watched_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "watch_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_sources" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "source_type" VARCHAR(30) NOT NULL,
    "base_url" VARCHAR(500),
    "license_name" VARCHAR(150) NOT NULL,
    "attribution_text" TEXT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "last_synced_at" TIMESTAMPTZ,
    "last_sync_status" VARCHAR(30) NOT NULL DEFAULT 'IDLE',
    "sync_cursor_json" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_jobs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "data_source_id" UUID NOT NULL,
    "triggered_by" UUID,
    "job_type" VARCHAR(30) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'RUNNING',
    "records_fetched" INTEGER NOT NULL DEFAULT 0,
    "records_upserted" INTEGER NOT NULL DEFAULT 0,
    "records_skipped" INTEGER NOT NULL DEFAULT 0,
    "records_failed" INTEGER NOT NULL DEFAULT 0,
    "error_summary" TEXT,
    "error_details_json" JSONB NOT NULL DEFAULT '[]',
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ,

    CONSTRAINT "sync_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "raw_source_snapshots" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "data_source_id" UUID NOT NULL,
    "sync_job_id" UUID,
    "entity_type" VARCHAR(30) NOT NULL DEFAULT 'MOVIE',
    "external_id" VARCHAR(128) NOT NULL,
    "payload_hash" VARCHAR(64) NOT NULL,
    "raw_payload" JSONB NOT NULL,
    "fetched_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "raw_source_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_batches" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "data_source_id" UUID NOT NULL,
    "sync_job_id" UUID,
    "dataset_version" VARCHAR(64) NOT NULL,
    "batch_purpose" VARCHAR(20) NOT NULL DEFAULT 'DEV_FIXTURE',
    "is_primary_stats_source" BOOLEAN NOT NULL DEFAULT false,
    "file_checksum" VARCHAR(64) NOT NULL,
    "rating_scale_min" DECIMAL(5,2) NOT NULL,
    "rating_scale_max" DECIMAL(5,2) NOT NULL,
    "rating_scale_step" DECIMAL(5,2) NOT NULL,
    "movies_linked_count" INTEGER NOT NULL DEFAULT 0,
    "ratings_loaded_count" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(20) NOT NULL DEFAULT 'IMPORTING',
    "imported_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "external_ratings" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "import_batch_id" UUID NOT NULL,
    "movie_id" UUID NOT NULL,
    "external_user_id" VARCHAR(64) NOT NULL,
    "raw_score" DECIMAL(5,2) NOT NULL,
    "rated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "external_ratings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "experiment_datasets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "created_by" UUID NOT NULL,
    "import_batch_id" UUID,
    "name" VARCHAR(150) NOT NULL,
    "source_scope" VARCHAR(30) NOT NULL,
    "split_strategy" VARCHAR(30) NOT NULL,
    "random_seed" INTEGER NOT NULL DEFAULT 42,
    "config_json" JSONB NOT NULL,
    "storage_path" VARCHAR(500),
    "file_checksum" VARCHAR(64),
    "user_count" INTEGER,
    "movie_count" INTEGER,
    "interaction_count" INTEGER,
    "status" VARCHAR(20) NOT NULL DEFAULT 'CREATING',
    "error_message" TEXT,
    "snapshot_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "experiment_datasets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "experiments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "dataset_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "research_question" VARCHAR(10),
    "algorithm_family" VARCHAR(20) NOT NULL,
    "parameters_json" JSONB NOT NULL DEFAULT '{}',
    "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "duration_seconds" DOUBLE PRECISION,
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ,

    CONSTRAINT "experiments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "experiment_metrics" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    "experiment_id" UUID NOT NULL,
    "eval_split" VARCHAR(20) NOT NULL DEFAULT 'TEST',
    "metric_name" VARCHAR(40) NOT NULL,
    "k_value" SMALLINT,
    "slice_name" VARCHAR(30) NOT NULL DEFAULT 'ALL',
    "metric_value" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "experiment_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "model_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "experiment_id" UUID,
    "dataset_id" UUID NOT NULL,
    "version_tag" VARCHAR(64) NOT NULL,
    "algorithm_family" VARCHAR(20) NOT NULL,
    "artifact_path" VARCHAR(500) NOT NULL,
    "sha256_checksum" VARCHAR(64) NOT NULL,
    "summary_metrics_json" JSONB NOT NULL DEFAULT '{}',
    "status" VARCHAR(20) NOT NULL DEFAULT 'READY',
    "activated_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "model_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recommendation_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID,
    "source_movie_id" UUID,
    "model_version_id" UUID,
    "request_type" VARCHAR(25) NOT NULL,
    "strategy_used" VARCHAR(35) NOT NULL,
    "requested_k" SMALLINT NOT NULL,
    "latency_ms" INTEGER NOT NULL,
    "fallback_used" BOOLEAN NOT NULL DEFAULT false,
    "items_json" JSONB NOT NULL DEFAULT '[]',
    "clicked_movie_ids" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recommendation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "movies_tmdb_id_key" ON "movies"("tmdb_id");

-- CreateIndex
CREATE UNIQUE INDEX "movies_imdb_id_key" ON "movies"("imdb_id");

-- CreateIndex
CREATE UNIQUE INDEX "movies_movielens_id_key" ON "movies"("movielens_id");

-- CreateIndex
CREATE INDEX "idx_movies_release_year" ON "movies"("release_year");

-- CreateIndex
CREATE INDEX "idx_movies_tmdb_popularity" ON "movies"("tmdb_popularity" DESC);

-- CreateIndex
CREATE INDEX "idx_movies_movielens_stats_batch_id" ON "movies"("movielens_stats_batch_id");

-- CreateIndex
CREATE UNIQUE INDEX "genres_slug_key" ON "genres"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "genres_name_key" ON "genres"("name");

-- CreateIndex
CREATE UNIQUE INDEX "genres_tmdb_genre_id_key" ON "genres"("tmdb_genre_id");

-- CreateIndex
CREATE INDEX "idx_movie_genres_genre_id" ON "movie_genres"("genre_id", "movie_id");

-- CreateIndex
CREATE UNIQUE INDEX "people_tmdb_person_id_key" ON "people"("tmdb_person_id");

-- CreateIndex
CREATE INDEX "idx_movie_credits_person" ON "movie_credits"("person_id");

-- CreateIndex
CREATE INDEX "idx_movie_credits_movie_order" ON "movie_credits"("movie_id", "credit_type", "cast_order");

-- CreateIndex
CREATE INDEX "idx_ratings_movie" ON "ratings"("movie_id");

-- CreateIndex
CREATE INDEX "idx_ratings_user_updated" ON "ratings"("user_id", "updated_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_ratings_user_movie" ON "ratings"("user_id", "movie_id");

-- CreateIndex
CREATE INDEX "idx_watch_history_user_watched" ON "watch_history"("user_id", "watched_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_watch_history_user_movie" ON "watch_history"("user_id", "movie_id");

-- CreateIndex
CREATE UNIQUE INDEX "data_sources_code_key" ON "data_sources"("code");

-- CreateIndex
CREATE INDEX "idx_sync_jobs_source_started" ON "sync_jobs"("data_source_id", "started_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_raw_source_snapshots_key" ON "raw_source_snapshots"("data_source_id", "entity_type", "external_id");

-- CreateIndex
CREATE UNIQUE INDEX "import_batches_file_checksum_key" ON "import_batches"("file_checksum");

-- CreateIndex
CREATE INDEX "idx_ext_ratings_movie" ON "external_ratings"("movie_id");

-- CreateIndex
CREATE INDEX "idx_ext_ratings_batch_time" ON "external_ratings"("import_batch_id", "rated_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_external_ratings_batch_user_movie" ON "external_ratings"("import_batch_id", "external_user_id", "movie_id");

-- CreateIndex
CREATE INDEX "idx_experiment_datasets_import_batch" ON "experiment_datasets"("import_batch_id");

-- CreateIndex
CREATE INDEX "idx_experiments_dataset" ON "experiments"("dataset_id");

-- CreateIndex
CREATE INDEX "idx_experiments_status_created" ON "experiments"("status", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "model_versions_version_tag_key" ON "model_versions"("version_tag");

-- CreateIndex
CREATE INDEX "idx_rec_logs_user_created" ON "recommendation_logs"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_rec_logs_model_created" ON "recommendation_logs"("model_version_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_preferred_genres" ADD CONSTRAINT "user_preferred_genres_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_preferred_genres" ADD CONSTRAINT "user_preferred_genres_genre_id_fkey" FOREIGN KEY ("genre_id") REFERENCES "genres"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movies" ADD CONSTRAINT "movies_movielens_stats_batch_id_fkey" FOREIGN KEY ("movielens_stats_batch_id") REFERENCES "import_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_genres" ADD CONSTRAINT "movie_genres_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_genres" ADD CONSTRAINT "movie_genres_genre_id_fkey" FOREIGN KEY ("genre_id") REFERENCES "genres"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_credits" ADD CONSTRAINT "movie_credits_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movie_credits" ADD CONSTRAINT "movie_credits_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_history" ADD CONSTRAINT "watch_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watch_history" ADD CONSTRAINT "watch_history_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_jobs" ADD CONSTRAINT "sync_jobs_data_source_id_fkey" FOREIGN KEY ("data_source_id") REFERENCES "data_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_jobs" ADD CONSTRAINT "sync_jobs_triggered_by_fkey" FOREIGN KEY ("triggered_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raw_source_snapshots" ADD CONSTRAINT "raw_source_snapshots_data_source_id_fkey" FOREIGN KEY ("data_source_id") REFERENCES "data_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raw_source_snapshots" ADD CONSTRAINT "raw_source_snapshots_sync_job_id_fkey" FOREIGN KEY ("sync_job_id") REFERENCES "sync_jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_batches" ADD CONSTRAINT "import_batches_data_source_id_fkey" FOREIGN KEY ("data_source_id") REFERENCES "data_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_batches" ADD CONSTRAINT "import_batches_sync_job_id_fkey" FOREIGN KEY ("sync_job_id") REFERENCES "sync_jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "external_ratings" ADD CONSTRAINT "external_ratings_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "external_ratings" ADD CONSTRAINT "external_ratings_movie_id_fkey" FOREIGN KEY ("movie_id") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiment_datasets" ADD CONSTRAINT "experiment_datasets_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiment_datasets" ADD CONSTRAINT "experiment_datasets_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiments" ADD CONSTRAINT "experiments_dataset_id_fkey" FOREIGN KEY ("dataset_id") REFERENCES "experiment_datasets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiments" ADD CONSTRAINT "experiments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiment_metrics" ADD CONSTRAINT "experiment_metrics_experiment_id_fkey" FOREIGN KEY ("experiment_id") REFERENCES "experiments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "model_versions" ADD CONSTRAINT "model_versions_experiment_id_fkey" FOREIGN KEY ("experiment_id") REFERENCES "experiments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "model_versions" ADD CONSTRAINT "model_versions_dataset_id_fkey" FOREIGN KEY ("dataset_id") REFERENCES "experiment_datasets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommendation_logs" ADD CONSTRAINT "recommendation_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommendation_logs" ADD CONSTRAINT "recommendation_logs_source_movie_id_fkey" FOREIGN KEY ("source_movie_id") REFERENCES "movies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommendation_logs" ADD CONSTRAINT "recommendation_logs_model_version_id_fkey" FOREIGN KEY ("model_version_id") REFERENCES "model_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- =============================================================================
-- PostgreSQL 16 Raw SQL Augmentations (GIN/FTS, Partial Indexes, NULLS NOT DISTINCT, CHECKs)
-- =============================================================================

-- GIN Trigram Indexes (Fuzzy Search)
CREATE INDEX "idx_movies_title_trgm" ON "movies" USING GIN ("title" gin_trgm_ops);
CREATE INDEX "idx_people_name_trgm" ON "people" USING GIN ("name" gin_trgm_ops);

-- Full-Text Search Expression GIN Index
CREATE INDEX "idx_movies_fts" ON "movies" USING GIN (
    to_tsvector('english', coalesce("title", '') || ' ' || coalesce("overview", ''))
);

-- Partial B-Tree Indexes
CREATE INDEX "idx_refresh_tokens_user_active"
    ON "refresh_tokens" ("user_id", "expires_at")
    WHERE "revoked_at" IS NULL;

CREATE INDEX "idx_movies_active"
    ON "movies" ("id")
    WHERE "deleted_at" IS NULL;

-- Partial Unique Indexes (3 Mandatory Concurrency / Singleton Guards)
CREATE UNIQUE INDEX "uq_sync_jobs_running_per_source"
    ON "sync_jobs" ("data_source_id")
    WHERE "status" = 'RUNNING';

CREATE UNIQUE INDEX "uq_import_batches_single_primary_stats"
    ON "import_batches" ((1))
    WHERE "is_primary_stats_source" = TRUE;

CREATE UNIQUE INDEX "uq_model_versions_single_active"
    ON "model_versions" ((1))
    WHERE "status" = 'ACTIVE';

-- PostgreSQL 15+ UNIQUE NULLS NOT DISTINCT for Experiment Metrics (prevents duplicate RMSE/MAE when k_value IS NULL)
ALTER TABLE "experiment_metrics"
    ADD CONSTRAINT "uq_experiment_metrics_key"
    UNIQUE NULLS NOT DISTINCT ("experiment_id", "eval_split", "metric_name", "k_value", "slice_name");

-- CHECK Constraints (29 Constraints Across 14 Tables — Aligned to docs/04-DATABASE-DESIGN.md v2.0.1 + R-03)

-- 1. users
ALTER TABLE "users"
    ADD CONSTRAINT "chk_users_role"
    CHECK ("role" IN ('USER', 'RESEARCHER', 'ADMIN'));

-- 2. movies
ALTER TABLE "movies"
    ADD CONSTRAINT "chk_movies_release_year"
    CHECK ("release_year" BETWEEN 1888 AND 2100);

ALTER TABLE "movies"
    ADD CONSTRAINT "chk_movies_runtime_minutes"
    CHECK ("runtime_minutes" BETWEEN 1 AND 1200);

ALTER TABLE "movies"
    ADD CONSTRAINT "chk_movies_tmdb_vote_average"
    CHECK ("tmdb_vote_average" BETWEEN 0 AND 10);

ALTER TABLE "movies"
    ADD CONSTRAINT "chk_movies_moviemind_avg_rating"
    CHECK ("moviemind_avg_rating" BETWEEN 0.5 AND 5.0);

-- 3. movie_credits
ALTER TABLE "movie_credits"
    ADD CONSTRAINT "chk_movie_credits_credit_type"
    CHECK ("credit_type" IN ('ACTOR', 'DIRECTOR'));

ALTER TABLE "movie_credits"
    ADD CONSTRAINT "chk_movie_credits_cast_order"
    CHECK ("cast_order" >= 0);

-- 4. ratings
ALTER TABLE "ratings"
    ADD CONSTRAINT "chk_ratings_score"
    CHECK ("score" >= 0.5 AND "score" <= 5.0 AND ("score" * 2) = FLOOR("score" * 2));

-- 5. watch_history
ALTER TABLE "watch_history"
    ADD CONSTRAINT "chk_watch_history_progress"
    CHECK ("progress_percent" BETWEEN 0 AND 100);

-- 6. data_sources
ALTER TABLE "data_sources"
    ADD CONSTRAINT "chk_data_sources_source_type"
    CHECK ("source_type" IN ('OFFICIAL_API', 'OPEN_DATASET'));

-- 7. sync_jobs
ALTER TABLE "sync_jobs"
    ADD CONSTRAINT "chk_sync_jobs_job_type"
    CHECK ("job_type" IN ('TMDB_DISCOVER', 'TMDB_ENRICH', 'TMDB_DELTA', 'MOVIELENS_IMPORT'));

ALTER TABLE "sync_jobs"
    ADD CONSTRAINT "chk_sync_jobs_status"
    CHECK ("status" IN ('RUNNING', 'COMPLETED', 'PARTIAL_SUCCESS', 'FAILED'));

-- 8. import_batches
ALTER TABLE "import_batches"
    ADD CONSTRAINT "chk_import_batches_purpose"
    CHECK ("batch_purpose" IN ('DEV_FIXTURE', 'BENCHMARK'));

ALTER TABLE "import_batches"
    ADD CONSTRAINT "chk_import_batches_status"
    CHECK ("status" IN ('IMPORTING', 'COMPLETED', 'FAILED'));

ALTER TABLE "import_batches"
    ADD CONSTRAINT "chk_import_batches_scale"
    CHECK ("rating_scale_min" > 0 AND "rating_scale_max" > "rating_scale_min" AND "rating_scale_step" > 0);

ALTER TABLE "import_batches"
    ADD CONSTRAINT "chk_import_batches_primary_completed"
    CHECK (NOT "is_primary_stats_source" OR "status" = 'COMPLETED');

-- 9. external_ratings
ALTER TABLE "external_ratings"
    ADD CONSTRAINT "chk_external_ratings_raw_score"
    CHECK ("raw_score" > 0);

-- 10. experiment_datasets (including R-03 provenance constraint)
ALTER TABLE "experiment_datasets"
    ADD CONSTRAINT "chk_experiment_datasets_source_scope"
    CHECK ("source_scope" IN ('MOVIELENS_ONLY', 'MOVIEMIND_ONLY'));

ALTER TABLE "experiment_datasets"
    ADD CONSTRAINT "chk_experiment_datasets_split_strategy"
    CHECK ("split_strategy" IN ('TEMPORAL_70_15_15', 'PER_USER_TEMPORAL_70_15_15', 'KFOLD_5_WITH_TEST'));

ALTER TABLE "experiment_datasets"
    ADD CONSTRAINT "chk_experiment_datasets_status"
    CHECK ("status" IN ('CREATING', 'READY', 'FAILED'));

ALTER TABLE "experiment_datasets"
    ADD CONSTRAINT "chk_experiment_datasets_scope_import_batch"
    CHECK (
        ("source_scope" = 'MOVIELENS_ONLY' AND "import_batch_id" IS NOT NULL)
        OR ("source_scope" = 'MOVIEMIND_ONLY' AND "import_batch_id" IS NULL)
    );

-- 11. experiments
ALTER TABLE "experiments"
    ADD CONSTRAINT "chk_experiments_research_question"
    CHECK ("research_question" IN ('RQ1', 'RQ2', 'RQ3', 'RQ4'));

ALTER TABLE "experiments"
    ADD CONSTRAINT "chk_experiments_algorithm_family"
    CHECK ("algorithm_family" IN ('CBF', 'CF_KNN', 'CF_SVD', 'HYBRID'));

ALTER TABLE "experiments"
    ADD CONSTRAINT "chk_experiments_status"
    CHECK ("status" IN ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED'));

-- 12. experiment_metrics
ALTER TABLE "experiment_metrics"
    ADD CONSTRAINT "chk_experiment_metrics_eval_split"
    CHECK ("eval_split" IN ('VALIDATION', 'TEST', 'CV_MEAN', 'CV_STD'));

ALTER TABLE "experiment_metrics"
    ADD CONSTRAINT "chk_experiment_metrics_slice_name"
    CHECK ("slice_name" IN ('ALL', 'WARM_ITEMS', 'COLD_START_ITEMS', 'COLD_START_USERS'));

-- 13. model_versions
ALTER TABLE "model_versions"
    ADD CONSTRAINT "chk_model_versions_algorithm_family"
    CHECK ("algorithm_family" IN ('CBF', 'CF_KNN', 'CF_SVD', 'HYBRID'));

ALTER TABLE "model_versions"
    ADD CONSTRAINT "chk_model_versions_status"
    CHECK ("status" IN ('READY', 'ACTIVE', 'ARCHIVED'));

-- 14. recommendation_logs
ALTER TABLE "recommendation_logs"
    ADD CONSTRAINT "chk_recommendation_logs_request_type"
    CHECK ("request_type" IN ('PERSONALIZED', 'SIMILAR_MOVIES'));
