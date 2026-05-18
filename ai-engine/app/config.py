from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    llm_base_url: str = "http://localhost:8001/v1"
    llm_api_key: str = "dummy"
    llm_model: str = "Qwen2.5-32B-Instruct"

    app_host: str = "0.0.0.0"
    app_port: int = 8000


settings = Settings()
