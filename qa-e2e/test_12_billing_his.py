"""
计费 / HIS push / ADR 上报：状态机操作。
"""
import httpx
import pytest


def test_billing_charges_list(auth_client: httpx.Client):
    r = auth_client.get("/api/v1/his/billing-charges?page=1&size=5")
    body = r.json()
    assert body.get("code") == 0


def test_billing_stats(auth_client: httpx.Client):
    r = auth_client.get("/api/v1/his/billing-charges/_stats")
    body = r.json()
    assert body.get("code") == 0


def test_his_push_logs_list(auth_client: httpx.Client):
    """HIS push 日志（outbox 状态）"""
    r = auth_client.get("/api/v1/his/push-logs?page=1&size=5")
    if r.status_code == 404:
        pytest.skip("endpoint 不存在")
    body = r.json()
    assert body.get("code") == 0


def test_adr_submissions_list(auth_client: httpx.Client):
    r = auth_client.get("/api/v1/his/adr-submissions?page=1&size=5")
    if r.status_code == 404:
        # 路径可能不对
        r = auth_client.get("/api/v1/adr-submissions?page=1&size=5")
    body = r.json()
    assert body.get("code") == 0
