#!/usr/bin/env python3
"""
核心基础功能 CRUD 验收。

每个用例走 business-app 真实 HTTP API：
- 创建唯一测试对象
- 读取详情 / 列表
- 更新
- 删除并确认不可读

对尚未接入真实执行器的能力，断言必须返回业务失败，不能返回 queued/scheduled/ok。
"""
from __future__ import annotations

import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable

API = "http://localhost:18080"


class CrudSuite:
    def __init__(self) -> None:
        self.token = ""
        self.passed = 0
        self.failed: list[tuple[str, str]] = []
        self.cleanups: list[Callable[[], None]] = []

    def log(self, msg: str) -> None:
        print(msg)

    def ok(self, name: str) -> None:
        self.passed += 1
        print(f"  ✅ {name}")

    def fail(self, name: str, detail: str) -> None:
        self.failed.append((name, detail))
        print(f"  ❌ {name}: {detail}")

    def section(self, title: str) -> None:
        print(f"\n▼ {title}")

    def login(self) -> None:
        cap = json.loads(urllib.request.urlopen(f"{API}/api/v1/iam/auth/captcha", timeout=5).read())
        cid = cap["data"]["captchaId"]
        code = "".join(re.findall(r"<text[^>]*>([A-Z0-9])</text>", cap["data"]["svg"]))
        data = {"username": "admin", "password": "admin", "captchaId": cid, "captcha": code}
        self.token = self.req("POST", "/api/v1/iam/auth/login", data)["accessToken"]
        self.ok("登录拿 token")

    def req(self, method: str, path: str, body: Any = None, expect_ok: bool = True) -> Any:
        data = None if body is None else json.dumps(body).encode()
        headers = {"Authorization": f"Bearer {self.token}", "Content-Type": "application/json"}
        request = urllib.request.Request(f"{API}{path}", data=data, headers=headers, method=method)
        try:
            raw = urllib.request.urlopen(request, timeout=15).read()
            payload = json.loads(raw) if raw else {"code": 0, "data": None}
        except urllib.error.HTTPError as e:
            try:
                payload = json.loads(e.read())
            except Exception:
                payload = {"code": e.code, "message": f"HTTP {e.code}"}
        code = payload.get("code")
        if expect_ok:
            if code != 0:
                raise AssertionError(f"{method} {path} expected ok, got code={code}, message={payload.get('message')}")
            return payload.get("data")
        if code == 0:
            raise AssertionError(f"{method} {path} expected failure, got ok data={payload.get('data')}")
        return payload

    def maybe_delete(self, path: str) -> None:
        try:
            self.req("DELETE", path)
        except Exception:
            pass

    def expect_not_found(self, path: str, name: str) -> None:
        payload = self.req("GET", path, expect_ok=False)
        if payload.get("code") in (10004, 404, 20001, 20011, 20021):
            self.ok(name)
        else:
            raise AssertionError(f"expected not found for {path}, got {payload}")

    def cleanup_all(self) -> None:
        for fn in reversed(self.cleanups):
            try:
                fn()
            except Exception:
                pass


def page_items(data: Any) -> list[Any]:
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        return data.get("items") or []
    return []


def find_by(items: list[dict[str, Any]], key: str, value: Any) -> bool:
    return any(str(i.get(key)) == str(value) for i in items)


def run() -> int:
    s = CrudSuite()
    ts = int(time.time() * 1000)
    p = f"qa_crud_{ts}"

    try:
        s.section("Auth")
        s.login()

        s.section("IAM · Role")
        role_code = f"{p}_role"
        role = s.req("POST", "/api/v1/iam/roles", {
            "code": role_code, "name": "QA CRUD 角色", "description": "created by qa-crud-core",
            "status": "active", "permissions": ["agent:manage"],
        })
        s.cleanups.append(lambda rc=role_code: s.maybe_delete(f"/api/v1/iam/roles/{urllib.parse.quote(rc)}"))
        s.ok("角色创建")
        s.req("GET", f"/api/v1/iam/roles/{role_code}"); s.ok("角色详情")
        s.req("PUT", f"/api/v1/iam/roles/{role_code}", {"name": "QA CRUD 角色更新"}); s.ok("角色更新")
        roles = s.req("GET", "/api/v1/iam/roles")
        assert find_by(roles, "code", role_code)
        s.ok("角色列表可检索")
        s.req("DELETE", f"/api/v1/iam/roles/{role_code}"); s.ok("角色删除")
        s.expect_not_found(f"/api/v1/iam/roles/{role_code}", "角色删除后不可读")

        s.section("IAM · Dept")
        dept = s.req("POST", "/api/v1/iam/depts", {
            "code": f"{p}_dept", "name": "QA CRUD 科室", "kind": "ward",
            "phone": "0817-000000", "location": "QA", "bedCount": 1,
        })
        dept_id = dept["id"]; s.cleanups.append(lambda did=dept_id: s.maybe_delete(f"/api/v1/iam/depts/{did}"))
        s.ok("科室创建")
        s.req("GET", f"/api/v1/iam/depts/{dept_id}"); s.ok("科室详情")
        s.req("PUT", f"/api/v1/iam/depts/{dept_id}", {"name": "QA CRUD 科室更新", "bedCount": 2}); s.ok("科室更新")
        s.req("GET", "/api/v1/iam/depts/tree"); s.ok("科室树")
        s.req("DELETE", f"/api/v1/iam/depts/{dept_id}"); s.ok("科室删除")
        s.expect_not_found(f"/api/v1/iam/depts/{dept_id}", "科室删除后不可读")

        s.section("IAM · User")
        user = s.req("POST", "/api/v1/iam/users", {
            "username": f"{p}_user", "password": "Qa123456!",
            "displayName": "QA CRUD 用户", "staffNo": f"QA{ts}",
            "status": "active", "roleIds": ["super_admin"],
        })
        user_id = user["id"]; s.cleanups.append(lambda uid=user_id: s.maybe_delete(f"/api/v1/iam/users/{uid}"))
        s.ok("用户创建")
        s.req("GET", f"/api/v1/iam/users/{user_id}"); s.ok("用户详情")
        s.req("PUT", f"/api/v1/iam/users/{user_id}", {"displayName": "QA CRUD 用户更新", "status": "active"}); s.ok("用户更新")
        users = page_items(s.req("GET", f"/api/v1/iam/users?q={p}_user"))
        assert find_by(users, "id", user_id)
        s.ok("用户列表可检索")
        s.req("DELETE", f"/api/v1/iam/users/{user_id}"); s.ok("用户删除")
        s.expect_not_found(f"/api/v1/iam/users/{user_id}", "用户删除后不可读")

        s.section("Connector · Source / Endpoint / Mapping")
        connector = s.req("POST", "/api/v1/connector/connectors", {
            "code": f"{p}_connector", "name": "QA CRUD Connector", "sourceType": "webhook",
            "vendorType": "lis", "direction": "pull", "endpoint": f"/qa/{p}",
            "resourceTypes": ["patient"],
            "config": {"webhookConfig": {"path": f"/qa/{p}", "secret": "qa-secret", "signatureHeader": "X-QA-Signature"}},
        })
        cid = connector["id"]; s.cleanups.append(lambda x=cid: s.maybe_delete(f"/api/v1/connector/connectors/{x}"))
        s.ok("Connector 创建")
        s.req("GET", f"/api/v1/connector/connectors/{cid}"); s.ok("Connector 详情")
        s.req("PUT", f"/api/v1/connector/connectors/{cid}", {"name": "QA CRUD Connector 更新", "status": "paused"}); s.ok("Connector 更新")
        assert find_by(page_items(s.req("GET", f"/api/v1/connector/connectors?q={p}_connector")), "id", cid)
        s.ok("Connector 列表可检索")

        endpoint = s.req("POST", f"/api/v1/connector/connectors/{cid}/endpoints", {
            "name": "QA Endpoint", "resourceType": "patient", "enabled": False,
            "method": "POST", "path": f"/qa/{p}/patient",
        })
        eid = endpoint["id"]; s.cleanups.append(lambda x=eid: s.maybe_delete(f"/api/v1/connector/connectors/endpoints/{x}"))
        s.ok("Endpoint 创建")
        eps = s.req("GET", f"/api/v1/connector/connectors/{cid}/endpoints")
        assert find_by(eps, "id", eid)
        s.ok("Endpoint 列表")
        s.req("PUT", f"/api/v1/connector/connectors/endpoints/{eid}", {"name": "QA Endpoint 更新", "enabled": False}); s.ok("Endpoint 更新")
        s.req("DELETE", f"/api/v1/connector/connectors/endpoints/{eid}"); s.ok("Endpoint 删除")

        mapping = s.req("POST", "/api/v1/connector/mappings", {
            "code": f"{p}_mapping", "connectorId": cid, "targetResource": "patient",
            "description": "QA CRUD Mapping", "status": "draft",
            "fields": [{
                "id": "f1", "sourceField": "name", "sourceType": "string", "targetField": "name",
                "targetType": "string", "required": True, "type": "direct",
            }],
        })
        mid = mapping["id"]; s.cleanups.append(lambda x=mid: s.maybe_delete(f"/api/v1/connector/mappings/{x}"))
        s.ok("Mapping 创建")
        s.req("GET", f"/api/v1/connector/mappings/{mid}"); s.ok("Mapping 详情")
        s.req("PUT", f"/api/v1/connector/mappings/{mid}", {"description": "QA CRUD Mapping 更新", "status": "draft"}); s.ok("Mapping 更新")
        assert find_by(page_items(s.req("GET", f"/api/v1/connector/mappings?q={p}_mapping")), "id", mid)
        s.ok("Mapping 列表可检索")
        s.req("POST", f"/api/v1/connector/mappings/{mid}/_dry-run", {"sample": {"name": "张三"}}); s.ok("Mapping dry-run")
        s.req("DELETE", f"/api/v1/connector/mappings/{mid}"); s.ok("Mapping 删除")
        s.expect_not_found(f"/api/v1/connector/mappings/{mid}", "Mapping 删除后不可读")

        s.req("DELETE", f"/api/v1/connector/connectors/{cid}"); s.ok("Connector 删除")
        s.expect_not_found(f"/api/v1/connector/connectors/{cid}", "Connector 删除后不可读")

        s.section("Skill")
        skill = s.req("POST", "/api/v1/skill/skills", {
            "code": f"{p}_skill", "name": "QA CRUD Skill", "category": "QA", "type": "function_call",
            "description": "created by qa-crud-core", "invocationMode": "sync",
            "inputSchemaJson": "{\"type\":\"object\"}", "outputSchemaJson": "{\"type\":\"object\"}",
        })
        skill_id = skill["id"]; s.cleanups.append(lambda x=skill_id: s.maybe_delete(f"/api/v1/skill/skills/{x}"))
        s.ok("Skill 创建")
        s.req("GET", f"/api/v1/skill/skills/{skill_id}"); s.ok("Skill 详情")
        s.req("PUT", f"/api/v1/skill/skills/{skill_id}", {"name": "QA CRUD Skill 更新", "status": "inactive"}); s.ok("Skill 更新")
        assert find_by(page_items(s.req("GET", f"/api/v1/skill/skills?q={p}_skill")), "id", skill_id)
        s.ok("Skill 列表可检索")
        s.req("DELETE", f"/api/v1/skill/skills/{skill_id}"); s.ok("Skill 删除")
        s.expect_not_found(f"/api/v1/skill/skills/{skill_id}", "Skill 删除后不可读")

        s.section("Prompt")
        prompt = s.req("POST", "/api/v1/prompt/templates", {
            "code": f"{p}_prompt", "name": "QA CRUD Prompt", "category": "QA", "description": "created by qa-crud-core",
        })
        prompt_id = prompt["id"]; s.cleanups.append(lambda x=prompt_id: s.maybe_delete(f"/api/v1/prompt/templates/{x}"))
        s.ok("Prompt 创建")
        s.req("GET", f"/api/v1/prompt/templates/{prompt_id}"); s.ok("Prompt 详情")
        s.req("PUT", f"/api/v1/prompt/templates/{prompt_id}", {"name": "QA CRUD Prompt 更新"}); s.ok("Prompt 更新")
        s.req("POST", f"/api/v1/prompt/templates/{prompt_id}/versions", {
            "systemPrompt": "你是测试助手", "content": "请处理 {{input}}", "changelog": "qa crud",
            "variables": ["input"],
        }); s.ok("Prompt 版本创建")
        assert find_by(page_items(s.req("GET", f"/api/v1/prompt/templates?q={p}_prompt")), "id", prompt_id)
        s.ok("Prompt 列表可检索")
        s.req("DELETE", f"/api/v1/prompt/templates/{prompt_id}"); s.ok("Prompt 删除")
        s.expect_not_found(f"/api/v1/prompt/templates/{prompt_id}", "Prompt 删除后不可读")

        s.section("Agent / Agent Group")
        agent = s.req("POST", "/api/v1/agent/agents", {
            "code": f"{p}_agent", "name": "QA CRUD Agent", "category": "QA",
            "description": "created by qa-crud-core", "stages": ["review"], "triggerTypes": ["manual"],
            "businessCategory": "QA", "model": "qwen2.5",
        })
        agent_id = agent["id"]; s.cleanups.append(lambda x=agent_id: s.maybe_delete(f"/api/v1/agent/agents/{x}"))
        s.ok("Agent 创建")
        s.req("GET", f"/api/v1/agent/agents/{agent_id}"); s.ok("Agent 详情")
        s.req("PUT", f"/api/v1/agent/agents/{agent_id}", {"name": "QA CRUD Agent 更新", "status": "draft"}); s.ok("Agent 更新")
        assert find_by(page_items(s.req("GET", f"/api/v1/agent/agents?q={p}_agent")), "id", agent_id)
        s.ok("Agent 列表可检索")
        s.req("POST", f"/api/v1/agent/agents/{agent_id}/_run", {}, expect_ok=False); s.ok("Agent 无患者运行必须失败")

        group = s.req("POST", "/api/v1/agent/groups", {
            "code": f"{p}_group", "name": "QA CRUD Agent Group", "description": "created by qa-crud-core",
            "category": "QA", "status": "draft", "triggerType": "manual", "nodes": [], "edges": [],
        })
        group_id = group["id"]; s.cleanups.append(lambda x=group_id: s.maybe_delete(f"/api/v1/agent/groups/{x}"))
        s.ok("AgentGroup 创建")
        s.req("GET", f"/api/v1/agent/groups/{group_id}"); s.ok("AgentGroup 详情")
        s.req("PUT", f"/api/v1/agent/groups/{group_id}", {"name": "QA CRUD Agent Group 更新", "status": "draft"}); s.ok("AgentGroup 更新")
        assert find_by(page_items(s.req("GET", f"/api/v1/agent/groups?q={p}_group")), "id", group_id)
        s.ok("AgentGroup 列表可检索")
        s.req("POST", f"/api/v1/agent/groups/{group_id}/_run", expect_ok=False); s.ok("AgentGroup 真实执行器未接入时必须失败")
        s.req("DELETE", f"/api/v1/agent/groups/{group_id}"); s.ok("AgentGroup 删除")
        s.expect_not_found(f"/api/v1/agent/groups/{group_id}", "AgentGroup 删除后不可读")
        s.req("DELETE", f"/api/v1/agent/agents/{agent_id}"); s.ok("Agent 删除")
        s.expect_not_found(f"/api/v1/agent/agents/{agent_id}", "Agent 删除后不可读")

        s.section("Cohort")
        cohort = s.req("POST", "/api/v1/cohort/cohorts", {
            "code": f"{p}_cohort", "name": "QA CRUD Cohort", "description": "created by qa-crud-core",
            "type": "dynamic", "visibility": "private", "conditions": [],
        })
        cohort_id = cohort["id"]; s.cleanups.append(lambda x=cohort_id: s.maybe_delete(f"/api/v1/cohort/cohorts/{x}"))
        s.ok("Cohort 创建")
        s.req("GET", f"/api/v1/cohort/cohorts/{cohort_id}"); s.ok("Cohort 详情")
        s.req("PUT", f"/api/v1/cohort/cohorts/{cohort_id}", {"name": "QA CRUD Cohort 更新", "visibility": "private"}); s.ok("Cohort 更新")
        assert find_by(page_items(s.req("GET", f"/api/v1/cohort/cohorts?q={p}_cohort")), "id", cohort_id)
        s.ok("Cohort 列表可检索")
        s.req("DELETE", f"/api/v1/cohort/cohorts/{cohort_id}"); s.ok("Cohort 删除")
        s.expect_not_found(f"/api/v1/cohort/cohorts/{cohort_id}", "Cohort 删除后不可读")

        s.section("Knowledge")
        kb = s.req("POST", "/api/v1/knowledge/bases", {
            "code": f"{p}_kb", "name": "QA CRUD Knowledge", "description": "created by qa-crud-core",
            "category": "QA", "visibility": "private", "embedModel": "bge-m3",
            "vectorDim": 1024, "chunkStrategy": "fixed",
        })
        kb_id = kb["id"]; s.cleanups.append(lambda x=kb_id: s.maybe_delete(f"/api/v1/knowledge/bases/{x}"))
        s.ok("知识库创建")
        s.req("GET", f"/api/v1/knowledge/bases/{kb_id}"); s.ok("知识库详情")
        s.req("PUT", f"/api/v1/knowledge/bases/{kb_id}", {"name": "QA CRUD Knowledge 更新"}); s.ok("知识库更新")
        assert find_by(page_items(s.req("GET", f"/api/v1/knowledge/bases?q={p}_kb")), "id", kb_id)
        s.ok("知识库列表可检索")
        s.req("POST", f"/api/v1/knowledge/bases/{kb_id}/documents", {"filename": "qa.txt", "size": 10, "type": "txt"}, expect_ok=False)
        s.ok("知识库文档上传未接真实链路时必须失败")
        s.req("POST", f"/api/v1/knowledge/bases/{kb_id}/_reindex", expect_ok=False)
        s.ok("知识库重建未接真实 worker 时必须失败")
        s.req("DELETE", f"/api/v1/knowledge/bases/{kb_id}"); s.ok("知识库删除")
        s.expect_not_found(f"/api/v1/knowledge/bases/{kb_id}", "知识库删除后不可读")

        s.section("Report")
        report = s.req("POST", "/api/v1/report/reports", {
            "title": "QA CRUD Report", "type": "custom", "version": "v1.0", "summary": "created by qa-crud-core",
            "sections": [{"key": "summary", "title": "摘要", "content": "QA", "sortOrder": 1}],
        })
        report_id = report["id"]; s.cleanups.append(lambda x=report_id: s.maybe_delete(f"/api/v1/report/reports/{x}"))
        s.ok("报告创建")
        s.req("GET", f"/api/v1/report/reports/{report_id}"); s.ok("报告详情")
        s.req("PUT", f"/api/v1/report/reports/{report_id}", {"title": "QA CRUD Report 更新"}); s.ok("报告更新")
        s.req("PUT", f"/api/v1/report/reports/{report_id}/sections", {"sections": [{"key": "s1", "title": "S1", "content": "C1", "sortOrder": 1}]}); s.ok("报告章节替换")
        s.req("GET", f"/api/v1/report/reports/{report_id}/sections"); s.ok("报告章节列表")
        ref = s.req("POST", f"/api/v1/report/reports/{report_id}/references", {"refType": "custom", "name": "QA Ref", "detail": "QA", "sortOrder": 1})
        ref_id = ref["id"]; s.ok("报告引用创建")
        s.req("GET", f"/api/v1/report/reports/{report_id}/references"); s.ok("报告引用列表")
        s.req("DELETE", f"/api/v1/report/reports/{report_id}/references/{ref_id}"); s.ok("报告引用删除")
        s.req("POST", f"/api/v1/report/reports/{report_id}/_export?format=pdf", expect_ok=False); s.ok("报告导出未接真实服务时必须失败")
        s.req("DELETE", f"/api/v1/report/reports/{report_id}"); s.ok("报告删除")
        s.expect_not_found(f"/api/v1/report/reports/{report_id}", "报告删除后不可读")

        s.section("Settings")
        sso = s.req("POST", "/api/v1/settings/sso/providers", {
            "code": f"{p}_sso", "name": "QA SSO", "providerType": "oidc", "enabled": False,
            "domain": "qa.local", "configJson": "{}",
        })
        sso_id = sso["id"]; s.cleanups.append(lambda x=sso_id: s.maybe_delete(f"/api/v1/settings/sso/providers/{x}"))
        s.ok("SSO Provider 创建")
        s.req("PUT", f"/api/v1/settings/sso/providers/{sso_id}", {"name": "QA SSO 更新", "enabled": False}); s.ok("SSO Provider 更新")
        s.req("GET", "/api/v1/settings/sso/providers"); s.ok("SSO Provider 列表")
        s.req("POST", f"/api/v1/settings/sso/providers/{sso_id}/_test", expect_ok=False); s.ok("SSO 真实测试未接入时必须失败")
        s.req("DELETE", f"/api/v1/settings/sso/providers/{sso_id}"); s.ok("SSO Provider 删除")

        llm = s.req("POST", "/api/v1/settings/llm/endpoints", {
            "code": f"{p}_llm", "name": "QA LLM", "provider": "openai-compatible",
            "endpoint": "http://127.0.0.1:9/v1", "model": "qa-model", "contextLength": 4096,
            "gpuCount": 0, "status": "inactive", "timeoutSeconds": 5,
        })
        llm_id = llm["id"]; s.cleanups.append(lambda x=llm_id: s.maybe_delete(f"/api/v1/settings/llm/endpoints/{x}"))
        s.ok("LLM Endpoint 创建")
        s.req("PUT", f"/api/v1/settings/llm/endpoints/{llm_id}", {"name": "QA LLM 更新", "status": "inactive"}); s.ok("LLM Endpoint 更新")
        s.req("GET", "/api/v1/settings/llm/endpoints"); s.ok("LLM Endpoint 列表")
        s.req("DELETE", f"/api/v1/settings/llm/endpoints/{llm_id}"); s.ok("LLM Endpoint 删除")

        sms = s.req("POST", "/api/v1/settings/sms/templates", {
            "code": f"{p}_sms", "name": "QA SMS", "channel": "sms", "target": "qa",
            "body": "QA {{name}}", "enabled": False,
        })
        sms_id = sms["id"]; s.cleanups.append(lambda x=sms_id: s.maybe_delete(f"/api/v1/settings/sms/templates/{x}"))
        s.ok("SMS Template 创建")
        s.req("PUT", f"/api/v1/settings/sms/templates/{sms_id}", {"name": "QA SMS 更新", "enabled": False}); s.ok("SMS Template 更新")
        s.req("GET", "/api/v1/settings/sms/templates"); s.ok("SMS Template 列表")
        s.req("DELETE", f"/api/v1/settings/sms/templates/{sms_id}"); s.ok("SMS Template 删除")

        s.section("Import Task")
        task = s.req("POST", "/api/v1/connector/import-tasks", {
            "name": f"{p}_import", "source": "qa", "resourceTypes": ["patient"], "total": 1,
            "description": "created by qa-crud-core",
        })
        task_id = task["id"]; s.ok("导入任务创建")
        s.req("GET", f"/api/v1/connector/import-tasks/{task_id}"); s.ok("导入任务详情")
        s.req("GET", f"/api/v1/connector/import-tasks?q={p}_import"); s.ok("导入任务列表")
        s.req("POST", f"/api/v1/connector/import-tasks/{task_id}/_start", expect_ok=False); s.ok("导入任务启动未接真实 worker 时必须失败")
        s.req("POST", f"/api/v1/connector/import-tasks/{task_id}/_cancel"); s.ok("导入任务取消")

    except Exception as e:
        s.fail("CRUD 验收中断", str(e))
    finally:
        s.cleanup_all()

    print("\n============================================================")
    print(f"  {s.passed} 通过，{len(s.failed)} 失败")
    if s.failed:
        for name, detail in s.failed:
            print(f"  - {name}: {detail}")
        return 1
    print("  ✅ 核心基础功能 CRUD 验收通过")
    return 0


if __name__ == "__main__":
    raise SystemExit(run())
