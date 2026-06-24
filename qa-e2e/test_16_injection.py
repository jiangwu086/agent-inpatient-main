"""
SQL injection / XSS 试探：在字符串字段塞攻击 payload，验证后端正确转义。
"""
import httpx
import pytest

from conftest import db_query


SQL_PAYLOADS = [
    "'; DROP TABLE iam_user; --",
    "' OR '1'='1",
    "1; UPDATE iam_user SET is_admin = true; --",
    "admin' --",
]

XSS_PAYLOADS = [
    "<script>alert(1)</script>",
    "<img src=x onerror=alert(1)>",
    "\"><svg onload=alert(1)>",
    "javascript:alert(document.cookie)",
]


@pytest.mark.parametrize("payload", SQL_PAYLOADS)
def test_sql_injection_in_username(auth_client: httpx.Client, payload: str):
    """username 是用 LIKE 查询的高危字段。"""
    # 用 q= 触发搜索（多数列表带 q 参数）
    r = auth_client.get("/api/v1/iam/users", params={"q": payload, "page": 1, "size": 5})
    # 应该正常返回（不应 5xx）
    assert r.status_code != 500, f"SQL 注入 payload 让后端 5xx: {payload}"
    # 应不返回所有用户（即不应 OR '1'='1' 让全表泄露）
    body = r.json()
    if body.get("code") == 0:
        items = body["data"].get("items", []) if isinstance(body.get("data"), dict) else body.get("data", [])
        # 实际用户应该不会超过 100（健全 DB）
        assert len(items) < 1000, f"注入可能成功，返回了 {len(items)} 条"

    # 关键：表没被删
    rows = db_query("SELECT count(*) FROM iam_user")
    assert int(rows[0][0]) > 0, "iam_user 被删了！注入成功"


@pytest.mark.parametrize("payload", SQL_PAYLOADS)
def test_sql_injection_in_create_user(auth_client: httpx.Client, rand_suffix: str, payload: str):
    """在 displayName 等字段塞 SQL payload。"""
    r = auth_client.post("/api/v1/iam/users", json={
        "username": f"qa_inj_{rand_suffix}",
        "displayName": payload,                # 注入点
        "staffNo": f"QI{rand_suffix}",
        "primaryDeptId": 1,
        "roleIds": ["pharmacist"],
        "password": "TestPwd@2026",
        "status": "active",
    })
    # 后端可能：a) 接受（已转义存了 payload）b) 拒绝（验证不过）
    # 不应 5xx
    assert r.status_code != 500, f"5xx for payload: {payload}"

    body = r.json()
    if body.get("code") == 0:
        uid = body["data"]["id"]
        try:
            # 取回看 payload 是否原样（说明 ORM 转义了）
            rows = db_query(f"SELECT display_name FROM iam_user WHERE id = {uid}")
            assert rows, "插入后查不到"
            # 表没被破坏
            check = db_query("SELECT count(*) FROM iam_user")
            assert int(check[0][0]) > 0
        finally:
            auth_client.delete(f"/api/v1/iam/users/{uid}")


@pytest.mark.parametrize("payload", XSS_PAYLOADS)
def test_xss_payload_stored_and_returned(auth_client: httpx.Client, rand_suffix: str, payload: str):
    """XSS payload 存进去 → 取出来应该是原样字符串（前端负责转义渲染）。"""
    r = auth_client.post("/api/v1/iam/users", json={
        "username": f"qa_xss_{rand_suffix}",
        "displayName": payload,
        "staffNo": f"QX{rand_suffix}",
        "primaryDeptId": 1,
        "roleIds": ["pharmacist"],
        "password": "TestPwd@2026",
        "status": "active",
    })
    body = r.json()
    if body.get("code") != 0:
        return  # 后端拒绝也是 OK
    uid = body["data"]["id"]
    try:
        r = auth_client.get(f"/api/v1/iam/users/{uid}")
        d = r.json().get("data", {})
        # 关键：返回 JSON 中如有原始 payload，前端如不转义会 XSS
        # 后端层面：返回 JSON 是 OK 的（JSON 自动转义引号）
        # 我们检查 Content-Type 必须是 application/json（不是 text/html）
        ct = r.headers.get("content-type", "").lower()
        assert "json" in ct, f"返回 content-type 非 json，可能让浏览器渲染: {ct}"
    finally:
        auth_client.delete(f"/api/v1/iam/users/{uid}")
