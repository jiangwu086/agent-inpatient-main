from datetime import datetime, timezone

from fastapi import FastAPI
from pydantic import BaseModel

from app.config import settings

app = FastAPI(
    title="ai-engine",
    description="院内 AI 系统 - AI 计算服务",
    version="0.1.0",
)


class HealthResponse(BaseModel):
    service: str
    status: str
    timestamp: str
    llm_model: str


@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(
        service="ai-engine",
        status="ok",
        timestamp=datetime.now(timezone.utc).isoformat(),
        llm_model=settings.llm_model,
    )


@app.get("/api/hello")
async def hello() -> dict:
    return {
        "service": "ai-engine",
        "message": "院内 AI 系统 AI 服务已就绪",
    }
