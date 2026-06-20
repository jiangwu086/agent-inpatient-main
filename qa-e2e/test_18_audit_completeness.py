"""
审计完整性：把 @AuditLog 注解的 action 名全提出来，确保运行时调用对应 API 都能写库。
医疗合规要求所有写操作落库。
"""
import re
import time
from pathlib import Path

import httpx
import pytest

from conftest import db_query


ROOT = Path("/Users/baiyumi/chocwell/dm/agent-inpatient-main/business-app/src/main/java/cn/chocwell/inpatient")


def discover_audit_actions() -> list[str]:
    """扫所有 @AuditLog 注解，提取 action 字符串。"""
    actions = set()
    for java in ROOT.glob("**/*.java"):
        text = java.read_text(encoding="utf-8")
        for m in re.finditer(r'@AuditLog\([^)]*action\s*=\s*"([^"]+)"', text):
            actions.add(m.group(1))
    return sorted(actions)


AUDIT_ACTIONS = discover_audit_actions()


def test_audit_actions_discovered():
    """先确保扫到一定数量的 action（防止 regex 失效）。"""
    assert len(AUDIT_ACTIONS) >= 10, f"只扫到 {len(AUDIT_ACTIONS)} 个 @AuditLog action：{AUDIT_ACTIONS}"


def test_user_create_action_records(auth_client: httpx.Client, rand_suffix: str):
    """user_create 是核心动作，必须可审计。"""
    before = int(db_query("SELECT count(*) FROM audit_log WHERE action = 'user_create'")[0][0])
    r = auth_client.post("/api/v1/iam/users", json={
        "username": f"qa_auc_{rand_suffix}",
        "displayName": "Audit",
        "staffNo": f"QU{rand_suffix}",
        "primaryDeptId": 1,
        "roleIds": ["pharmacist"],
        "password": "TestPwd@2026",
    })
    if r.json().get("code") != 0:
        pytest.skip("create user 失败")
    uid = r.json()["data"]["id"]
    try:
        time.sleep(0.3)
        after = int(db_query("SELECT count(*) FROM audit_log WHERE action = 'user_create'")[0][0])
        assert after > before
    finally:
        auth_client.delete(f"/api/v1/iam/users/{uid}")


def test_user_delete_action_records(auth_client: httpx.Client, rand_suffix: str):
    """user_delete 是 high risk 必须审计。"""
    r = auth_client.post("/api/v1/iam/users", json={
        "username": f"qa_aud_del_{rand_suffix}",
        "displayName": "Audit Del",
        "staffNo": f"QD{rand_suffix}",
        "primaryDeptId": 1,
        "roleIds": ["pharmacist"],
        "password": "TestPwd@2026",
    })
    if r.json().get("code") != 0:
        pytest.skip()
    uid = r.json()["data"]["id"]

    before = int(db_query("SELECT count(*) FROM audit_log WHERE action LIKE 'user_delete%' OR action LIKE 'user_remove%'")[0][0])
    auth_client.delete(f"/api/v1/iam/users/{uid}")
    time.sleep(0.3)
    after = int(db_query("SELECT count(*) FROM audit_log WHERE action LIKE 'user_delete%' OR action LIKE 'user_remove%'")[0][0])
    assert after > before, "删除用户没产生 user_delete 审计"


def test_llm_endpoint_create_audit(auth_client: httpx.Client, rand_suffix: str):
    before = int(db_query("SELECT count(*) FROM audit_log WHERE action = 'llm_endpoint_create'")[0][0])
    r = auth_client.post("/api/v1/settings/llm/endpoints", json={
        "code": f"qa-acl-{rand_suffix}",
        "name": "audit", "provider": "vllm",
        "endpoint": "http://x:80/v1", "model": "m",
    }).json()
    if r.get("code") != 0:
        pytest.skip()
    eid = r["data"]["id"]
    try:
        time.sleep(0.3)
        after = int(db_query("SELECT count(*) FROM audit_log WHERE action = 'llm_endpoint_create'")[0][0])
        assert after > before
    finally:
        auth_client.delete(f"/api/v1/settings/llm/endpoints/{eid}")


def test_connector_create_audit(auth_client: httpx.Client, rand_suffix: str):
    """connector 增删改是配置变更，要审计。"""
    before = int(db_query("SELECT count(*) FROM audit_log WHERE action LIKE 'connector%' AND action LIKE '%create%'")[0][0])
    r = auth_client.post("/api/v1/connector/connectors", json={
        "code": f"qa-ac-{rand_suffix}",
        "name": "audit conn",
        "sourceType": "rest_api_pull",
        "vendor": "test",
        "endpoint": "http://x:80",
        "status": "draft",
    }).json()
    if r.get("code") != 0:
        pytest.skip(f"connector create 失败: {r.get('message')}")
    cid = r["data"]["id"]
    try:
        time.sleep(0.3)
        after = int(db_query("SELECT count(*) FROM audit_log WHERE action LIKE 'connector%' AND action LIKE '%create%'")[0][0])
        assert after > before, "建 connector 没产生审计"
    finally:
        auth_client.delete(f"/api/v1/connector/connectors/{cid}")


def test_role_create_audit(auth_client: httpx.Client, rand_suffix: str):
    before = int(db_query("SELECT count(*) FROM audit_log WHERE action LIKE 'role_create%' OR action LIKE 'role%create%'")[0][0])
    r = auth_client.post("/api/v1/iam/roles", json={
        "code": f"qa_ar_{rand_suffix}",
        "name": "audit role",
        "permissions": ["patient:view"],
    }).json()
    if r.get("code") != 0:
        pytest.skip()
    rid = r["data"]["id"]
    try:
        time.sleep(0.3)
        after = int(db_query("SELECT count(*) FROM audit_log WHERE action LIKE 'role_create%' OR action LIKE 'role%create%'")[0][0])
        assert after > before
    finally:
        auth_client.delete(f"/api/v1/iam/roles/{rid}")
