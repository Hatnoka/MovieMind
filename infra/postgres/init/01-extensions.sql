-- MovieMind PostgreSQL 16 Initialization (Blueprint v2.0.1 / M0)
-- Enables trigram fuzzy search and UUID generation extensions.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
