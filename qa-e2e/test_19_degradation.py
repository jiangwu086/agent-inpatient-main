"""
降级 / 容灾测试：Redis / LLM 不可用时，业务核心 API 是否仍能响应。
"""
import subprocess
import time

import httpx
import pytest


def _redis_running() -> bool:
    r = subprocess.run(
        ["docker", "inspect", "-f", "{{.State.Running}}", "inpatient-redis"],
        capture_output=True, text=True,
    )
    return r.stdout.strip() == "true"


@pytest.fixture
def kill_redis_then_restore():
    """关 Redis → yield → 再起回来。"""
    subprocess.run(["docker", "stop", "inpatient-redis"], check=True, capture_output=True, timeout=30)
    time.sleep(2)
    try:
        yield
    finally:
        subprocess.run(["docker", "start", "inpatient-redis"], check=True, capture_output=True, timeout=30)
        # 等 Redis 起来
        for _ in range(20):
            time.sleep(1)
            if _redis_running():
                # 还要等 service 健康
                r = subprocess.run(
                    ["docker", "inspect", "-f", "{{.State.Health.Status}}", "inpatient-redis"],
                    capture_output=True, text=True,
                )
                if r.stdout.strip() == "healthy":
                    break


def test_business_app_alive_without_redis(kill_redis_then_restore):
    """Redis 挂了，业务后端的 /api/healthz 应该还活（或至少不挂死）。无需 token。"""
    import httpx as _httpx
    c = _httpx.Client(base_url="http://localhost:18080", timeout=10, trust_env=False)
    time.sleep(2)
    try:
        r = c.get("/api/healthz")
        assert r.status_code in (200, 503), f"Redis 挂时 /api/healthz 卡死: {r.status_code}"
    finally:
        c.close()


def test_login_works_or_fails_gracefully_without_redis(kill_redis_then_restore):
    """Redis 挂了，登录 API 应该明确返回错误（而非 5xx 雪崩）。"""
    import httpx as _httpx
    c = _httpx.Client(base_url="http://localhost:18080", timeout=10, trust_env=False)
    time.sleep(2)
    try:
        r = c.post("/api/v1/iam/auth/login", json={"username": "admin", "password": "admin"})
        # 可接受 200（如不依赖 Redis）/ 503（明确降级）；不接受 500
        assert r.status_code != 500, f"Redis 挂时 login 500，没做降级: {r.text[:200]}"
    finally:
        c.close()
