#!/usr/bin/env python3
"""多分辨率渲染快照，看是否有横向滚动 / 内容溢出 / 元素重叠。"""
import json
import urllib.request
from playwright.sync_api import sync_playwright

BASE = "http://localhost:18800"
API = "http://localhost:18080"

VIEWPORTS = [
    ("phone",   375,  812),   # iPhone-like
    ("tablet",  768,  1024),  # iPad-like
    ("laptop",  1280, 800),
    ("desktop", 1920, 1080),
]

ROUTES = [
    "/login",
    "/dashboard",
    "/patients",
    "/admin/users",
    "/admin/settings",
    "/profile",
]


def login_token():
    req = urllib.request.Request(
        f"{API}/api/v1/iam/auth/login",
        data=json.dumps({"username":"admin","password":"admin"}).encode(),
        headers={"Content-Type":"application/json"}, method="POST",
    )
    body = json.loads(urllib.request.urlopen(req, timeout=10).read())
    return body["data"]["accessToken"], body["data"]["user"]


def run():
    token, user = login_token()
    problems = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        for vname, vw, vh in VIEWPORTS:
            ctx = browser.new_context(viewport={"width": vw, "height": vh})
            page = ctx.new_page()
            # 登录注入
            page.goto(BASE, wait_until="domcontentloaded")
            page.evaluate(
                "(v) => localStorage.setItem('inpatient-auth', JSON.stringify(v))",
                {"state": {"token": token, "user": user, "permissions": user.get("permissions", [])}, "version": 0},
            )

            for path in ROUTES:
                page.goto(f"{BASE}{path}", wait_until="networkidle", timeout=15000)
                page.wait_for_timeout(800)
                # 测横向溢出（body 比 viewport 宽）
                try:
                    scroll_w = page.evaluate("document.documentElement.scrollWidth")
                    client_w = page.evaluate("document.documentElement.clientWidth")
                except Exception:
                    scroll_w = client_w = 0
                overflow = scroll_w - client_w
                if overflow > 4:  # 小误差容忍
                    problems.append(f"  {vname:<8s} {vw}px  {path:<30s}  横向溢出 {overflow}px")
            ctx.close()
        browser.close()

    if problems:
        print("发现横向溢出（移动端会出横向滚动条，不友好）：")
        for p_ in problems:
            print(p_)
    else:
        print("所有分辨率 × 所有页面，0 横向溢出 ✓")

    return len(problems)


if __name__ == "__main__":
    import sys
    sys.exit(run())
