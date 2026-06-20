#!/usr/bin/env python3
"""
真模拟一个用户从登录到关键操作的完整流程，捕捉任何 JS 异常 / React crash。
"""
import json
import urllib.request
from playwright.sync_api import sync_playwright

BASE = "http://localhost:18800"
API = "http://localhost:18080"


def login_token():
    req = urllib.request.Request(
        f"{API}/api/v1/iam/auth/login",
        data=json.dumps({"username": "admin", "password": "admin"}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    body = json.loads(urllib.request.urlopen(req, timeout=10).read())
    return body["data"]["accessToken"], body["data"]["user"]


def run():
    token, user = login_token()
    errors = []
    page_errs = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()

        page.on("pageerror", lambda e: page_errs.append(str(e)))
        page.on("console", lambda m: errors.append(f"[{m.type}] {m.text}") if m.type == "error" else None)

        # 注入登录
        page.goto(BASE, wait_until="domcontentloaded")
        page.evaluate(
            "(v) => localStorage.setItem('inpatient-auth', JSON.stringify(v))",
            {"state": {"token": token, "user": user, "permissions": user.get("permissions", [])}, "version": 0},
        )

        # 真模拟用户流程
        flow = [
            ("/dashboard", "Dashboard"),
            ("/patients", "患者列表"),
            ("/patients/1779377431360149", "患者详情"),
            ("/agents", "智能体列表"),
            ("/admin/users", "用户管理"),
            ("/admin/users/1/edit", "编辑 admin（最近崩的页面）"),
            ("/admin/roles", "角色管理"),
            ("/admin/connectors", "Connector 管理"),
            ("/admin/mappings", "Mapping 管理"),
            ("/admin/settings", "系统设置"),
            ("/admin/monitoring", "系统监控"),
            ("/profile", "个人资料"),
            ("/preferences", "偏好设置"),
        ]

        results = []
        for path, label in flow:
            page_errs.clear()
            errors.clear()
            try:
                page.goto(f"{BASE}{path}", wait_until="networkidle", timeout=15000)
                page.wait_for_timeout(1500)
            except Exception as e:
                results.append({"path": path, "label": label, "ok": False, "error": str(e)[:120]})
                continue

            # 检查 React ErrorBoundary 是否被触发
            body_text = ""
            try:
                body_text = page.locator("body").inner_text(timeout=2000)
            except Exception:
                pass
            crashed = "页面发生错误" in body_text or "页面持续报错" in body_text or "此页面渲染失败" in body_text or "Unexpected Application Error" in body_text

            results.append({
                "path": path,
                "label": label,
                "ok": not (crashed or page_errs),
                "crashed_ui": crashed,
                "pageErrors": list(page_errs),
                "consoleErrors": [e for e in errors if "Failed to load resource" not in e][:3],
            })

        # 特殊：UserEditor 点保存按钮（之前崩的最严重一处）
        print("\n→ 测试 UserEditor 点保存按钮（之前 staffNo.trim() 崩的地方）...")
        page_errs.clear()
        page.goto(f"{BASE}/admin/users/1/edit", wait_until="networkidle", timeout=15000)
        page.wait_for_timeout(1500)
        # 找保存按钮
        try:
            save_btn = page.locator("button:has-text('保存')").first
            if save_btn.count() > 0 and not save_btn.is_disabled():
                save_btn.click(timeout=2000)
                page.wait_for_timeout(1500)
        except Exception as e:
            print(f"  点击保存抛: {e}")

        results.append({
            "path": "/admin/users/1/edit (click save)",
            "label": "点击保存按钮",
            "ok": len(page_errs) == 0,
            "pageErrors": list(page_errs),
        })

        # 特殊：Profile 点 "启用 MFA"
        print("→ 测试 Profile 启用 MFA 流程...")
        page_errs.clear()
        page.goto(f"{BASE}/profile", wait_until="networkidle", timeout=15000)
        page.wait_for_timeout(1500)
        try:
            mfa_btn = page.locator("button:has-text('启用 MFA')").first
            if mfa_btn.count() > 0:
                mfa_btn.click(timeout=2000)
                page.wait_for_timeout(2000)  # 等弹窗 + secret 拉取
        except Exception:
            pass

        results.append({
            "path": "/profile (click 启用 MFA)",
            "label": "MFA 启用弹窗",
            "ok": len(page_errs) == 0,
            "pageErrors": list(page_errs),
        })

        browser.close()

    # 报告
    print("\n" + "=" * 60)
    bad = [r for r in results if not r["ok"]]
    for r in results:
        mark = "✓" if r["ok"] else "✗"
        print(f"  {mark} {r['path']:<50s}  {r['label']}")
        if not r["ok"]:
            for e in (r.get("pageErrors") or [])[:2]:
                print(f"      pageError: {e[:200]}")
            for e in (r.get("consoleErrors") or [])[:2]:
                print(f"      consoleError: {e[:200]}")
            if r.get("crashed_ui"):
                print(f"      UI 显示了 ErrorBoundary 兜底页")

    print("\n" + "=" * 60)
    print(f"  共 {len(results)} 步，失败 {len(bad)}")
    return len(bad)


if __name__ == "__main__":
    import sys
    sys.exit(run())
