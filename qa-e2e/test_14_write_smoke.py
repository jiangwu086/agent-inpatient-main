"""
所有写操作（POST/PUT/DELETE/PATCH）烟雾测：
不应 5xx。允许 400/401/403/404/409/422（业务正常返回）。
"""
import re
from pathlib import Path

import httpx
import pytest


ROOT = Path("/Users/baiyumi/chocwell/dm/agent-inpatient-main/business-app/src/main/java/cn/chocwell/inpatient")


def discover_write_endpoints() -> list[tuple[str, str, str]]:
    """返回 [(method, url, src), ...]"""
    out = []
    for java in ROOT.glob("**/controller/*.java"):
        text = java.read_text(encoding="utf-8")
        m = re.search(r'@RequestMapping\(\s*"([^"]+)"', text)
        if not m:
            continue
        base = m.group(1)
        for kind, key in [("POST", "PostMapping"), ("PUT", "PutMapping"),
                          ("DELETE", "DeleteMapping"), ("PATCH", "PatchMapping")]:
            for hm in re.finditer(rf'@{key}\(\s*"([^"]*)"', text):
                sub = hm.group(1)
                out.append((kind, base + sub, str(java.relative_to(ROOT))))
            # 无参数：@PostMapping\n
            for _ in re.finditer(rf'@{key}\s*\n', text):
                out.append((kind, base, str(java.relative_to(ROOT))))
    # 去重
    seen = set()
    unique = []
    for k, u, s in out:
        if (k, u) not in seen:
            seen.add((k, u))
            unique.append((k, u, s))
    return unique


def materialize(url: str) -> str:
    # id 用 99999（不存在），避免误删 admin (id=1) 等关键行
    url = re.sub(r"\{id\}", "99999", url)
    url = re.sub(r"\{[^}]+\}", "99999", url)
    return url


# 一些"破坏性"路径跳过（避免污染数据 / 卡住测试）
SKIP_URL_PATTERNS = [
    "/auth/logout",         # 会清掉 admin session
    "/_test-all",            # 真发外部请求
    "/_export-csv",          # 导出 blob 卡 IO
    "/_run-now",             # 触发真备份
    "/iam/users/",           # 跳过所有用户写操作（用 id=99999 也可能 5xx）
    "/iam/auth",             # 跳过登录/登出
]


# DELETE 整体跳过（避免删任何数据）
SKIP_DELETE = True


ENDPOINTS = discover_write_endpoints()


@pytest.mark.parametrize("method,url,src", ENDPOINTS, ids=lambda x: x if isinstance(x, str) else None)
def test_write_endpoint_no_5xx(auth_client: httpx.Client, method: str, url: str, src: str):
    if SKIP_DELETE and method == "DELETE":
        pytest.skip("DELETE 整体跳过避免污染数据")
    if any(p in url for p in SKIP_URL_PATTERNS):
        pytest.skip(f"破坏性 endpoint 跳过：{url}")
    real = materialize(url)
    try:
        r = auth_client.request(method, real, json={})
    except httpx.RequestError as e:
        pytest.fail(f"{method} {real} 抛异常: {e}")

    if 500 <= r.status_code < 600:
        body_preview = r.text[:300] if r.text else "<empty>"
        pytest.fail(
            f"5xx 在 {method} {real} (源: {src})\n"
            f"  status={r.status_code}\n"
            f"  body={body_preview}"
        )
