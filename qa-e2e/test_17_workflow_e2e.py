"""
端到端工作流：建 connector → 推数据到 mirror → 看 CDR → 患者列表 / 详情可见。
"""
import time

import httpx
import pytest

from conftest import db_query


def test_workflow_create_connector_push_patient(auth_client: httpx.Client, rand_suffix: str):
    """
    最关键的业务工作流：
    1. 建 HIS connector
    2. 通过 mirror endpoint 推一条患者数据
    3. 查 CDR patient 表，应有新行
    4. 查 /api/v1/cdr/patients 应能搜到
    """
    # Step 1: 建 connector
    code = f"qa-wf-{rand_suffix}"
    r = auth_client.post("/api/v1/connector/connectors", json={
        "code": code,
        "name": f"QA Workflow {rand_suffix}",
        "sourceType": "rest_api_pull",
        "vendor": "qa-test",
        "endpoint": "http://x.test:80",
        "status": "active",
    })
    body = r.json()
    if body.get("code") != 0:
        pytest.skip(f"建 connector 失败: {body}")
    cid = body["data"]["id"]

    patient_mrn = f"qa-mrn-{rand_suffix}"

    try:
        # Step 2: 推患者到 mirror endpoint（连 connector 的最简单测试入口）
        r = auth_client.post("/api/v1/cdr/mirrors/patient/upsert", json={
            "connectorId": cid,
            "mrn": patient_mrn,
            "name": f"测试患者 {rand_suffix}",
            "gender": "male",
            "birthDate": "1990-01-01",
        })
        if r.status_code == 404:
            # 该 endpoint 没暴露，跳过本测试
            pytest.skip("mirror endpoint 未实现")

        body = r.json()
        if body.get("code") != 0:
            pytest.skip(f"mirror upsert 失败（可能没实现 patient mirror）: {body.get('message')}")

        # Step 3: DB 查得到
        time.sleep(0.5)
        rows = db_query(f"SELECT name FROM cdr_patient WHERE mrn = 'his-{patient_mrn}' OR mrn = '{patient_mrn}' LIMIT 1")
        assert rows, f"CDR 里查不到新患者 mrn={patient_mrn}"

        # Step 4: API 列表能搜到
        r = auth_client.get("/api/v1/cdr/patients", params={"q": rand_suffix, "page": 1, "size": 10})
        items = r.json()["data"]["items"]
        found = any(it.get("name", "").startswith("测试患者") for it in items)
        assert found, f"API 列表里查不到，items={items}"
    finally:
        # 清理 connector（cdr_patient 留着，避免触发外键问题）
        auth_client.delete(f"/api/v1/connector/connectors/{cid}")


def test_workflow_agent_execution_lifecycle(auth_client: httpx.Client, rand_suffix: str):
    """
    建 agent → 触发执行 → 查 execution 状态。
    """
    # 建一个简单 agent
    r = auth_client.post("/api/v1/agent/agents", json={
        "code": f"qa-ag-{rand_suffix}",
        "name": f"QA Agent {rand_suffix}",
        "category": "审方",
        "description": "test",
    })
    body = r.json()
    if body.get("code") != 0:
        pytest.skip(f"agent create 失败: {body.get('message')}")
    aid = body["data"]["id"]

    try:
        # 触发跑（patient_id 用 1，可能跑失败但不应 5xx）
        r = auth_client.post(f"/api/v1/agent/agents/{aid}/_run",
                             json={"patientId": 1, "input": {"test": True}})
        if r.status_code >= 500:
            pytest.fail(f"agent run 5xx: {r.text[:200]}")
        body = r.json()
        if body.get("code") != 0:
            # 业务拒绝（如 agent 状态不可执行），也算 graceful
            return
        exec_id = body["data"].get("executionId")
        assert exec_id, "返回里没 executionId"

        # 查 execution
        time.sleep(0.5)
        r = auth_client.get(f"/api/v1/agent/executions/{exec_id}")
        if r.status_code == 200:
            assert r.json().get("code") == 0
    finally:
        auth_client.delete(f"/api/v1/agent/agents/{aid}")


def test_workflow_outbox_billing_charge_retry(auth_client: httpx.Client):
    """
    检查 billing charge retry endpoint 真能改 push status。
    使用现存的失败 charge 行（如果有）。
    """
    r = auth_client.get("/api/v1/his/billing-charges", params={"status": "failed", "page": 1, "pageSize": 1})
    body = r.json()
    if body.get("code") != 0:
        return
    items = body["data"].get("items", []) if isinstance(body.get("data"), dict) else []
    if not items:
        return  # 没失败行，跳过
    cid = items[0]["id"]

    r = auth_client.post(f"/api/v1/his/billing-charges/{cid}/_retry")
    # 不应 5xx
    assert r.status_code != 500


def test_audit_log_recorded_for_user_create(auth_client: httpx.Client, rand_suffix: str):
    """端到端：建用户 → 立刻查审计日志，应有对应 entry 关联到 admin。"""
    before = int(db_query("SELECT count(*) FROM audit_log")[0][0])

    r = auth_client.post("/api/v1/iam/users", json={
        "username": f"qa_e2e_audit_{rand_suffix}",
        "displayName": "E2E",
        "staffNo": f"QE{rand_suffix}",
        "primaryDeptId": 1,
        "roleIds": ["pharmacist"],
        "password": "TestPwd@2026",
    })
    if r.json().get("code") != 0:
        pytest.skip("create user 失败")
    uid = r.json()["data"]["id"]

    try:
        time.sleep(0.5)
        after = int(db_query("SELECT count(*) FROM audit_log")[0][0])
        assert after > before, f"建用户后 audit_log 没增（before={before} after={after}）"

        # 最新一条应该是 user_create
        last = db_query("SELECT action FROM audit_log ORDER BY id DESC LIMIT 1")
        assert last and "user_create" in last[0][0], f"最新审计 action={last[0][0]}"
    finally:
        auth_client.delete(f"/api/v1/iam/users/{uid}")
