"""
Module : config
Description : Configuration centralisée via Pydantic BaseSettings - lecture du .env
"""
from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # Database
    database_url: str = "sqlite+aiosqlite:///./data/leadsqg.db"

    # ProtonMail SMTP
    protonmail_smtp_host: str = "127.0.0.1"
    protonmail_smtp_port: int = 1025
    protonmail_user: str = ""
    protonmail_password: str = ""
    protonmail_from_name: str = "LeadsQG"

    # Scraping
    concurrent_workers: int = 8
    target_leads_per_day: int = 1500
    max_retries: int = 3
    request_delay_min: float = 1.0
    request_delay_max: float = 3.0

    # App
    log_level: str = "INFO"
    environment: str = "development"
    secret_key: str = "change_me_in_production"

    @property
    def data_dir(self) -> Path:
        return Path(__file__).parent.parent.parent / "data"


settings = Settings()
