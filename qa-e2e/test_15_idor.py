"""
越权（IDOR）测试：低权限用户不能访问/修改它无权的资源。
"""
import httpx
import pytest

from conftest import login_response, API


def _make_low_user(auth_client: httpx.Client, suffix: str) -> tuple[str, str, int]:
    """创建一个 pharmacist 角色的用户，返回 (username, password, id)。"""
    username = f"qa_lp_{suffix}"
    pwd = "TestPwd@2026"
    r = auth_client.post("/api/v1/iam/users", json={
        "username": username,
        "displayName": f"QA Low {suffix}",
        "staffNo": f"QL{suffix}",
        "primaryDeptId": 1,
        "roleIds": ["pharmacist"],
        "password": pwd,
        "status": "active",
    })
    body = r.json()
    if body.get("code") != 0:
        pytest.skip(f"无法创建低权限用户: {body.get('message')}")
    return username, pwd, body["data"]["id"]


def _low_client(username: str, password: str) -> httpx.Client:
    status, b = login_response(username, password)
    if b.get("code") != 0:
        pytest.skip(f"低权限用户登录失败: {b.get('message')}")
    token = b["data"]["accessToken"]
    return httpx.Client(base_url=API,
                       headers={"Authorization": f"Bearer {token}"},
                       timeout=10, trust_env=False)


@pytest.mark.parametrize("path", [
    "/api/v1/iam/users",                          # 用户列表（管理员资源）
    "/api/v1/iam/roles",                          # 角色列表
    "/api/v1/iam/depts",                          # 部门
    "/api/v1/settings/llm/endpoints",             # LLM endpoint
    "/api/v1/audit-logs",                         # 审计日志
    "/api/v1/connector/connectors",               # connector
    "/api/v1/connector/mappings",                 # mapping
])
def test_pharmacist_blocked_from_admin_resources(auth_client: httpx.Client, rand_suffix: str, path: str):
    """药师不应能读 admin 资源（用户/角色/审计/connector 等）。"""
    username, pwd, uid = _make_low_user(auth_client, rand_suffix)
    try:
        with _low_client(username, pwd) as c:
            r = c.get(path)
            body = r.json()
            # 期待：被拒（code != 0 或 status 403）
            blocked = body.get("code") != 0 or r.status_code == 403
            assert blocked, (
                f"药师角色竟能读 {path}: status={r.status_code} body={str(body)[:200]}"
            )
    finally:
        auth_client.delete(f"/api/v1/iam/users/{uid}")


def test_pharmacist_cannot_create_user(auth_client: httpx.Client, rand_suffix: str):
    username, pwd, uid = _make_low_user(auth_client, rand_suffix)
    try:
        with _low_client(username, pwd) as c:
            r = c.post("/api/v1/iam/users", json={
                "username": f"qa_should_block_{rand_suffix}",
                "displayName": "X", "staffNo": "X", "primaryDeptId": 1,
                "roleIds": ["pharmacist"], "password": "X@1234",
            })
            assert r.json().get("code") != 0, "药师能创建用户"
    finally:
        auth_client.delete(f"/api/v1/iam/users/{uid}")


def test_pharmacist_cannot_delete_user(auth_client: httpx.Client, rand_suffix: str):
    """药师不能删除别人。"""
    # 建低权限用户 + 一个"受害者"
    username, pwd, uid_attacker = _make_low_user(auth_client, rand_suffix)
    victim = auth_client.post("/api/v1/iam/users", json={
        "username": f"qa_vic_{rand_suffix}",
        "displayName": "受害者",
        "staffNo": f"QV{rand_suffix}",
        "primaryDeptId": 1,
        "roleIds": ["pharmacist"],
        "password": "Vic@2026",
    }).json()["data"]
    try:
        with _low_client(username, pwd) as c:
            r = c.delete(f"/api/v1/iam/users/{victim['id']}")
            assert r.json().get("code") != 0, (
                "药师竟能删除别人！严重越权。"
            )
    finally:
        auth_client.delete(f"/api/v1/iam/users/{victim['id']}")
        auth_client.delete(f"/api/v1/iam/users/{uid_attacker}")


def test_pharmacist_cannot_modify_llm_settings(auth_client: httpx.Client, rand_suffix: str):
    username, pwd, uid = _make_low_user(auth_client, rand_suffix)
    try:
        with _low_client(username, pwd) as c:
            r = c.post("/api/v1/settings/llm/endpoints", json={
                "code": f"qa-evil-{rand_suffix}",
                "name": "evil",
                "provider": "vllm",
                "endpoint": "http://evil.test:1/v1",
                "model": "evil",
            })
            assert r.json().get("code") != 0, (
                "药师能创建 LLM endpoint！可以指向恶意外网。"
            )
    finally:
        auth_client.delete(f"/api/v1/iam/users/{uid}")
