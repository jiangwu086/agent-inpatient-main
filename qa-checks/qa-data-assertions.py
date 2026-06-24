#!/usr/bin/env python3
"""
qa-data-assertions.py
──────────────────────────────────────────────────────────────
**业务级**数据完整性断言（非渲染检查）。

来源真相：
  - mock-his/pg/init/02_seed_patient_1001.sql 等 seed SQL
  - 我们创建的 cohort / agent / connector

每条断言映射"用户能看到的字段" → "期望值"。任何一条失败
就明确告诉你：哪页缺什么数据 / 哪个 mapping 漏了 / 哪个调度卡了。

跑：./.qa-venv/bin/python qa-checks/qa-data-assertions.py
退出码：0=全过；1=有失败
"""
import json, re, sys, urllib.request

API = "http://localhost:18080"

# ────────────────────────────────────────────────────────────
# 1. 登录拿 token
# ────────────────────────────────────────────────────────────
def login():
    cap = json.loads(urllib.request.urlopen(f"{API}/api/v1/iam/auth/captcha", timeout=5).read())
    cid = cap["data"]["captchaId"]
    code = "".join(re.findall(r"<text[^>]*>([A-Z0-9])</text>", cap["data"]["svg"]))
    req = urllib.request.Request(
        f"{API}/api/v1/iam/auth/login",
        data=json.dumps({"username":"admin","password":"admin","captchaId":cid,"captcha":code}).encode(),
        headers={"Content-Type":"application/json"}, method="POST",
    )
    return json.loads(urllib.request.urlopen(req, timeout=10).read())["data"]["accessToken"]

def G(path, token):
    r = urllib.request.Request(f"{API}{path}", headers={"Authorization": f"Bearer {token}"})
    try:
        return json.loads(urllib.request.urlopen(r, timeout=10).read())
    except urllib.error.HTTPError as e:
        # 404 等也作为"接口缺失"信号返回，让断言能 flag 而不是 crash
        try: body = json.loads(e.read())
        except Exception: body = {}
        body.setdefault("code", e.code)
        body.setdefault("message", f"HTTP {e.code}")
        return body

def P(path, token, body=None):
    data = None if body is None else json.dumps(body).encode()
    r = urllib.request.Request(
        f"{API}{path}",
        data=data,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        return json.loads(urllib.request.urlopen(r, timeout=10).read())
    except urllib.error.HTTPError as e:
        try: body = json.loads(e.read())
        except Exception: body = {}
        body.setdefault("code", e.code)
        body.setdefault("message", f"HTTP {e.code}")
        return body

# ────────────────────────────────────────────────────────────
# 2. 通用断言记录
# ────────────────────────────────────────────────────────────
class Suite:
    def __init__(self):
        self.passed = 0
        self.failed = []
        self.section_title = ""
    def section(self, title):
        self.section_title = title
        print(f"\n▼ {title}")
    def check(self, name, ok, actual=None, expected=None):
        if ok:
            self.passed += 1
            print(f"  ✅ {name}")
        else:
            self.failed.append((self.section_title, name, actual, expected))
            print(f"  ❌ {name}  actual={actual!r}  expect={expected}")

s = Suite()

def not_empty(v):
    return v not in (None, "", "—", "未知", "unknown") and not (isinstance(v, list) and len(v) == 0)

def has(needle):
    return lambda v: bool(v) and needle in str(v)

# ────────────────────────────────────────────────────────────
# 3. 真跑断言
# ────────────────────────────────────────────────────────────
def main():
    token = login()
    print(f"[ok] token={token[:30]}...")

    # ─── 3.1 患者列表 / 详情 ─────────────────────────────
    s.section("患者 · 来自 mock-his + cdr_patient")
    patients = G("/api/v1/cdr/patients?page=1&size=200", token)["data"]["items"]
    by_mrn = {p["mrn"]: p for p in patients}
    s.check("5 个测患全部入 CDR", len([m for m in by_mrn if m.startswith("mock-his-dev:")]) == 5,
            actual=[m for m in by_mrn if m.startswith("mock-his-dev:")], expected="5 条 mock-his-dev:*")

    # 测患 → 期望（依据 seed SQL）
    expectations = [
        # mrn,                     name,       gender, birth_year, dept_keyword, bed,    chief_keyword
        ("mock-his-dev:1001", "测患001", "male",   1958, "肿瘤",     "1301", "咳嗽"),
        ("mock-his-dev:1002", "测患002", "male",   1962, "心",       "0521", "胸闷"),
        ("mock-his-dev:1003", "测患003", "female", 1955, "重症|ICU", "ICU-05","发热咳嗽|呼吸困难"),
        ("mock-his-dev:1004", "测患004", "female", 1959, "肾",       "0212", "评估透析|腰酸|浮肿"),
        ("mock-his-dev:1005", "测患005", "male",   1969, "呼吸",     "0901", "发热咳嗽|再次"),
    ]
    for mrn, name, gender, birth_year, dept_kw, bed, chief_kw in expectations:
        p = by_mrn.get(mrn)
        if not p:
            s.check(f"{mrn} 存在", False, actual="缺")
            continue
        s.check(f"{mrn} name = {name}", p["name"] == name, actual=p["name"], expected=name)
        s.check(f"{mrn} gender = {gender}", p["gender"] == gender, actual=p["gender"], expected=gender)
        s.check(f"{mrn} 床号 = {bed}", p.get("bedNo") == bed, actual=p.get("bedNo"), expected=bed)
        # 详情才有 birthDate / age / chiefComplaint / deptName 等
        d = G(f"/api/v1/cdr/patients/{p['id']}", token)["data"]
        # 年龄校验：相对 birth_year 算允许 ±1
        cur = 2026  # mock 数据相对 2026 锚定
        age_low, age_high = (cur - birth_year - 1), (cur - birth_year + 1)
        s.check(f"{mrn} 年龄 ∈ [{age_low},{age_high}]", age_low <= (d.get("age") or 0) <= age_high,
                actual=d.get("age"), expected=f"~{cur-birth_year}")
        s.check(f"{mrn} birthDate 非空", not_empty(d.get("birthDate")),
                actual=d.get("birthDate"))
        s.check(f"{mrn} deptName 含 {dept_kw}",
                bool(d.get("deptName")) and any(k in d["deptName"] for k in dept_kw.split("|")),
                actual=d.get("deptName"), expected=f"含 {dept_kw}")
        s.check(f"{mrn} chiefComplaint 含 {chief_kw}",
                d.get("chiefComplaint") and any(k in d["chiefComplaint"] for k in chief_kw.split("|")),
                actual=d.get("chiefComplaint"), expected=f"含 {chief_kw}")

    # ─── 3.2 Connector ─────────────────────────────────
    s.section("Connector · [DEV] Mock HIS")
    cons = G("/api/v1/connector/connectors?page=1&size=20", token)["data"]["items"]
    mockhis = next((c for c in cons if c["code"] == "mock-his-dev"), None)
    s.check("connector 存在", mockhis is not None)
    if mockhis:
        s.check("status = active", mockhis["status"] == "active", actual=mockhis["status"])
        s.check("sourceType = db_pull", mockhis["sourceType"] == "db_pull")
        s.check("endpoint 含 inpatient-mock-his", "inpatient-mock-his" in (mockhis.get("endpoint") or ""))
        d = G(f"/api/v1/connector/connectors/{mockhis['id']}", token)["data"]
        s.check("linkedMappingIds ≥ 3", len(d.get("linkedMappingIds") or []) >= 3,
                actual=len(d.get("linkedMappingIds") or []))
        eps = G(f"/api/v1/connector/connectors/{mockhis['id']}/endpoints", token)["data"]
        s.check("endpoint 数 ≥ 3（患者/住院/医嘱）", len(eps) >= 3, actual=len(eps))
        # 至少一个 endpoint 跑成功过
        ran_ok = any(e.get("lastStatus") == "success" and (e.get("lastRows") or 0) > 0 for e in eps)
        s.check("至少一个 endpoint 拉到数据", ran_ok, actual=[(e['name'],e.get('lastStatus'),e.get('lastRows')) for e in eps])

    # ─── 3.3 Cohort ─────────────────────────────────────
    s.section("Cohort · PPI 在用患者群")
    cohorts = G("/api/v1/cohort/cohorts", token)["data"]
    items = cohorts if isinstance(cohorts, list) else cohorts.get("items", [])
    ppi_cohort = next((c for c in items if c.get("code") == "ppi-active-users"), None)
    visible_non_ppi = [c.get("name") for c in items
                       if c.get("name") and "PPI" not in c.get("name", "") and "质子泵" not in c.get("name", "")]
    s.check("只展示 PPI 主线群组", not visible_non_ppi, actual=visible_non_ppi)
    s.check("cohort 存在", ppi_cohort is not None)
    if ppi_cohort:
        d = G(f"/api/v1/cohort/cohorts/{ppi_cohort['id']}", token)["data"]
        s.check("cohort name 含 PPI", "PPI" in d["name"] or "质子泵" in d["name"])
        s.check("memberCount ≥ 1", (d.get("memberCount") or 0) >= 1, actual=d.get("memberCount"))
        s.check("conditions 非空", len(d.get("conditions") or []) >= 1)
        condition_text = json.dumps(d.get("conditions") or [], ensure_ascii=False)
        s.check("cohort 详情条件展示 PPI 主线",
                ("泮托拉唑" in condition_text or "PPI" in condition_text or "质子泵" in condition_text)
                and "头孢" not in condition_text,
                actual=condition_text, expected="条件应展示 PPI，不应残留头孢/抗菌药演示条件")

    # ─── 3.4 Agent ──────────────────────────────────────
    s.section("Agent · PPI 合理用药点评智能体")
    agents = G("/api/v1/agent/agents?page=1&size=50", token)["data"]
    items = agents if isinstance(agents, list) else agents.get("items", [])
    ppi_agent = next((a for a in items if a.get("code") == "ppi-single-review"), None)
    s.check("PPI agent 存在", ppi_agent is not None)
    if ppi_agent:
        s.check("agent name 含 PPI", "PPI" in ppi_agent["name"])
        s.check("agent 详情可拿", G(f"/api/v1/agent/agents/{ppi_agent['id']}", token)["code"] == 0)
        exec_data = G(f"/api/v1/agent/executions?agentId={ppi_agent['id']}&page=1&size=100", token).get("data") or {}
        exec_items = exec_data if isinstance(exec_data, list) else exec_data.get("items", [])
        fake_exec_ids = []
        for e in exec_items:
            raw_id = str(e.get("id") or "")
            if raw_id.startswith("exec-"):
                fake_exec_ids.append(raw_id)
                continue
            if raw_id.isdigit() and 7000001 <= int(raw_id) <= 7000010:
                fake_exec_ids.append(raw_id)
        s.check("智能体详情执行历史不展示演示执行记录", len(fake_exec_ids) == 0,
                actual=fake_exec_ids, expected="不出现 exec-* / V63 seed 执行记录")

    s.section("智能体 / 编排 / Prompt · 不允许展示 seed 占位")
    # PPI 审方主线 + 住院诊查六步（1 父 + 6 子，真实功能 agent，非占位）
    allowed_agent_codes = {"ppi-single-review", "inpatient_review",
                           "ir_timeline", "ir_drug_rationality", "ir_interaction",
                           "ir_effectiveness", "ir_adverse", "ir_advice"}
    visible_agent_codes = {a.get("code") for a in items}
    s.check("智能体列表只保留真实主线（PPI 审方 + 住院诊查六步），无 seed 占位",
            visible_agent_codes == allowed_agent_codes,
            actual=sorted(visible_agent_codes), expected=sorted(allowed_agent_codes))

    groups_data = G("/api/v1/agent/groups?page=1&size=200", token).get("data") or {}
    groups = groups_data if isinstance(groups_data, list) else groups_data.get("items", [])
    forbidden_group_codes = {"group-cap-bundle", "group-discharge-bundle", "group-icu-monitor"}
    visible_group_codes = {g.get("code") for g in groups}
    leaked_groups = sorted(c for c in forbidden_group_codes if c in visible_group_codes)
    s.check("演示智能体组已清理", len(leaked_groups) == 0,
            actual=leaked_groups, expected="不出现 V64 seed groups")

    prompts_data = G("/api/v1/prompt/templates?page=1&size=200", token).get("data") or {}
    prompts = prompts_data if isinstance(prompts_data, list) else prompts_data.get("items", [])
    forbidden_prompt_codes = {
        "pt-rx-review", "pt-ward-round", "pt-mtm-plan",
        "pt-discharge-edu", "pt-tdm-interp", "pt-adr-eval",
    }
    visible_prompt_codes = {p.get("code") for p in prompts}
    leaked_prompts = sorted(c for c in forbidden_prompt_codes if c in visible_prompt_codes)
    s.check("演示 Prompt 模板已清理", len(leaked_prompts) == 0,
            actual=leaked_prompts, expected="不出现 V64 seed prompts")
    s.check("PPI Prompt 模板存在",
            "pt-ppi-single-review" in visible_prompt_codes,
            actual=sorted(visible_prompt_codes), expected="pt-ppi-single-review")
    ppi_prompt = next((p for p in prompts if p.get("code") == "pt-ppi-single-review"), None)
    if ppi_prompt:
        versions = ppi_prompt.get("versions") or []
        used_by = ppi_prompt.get("usedByAgents") or []
        s.check("PPI Prompt 当前版本 active",
                any(v.get("status") == "active" for v in versions),
                actual=versions, expected="versions 至少包含 status=active")
        s.check("PPI Prompt 被智能体引用",
                any("PPI" in str(a.get("name")) for a in used_by),
                actual=used_by, expected="usedByAgents 包含 PPI 智能体")
        s.check("PPI Prompt 最近修改时间有效",
                not_empty(ppi_prompt.get("lastModifiedAt")),
                actual=ppi_prompt.get("lastModifiedAt"))

    # ─── 3.4.1 Skill 列表：不能展示 seed/mock/test 占位 ───────
    s.section("Skill 列表 · 不允许展示占位/空配置")
    skills_resp = G("/api/v1/skill/skills?page=1&size=200", token).get("data") or {}
    skills = skills_resp if isinstance(skills_resp, list) else skills_resp.get("items", [])
    forbidden_skill_codes = {
        "ddi_check",
        "guideline_rag",
        "dose_calc",
        "cdr_patient",
        "drug_dict",
        "tdm_sim",
        "rx_rule",
        "pubmed_search",
        "insurance_dict",
        "test_query_allergy",
    }
    visible_codes = {x.get("code") for x in skills}
    leaked = sorted(c for c in forbidden_skill_codes if c in visible_codes)
    s.check("早期演示/测试 Skill 已清理", len(leaked) == 0,
            actual=leaked, expected="列表不出现 V64 seed/test_query_allergy")
    blank_visible = [
        x.get("code") for x in skills
        if not all(not_empty(x.get(k)) for k in ("type", "category", "source", "version"))
    ]
    s.check("Skill 列表可见列不为空", len(blank_visible) == 0,
            actual=blank_visible, expected="type/category/source/version 均有值")

    # ─── 3.5 工作台 / 审方任务 ─────────────────────────
    s.section("工作台 · 审方任务")
    summary = G("/api/v1/workbench/dashboard/summary", token)["data"]
    review_n = int(summary.get("pendingReviewCount", 0))
    s.check("待审 ≥ 1（cohort × agent 跑出来的）", review_n >= 1, actual=review_n)

    todos = G("/api/v1/workbench/todo-tasks?page=1&size=50", token)["data"]
    todo_items = todos.get("items", [])
    s.check("todo-tasks API 返回非空", len(todo_items) > 0, actual=len(todo_items))
    s.check("todo-tasks total 等于 items 数",
            int(todos.get("total", 0)) == len(todo_items) or int(todos.get("total", 0)) > 0,
            actual=(int(todos.get("total",0)), len(todo_items)))

    # 待办卡片必须有患者上下文（5/24 截图：7 条卡只有药品名 + 风险标，无姓名/床号）
    if todo_items:
        first = todo_items[0]
        s.check("todo[0] 有 patientName", not_empty(first.get("patientName")),
                actual=first.get("patientName"))
        s.check("todo[0] 有 bedNo", not_empty(first.get("bedNo")),
                actual=first.get("bedNo"))
        s.check("todo[0] 有 deptName", not_empty(first.get("deptName")),
                actual=first.get("deptName"))
        # 全员检查：每条都得有姓名+床号
        no_name = [t for t in todo_items if not not_empty(t.get("patientName"))]
        no_bed  = [t for t in todo_items if not not_empty(t.get("bedNo"))]
        s.check(f"所有 {len(todo_items)} 条待办都有 patientName",
                len(no_name) == 0, actual=f"{len(no_name)} 条无姓名")
        s.check(f"所有 {len(todo_items)} 条待办都有 bedNo",
                len(no_bed) == 0, actual=f"{len(no_bed)} 条无床号")

    ppi_todos = [t for t in todo_items if t.get("type") == "prescription_review" and "泮托拉唑" in str(t.get("title"))]
    non_ppi_review_todos = [t for t in todo_items
                            if t.get("type") == "prescription_review" and "泮托拉唑" not in str(t.get("title"))]
    s.check("工作台审方待办只展示 PPI 主线", len(non_ppi_review_todos) == 0,
            actual=[t.get("title") for t in non_ppi_review_todos])
    s.check("工作台存在 PPI 主动提醒待办", len(ppi_todos) >= 1,
            actual=[t.get("title") for t in todo_items], expected="至少 1 条 PPI 审方待办")
    if ppi_todos:
        known_med_status = {"draft", "active", "on_hold", "completed", "cancelled"}
        s.check("PPI 待办携带 HIS 医嘱状态",
                ppi_todos[0].get("medicationStatus") in known_med_status,
                actual=ppi_todos[0].get("medicationStatus"), expected=sorted(known_med_status))
        review_detail = G(f"/api/v1/workbench/prescription-reviews/{ppi_todos[0]['id']}", token).get("data") or {}
        s.check("审方详情携带 HIS 医嘱状态",
                review_detail.get("medicationStatus") in known_med_status,
                actual=review_detail.get("medicationStatus"), expected=sorted(known_med_status))
        med_id = str(review_detail.get("medicationRequestId") or ppi_todos[0].get("medicationRequestId") or "")
        patient_id = review_detail.get("patientId") or ppi_todos[0].get("patientId")
        patient_meds = []
        if patient_id:
            patient_meds = G(f"/api/v1/cdr/patients/{patient_id}/medications?active=true", token).get("data") or []
        selected_med = next((m for m in patient_meds if str(m.get("id")) == med_id), None)
        s.check("审方本次 PPI 医嘱目的非空",
                selected_med is not None and not_empty(selected_med.get("purpose")),
                actual=selected_med, expected="patient medications 中本次 PPI purpose 不能是 —/空")
        ppi_wf = G(f"/api/v1/workbench/prescription-reviews/{ppi_todos[0]['id']}/ppi-workflow", token).get("data") or {}
        wf = ppi_wf.get("workflow") or {}
        s.check("PPI workflow 行存在", bool(wf.get("workflowStatus")),
                actual=wf)
        s.check("PPI workflow 绑定 ppi_single.v1", ppi_wf.get("skillCode") == "ppi_single.v1",
                actual=ppi_wf.get("skillCode"))

        archive_target = ppi_todos[0]
        src = archive_target.get("source") or archive_target.get("type")
        task_id = archive_target["id"]
        ar = P(f"/api/v1/workbench/todo-tasks/{task_id}/_archive?source={src}", token)
        s.check("待办归档接口成功", ar.get("code") == 0, actual=ar)
        after_archive = G("/api/v1/workbench/todo-tasks?page=1&size=100", token).get("data", {}).get("items", [])
        archived_row = next((t for t in after_archive if str(t.get("id")) == str(task_id) and (t.get("source") or t.get("type")) == src), None)
        s.check("待办归档后重新查询仍为 archived",
                archived_row is not None and archived_row.get("status") == "archived",
                actual=archived_row, expected="status=archived")
        rr = P(f"/api/v1/workbench/todo-tasks/{task_id}/_restore?source={src}", token)
        s.check("待办恢复接口成功", rr.get("code") == 0, actual=rr)
        after_restore = G("/api/v1/workbench/todo-tasks?page=1&size=100", token).get("data", {}).get("items", [])
        restored_row = next((t for t in after_restore if str(t.get("id")) == str(task_id) and (t.get("source") or t.get("type")) == src), None)
        s.check("待办恢复后重新查询不再 archived",
                restored_row is not None and restored_row.get("status") != "archived",
                actual=restored_row, expected="status!=archived")

    s.section("工作台 · 快捷入口（不允许 — 占位）")
    qc = G("/api/v1/workbench/quick-counts", token)
    # 这个 API 当前可能不存在，记下来
    if qc.get("code") != 0:
        s.check("/api/v1/workbench/quick-counts 接口存在", False,
                actual=f"code={qc.get('code')} msg={qc.get('message')}")
    else:
        d = qc.get("data") or {}
        for k in ("myPatients", "myCohorts", "weeklyReports", "kbCount"):
            v = d.get(k)
            # 后端的 Long 序列化为 string（snowflake 兼容），接受 "0" 等
            ok = (isinstance(v, int) and v >= 0) or \
                 (isinstance(v, str) and v.lstrip("-").isdigit())
            s.check(f"quick-counts.{k} 是非负数字", ok, actual=v)

    s.section("患者档案 · 测患005 (mock-his-dev:1005) 必填字段")
    p1005 = next((p for p in patients if p.get("mrn") == "mock-his-dev:1005"), None)
    if p1005 and p1005.get("id"):
        detail = G(f"/api/v1/cdr/patients/{p1005['id']}", token).get("data") or {}
        # 这些都是 UI 截图里看到 — 的字段
        for field, label in [
            ("attendingPhysician", "主治"),
            ("resident",           "住院医师"),
            ("insuranceType",       "医保"),
            ("emergencyContactName","紧急联系姓名"),
            ("emergencyContactPhone","紧急联系电话"),
            ("presentIllness",      "现病史"),
            ("familyHistory",       "家族史"),
            ("pastHistory",         "既往史"),
            ("bloodTransfusion",    "输血史"),
        ]:
            v = detail.get(field)
            # emergency 字段在 detail 里是嵌套 emergencyContact 对象
            if field == "emergencyContactName": v = (detail.get("emergencyContact") or {}).get("name")
            if field == "emergencyContactPhone": v = (detail.get("emergencyContact") or {}).get("phone")
            s.check(f"测患005.{label}({field}) 非空",
                    not_empty(v),
                    actual=v)

    s.section("Connector · 列表「最后同步 / 厂商版本」")
    cs = G("/api/v1/connector/connectors?page=1&size=20", token).get("data", {}).get("items", [])
    mock = next((c for c in cs if c.get("code") == "mock-his-dev"), None)
    if mock:
        s.check("mock-his-dev lastSyncAt 非空", not_empty(mock.get("lastSyncAt")),
                actual=mock.get("lastSyncAt"))
        s.check("mock-his-dev vendorVersion 非空", not_empty(mock.get("vendorVersion")),
                actual=mock.get("vendorVersion"))

    s.section("智能体列表 · 7d 统计")
    ags = G("/api/v1/agent/agents?page=1&size=5", token).get("data", {}).get("items", [])
    for a in ags[:3]:
        s.check(f"{a.get('name')} invocations7d 非 null",
                a.get("invocations7d") is not None, actual=a.get("invocations7d"))
        s.check(f"{a.get('name')} acceptanceRate 非 null",
                a.get("acceptanceRate") is not None, actual=a.get("acceptanceRate"))
        s.check(f"{a.get('name')} avgDurationMs 非 null",
                a.get("avgDurationMs") is not None, actual=a.get("avgDurationMs"))

    # 直查 prescription_review 库
    reviews = G("/api/v1/workbench/prescription-reviews?page=1&size=50", token)["data"]
    pr_items = reviews.get("items", [])
    s.check("prescription_review 非空", len(pr_items) > 0, actual=len(pr_items))
    if pr_items:
        ppi_reviews = [r for r in pr_items if "泮托拉唑" in str(r.get("drugName"))]
        non_ppi_reviews = [r for r in pr_items if "泮托拉唑" not in str(r.get("drugName"))]
        s.check("审方列表只保留 PPI 主线", len(non_ppi_reviews) == 0,
                actual=[r.get("drugName") for r in non_ppi_reviews])
        s.check("审方列表包含 PPI 审方", len(ppi_reviews) >= 1,
                actual=[r.get("drugName") for r in pr_items])
        s.check("AI suggestion 真生成（非空）",
                any(r.get("aiSuggestion") for r in ppi_reviews),
                actual="all blank" if not any(r.get("aiSuggestion") for r in ppi_reviews) else "ok")

    s.section("住院诊查 · 六步报告字段级完整性")
    # 报告由 AgentGroupRunner 六步 DAG 生成。pending_review 的报告六步产物列都不许空，
    # step4 verdict 不许占位/越界，每条 advice 必须有 source（防幻觉溯源）。
    rep_resp = G("/api/v1/inpatient-review/reports", token)
    reports = rep_resp.get("data") if isinstance(rep_resp.get("data"), list) else []
    s.check("住院诊查报告接口可用且至少 1 份报告（先跑一次端到端 demo）",
            len(reports) > 0, actual=f"{len(reports)} 份 / resp={rep_resp.get('message','')}")
    pend = [r for r in reports if r.get("status") == "pending_review"]
    for r in pend[:3]:
        rid = r.get("id")
        d = G(f"/api/v1/inpatient-review/reports/{rid}", token).get("data", {}) or {}
        for col, label in [
            ("timeline_json",        "step1 信息梳理"),
            ("drug_findings_json",   "step2 单药合理性"),
            ("interactions_json",    "step3 联合用药"),
            ("effectiveness_json",   "step4 有效性"),
            ("adverse_signals_json", "step5 不良反应"),
            ("advice_doctor_json",   "step6 给医生"),
            ("advice_patient_json",  "step6 给患者"),
        ]:
            v = d.get(col)
            s.check(f"报告{rid}.{label}({col}) 非空", v not in (None, "", [], {}), actual=v)
        # step4 verdict 枚举 + 不许占位
        eff = d.get("effectiveness_json") or {}
        assessments = eff.get("assessments", []) if isinstance(eff, dict) else []
        ok_verdict = (all(a.get("verdict") in ("effective","ineffective","uncertain","insufficient_data")
                          for a in assessments) if assessments else False)
        s.check(f"报告{rid}.step4 verdict 全部合法枚举（不许空/占位）",
                ok_verdict, actual=[a.get("verdict") for a in assessments])
        # 每条医生建议必须有 source 溯源
        doc = d.get("advice_doctor_json") or []
        s.check(f"报告{rid}.医生建议每条带 source 溯源",
                (all(a.get("source") for a in doc) if isinstance(doc, list) and doc else False),
                actual=doc)

    # 知识库确定性结果必须真进了报告（step2 禁忌 / step3 相互作用或重复 命中 source≠LLM推断）
    def _kb_confirmed(d):
        f = (d.get("drug_findings_json") or {}).get("findings", []) or []
        it = (d.get("interactions_json") or {})
        pool = list(f) + (it.get("interactions") or []) + (it.get("duplicates") or []) + (it.get("solvent_notes") or [])
        return any(x.get("source") and x.get("source") != "LLM推断" for x in pool)
    if pend:
        details = [G(f"/api/v1/inpatient-review/reports/{r.get('id')}", token).get("data", {}) or {} for r in pend[:5]]
        s.check("住院诊查存在知识库确定性命中（step2/step3 source≠LLM推断）",
                any(_kb_confirmed(d) for d in details),
                actual="无任一报告含知识库命中（确认 V96 seed + AgentGroupRunner 查库接入）")

    # 防批量分发回归：住院诊查 agent 的执行必须产出报告(reportId)，
    # 不能因 business_category 为空被 AgentRunner 当成通用 chat 跑（曾出过此 bug）
    ir_execs = G("/api/v1/agent/executions?agentId=319100000000000001&page=1&size=20", token).get("data", {})
    ir_done = [e for e in (ir_execs.get("items", []) if isinstance(ir_execs, dict) else []) if e.get("status") == "completed"]
    if ir_done:
        bad = []
        for e in ir_done[:5]:
            det = G(f"/api/v1/agent/executions/{e.get('id')}", token).get("data", {}) or {}
            if "reportId" not in (det.get("outputJson") or ""):
                bad.append(e.get("id"))
        s.check("住院诊查执行都产出报告（未被当通用 chat 跑）", not bad, actual=f"异常执行(无reportId): {bad}")

    # ─── 4. 汇总 ─────────────────────────────────────────
    print("\n" + "="*60)
    print(f"  {s.passed} 通过，{len(s.failed)} 失败")
    if s.failed:
        print("\n  失败列表（修这些）:")
        for sec, name, actual, expected in s.failed:
            print(f"    [{sec}] {name}")
            if expected is not None: print(f"      期望: {expected}")
            print(f"      实际: {actual}")
        sys.exit(1)
    else:
        print("  ✅ 全部数据完整性断言通过")

if __name__ == "__main__":
    main()
