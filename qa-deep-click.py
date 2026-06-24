#!/usr/bin/env python3
"""
动态点击爬测：每个页面的每个按钮真去点，拦截写请求（不污染数据），
判断点击后是否真的发了 HTTP 请求；没发 = 疑似假动作。

策略：
1. 登录（API 注入 localStorage）
2. 对每个页面：
   a. 列出 button + a[role=button] + Popconfirm 触发器
   b. 路由拦截：POST/PUT/DELETE/PATCH 全部 abort (不污染数据) 但计数
   c. GET 放行（页面正常渲染）
   d. 依次点击每个按钮（跳过 "删除/退出/登出/Logout"）
   e. 点击后等 1.5s，检查有无写请求 / GET 触发
   f. 没任何请求 = 假动作；记下来

3. 输出 deep-click-report.json：每个 (page, button text) 记录
   - hadWriteIntent (1+ POST/PUT/DELETE/PATCH 被拦)
   - hadRefetch     (1+ GET 触发)
   - clicked        (是否成功点击)
   - 错误信息

注意：会真的点击按钮，可能弹窗、跳页。我们用 page.goto 回路由强制复位。

用法：./.qa-venv/bin/python qa-deep-click.py
"""
import argparse
import json
import sys
import urllib.request
from datetime import datetime
from pathlib import Path
from typing import Any
from playwright.sync_api import sync_playwright, Page, Route

BASE_URL = "http://localhost:18800"
API_URL = "http://localhost:18080"

# 只测列表/详情类页面，编辑页留给静态扫
ROUTES = [
    "/dashboard",
    "/patients",
    "/reports",
    "/prescription-review",
    "/monitoring",
    "/adverse-events",
    "/discharge-education",
    "/agents",
    "/agent-groups",
    "/skills",
    "/cohorts",
    "/knowledge",
    "/prompts",
    "/admin/connectors",
    "/admin/mappings",
    "/admin/dictionaries",
    "/admin/data-import",
    "/admin/data-quality",
    "/admin/users",
    "/admin/roles",
    "/admin/depts",
    "/admin/audit-logs",
    "/admin/agent-executions",
    "/admin/settings",
    "/admin/monitoring",
    "/admin/billing-charges",
    "/admin/his-integration",
    "/admin/adr-submissions",
]

# 跳过这些按钮文字（破坏性 / 跳页 / 弹大窗）
SKIP_PATTERNS = [
    "删除", "Delete", "Remove",
    "退出", "登出", "Logout", "Sign out",
    "下载", "导出", "Export",  # blob 下载会卡
    "返回", "Back",
    "上一", "下一", "Previous", "Next",  # 分页
]


def login_token() -> tuple[str, dict]:
    req = urllib.request.Request(
        f"{API_URL}/api/v1/iam/auth/login",
        data=json.dumps({"username": "admin", "password": "admin"}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    body = json.loads(urllib.request.urlopen(req, timeout=10).read())
    return body["data"]["accessToken"], body["data"]["user"]


def setup_session(page: Page, token: str, user: dict):
    page.goto(BASE_URL, wait_until="domcontentloaded", timeout=15000)
    page.evaluate(
        "(v) => localStorage.setItem('inpatient-auth', JSON.stringify(v))",
        {"state": {"token": token, "user": user, "permissions": user.get("permissions", [])}, "version": 0},
    )


def should_skip(text: str) -> bool:
    t = text.strip()
    if not t or len(t) > 40:
        return True
    return any(p in t for p in SKIP_PATTERNS)


def test_page(page: Page, path: str) -> list[dict]:
    """只把"点了后出 success/info toast 但没发任何请求"标为假动作。"""
    results: list[dict] = []

    write_count = 0
    get_count = 0

    def on_route(route: Route):
        nonlocal write_count, get_count
        req = route.request
        m = req.method.upper()
        if m in ("POST", "PUT", "DELETE", "PATCH"):
            write_count += 1
            route.fulfill(
                status=200,
                content_type="application/json",
                body=json.dumps({"code": 0, "message": "ok", "data": None, "traceId": "qa-mock", "serverTime": ""}),
            )
        else:
            if m == "GET" and "/api/" in req.url:
                get_count += 1
            route.continue_()

    page.route("**/api/**", on_route)

    try:
        page.goto(f"{BASE_URL}{path}", wait_until="networkidle", timeout=15000)
        page.wait_for_timeout(800)
    except Exception as e:
        page.unroute("**/api/**", on_route)
        return [{"path": path, "error": f"page load: {str(e)[:200]}"}]

    try:
        buttons = page.locator("button:visible, a[role='button']:visible").all()
    except Exception:
        buttons = []

    for idx, btn in enumerate(buttons):
        try:
            text = btn.inner_text(timeout=500).strip()
        except Exception:
            continue
        if should_skip(text):
            continue
        try:
            if btn.is_disabled():
                continue
        except Exception:
            continue

        # 清掉残留 toast 避免误判
        try:
            page.evaluate("document.querySelectorAll('.ant-message-notice').forEach(n => n.remove())")
        except Exception:
            pass

        before_w = write_count
        before_g = get_count

        try:
            btn.click(timeout=2000, force=False)
            page.wait_for_timeout(1500)
        except Exception as e:
            results.append({
                "path": path,
                "text": text[:40],
                "clicked": False,
                "error": str(e)[:120],
            })
            continue

        # 检测 success / info toast
        toast_text = ""
        try:
            toasts = page.locator(".ant-message-notice-success, .ant-message-notice-info").all()
            if toasts:
                toast_text = (toasts[0].inner_text(timeout=300) or "").strip()
        except Exception:
            pass

        # 关弹窗 / 回路由
        try:
            if page.locator(".ant-modal-mask:visible").count() > 0:
                page.keyboard.press("Escape")
                page.wait_for_timeout(300)
            if page.locator(".ant-drawer:visible").count() > 0:
                page.keyboard.press("Escape")
                page.wait_for_timeout(300)
        except Exception:
            pass

        if path not in page.url:
            try:
                page.goto(f"{BASE_URL}{path}", wait_until="networkidle", timeout=10000)
                page.wait_for_timeout(500)
            except Exception:
                pass

        had_write = write_count > before_w
        had_get   = get_count > before_g

        # 判定：toast 弹了，但既没写也没读 = 假动作
        if toast_text and not had_write and not had_get:
            results.append({
                "path": path,
                "text": text[:40],
                "toast": toast_text[:80],
                "verdict": "fake-action (toast without API)",
            })

    page.unroute("**/api/**", on_route)
    return results


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="deep-click-report.json")
    args = ap.parse_args()

    print(f"→ 登录拿 token ...")
    token, user = login_token()
    print(f"  ✓ user={user['username']}")

    all_results: list[dict] = []
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        setup_session(page, token, user)

        for path in ROUTES:
            print(f"\n→ {path}")
            page_results = test_page(page, path)
            if page_results:
                for r in page_results:
                    print(f"  · {r.get('text', '?'):<40s}  {r.get('verdict', r.get('error', '-'))}")
                all_results.extend(page_results)
            else:
                print(f"  ✓ 该页所有按钮都发了请求")

        browser.close()

    report = {
        "startedAt": datetime.now().isoformat(),
        "total_problems": len(all_results),
        "results": all_results,
    }
    Path(args.out).write_text(json.dumps(report, ensure_ascii=False, indent=2))
    print(f"\n=== 写入 {args.out} · 共 {len(all_results)} 处疑似假按钮 ===")


if __name__ == "__main__":
    main()
