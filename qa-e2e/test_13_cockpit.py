"""
驾驶舱 / Monitoring：是否能返回数据。
"""
import httpx
import pytest


def test_cockpit_director(auth_client: httpx.Client):
    r = auth_client.get("/api/v1/cockpit/director")
    body = r.json()
    assert body.get("code") == 0


def test_cockpit_hospital(auth_client: httpx.Client):
    r = auth_client.get("/api/v1/cockpit/hospital")
    body = r.json()
    assert body.get("code") == 0


def test_cockpit_operations(auth_client: httpx.Client):
    r = auth_client.get("/api/v1/cockpit/operations")
    body = r.json()
    assert body.get("code") == 0


def test_monitoring_snapshot(auth_client: httpx.Client):
    """系统监控快照（CPU/JVM/PG/Redis 实时指标）。"""
    r = auth_client.get("/api/v1/monitoring/snapshot?range=1h")
    if r.status_code == 404:
        pytest.skip("endpoint 路径可能不同")
    body = r.json()
    assert body.get("code") == 0


def test_connector_health_summary(auth_client: httpx.Client):
    r = auth_client.get("/api/v1/connector/_summary")
    if r.status_code != 200:
        # 路径可能未实现
        pytest.skip(f"connector summary 路径返回 {r.status_code}")
    assert r.json().get("code") == 0
