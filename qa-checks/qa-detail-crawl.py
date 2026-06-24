#!/usr/bin/env python3
"""
qa-detail-crawl.py
──────────────────────────────────────────────────────────────
qa-crawl.py 只覆盖列表/新建路由（写死）。这个专门跑**带 :id 的详情/编辑页**：
  - 从 API 拿真实 id（不再写死）
  - 真渲染每个详情页，捕获 console error / 渲染失败 / 404
"""
import json, re, sys, urllib.request
from playwright.sync_api import sync_playwright

API, UI = "http://localhost:18080", "http://localhost:18800"

def login():
    cap = json.loads(urllib.request.urlopen(f"{API}/api/v1/iam/auth/captcha", timeout=5).read())
    cid = cap["data"]["captchaId"]
    code = "".join(re.findall(r"<text[^>]*>([A-Z0-9])</text>", cap["data"]["svg"]))
    r = urllib.request.Request(f"{API}/api/v1/iam/auth/login",
        data=json.dumps({"username":"admin","password":"admin","captchaId":cid,"captcha":code}).encode(),
        headers={"Content-Type":"application/json"}, method="POST")
    d = json.loads(urllib.request.urlopen(r).read())["data"]
    return d["accessToken"], d["user"]

def get_one(api_path, token):
    """从分页 API 拿第一条 id"""
    r = urllib.request.Request(f"{API}{api_path}", headers={"Authorization": f"Bearer {token}"})
    body = json.loads(urllib.request.urlopen(r).read())["data"]
    items = body if isinstance(body, list) else body.get("items", [])
    return items[0]["id"] if items else None

def main():
    token, user = login()
    ids = {
        "patient":   get_one("/api/v1/cdr/patients?page=1&size=1", token),
        "cohort":    get_one("/api/v1/cohort/cohorts?page=1&size=1", token),
        "agent":     get_one("/api/v1/agent/agents?page=1&size=1", token),
        "connector": get_one("/api/v1/connector/connectors?page=1&size=1", token),
        "mapping":   get_one("/api/v1/connector/mappings?page=1&size=1", token),
        "user":      get_one("/api/v1/iam/users?page=1&size=1", token),
        "ir_report": get_one("/api/v1/inpatient-review/reports", token),
    }
    # 角色用 super_admin
    ids["role"] = "super_admin"
    print(f"[ids] {ids}")

    routes = []
    if ids["patient"]:   routes.append((f"/patients/{ids['patient']}", "患者详情"))
    if ids["cohort"]:    routes += [(f"/cohorts/{ids['cohort']}", "群组详情"),
                                    (f"/cohorts/{ids['cohort']}/edit", "群组编辑")]
    if ids["agent"]:     routes += [(f"/agents/{ids['agent']}", "智能体详情"),
                                    (f"/agents/{ids['agent']}/edit", "智能体编辑"),
                                    (f"/agents/{ids['agent']}/executions", "智能体执行")]
    if ids["connector"]: routes += [(f"/admin/connectors/{ids['connector']}", "Connector 详情"),
                                    (f"/admin/connectors/{ids['connector']}/edit", "Connector 编辑")]
    if ids["mapping"]:   routes += [(f"/admin/mappings/{ids['mapping']}", "Mapping 详情"),
                                    (f"/admin/mappings/{ids['mapping']}/edit", "Mapping 编辑")]
    if ids["user"]:      routes += [(f"/admin/users/{ids['user']}", "用户详情"),
                                    (f"/admin/users/{ids['user']}/edit", "用户编辑")]
    routes.append((f"/admin/roles/{ids['role']}", "角色详情"))
    if ids["ir_report"]: routes.append((f"/inpatient-reviews/{ids['ir_report']}", "住院诊查详情"))

    issues = []
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        ctx = b.new_context(viewport={"width":1440,"height":900})
        page = ctx.new_page()
        page.goto(UI)
        page.evaluate("(v)=>localStorage.setItem('inpatient-auth', JSON.stringify(v))",
            {"state":{"token":token,"user":user,"permissions":user.get("permissions",[])},"version":0})

        all_errs = []
        page.on("pageerror", lambda e: all_errs.append(("perr", str(e)[:300])))
        page.on("console", lambda m: all_errs.append(("cerr", m.text[:300])) if m.type == "error" else None)

        for path, label in routes:
            before = len(all_errs)
            try:
                page.goto(UI + path, wait_until="networkidle", timeout=15000)
                page.wait_for_timeout(500)
                body = page.content()
                new_errs = all_errs[before:]
                # 过滤无关 (TUNNEL_CONNECTION_FAILED 是浏览器隧道，不是业务)
                bus_errs = [e for e in new_errs if "TUNNEL" not in (e[1] if isinstance(e, tuple) else "")]
                if "此页面渲染失败" in body:
                    issues.append((path, label, "render_failed", bus_errs[:3]))
                    print(f"  ❌ {label:<14s} {path}  渲染失败")
                elif bus_errs:
                    issues.append((path, label, "console_error", bus_errs[:3]))
                    print(f"  ⚠ {label:<14s} {path}  err={bus_errs[0][1][:80]}")
                else:
                    print(f"  ✓ {label:<14s} {path}")
            except Exception as e:
                issues.append((path, label, "exception", str(e)))
                print(f"  ❌ {label:<14s} {path}  导航失败: {e}")
        b.close()

    print("\n" + "="*60)
    if issues:
        print(f"  {len(issues)}/{len(routes)} 有问题")
        for path, label, kind, info in issues:
            print(f"\n  [{kind}] {path} ({label})")
            if isinstance(info, list):
                for i in info: print(f"    {i}")
            else:
                print(f"    {info}")
        sys.exit(1)
    print(f"  ✅ 所有 {len(routes)} 个详情/编辑路由干净")

if __name__ == "__main__":
    main()
