"""
Connector + Mapping 模块 E2E。
"""
import httpx
import pytest

from conftest import db_query


def test_connector_create_list_delete(auth_client: httpx.Client, rand_suffix: str):
    code = f"qa-conn-{rand_suffix}"
    r = auth_client.post("/api/v1/connector/connectors", json={
        "code": code,
        "name": f"QA Conn {rand_suffix}",
        "sourceType": "rest_api_pull",
        "vendor": "test",
        "endpoint": "http://x.test:80",
        "status": "draft",
    })
    body = r.json()
    assert body.get("code") == 0, f"create connector 失败: {body}"
    cid = body["data"]["id"]

    try:
        # DB 真有
        rows = db_query(f"SELECT code FROM connector_source WHERE id = {cid}")
        assert rows and rows[0][0] == code

        # 列表里也有
        r = auth_client.get("/api/v1/connector/connectors?page=1&size=200")
        items = r.json()["data"]["items"]
        assert any(it["id"] == cid for it in items), "列表里查不到刚创建的"
    finally:
        auth_client.delete(f"/api/v1/connector/connectors/{cid}")


def test_connector_pause_resume(auth_client: httpx.Client, rand_suffix: str):
    """暂停 → status=paused；恢复 → status=active。"""
    r = auth_client.post("/api/v1/connector/connectors", json={
        "code": f"qa-pr-{rand_suffix}",
        "name": f"QA PR {rand_suffix}",
        "sourceType": "rest_api_pull",
        "vendor": "test",
        "endpoint": "http://x.test:80",
        "status": "active",
    })
    cid = r.json()["data"]["id"]

    try:
        auth_client.post(f"/api/v1/connector/connectors/{cid}/_pause")
        rows = db_query(f"SELECT status FROM connector_source WHERE id = {cid}")
        assert rows[0][0] == "paused", f"_pause 未生效: {rows}"

        auth_client.post(f"/api/v1/connector/connectors/{cid}/_resume")
        rows = db_query(f"SELECT status FROM connector_source WHERE id = {cid}")
        assert rows[0][0] == "active", f"_resume 未生效: {rows}"
    finally:
        auth_client.delete(f"/api/v1/connector/connectors/{cid}")


def test_mapping_create_with_fields(auth_client: httpx.Client, rand_suffix: str):
    """创建 mapping 应能保存字段映射规则。"""
    # 先建 connector
    cr = auth_client.post("/api/v1/connector/connectors", json={
        "code": f"qa-mc-{rand_suffix}",
        "name": "QA MC",
        "sourceType": "rest_api_pull",
        "vendor": "test",
        "endpoint": "http://x.test:80",
        "status": "active",
    }).json()["data"]

    try:
        r = auth_client.post("/api/v1/connector/mappings", json={
            "code": f"qa-map-{rand_suffix}",
            "connectorId": cr["id"],
            "resourceType": "patient",
            "targetResource": "patient",
            "fields": [
                {"sourceField": "PAT_ID", "targetField": "patient.mrn", "type": "direct"},
                {"sourceField": "PAT_NAME", "targetField": "patient.name", "type": "direct"},
            ],
        })
        body = r.json()
        assert body.get("code") == 0, f"create mapping 失败: {body}"
        mid = body["data"]["id"]
        try:
            r2 = auth_client.get(f"/api/v1/connector/mappings/{mid}")
            saved = r2.json()["data"]
            assert len(saved.get("fields") or []) >= 2, "字段没存上"
        finally:
            auth_client.delete(f"/api/v1/connector/mappings/{mid}")
    finally:
        auth_client.delete(f"/api/v1/connector/connectors/{cr['id']}")
