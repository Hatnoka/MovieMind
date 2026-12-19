"""SQLAlchemy Core connection lifecycle for MovieMind ML & Data Service.

Design rules (docs/04-DATABASE-DESIGN.md v2.0.1):
- Prisma (apps/api/prisma/schema.prisma) is the SOLE PostgreSQL DDL owner.
- FastAPI NEVER runs Alembic, metadata.create_all(), or any DDL statements.
- All queries use SQLAlchemy Core / psycopg v3 with parameterized statements.
- Never hardcode or log database passwords.
"""

from collections.abc import Iterator
from contextlib import contextmanager
from time import perf_counter
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.engine import Connection
from sqlalchemy.exc import SQLAlchemyError

from app.config import get_settings

_ALLOWED_SCHEMES = {"postgres", "postgresql", "postgresql+psycopg"}
_PRISMA_ONLY_QUERY_KEYS = {"schema"}

_engine_cache: dict[str, Engine] = {}


def normalize_sqlalchemy_url(raw_url: str) -> str:
    """Convert a Prisma/standard PostgreSQL URL into a SQLAlchemy + psycopg v3 URL.

    - Rewrites `postgres://` and `postgresql://` to `postgresql+psycopg://`.
    - Removes Prisma-specific query parameters (such as `?schema=public`) that
      `psycopg` / `libpq` rejects.
    - Preserves valid libpq query parameters (e.g., `sslmode`, `connect_timeout`).
    """
    cleaned = raw_url.strip()
    if not cleaned:
        raise ValueError("DATABASE_URL must not be empty.")

    parts = urlsplit(cleaned)
    scheme = parts.scheme.lower()
    if scheme not in _ALLOWED_SCHEMES:
        raise ValueError(
            f"Unsupported PostgreSQL URL scheme '{scheme}'. Expected postgres://, "
            "postgresql://, or postgresql+psycopg://."
        )

    normalized_scheme = "postgresql+psycopg"
    filtered_params = [
        (key, value)
        for key, value in parse_qsl(parts.query, keep_blank_values=False)
        if key.lower() not in _PRISMA_ONLY_QUERY_KEYS
    ]
    normalized_query = urlencode(filtered_params)

    return urlunsplit(
        (
            normalized_scheme,
            parts.netloc,
            parts.path,
            normalized_query,
            parts.fragment,
        )
    )


def get_engine(database_url: str | None = None) -> Engine | None:
    """Return a lazily initialized SQLAlchemy Core Engine, or None if unconfigured."""
    raw_url = database_url if database_url is not None else get_settings().database_url
    if not raw_url or not raw_url.strip():
        return None

    normalized_url = normalize_sqlalchemy_url(raw_url)
    engine = _engine_cache.get(normalized_url)
    if engine is None:
        engine = create_engine(
            normalized_url,
            pool_pre_ping=True,
            pool_size=5,
            max_overflow=5,
            pool_recycle=1800,
            connect_args={"connect_timeout": 5},
        )
        _engine_cache[normalized_url] = engine
    return engine


@contextmanager
def get_connection(database_url: str | None = None) -> Iterator[Connection]:
    """Yield a SQLAlchemy Core Connection; raises RuntimeError if DATABASE_URL is missing."""
    engine = get_engine(database_url)
    if engine is None:
        raise RuntimeError("DATABASE_URL is not configured for ML service.")
    with engine.connect() as connection:
        yield connection


def dispose_engine() -> None:
    """Dispose all cached SQLAlchemy engines cleanly on application shutdown."""
    for engine in list(_engine_cache.values()):
        engine.dispose()
    _engine_cache.clear()


def check_db_connection(database_url: str | None = None) -> dict[str, Any]:
    """Execute a lightweight `SELECT 1` probe without leaking credentials."""
    try:
        engine = get_engine(database_url)
    except ValueError:
        return {"status": "down", "latencyMs": None}

    if engine is None:
        return {"status": "not_configured", "latencyMs": None}

    started = perf_counter()
    try:
        with engine.connect() as connection:
            result = connection.execute(text("SELECT 1")).scalar_one()
        latency_ms = round((perf_counter() - started) * 1000, 2)
        return {
            "status": "up" if result == 1 else "down",
            "latencyMs": latency_ms,
        }
    except SQLAlchemyError:
        latency_ms = round((perf_counter() - started) * 1000, 2)
        return {"status": "down", "latencyMs": latency_ms}
