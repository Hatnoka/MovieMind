from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.health import router as health_router
from app.config import get_settings
from app.db.session import dispose_engine, get_engine


@asynccontextmanager
async def lifespan(_application: FastAPI) -> AsyncIterator[None]:
    """Initialize SQLAlchemy Core engine lazily and dispose cleanly on shutdown."""
    settings = get_settings()
    if settings.database_url:
        get_engine(settings.database_url)
    try:
        yield
    finally:
        dispose_engine()


def create_app() -> FastAPI:
    application = FastAPI(
        title="MovieMind ML & Data Service",
        version="0.1.0",
        description="Internal FastAPI service (Phase 02 / M1 Database Foundation).",
        lifespan=lifespan,
    )
    application.include_router(health_router)
    return application


app = create_app()
