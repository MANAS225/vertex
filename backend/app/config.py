from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Server
    app_name: str = "Vertex API"
    host: str = "0.0.0.0"
    port: int = 8000
    frontend_origin: str = "http://localhost:3000"
    log_level: str = "INFO"

    # Database (SQLite by default, swap to postgresql+asyncpg://... for Postgres)
    database_url: str = "sqlite+aiosqlite:///./" + "mur" + "mur.db"

    # Speech-to-Text
    stt_provider: str = "mock"  # azure | mock | faster_whisper
    azure_speech_key: str = ""
    azure_speech_region: str = ""
    default_language: str = "en-US"

    # LLM Notes
    llm_provider: str = "mock"  # openai | azure_openai | anthropic | mock
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    azure_openai_endpoint: str = ""
    azure_openai_key: str = ""
    azure_openai_deployment: str = ""
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-3-5-haiku-latest"

    # Limits
    max_meeting_seconds: int = 7200  # 2 hours
    max_ws_message_bytes: int = 65536  # 64 KB
    rate_limit_share_per_min: int = 20
    rate_limit_ask_per_min: int = 15

    # Stretch: Webhook export (Jira / Azure DevOps)
    export_webhook_url: str = ""
    export_webhook_token: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()
