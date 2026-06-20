#!/usr/bin/env python3
"""
qa-page-completeness.py
──────────────────────────────────────────────────────────────
扫**全站每一个路由**：list / detail / edit / cockpit / settings 全在内。

对每个页面：
  1. 真渲染 → 拿到 DOM
  2. 捕获 console error / pageerror
  3. 检测"渲染失败"边界
  4. 业务空态检测：如果该路由在 EXPECTED_DATA 列表里，又全屏只有"暂无/空"，判失败

对带 :id 的路由，从 API 拿真实 id 注入。

输出 qa-report-pages.json，并在有失败时退出码 1。
"""
import json, re, sys, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

API, UI = "http://localhost:18080", "http://localhost:18800"

# ─── 路由清单（与 frontend/src/router/index.tsx 对齐）───────────
# 每条：(path_template, label, kind, requires_id_key)
# kind ∈ list / detail / edit / cockpit / report / settings / form
# requires_id_key 对应 IDS dict 里的 key（None 表示无 :id）
ROUTES = [
    # 仪表盘 / 驾驶舱
    ("/dashboard",                      "仪表盘",            "dashboard", None),
    ("/cockpit/director",               "院长驾驶舱",        "cockpit",   None),
    ("/cockpit/hospital",               "全院驾驶舱",        "cockpit",   None),
    ("/cockpit/operations",             "运营驾驶舱",        "cockpit",   None),
    ("/messages",                       "消息",              "list",      None),
    ("/preferences",                    "偏好设置",          "settings",  None),

    # 患者
    ("/patients",                       "患者列表",          "list",      None),
    ("/patients/{patient}",             "患者详情",          "detail",    "patient"),

    # 药学
    ("/pharm/recommendations",          "用药建议",          "list",      None),
    ("/pharm/service-fee",              "药学服务费",        "list",      None),

    # 报告
    ("/runs/new",                       "新建巡查",          "form",      None),
    ("/reports",                        "报告列表",          "list",      None),
    ("/reports/{report}",               "报告详情",          "detail",    "report"),

    # 智能体
    ("/agents",                         "智能体列表",        "list",      None),
    ("/agents/new",                     "智能体新建",        "form",      None),
    ("/agents/{agent}",                 "智能体详情",        "detail",    "agent"),
    ("/agents/{agent}/edit",            "智能体编辑",        "edit",      "agent"),
    ("/agents/{agent}/executions",      "智能体执行历史",    "list",      "agent"),
    ("/agent-groups",                   "智能体组列表",      "list",      None),
    ("/agent-groups/new",               "智能体组新建",      "form",      None),
    ("/agent-groups/{agent_group}",     "智能体组详情",      "detail",    "agent_group"),
    ("/agent-groups/{agent_group}/edit","智能体组编辑",      "edit",      "agent_group"),

    # 技能
    ("/skills",                         "技能列表",          "list",      None),
    ("/skills/new",                     "技能新建",          "form",      None),
    ("/skills/{skill}",                 "技能详情",          "detail",    "skill"),
    ("/skills/{skill}/edit",            "技能编辑",          "edit",      "skill"),

    # 群组
    ("/cohorts",                        "群组列表",          "list",      None),
    ("/cohorts/new",                    "群组新建",          "form",      None),
    ("/cohorts/{cohort}",               "群组详情",          "detail",    "cohort"),
    ("/cohorts/{cohort}/edit",          "群组编辑",          "edit",      "cohort"),

    # 知识库
    ("/knowledge",                      "知识库列表",        "list",      None),
    ("/knowledge/new",                  "知识库新建",        "form",      None),
    ("/knowledge/{knowledge}",          "知识库详情",        "detail",    "knowledge"),
    ("/knowledge/{knowledge}/edit",     "知识库编辑",        "edit",      "knowledge"),

    # Prompt
    ("/prompts",                        "Prompt 列表",       "list",      None),
    ("/prompts/new",                    "Prompt 新建",       "form",      None),
    ("/prompts/{prompt}",               "Prompt 详情",       "detail",    "prompt"),
    ("/prompts/{prompt}/edit",          "Prompt 编辑",       "edit",      "prompt"),

    # 处方审核 / 监测 / 不良反应 / 出院教育
    ("/prescription-review",            "处方审核列表",      "list",      None),
    # detail 用 prescription id (review 同义)
    ("/prescription-review/{prescription}", "处方审核详情",  "detail",    "prescription"),
    ("/monitoring",                     "监测列表",          "list",      None),
    ("/adverse-events",                 "不良反应",          "list",      None),
    ("/discharge-education",            "出院教育",          "list",      None),

    # 后台 - Connector
    ("/admin/connectors",                       "Connector 列表",   "list",   None),
    ("/admin/connectors/new",                   "Connector 新建",   "form",   None),
    ("/admin/connectors/{connector}",           "Connector 详情",   "detail", "connector"),
    ("/admin/connectors/{connector}/edit",      "Connector 编辑",   "edit",   "connector"),

    # 后台 - Mapping
    ("/admin/mappings",                         "Mapping 列表",     "list",   None),
    ("/admin/mappings/new",                     "Mapping 新建",     "form",   None),
    ("/admin/mappings/{mapping}",               "Mapping 详情",     "detail", "mapping"),
    ("/admin/mappings/{mapping}/edit",          "Mapping 编辑",     "edit",   "mapping"),

    # 后台 - 字典 / 运维 / 数据质量 / 数据导入
    ("/admin/dictionaries",             "字典",              "list", None),
    ("/admin/operations",               "Connector 运维",    "list", None),
    ("/admin/data-quality",             "数据质量",          "list", None),
    ("/admin/data-import",              "数据导入",          "list", None),

    # 后台 - 用户 / 角色 / 部门
    ("/admin/users",                    "用户列表",          "list",   None),
    ("/admin/users/new",                "用户新建",          "form",   None),
    ("/admin/users/{user}",             "用户详情",          "detail", "user"),
    ("/admin/users/{user}/edit",        "用户编辑",          "edit",   "user"),
    ("/admin/roles",                    "角色列表",          "list",   None),
    ("/admin/roles/new",                "角色新建",          "form",   None),
    ("/admin/roles/{role}",             "角色详情",          "detail", "role"),
    ("/admin/roles/{role}/edit",        "角色编辑",          "edit",   "role"),
    ("/admin/depts",                    "部门",              "list",   None),

    # 后台 - 审计 / 智能体执行
    ("/admin/audit-logs",                       "审计日志",          "list",   None),
    ("/admin/agent-executions",                 "智能体执行汇总",    "list",   None),
    ("/admin/agent-executions/{agent_exec}",    "智能体执行详情",    "detail", "agent_exec"),

    # 后台 - 设置 / 监控 / 计费 / HIS / ADR
    ("/admin/settings",                          "系统设置",         "settings", None),
    ("/admin/monitoring",                        "运行监控",         "list",     None),
    ("/admin/billing-charges",                   "计费列表",         "list",     None),
    ("/admin/billing-charges/{billing_charge}",  "计费详情",         "detail",   "billing_charge"),
    ("/admin/his-integration",                   "HIS 推送监控",     "list",     None),
    ("/admin/his-integration/{his_push}",        "HIS 推送详情",     "detail",   "his_push"),
    ("/admin/adr-submissions",                   "ADR 上报",         "list",     None),
    ("/admin/adr-submissions/{adr}",             "ADR 上报详情",     "detail",   "adr"),
]

# 业务关键页面 — 这些必须有数据。如果出现"暂无任何数据"判失败
EXPECT_DATA = {
    "/patients", "/dashboard",
    "/admin/connectors", "/admin/mappings", "/admin/users", "/admin/roles",
    "/admin/depts", "/admin/audit-logs",
    "/cohorts", "/agents", "/skills",
}

# 患者详情对应 tab 必须有具体业务数据
PATIENT_DETAIL_REQUIRES_BIZ = True

# ─── 工具 ────────────────────────────────────────────────────
def login():
    cap = json.loads(urllib.request.urlopen(f"{API}/api/v1/iam/auth/captcha", timeout=5).read())
    cid = cap["data"]["captchaId"]
    code = "".join(re.findall(r"<text[^>]*>([A-Z0-9])</text>", cap["data"]["svg"]))
    r = urllib.request.Request(f"{API}/api/v1/iam/auth/login",
        data=json.dumps({"username":"admin","password":"admin","captchaId":cid,"captcha":code}).encode(),
        headers={"Content-Type":"application/json"}, method="POST")
    d = json.loads(urllib.request.urlopen(r).read())["data"]
    return d["accessToken"], d["user"]

def fetch_one(path, token, key="id"):
    try:
        r = urllib.request.Request(f"{API}{path}", headers={"Authorization": f"Bearer {token}"})
        body = json.loads(urllib.request.urlopen(r, timeout=10).read())["data"]
        items = body if isinstance(body, list) else body.get("items", []) or []
        if not items:
            return None
        return items[0].get(key) if isinstance(items[0], dict) else items[0]
    except Exception:
        return None

def collect_ids(token):
    ids = {
        "patient":         fetch_one("/api/v1/cdr/patients?page=1&size=1", token),
        "cohort":          fetch_one("/api/v1/cohort/cohorts?page=1&size=1", token),
        "agent":           fetch_one("/api/v1/agent/agents?page=1&size=1", token),
        "agent_group":     fetch_one("/api/v1/agent/groups?page=1&size=1", token),
        "skill":           fetch_one("/api/v1/skill/skills?page=1&size=1", token),
        "knowledge":       fetch_one("/api/v1/knowledge/articles?page=1&size=1", token),
        "prompt":          fetch_one("/api/v1/prompt/templates?page=1&size=1", token),
        "connector":       fetch_one("/api/v1/connector/connectors?page=1&size=1", token),
        "mapping":         fetch_one("/api/v1/connector/mappings?page=1&size=1", token),
        "user":            fetch_one("/api/v1/iam/users?page=1&size=1", token),
        "role":            "super_admin",
        "report":          fetch_one("/api/v1/report/reports?page=1&size=1", token),
        "prescription":    fetch_one("/api/v1/workbench/prescription-reviews?page=1&size=1", token),
        "agent_exec":      fetch_one("/api/v1/agent/executions?page=1&size=1", token),
        "billing_charge":  fetch_one("/api/v1/his/billing-charges?page=1&size=1", token),
        "his_push":        fetch_one("/api/v1/his/push-logs?page=1&size=1", token),
        "adr":             fetch_one("/api/v1/his/adr-submissions?page=1&size=1", token),
    }
    return ids

EMPTY_MARKERS_RE = re.compile(r"暂无数据|没有任何数据|尚未配置|暂未开放|此页面渲染失败|页面未找到")

def has_big_empty_only(body_text: str) -> bool:
    """页面只有几个'暂无'，几乎没有业务内容时为真"""
    # 简单启发：'暂无' 出现 ≥ 1 次 且 总字符 < 1500（说明骨架几乎空）
    cnt = len(re.findall(r"暂无|没有数据", body_text))
    # 业务关键字数量 (有具体的中文名/数字行)
    chinese_lines = len(re.findall(r"[一-龥]{2,}", body_text))
    return cnt >= 1 and chinese_lines < 30

def main():
    print(f"→ 登录")
    token, user = login()
    print(f"→ 拿 IDS")
    ids = collect_ids(token)
    print(f"  ids = { {k: v for k,v in ids.items() if v} }")
    missing = [k for k, v in ids.items() if v is None]
    if missing:
        print(f"  ⚠ 这些资源没有数据，相关详情/编辑跳过：{missing}")

    # 展开 :id 路由
    expanded = []
    skipped_no_id = []
    for tpl, label, kind, key in ROUTES:
        if key is None:
            expanded.append((tpl, label, kind))
        else:
            v = ids.get(key)
            if v is None:
                skipped_no_id.append(f"{tpl} (no {key})")
                continue
            expanded.append((tpl.replace("{"+key+"}", str(v)), label, kind))

    print(f"→ 扫 {len(expanded)} 个路由")
    if skipped_no_id:
        print(f"  跳过 {len(skipped_no_id)} 个（无种子数据）: {skipped_no_id[:5]}{'…' if len(skipped_no_id)>5 else ''}")

    issues = []
    ok_count = 0
    report = {"total": len(expanded), "results": []}
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        ctx = b.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        page.goto(UI)
        page.evaluate("(v)=>localStorage.setItem('inpatient-auth', JSON.stringify(v))",
            {"state":{"token":token,"user":user,"permissions":user.get("permissions",[])},"version":0})

        all_errs = []
        page.on("pageerror", lambda e: all_errs.append(("perr", str(e)[:300])))
        page.on("console", lambda m: all_errs.append(("cerr", m.text[:300])) if m.type == "error" else None)

        for path, label, kind in expanded:
            before = len(all_errs)
            entry = {"path": path, "label": label, "kind": kind}
            try:
                wait_until = "domcontentloaded" if path == "/dashboard" else "networkidle"
                page.goto(UI + path, wait_until=wait_until, timeout=20000)
                page.wait_for_timeout(400)
                body = page.content()
                text_body = page.evaluate("() => document.body.innerText") or ""
                new_errs = [e for e in all_errs[before:] if "TUNNEL" not in (e[1] or "")]

                problems = []
                if "此页面渲染失败" in body or "页面未找到" in body:
                    problems.append("render_failed")
                if new_errs:
                    problems.append(f"console_error({len(new_errs)})")
                if path in EXPECT_DATA and has_big_empty_only(text_body):
                    problems.append("empty_business")
                if kind == "detail" and has_big_empty_only(text_body):
                    problems.append("detail_empty")

                # 字段级"—"检测：AntD Descriptions 的 dd 内容若只有 — 是真 bug
                # 仅在详情/工作台类页面启用（form 类有"未输入"的合理空）
                if kind in ("detail", "dashboard", "cockpit", "list"):
                    dash_count = page.evaluate("""() => {
                        const sels = [
                            '.ant-descriptions-item-content',
                            '.ant-statistic-content-value',
                            '.ant-card-meta-description',
                        ];
                        let n = 0;
                        for (const sel of sels) {
                            for (const el of document.querySelectorAll(sel)) {
                                const t = (el.textContent || '').trim();
                                if (t === '—' || t === '-') n++;
                            }
                        }
                        return n;
                    }""")
                    if dash_count and dash_count > 0:
                        problems.append(f"dash_fields={dash_count}")
                        entry["dash_count"] = dash_count

                entry["errs"] = [e[1][:200] for e in new_errs[:3]]
                if problems:
                    entry["problems"] = problems
                    issues.append(entry)
                    print(f"  ❌ {label:<18s} {path}  {','.join(problems)}")
                else:
                    ok_count += 1
                    print(f"  ✓ {label:<18s} {path}")
                report["results"].append(entry)
            except Exception as e:
                entry["problems"] = ["nav_exception"]
                entry["error"] = str(e)[:200]
                issues.append(entry)
                report["results"].append(entry)
                print(f"  ❌ {label:<18s} {path}  导航失败")
        b.close()

    Path("qa-report-pages.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n报告 → qa-report-pages.json")
    print(f"通过：{ok_count}/{len(expanded)}")
    if issues:
        print(f"问题：{len(issues)} 个")
        for it in issues:
            print(f"  - {it['path']} ({it['label']}): {it.get('problems')}")
            for e in it.get("errs", []):
                print(f"    err: {e}")
            if "error" in it:
                print(f"    err: {it['error']}")
        sys.exit(1)
    print("✅ 全部页面干净")

if __name__ == "__main__":
    main()
