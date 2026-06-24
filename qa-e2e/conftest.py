"""
共享 fixtures：admin token、DB 连接、随机 ID 生成、容器/进程操作。
"""
import json
import os
import secrets
import subprocess
import time
from typing import Any

import httpx
import pytest

API = os.environ.get("API_URL", "http://localhost:18080")
WEB = os.environ.get("WEB_URL", "http://localhost:18800")


# 关键：禁用系统代理 trust_env=False，绕开 Mac 全局 HTTP 代理。
# 否则 localhost 的请求会被代理到 127.0.0.1:1082 → 503。
def _client(**kw) -> httpx.Client:
    return httpx.Client(trust_env=False, timeout=15, **kw)


def _solve_captcha(c: httpx.Client) -> dict[str, str]:
    """登录前置：发一个图形验证码，再从 Redis 把答案读出来。

    登录已强制图形验证码（AuthService.login: verifyAndConsume）。验证码答案
    存在 Redis `iam:captcha:<id>`，TTL 5min。测试无法识图，直接从 Redis 取答案
    凑成 {captchaId, captcha} 注入登录体。这是 e2e 专用旁路，不影响生产校验逻辑。
    """
    r = c.get(f"{API}/api/v1/iam/auth/captcha")
    r.raise_for_status()
    cid = r.json()["data"]["captchaId"]
    out = subprocess.run(
        ["docker", "exec", "inpatient-redis", "redis-cli", "GET", f"iam:captcha:{cid}"],
        capture_output=True, text=True, timeout=5,
    )
    code = out.stdout.strip()
    return {"captchaId": cid, "captcha": code}


def login(username: str, password: str) -> str:
    """返回 token，失败 raise。"""
    with _client() as c:
        payload = {"username": username, "password": password, **_solve_captcha(c)}
        r = c.post(f"{API}/api/v1/iam/auth/login", json=payload)
    r.raise_for_status()
    body = r.json()
    if body.get("code") != 0:
        raise RuntimeError(f"login failed: {body}")
    return body["data"]["accessToken"]


def login_response(username: str, password: str) -> tuple[int, dict[str, Any]]:
    """返回 (status, body)，不 raise。便于断言失败用例（验证码已先过，失败必因凭据）。"""
    with _client() as c:
        payload = {"username": username, "password": password, **_solve_captcha(c)}
        r = c.post(f"{API}/api/v1/iam/auth/login", json=payload)
    return r.status_code, r.json()


def _clear_login_locks():
    """每次跑测前清掉 Redis 里的 login lock / fail 计数，避免 admin 被锁。"""
    try:
        subprocess.run(
            ["docker", "exec", "inpatient-redis", "redis-cli", "EVAL",
             "for _,k in ipairs(redis.call('keys','iam:login:*')) do redis.call('del',k) end return 1", "0"],
            capture_output=True, timeout=5,
        )
    except Exception:
        pass


@pytest.fixture(autouse=True)
def _unlock_admin_each_test():
    """每个测试前自动清掉 admin 登录锁。"""
    _clear_login_locks()
    yield


@pytest.fixture(scope="session", autouse=True)
def _cleanup_qa_residue():
    """会话开始 + 结束都清掉 qa-/test- 测试残留 LLM endpoints。
    历史上脚本异常退出会跳过 finally:delete，多次跑后表里堆 100+ 假记录，
    污染管理后台「LLM 模型配置」页面。"""
    sql = (
        "DELETE FROM sys_llm_endpoint "
        "WHERE code LIKE 'qa-%' OR code LIKE 'test-%' OR name LIKE 'QA %';"
    )
    try:
        db_exec(sql)
    except Exception:
        pass
    yield
    try:
        db_exec(sql)
    except Exception:
        pass


@pytest.fixture
def admin_token() -> str:
    return login("admin", "admin")


@pytest.fixture
def auth_client(admin_token: str) -> httpx.Client:
    c = httpx.Client(
        base_url=API,
        headers={"Authorization": f"Bearer {admin_token}"},
        timeout=15,
        trust_env=False,
    )
    yield c
    c.close()


@pytest.fixture
def anon_client() -> httpx.Client:
    c = httpx.Client(base_url=API, timeout=15, trust_env=False)
    yield c
    c.close()


def db_query(sql: str) -> list[tuple]:
    """直接 psql 跑查询，便于"DB 真实状态"断言。"""
    cmd = [
        "docker", "exec", "inpatient-postgres",
        "psql", "-U", "inpatient", "-d", "inpatient",
        "-t", "-A", "-F", "|", "-c", sql,
    ]
    r = subprocess.run(cmd, capture_output=True, text=True, check=True)
    rows = []
    for line in r.stdout.strip().split("\n"):
        if not line:
            continue
        rows.append(tuple(line.split("|")))
    return rows


def db_exec(sql: str) -> None:
    """执行写 SQL（不返回行）。"""
    cmd = [
        "docker", "exec", "inpatient-postgres",
        "psql", "-U", "inpatient", "-d", "inpatient",
        "-c", sql,
    ]
    subprocess.run(cmd, capture_output=True, text=True, check=True)


@pytest.fixture
def rand_suffix() -> str:
    """8 字符随机后缀，避免测试间冲突。"""
    return secrets.token_hex(4)
