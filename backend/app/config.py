from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="REFLECTIONS_")

    DB_PATH: str = "reflections.db"
    LOG_LEVEL: str = "INFO"
    LOCAL_USER_ID: str = "local"
    APP_ENV: str = "dev"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"


settings = Settings()
