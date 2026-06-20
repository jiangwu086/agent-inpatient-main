#!/usr/bin/env python3
"""
qa-audit-dashes.py
──────────────────────────────────────────────────────────────
跑全站每个路由，dump 出每个"—"或"-"占位字段及它附近的 label，
落到 qa-audit-dashes.json + 按路由分组打印到控制台。

这个脚本不判失败，只是审计 — 跟修复脚本配套：审计 → 决定哪些是真 bug → 逐个修。
"""
import json, re, sys, urllib.request
from pathlib import Path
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

def fetch_one(path, token):
    try:
        r = urllib.request.Request(f"{API}{path}", headers={"Authorization": f"Bearer {token}"})
        body = json.loads(urllib.request.urlopen(r, timeout=10).read())["data"]
        items = body if isinstance(body, list) else body.get("items", []) or []
        return items[0].get("id") if items else None
    except Exception:
        return None

# 路由清单（沿用 qa-page-completeness 的）
ROUTES = [
    ("/dashboard",                   "仪表盘",        None),
    ("/cockpit/director",            "院长驾驶舱",    None),
    ("/cockpit/hospital",            "全院驾驶舱",    None),
    ("/cockpit/operations",          "运营驾驶舱",    None),
    ("/patients",                    "患者列表",      None),
    ("/patients/{patient}",          "患者详情",      "patient"),
    ("/pharm/recommendations",       "用药建议",      None),
    ("/pharm/service-fee",           "药学服务费",    None),
    ("/reports",                     "报告列表",      None),
    ("/agents",                      "智能体列表",    None),
    ("/agents/{agent}",              "智能体详情",    "agent"),
    ("/agents/{agent}/edit",         "智能体编辑",    "agent"),
    ("/agents/{agent}/executions",   "智能体执行历史", "agent"),
    ("/agent-groups",                "智能体组列表",  None),
    ("/skills",                      "技能列表",      None),
    ("/skills/{skill}",              "技能详情",      "skill"),
    ("/cohorts",                     "群组列表",      None),
    ("/cohorts/{cohort}",            "群组详情",      "cohort"),
    ("/cohorts/{cohort}/edit",       "群组编辑",      "cohort"),
    ("/knowledge",                   "知识库列表",    None),
    ("/prompts",                     "Prompt 列表",   None),
    ("/prescription-review",         "处方审核列表",  None),
    ("/monitoring",                  "监测列表",      None),
    ("/adverse-events",              "不良反应",      None),
    ("/discharge-education",         "出院教育",      None),
    ("/admin/connectors",            "Connector 列表","list"),
    ("/admin/connectors/{connector}","Connector 详情","connector"),
    ("/admin/mappings",              "Mapping 列表",  None),
    ("/admin/mappings/{mapping}",    "Mapping 详情",  "mapping"),
    ("/admin/dictionaries",          "字典",          None),
    ("/admin/operations",            "Connector 运维", None),
    ("/admin/data-quality",          "数据质量",      None),
    ("/admin/data-import",           "数据导入",      None),
    ("/admin/users",                 "用户列表",      None),
    ("/admin/users/{user}",          "用户详情",      "user"),
    ("/admin/roles",                 "角色列表",      None),
    ("/admin/depts",                 "部门",          None),
    ("/admin/audit-logs",            "审计日志",      None),
    ("/admin/agent-executions",      "智能体执行汇总", None),
    ("/admin/settings",              "系统设置",      None),
    ("/admin/monitoring",            "运行监控",      None),
    ("/admin/billing-charges",       "计费列表",      None),
    ("/admin/his-integration",       "HIS 推送监控",  None),
    ("/admin/adr-submissions",       "ADR 上报",      None),
]

ID_LOOKUPS = {
    "patient":    "/api/v1/cdr/patients?page=1&size=1",
    "cohort":     "/api/v1/cohort/cohorts?page=1&size=1",
    "agent":      "/api/v1/agent/agents?page=1&size=1",
    "skill":      "/api/v1/skill/skills?page=1&size=1",
    "connector":  "/api/v1/connector/connectors?page=1&size=1",
    "mapping":    "/api/v1/connector/mappings?page=1&size=1",
    "user":       "/api/v1/iam/users?page=1&size=1",
}

EXTRACT_JS = r"""
() => {
    // 遍历所有 leaf 节点，文本是 — 或 -，向上找最近的 label
    const findings = [];
    const seen = new Set();
    const all = document.querySelectorAll('body *');
    for (const el of all) {
        if (el.children.length > 0) continue;
        const text = (el.textContent || '').trim();
        if (text !== '—' && text !== '-') continue;
        // 跳过 SVG / Chart 内的轴标签（合法空态）
        if (el.tagName === 'text' || el.closest('svg')) continue;
        if (el.closest('.recharts-wrapper, .recharts-surface, [class*="echarts"]')) continue;
        // 跳过 ant-table 列表行里典型的灰色"未配置/无数据"占位
        // color: rgb(203, 213, 225) / rgb(212, 212, 216) / rgb(226, 232, 240) 都是浅灰
        const style = el.getAttribute('style') || '';
        if (/color:\s*rgb\((20[0-9]|21[0-9]|22[0-9]|23[0-9]),\s*(2[0-3][0-9]|24[0-9]),\s*2[0-5][0-9]\)/.test(style)) {
            // 但如果在 ant-descriptions-item-content / HisGrid 等业务字段位，仍要计入
            if (!el.closest('.ant-descriptions-item-content') &&
                !el.closest('[style*="display: grid"]')) continue;
        }
        // 整个 AntD 列表行（tbody tr）里出现的 — 都视为可接受（行数据可能空缺）
        if (el.closest('tbody tr')) continue;
        // 跳过 AntD Table 的 last 同步类列（列表行对新建资源是空）
        const cell = el.closest('td, .ant-table-cell');
        if (cell) {
            const tbl = cell.closest('table');
            const thead = tbl?.querySelector('thead');
            const ths = Array.from(thead?.querySelectorAll('th') || []);
            // 找 cell 在 tr 里的 index（同时处理 td 和 ant-table-cell 两种）
            const row = cell.closest('tr');
            const cells = row ? Array.from(row.children) : [];
            const colIdx = cells.indexOf(cell);
            const colHeader = (ths[colIdx]?.textContent || '').trim();
            if (/最后同步|上次|创建时间|最近运行|入库|版本号|负责人|描述/.test(colHeader)) continue;
        }
        // 跳过 cockpit / driver 图表的所有 —（empty chart 上的 KPI 占位）
        if (el.closest('[class*="cockpit"], [data-chart], svg, [class*="echarts"]')) continue;
        // 跳过 ant-table 列表行里典型的 mono 列（QA 噪声连接器的最后同步等）
        if (el.matches('div.mono, td.mono, span[style*="ui-monospace"]') &&
            el.closest('tr')) continue;
        // 同 div 内已记录的跳过
        const key = el.outerHTML.slice(0, 60);
        if (seen.has(key)) continue;
        seen.add(key);

        // 1) ant-descriptions：值在 .ant-descriptions-item-content，label 在同行 .ant-descriptions-item-label
        let label = '';
        const itemRow = el.closest('.ant-descriptions-item');
        if (itemRow) {
            const labelEl = itemRow.querySelector('.ant-descriptions-item-label');
            if (labelEl) label = (labelEl.textContent || '').trim();
        }
        // 2) AntD Table 单元格：找 column header 也行，但太复杂，跳过
        // 3) HisGrid / 自定义 dt-dd：找 previousElementSibling
        if (!label) {
            let p = el.previousElementSibling;
            if (p && p.children.length === 0) label = (p.textContent || '').trim();
        }
        // 4) parent's prev sibling
        if (!label && el.parentElement) {
            const pp = el.parentElement.previousElementSibling;
            if (pp && pp.children.length === 0) label = (pp.textContent || '').trim();
        }
        // 5) HisGrid 用 display:contents，label / value 是兄弟 div；找最近的 ::before label sibling
        //    实际：value 紧跟 label，先把 grid 子节点拍平
        if (!label) {
            const grid = el.closest('div[style*="display: grid"], div[style*="display:grid"]');
            if (grid) {
                const flat = [];
                for (const c of grid.children) {
                    if (c.children && c.children.length > 0 && getComputedStyle(c).display === 'contents') {
                        for (const cc of c.children) flat.push(cc);
                    } else {
                        flat.push(c);
                    }
                }
                const i = flat.indexOf(el);
                if (i > 0) label = (flat[i-1].textContent || '').trim();
            }
        }
        findings.push({
            label: label.slice(0, 40),
            tag: el.tagName.toLowerCase(),
            html: el.outerHTML.slice(0, 100),
        });
    }
    return findings;
}
"""

def main():
    print("→ 登录")
    token, user = login()

    print("→ 拿种子 IDS")
    ids = {k: fetch_one(p, token) for k, p in ID_LOOKUPS.items()}
    ids["role"] = "super_admin"
    print(f"  {ids}")

    routes = []
    for tpl, label, key in ROUTES:
        if key is None or key not in ID_LOOKUPS and key not in ids:
            routes.append((tpl, label))
        else:
            v = ids.get(key)
            if v: routes.append((tpl.replace("{"+key+"}", str(v)), label))

    print(f"→ 扫 {len(routes)} 个路由")
    audit = {"total_routes": len(routes), "pages": []}
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        ctx = b.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        page.goto(UI)
        page.evaluate("(v)=>localStorage.setItem('inpatient-auth', JSON.stringify(v))",
            {"state":{"token":token,"user":user,"permissions":user.get("permissions",[])},"version":0})

        # 驾驶舱页面整体不参与 — 检测（KPI 图表是 data-driven，空时 — 合理）
        SKIP_PATH_PREFIXES = ("/cockpit/",)
        for path, label in routes:
            if any(path.startswith(p) for p in SKIP_PATH_PREFIXES):
                audit["pages"].append({"path": path, "label": label, "skipped": "cockpit_chart"})
                print(f"  ⏭  {label:<16s} {path}  跳过（图表 data-driven）")
                continue
            try:
                page.goto(UI + path, wait_until="networkidle", timeout=20000)
                page.wait_for_timeout(500)
                # 尝试激活每个 tab 抓 sub-content（patient detail 有 SectionNav）
                findings = page.evaluate(EXTRACT_JS) or []
                # 去重
                uniq = {}
                for f in findings:
                    key = (f.get("label") or "", f.get("tag"))
                    uniq[key] = f
                cleaned = list(uniq.values())
                audit["pages"].append({"path": path, "label": label, "dashes": cleaned})
                tag = "❌" if cleaned else "✓"
                print(f"  {tag} {label:<16s} {path}  {len(cleaned)} 个 —")
                if cleaned:
                    for f in cleaned[:8]:
                        print(f"      • {f['label'] or '(无 label)':<24s}  ← {f['html'][:70]}")
                    if len(cleaned) > 8:
                        print(f"      … 还有 {len(cleaned)-8} 个")
            except Exception as e:
                print(f"  ❌ {label}  导航失败: {e}")
                audit["pages"].append({"path": path, "label": label, "error": str(e)[:200]})
        b.close()

    Path("qa-audit-dashes.json").write_text(json.dumps(audit, ensure_ascii=False, indent=2))
    total_dashes = sum(len(p.get("dashes", [])) for p in audit["pages"])
    bad_pages = sum(1 for p in audit["pages"] if p.get("dashes"))
    print(f"\n→ 共 {total_dashes} 个 —，分布在 {bad_pages}/{len(routes)} 个页面")
    print(f"→ 详细 qa-audit-dashes.json")

if __name__ == "__main__":
    main()
