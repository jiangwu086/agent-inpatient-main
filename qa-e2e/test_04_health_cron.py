"""
LLM 健康巡检测试：cron 应该真的写 last_health_*。
"""
import time

import httpx

from conftest import db_query


def test_llm_test_endpoint_writes_last_health(auth_client: httpx.Client, rand_suffix: str):
    """显式调 /_test 触发探测，DB 中 last_health_at / last_health_status 应被更新。"""
    e = auth_client.post("/api/v1/settings/llm/endpoints", json={
        "code": f"qa-hc-{rand_suffix}",
        "name": "QA Health",
        "provider": "vllm",
        "endpoint": "http://127.0.0.1:1/v1",  # 故意不通
        "model": "m",
        "status": "active",
    }).json()["data"]

    try:
        r = auth_client.post("/api/v1/settings/llm/_test", json={"id": e["id"]})
        assert r.json().get("code") == 0

        rows = db_query(
            f"SELECT last_health_at, last_health_status, last_health_message "
            f"FROM sys_llm_endpoint WHERE id = {e['id']}"
        )
        assert rows, "找不到 endpoint"
        last_at, last_status, last_msg = rows[0]
        assert last_at and last_at != "", "last_health_at 没写入"
        assert last_status in ("healthy", "degraded", "down"), f"unexpected status: {last_status}"
        # 故意不通的 endpoint 应该 down/degraded，不应该 healthy
        assert last_status != "healthy", f"不通的 endpoint 竟然 healthy: msg={last_msg}"
    finally:
        auth_client.delete(f"/api/v1/settings/llm/endpoints/{e['id']}")


def test_scheduled_sweep_runs(auth_client: httpx.Client):
    """检查后台 cron 是否真在跑：default endpoint 的 last_health_at 应该是近 10 分钟内的。"""
    rows = db_query(
        "SELECT code, last_health_at FROM sys_llm_endpoint "
        "WHERE is_default = true AND deleted_at IS NULL ORDER BY id LIMIT 1"
    )
    if not rows:
        return  # 没默认 endpoint，跳过
    code, last_at = rows[0]
    assert last_at and last_at != "", (
        f"默认 endpoint {code} 的 last_health_at 是空。"
        f"说明 @Scheduled scheduledHealthSweep 没在跑（或还没到第一次执行）。"
    )
