from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables or root .env."""

    model_config = SettingsConfigDict(
        env_file=("../../.env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    ml_engine_port: int = 8000
    database_url: str | None = None
    internal_api_key: str = "local_dev_internal_key"
    storage_root: str = "../../storage"


def get_settings() -> Settings:
    return Settings()
