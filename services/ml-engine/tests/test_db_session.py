import os

import pytest
from sqlalchemy import text

from app.config import get_settings
from app.db.session import (
    check_db_connection,
    dispose_engine,
    get_connection,
    normalize_sqlalchemy_url,
)


def test_normalize_prisma_url_strips_schema_and_sets_psycopg_driver() -> None:
    prisma_url = "postgresql://moviemind:secret@localhost:5433/moviemind?schema=public"
    normalized = normalize_sqlalchemy_url(prisma_url)
    assert normalized == "postgresql+psycopg://moviemind:secret@localhost:5433/moviemind"


def test_normalize_url_preserves_valid_libpq_query_params() -> None:
    raw = "postgres://moviemind:secret@postgres:5432/moviemind?schema=public&sslmode=prefer&connect_timeout=5"
    normalized = normalize_sqlalchemy_url(raw)
    assert (
        normalized
        == "postgresql+psycopg://moviemind:secret@postgres:5432/moviemind?sslmode=prefer&connect_timeout=5"
    )


def test_normalize_url_keeps_explicit_psycopg_scheme() -> None:
    raw = "postgresql+psycopg://moviemind:secret@postgres:5432/moviemind"
    assert normalize_sqlalchemy_url(raw) == raw


def test_normalize_url_rejects_empty_or_non_postgres_scheme() -> None:
    with pytest.raises(ValueError):
        normalize_sqlalchemy_url("   ")
    with pytest.raises(ValueError):
        normalize_sqlalchemy_url("mysql://user:pass@localhost:3306/moviemind")


def test_check_db_connection_handles_unconfigured_url() -> None:
    result = check_db_connection("")
    assert result == {"status": "not_configured", "latencyMs": None}


def test_live_postgresql_connection_when_configured() -> None:
    settings = get_settings()
    database_url = os.environ.get("DATABASE_URL") or settings.database_url
    if not database_url:
        pytest.skip("DATABASE_URL not configured in this test environment.")

    health = check_db_connection(database_url)
    assert health["status"] == "up"
    assert isinstance(health["latencyMs"], float)

    with get_connection(database_url) as conn:
        table_count = conn.execute(
            text(
                """
                SELECT COUNT(*)
                FROM pg_tables
                WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
                """
            )
        ).scalar_one()
    assert table_count == 21
    dispose_engine()
