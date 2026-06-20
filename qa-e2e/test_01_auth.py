"""
认证流程 E2E 测试。
重点：MFA / 禁用用户 / JWT 过期 等"承诺了的安全机制"是否真实生效。
"""
import base64
import hashlib
import hmac
import struct
import time

import httpx
import pytest

from conftest import API, login, login_response, db_exec, db_query


def test_login_correct_credentials():
    """正常用户名 + 正确密码 → 拿到 token。"""
    token = login("admin", "admin")
    assert token and len(token) > 20


def test_login_wrong_password_rejected():
    """错误密码 → 不能拿到 token。"""
    status, body = login_response("admin", "wrong_pwd_12345")
    assert body.get("code") != 0, "错误密码竟然登录成功了"


def test_login_nonexistent_user_rejected():
    """不存在的用户 → 不能登录。"""
    status, body = login_response("nonexistent_user_xyz", "anything")
    assert body.get("code") != 0


def test_jwt_required_for_protected_endpoint(anon_client: httpx.Client):
    """没 token 访问受保护接口 → 401/未授权。"""
    r = anon_client.get("/api/v1/iam/users?page=1&size=1")
    body = r.json()
    assert body.get("code") != 0, "未授权请求竟然返回了数据"


def test_invalid_jwt_rejected():
    """假 token → 拒绝。"""
    c = httpx.Client(base_url=API, headers={"Authorization": "Bearer fake.jwt.token"}, timeout=10, trust_env=False)
    r = c.get("/api/v1/iam/users?page=1&size=1")
    c.close()
    body = r.json()
    assert body.get("code") != 0


def test_disabled_user_cannot_login(auth_client: httpx.Client, rand_suffix: str):
    """创建一个用户 → 禁用它 → 它登录应该失败。"""
    username = f"qa_disabled_{rand_suffix}"
    r = auth_client.post("/api/v1/iam/users", json={
        "username": username,
        "displayName": f"QA Disabled {rand_suffix}",
        "staffNo": f"QA{rand_suffix}",
        "primaryDeptId": 1,
        "roleIds": ["pharmacist"],
        "password": "TestPwd@2026",
        "status": "active",
    })
    body = r.json()
    if body.get("code") != 0:
        pytest.skip(f"无法创建测试用户: {body.get('message')}")
    uid = body["data"]["id"]

    try:
        status, b = login_response(username, "TestPwd@2026")
        if b.get("code") != 0:
            pytest.skip(f"新建用户无法登录: {b.get('message')}")
        auth_client.post(f"/api/v1/iam/users/{uid}/_disable")
        status, b = login_response(username, "TestPwd@2026")
        assert b.get("code") != 0, "禁用用户竟然还能登录！"
    finally:
        auth_client.delete(f"/api/v1/iam/users/{uid}")


def _totp_now(secret: str) -> str:
    """根据 base32 secret 生成当前 TOTP 6 位码。"""
    key = base64.b32decode(secret + "=" * ((8 - len(secret) % 8) % 8))
    counter = int(time.time()) // 30
    h = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    off = h[-1] & 0x0F
    bin_code = ((h[off] & 0x7F) << 24) | ((h[off+1] & 0xFF) << 16) | ((h[off+2] & 0xFF) << 8) | (h[off+3] & 0xFF)
    return f"{bin_code % 1000000:06d}"


@pytest.mark.functional
def test_mfa_actually_enforced_on_login(auth_client: httpx.Client, rand_suffix: str):
    """
    完整 MFA 流程：创建用户 → setup MFA → confirm → 退出登录 → 再次密码登录 → 应只拿 mfaSessionToken
    → 用 TOTP 换 accessToken。

    若 MFA 形同虚设，密码登录会直接发 accessToken 而不要求第二步。
    """
    username = f"qa_mfa_{rand_suffix}"
    r = auth_client.post("/api/v1/iam/users", json={
        "username": username,
        "displayName": f"QA MFA {rand_suffix}",
        "staffNo": f"QM{rand_suffix}",
        "primaryDeptId": 1,
        "roleIds": ["pharmacist"],
        "password": "TestPwd@2026",
        "status": "active",
    })
    body = r.json()
    if body.get("code") != 0:
        pytest.skip(f"无法创建 MFA 测试用户: {body.get('message')}")
    uid = body["data"]["id"]

    try:
        # 第一次登录拿 token
        s, b = login_response(username, "TestPwd@2026")
        assert b.get("code") == 0
        token1 = b["data"]["accessToken"]

        with httpx.Client(base_url=API, headers={"Authorization": f"Bearer {token1}"},
                          timeout=10, trust_env=False) as c:
            # setup
            r = c.post("/api/v1/iam/profile/mfa/_setup").json()
            assert r.get("code") == 0, f"mfa setup 失败: {r}"
            secret = r["data"]["secret"]
            assert secret and len(secret) >= 16, "secret 太短"

            # confirm with current TOTP code
            code = _totp_now(secret)
            r = c.post("/api/v1/iam/profile/mfa/_confirm", json={"code": code}).json()
            assert r.get("code") == 0, f"mfa confirm 失败: {r}"
            assert r["data"].get("mfaEnabled") is True

        # 重新登录 → 期待 mfaRequired=true
        s, b = login_response(username, "TestPwd@2026")
        assert b.get("code") == 0
        data = b["data"]
        assert data.get("mfaRequired") is True, (
            f"MFA 没生效！开了 MFA 后密码登录应该不直接发 token。data={list(data.keys())}"
        )
        assert data.get("mfaSessionToken"), "mfaSessionToken 缺失"
        assert not data.get("accessToken"), "MFA 没生效：直接发了 accessToken"

        # 用 TOTP 换 accessToken
        code = _totp_now(secret)
        with httpx.Client(base_url=API, timeout=10, trust_env=False) as c:
            r = c.post("/api/v1/iam/auth/login/mfa",
                      json={"mfaSessionToken": data["mfaSessionToken"], "code": code}).json()
            assert r.get("code") == 0, f"MFA 第二步失败: {r}"
            assert r["data"].get("accessToken"), "第二步没拿到 accessToken"
    finally:
        auth_client.delete(f"/api/v1/iam/users/{uid}")
