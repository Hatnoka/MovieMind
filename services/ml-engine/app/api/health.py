from importlib import metadata
from typing import Any

from fastapi import APIRouter

from app.config import get_settings
from app.db.session import check_db_connection

router = APIRouter(prefix="/internal/v1", tags=["Health"])


def _safe_version(dist_name: str) -> str:
    try:
        return metadata.version(dist_name)
    except metadata.PackageNotFoundError:
        return "not_installed"


@router.get("/health")
def get_health() -> dict[str, Any]:
    """Liveness and PostgreSQL connectivity probe for MovieMind ML & Data Service."""
    settings = get_settings()
    db_health = check_db_connection(settings.database_url)
    overall_status = "degraded" if db_health["status"] == "down" else "ok"

    return {
        "status": overall_status,
        "service": "moviemind-ml-engine",
        "version": "0.1.0",
        "environment": settings.app_env,
        "activeModelTag": None,
        "database": db_health,
        "libraries": {
            "fastapi": _safe_version("fastapi"),
            "sqlalchemy": _safe_version("sqlalchemy"),
            "psycopg": _safe_version("psycopg"),
            "pandas": _safe_version("pandas"),
            "numpy": _safe_version("numpy"),
            "scikit_learn": _safe_version("scikit-learn"),
            "scikit_surprise": _safe_version("scikit-surprise"),
        },
    }
