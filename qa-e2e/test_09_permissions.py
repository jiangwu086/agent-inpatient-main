"""
RBAC 权限测试：无权限用户被拒绝、有权限放行。
"""
import httpx
import pytest

from conftest import login, login_response, API


def test_low_privilege_user_blocked_from_admin_create(auth_client: httpx.Client, rand_suffix: str):
    """药师角色的用户不应能创建别的用户（admin 权限）。"""
    username = f"qa_lp_{rand_suffix}"
    r = auth_client.post("/api/v1/iam/users", json={
        "username": username,
        "displayName": "QA Low",
        "staffNo": f"QL{rand_suffix}",
        "primaryDeptId": 1,
        "roleIds": ["pharmacist"],
        "password": "TestPwd@2026",
        "status": "active",
    })
    body = r.json()
    if body.get("code") != 0:
        pytest.skip("无法建测试用户")
    uid = body["data"]["id"]

    try:
        status, b = login_response(username, "TestPwd@2026")
        if b.get("code") != 0:
            pytest.skip(f"测试用户登不上: {b.get('message')}")
        token = b["data"]["accessToken"]

        # 用低权限 token 尝试建别的用户
        c = httpx.Client(base_url=API, headers={"Authorization": f"Bearer {token}"}, timeout=10, trust_env=False)
        r2 = c.post("/api/v1/iam/users", json={
            "username": f"qa_should_block_{rand_suffix}",
            "displayName": "X", "staffNo": "X", "primaryDeptId": 1,
            "roleIds": ["pharmacist"], "password": "X@1234",
        })
        c.close()
        assert r2.json().get("code") != 0, (
            "药师角色用户竟然能创建别人！RBAC 没生效。"
        )
    finally:
        auth_client.delete(f"/api/v1/iam/users/{uid}")
