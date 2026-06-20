"""
写入持久化测试：创建 / 修改 / 删除是否真的写到 DB。
"""
import httpx
import pytest

from conftest import db_query


def test_create_user_appears_in_db(auth_client: httpx.Client, rand_suffix: str):
    username = f"qa_user_{rand_suffix}"
    r = auth_client.post("/api/v1/iam/users", json={
        "username": username,
        "displayName": f"QA User {rand_suffix}",
        "staffNo": f"QU{rand_suffix}",
        "primaryDeptId": 1,
        "roleIds": ["pharmacist"],
        "password": "TestPwd@2026",
        "status": "active",
    })
    body = r.json()
    assert body.get("code") == 0, f"create user 失败: {body}"
    uid = body["data"]["id"]

    try:
        rows = db_query(f"SELECT username, status FROM iam_user WHERE id = {uid}")
        assert rows, "DB 里查不到刚创建的用户"
        assert rows[0][0] == username
        assert rows[0][1] == "active"
    finally:
        auth_client.delete(f"/api/v1/iam/users/{uid}")


def test_update_user_displayName_persists(auth_client: httpx.Client, rand_suffix: str):
    # 创建
    r = auth_client.post("/api/v1/iam/users", json={
        "username": f"qa_upd_{rand_suffix}",
        "displayName": "原始名字",
        "staffNo": f"QP{rand_suffix}",
        "primaryDeptId": 1,
        "roleIds": ["pharmacist"],
        "password": "TestPwd@2026",
        "status": "active",
    })
    uid = r.json()["data"]["id"]

    try:
        new_name = f"改后的名字_{rand_suffix}"
        r = auth_client.put(f"/api/v1/iam/users/{uid}", json={"displayName": new_name})
        assert r.json().get("code") == 0

        rows = db_query(f"SELECT display_name FROM iam_user WHERE id = {uid}")
        assert rows and rows[0][0] == new_name, "DB 里 displayName 没真更新"
    finally:
        auth_client.delete(f"/api/v1/iam/users/{uid}")


def test_delete_user_removes_or_marks(auth_client: httpx.Client, rand_suffix: str):
    """删除：DB 中要么物理删，要么 deleted_at 不为 null。"""
    r = auth_client.post("/api/v1/iam/users", json={
        "username": f"qa_del_{rand_suffix}",
        "displayName": "删除测试",
        "staffNo": f"QD{rand_suffix}",
        "primaryDeptId": 1,
        "roleIds": ["pharmacist"],
        "password": "TestPwd@2026",
        "status": "active",
    })
    uid = r.json()["data"]["id"]

    auth_client.delete(f"/api/v1/iam/users/{uid}")
    rows = db_query(f"SELECT deleted_at FROM iam_user WHERE id = {uid}")
    if not rows:
        return  # 物理删，OK
    assert rows[0][0] != "", f"删除 API 调用了但 deleted_at 还是 NULL：{rows}"


def test_create_role_appears(auth_client: httpx.Client, rand_suffix: str):
    code = f"qa_role_{rand_suffix}"
    r = auth_client.post("/api/v1/iam/roles", json={
        "code": code,
        "name": f"QA 测试角色 {rand_suffix}",
        "permissions": ["patient:view"],
        "status": "active",
    })
    body = r.json()
    assert body.get("code") == 0, f"create role 失败: {body}"
    rid = body["data"]["id"]

    try:
        rows = db_query(f"SELECT code FROM iam_role WHERE code = '{code}'")
        assert rows, "DB 中找不到刚建的角色"
    finally:
        auth_client.delete(f"/api/v1/iam/roles/{rid}")


def test_create_llm_endpoint_persists(auth_client: httpx.Client, rand_suffix: str):
    code = f"qa-llm-{rand_suffix}"
    r = auth_client.post("/api/v1/settings/llm/endpoints", json={
        "code": code,
        "name": f"QA LLM {rand_suffix}",
        "provider": "vllm",
        "endpoint": "http://qa-vllm.test:8000/v1",
        "model": "qa-test-model",
        "contextLength": 4096,
        "status": "standby",
        "timeoutSeconds": 30,
    })
    body = r.json()
    assert body.get("code") == 0, f"create LLM endpoint 失败: {body}"
    eid = body["data"]["id"]

    try:
        rows = db_query(f"SELECT code, status FROM sys_llm_endpoint WHERE id = {eid}")
        assert rows and rows[0][0] == code
        assert rows[0][1] == "standby"
    finally:
        auth_client.delete(f"/api/v1/settings/llm/endpoints/{eid}")


def test_llm_endpoint_default_is_unique(auth_client: httpx.Client, rand_suffix: str):
    """设两个 endpoint 都为默认 → 后设的赢，前一个 isDefault 应变 false。"""
    e1 = auth_client.post("/api/v1/settings/llm/endpoints", json={
        "code": f"qa-def1-{rand_suffix}", "name": "QA D1",
        "provider": "vllm", "endpoint": "http://x:8000/v1", "model": "m1",
        "isDefault": False,
    }).json()["data"]
    e2 = auth_client.post("/api/v1/settings/llm/endpoints", json={
        "code": f"qa-def2-{rand_suffix}", "name": "QA D2",
        "provider": "vllm", "endpoint": "http://y:8000/v1", "model": "m2",
        "isDefault": False,
    }).json()["data"]

    try:
        auth_client.post(f"/api/v1/settings/llm/endpoints/{e1['id']}/_set-default")
        auth_client.post(f"/api/v1/settings/llm/endpoints/{e2['id']}/_set-default")

        # 同类型的（is_embedding 一样）只能有一个 is_default
        rows = db_query(
            "SELECT id, is_default FROM sys_llm_endpoint "
            f"WHERE is_embedding = false AND id IN ({e1['id']}, {e2['id']}) "
            "ORDER BY id"
        )
        defaults = [r for r in rows if r[1] == "t"]
        assert len(defaults) == 1, f"两个 endpoint 都 is_default=true，互斥失效：{rows}"
        assert defaults[0][0] == str(e2["id"]), "后设的没成为默认"
    finally:
        auth_client.delete(f"/api/v1/settings/llm/endpoints/{e2['id']}")
        auth_client.delete(f"/api/v1/settings/llm/endpoints/{e1['id']}")
