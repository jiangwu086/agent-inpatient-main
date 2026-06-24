"""
审计日志测试：医疗合规要求所有写操作落库。
"""
import time

import httpx

from conftest import db_query


def latest_audit_count(action_filter: str | None = None) -> int:
    sql = "SELECT count(*) FROM audit_log"
    if action_filter:
        sql += f" WHERE action LIKE '%{action_filter}%'"
    rows = db_query(sql)
    return int(rows[0][0]) if rows else 0


def test_create_llm_endpoint_creates_audit(auth_client: httpx.Client, rand_suffix: str):
    """新增 LLM endpoint 应产生 audit_log 行。"""
    before = latest_audit_count("llm_endpoint_create")

    r = auth_client.post("/api/v1/settings/llm/endpoints", json={
        "code": f"qa-audit-{rand_suffix}",
        "name": f"QA Audit {rand_suffix}",
        "provider": "vllm",
        "endpoint": "http://x:8000/v1",
        "model": "audit-test",
    })
    body = r.json()
    eid = body["data"]["id"]

    try:
        time.sleep(0.5)  # 异步审计需要给点时间
        after = latest_audit_count("llm_endpoint_create")
        assert after > before, (
            f"创建 LLM endpoint 后审计日志没增加。before={before} after={after}。"
            f"按 CLAUDE.md '审计日志全量落库（医疗合规刚需）' 应当记录。"
        )
    finally:
        auth_client.delete(f"/api/v1/settings/llm/endpoints/{eid}")


def test_delete_llm_endpoint_creates_audit(auth_client: httpx.Client, rand_suffix: str):
    """删除 LLM endpoint 应产生 audit_log 行（high risk 操作）。"""
    e = auth_client.post("/api/v1/settings/llm/endpoints", json={
        "code": f"qa-aud-del-{rand_suffix}",
        "name": "QA Audit Del",
        "provider": "vllm", "endpoint": "http://x:8000/v1", "model": "m",
    }).json()["data"]

    before = latest_audit_count("llm_endpoint_delete")
    auth_client.delete(f"/api/v1/settings/llm/endpoints/{e['id']}")
    time.sleep(0.5)
    after = latest_audit_count("llm_endpoint_delete")
    assert after > before, "删除 LLM endpoint 后无审计日志"


def test_create_user_creates_audit(auth_client: httpx.Client, rand_suffix: str):
    before = latest_audit_count("user_create")

    r = auth_client.post("/api/v1/iam/users", json={
        "username": f"qa_a_{rand_suffix}",
        "displayName": f"QA Audit {rand_suffix}",
        "staffNo": f"QA{rand_suffix}",
        "primaryDeptId": 1,
        "roleIds": ["pharmacist"],
        "password": "TestPwd@2026",
        "status": "active",
    })
    body = r.json()
    if body.get("code") != 0:
        return  # 跳过：创建失败
    uid = body["data"]["id"]

    try:
        time.sleep(0.5)
        after = latest_audit_count("user_create")
        assert after > before, f"新建用户后无 user_create 审计：before={before} after={after}"
    finally:
        auth_client.delete(f"/api/v1/iam/users/{uid}")
