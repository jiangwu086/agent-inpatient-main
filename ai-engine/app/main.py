from datetime import datetime, timezone
from typing import List, Literal, Optional

from fastapi import FastAPI
from pydantic import BaseModel, Field

from app.config import settings
from app.prescription_review import review_prescription, ReviewInput, ReviewOutput

app = FastAPI(
    title="ai-engine",
    description="院内 AI 系统 - AI 计算服务",
    version="0.2.0",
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


# ─── 审方端点 ─────────────────────────────────────────
@app.post("/v1/prescription/review", response_model=ReviewOutput)
async def prescription_review(req: ReviewInput) -> ReviewOutput:
    """
    审方智能体入口 (business-app 调用)。

    流程：
      1) 构造审方 prompt 给 LLM (走 LLM_BASE_URL，生产 = Qwen，dev = vllm-stub)
      2) 解析 LLM 输出为结构化 ReviewOutput
      3) 若 LLM 输出不可解析 / 不满足 schema，走规则审方兜底（基于过敏、抗菌分级、剂量等真业务规则）
    """
    return await review_prescription(req)


# ─── 通用 chat 端点（非审方类 agent 用）──────────────
class ChatInput(BaseModel):
    system: str | None = None
    user: str
    maxTokens: int = 1024

@app.post("/v1/chat")
async def chat(req: ChatInput) -> dict:
    """通用 LLM chat — 透传到下游 LLM 的 /chat/completions。"""
    import httpx
    from .prescription_review import settings
    payload = {
        "model": settings.llm_model,
        "messages": [
            {"role": "system", "content": req.system or "你是临床药师。"},
            {"role": "user", "content": req.user},
        ],
        "temperature": 0.2,
        "max_tokens": req.maxTokens,
    }
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            r = await client.post(
                settings.llm_base_url.rstrip("/") + "/chat/completions",
                json=payload,
                headers={"Authorization": f"Bearer {settings.llm_api_key}"},
            )
            r.raise_for_status()
            data = r.json()
        content = data["choices"][0]["message"].get("content") or ""
        return {
            "ok": True,
            "content": content,
            "model": data.get("model", settings.llm_model),
            "usage": data.get("usage", {}),
        }
    except Exception as e:
        return {"ok": False, "error": str(e), "model": settings.llm_model}
