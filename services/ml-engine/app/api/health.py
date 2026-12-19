from importlib import metadata
from typing import Any

from fastapi import APIRouter

from app.config import get_settings

router = APIRouter(prefix="/internal/v1", tags=["Health"])


def _safe_version(dist_name: str) -> str:
    try:
        return metadata.version(dist_name)
    except metadata.PackageNotFoundError:
        return "not_installed"


@router.get("/health")
def get_health() -> dict[str, Any]:
    """Liveness probe for the MovieMind FastAPI ML & Data Service (M0 Shell)."""
    settings = get_settings()
    return {
        "status": "ok",
        "service": "moviemind-ml-engine",
        "version": "0.1.0",
        "environment": settings.app_env,
        "activeModelTag": None,
        "libraries": {
            "fastapi": _safe_version("fastapi"),
            "pandas": _safe_version("pandas"),
            "numpy": _safe_version("numpy"),
            "scikit_learn": _safe_version("scikit-learn"),
            "scikit_surprise": _safe_version("scikit-surprise"),
        },
    }
