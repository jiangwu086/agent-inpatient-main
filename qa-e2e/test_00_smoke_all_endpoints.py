"""
自动烟雾测：扫描后端所有 GET endpoint，逐个打。
判定：返回 5xx 或抛异常 = FAIL；其他都算 OK（包括业务 4xx 因为参数不全）。

从代码静态扫出所有 @GetMapping，替换 {id} 等占位为 1。
后端 controller 名 → URL prefix 推断（cdr → /api/v1/cdr，iam → /api/v1/iam 等）。
"""
import re
import subprocess
from pathlib import Path

import httpx
import pytest

from conftest import API


ROOT = Path("/Users/baiyumi/chocwell/dm/agent-inpatient-main/business-app/src/main/java/cn/chocwell/inpatient")


def discover_get_endpoints() -> list[tuple[str, str]]:
    """返回 [(url, controller_file), ...]。"""
    endpoints = []
    for java in ROOT.glob("**/controller/*.java"):
        text = java.read_text(encoding="utf-8")
        # 取 class 级 @RequestMapping
        m = re.search(r'@RequestMapping\(\s*"([^"]+)"', text)
        if not m:
            continue
        base = m.group(1)

        for gm in re.finditer(r'@GetMapping\(\s*"([^"]*)"', text):
            sub = gm.group(1)
            url = base + sub
            endpoints.append((url, str(java.relative_to(ROOT))))
        # 无参数的 @GetMapping
        for _ in re.finditer(r'@GetMapping\s*\n', text):
            endpoints.append((base, str(java.relative_to(ROOT))))
    # 去重
    seen = set()
    unique = []
    for url, src in endpoints:
        if url not in seen:
            seen.add(url)
            unique.append((url, src))
    return unique


def materialize(url: str) -> str:
    """{id} → 1，{code} → 'qwen-72b'，{ver} → 1 等。"""
    url = re.sub(r"\{ver\}", "1", url)
    url = re.sub(r"\{id\}", "1", url)
    url = re.sub(r"\{code\}", "qwen-72b", url)
    url = re.sub(r"\{lineNo\}", "1", url)
    url = re.sub(r"\{patientId\}", "1", url)
    url = re.sub(r"\{endpointId\}", "1", url)
    url = re.sub(r"\{[^}]+\}", "1", url)  # 兜底
    return url


ENDPOINTS = discover_get_endpoints()

# SSE / 长连接流接口：返回 SseEmitter，会一直挂着推事件，不能按普通 GET 探（必读超时）。
STREAM_ENDPOINTS = {"/api/v1/message/stream"}


@pytest.mark.parametrize("url,src", ENDPOINTS, ids=lambda x: x if isinstance(x, str) and "/" in x else None)
def test_get_endpoint_no_5xx(auth_client: httpx.Client, url: str, src: str):
    """所有 GET endpoint 不应该 5xx。允许 200/4xx（业务正常），禁 500。"""
    if url in STREAM_ENDPOINTS:
        pytest.skip(f"SSE 流接口跳过普通 GET 冒烟：{url}")
    real = materialize(url)
    try:
        r = auth_client.get(real)
    except httpx.RequestError as e:
        pytest.fail(f"{src} · {url} 抛异常: {e}")

    if 500 <= r.status_code < 600:
        body_preview = r.text[:300] if r.text else "<empty>"
        pytest.fail(
            f"5xx 在 GET {real} (源: {src})\n"
            f"  status={r.status_code}\n"
            f"  body={body_preview}"
        )
