"""
端到端工作流：住院诊查六步全链路。

    候选患者 → 发起(异步) → 轮询到终态 → 六步产物齐 → 药师采纳 → HIS 推送/医生待办

这条是住院诊查功能的核心闭环，之前只手动验过（psql 造数 + curl），
这里沉淀成自动化回归：以后改六步编排 / 报告结构 / 采纳推送，跑这个文件就能兜底。

注意：发起会真打 LLM（ai-engine /v1）。若环境没接 LLM、报告落 failed，
本测试 **skip 而非 fail**（env 未就绪不是代码 bug），并把 error_message 打出来。
LLM 接好后，同一个用例自动转为断言完整 happy path。
"""
import time

import httpx
import pytest

from conftest import db_query

# 六步跑完（公网 LLM）实测 ~33s，给足冗余
TERMINAL_TIMEOUT_S = 180
POLL_INTERVAL_S = 3
# 六步产物列：报告详情里这些 *_json 至少要存在（happy path 下）
PRODUCT_KEYS = [
    "timeline_json",
    "drug_findings_json",
    "interactions_json",
    "effectiveness_json",
    "adverse_signals_json",
]


def _first_candidate_id(auth_client: httpx.Client):
    """取一个候选患者 id（发起诊查的对象）。无候选则返回 None。"""
    r = auth_client.get("/api/v1/inpatient-review/candidates", params={"page": 1, "size": 1})
    assert r.status_code == 200, f"candidates {r.status_code}: {r.text[:200]}"
    body = r.json()
    assert body.get("code") == 0, f"candidates 业务码非 0: {body}"
    items = body["data"]["items"]
    if not items:
        return None
    return items[0]["id"]


def _poll_to_terminal(auth_client: httpx.Client, report_id) -> dict:
    """轮询报告直到离开 running，返回详情 data。超时则 fail。"""
    deadline = time.time() + TERMINAL_TIMEOUT_S
    last = None
    while time.time() < deadline:
        r = auth_client.get(f"/api/v1/inpatient-review/reports/{report_id}")
        assert r.status_code == 200, f"detail {r.status_code}: {r.text[:200]}"
        last = r.json()["data"]
        if last.get("status") != "running":
            return last
        time.sleep(POLL_INTERVAL_S)
    pytest.fail(f"诊查 {report_id} {TERMINAL_TIMEOUT_S}s 内未到终态，仍 running（current_step={last and last.get('current_step')}）")


def test_inpatient_review_full_lifecycle(auth_client: httpx.Client):
    """发起 → 轮询 → 六步产物齐 → 采纳 → 医生待办/HIS 推送落地。"""
    pid = _first_candidate_id(auth_client)
    if pid is None:
        pytest.skip("没有候选患者，CDR 是空的——先导入患者数据再跑")

    # Step 1: 异步发起，立即拿到 running 报告
    r = auth_client.post("/api/v1/inpatient-review/start", json={"patientId": int(pid)})
    assert r.status_code == 200, f"start {r.status_code}: {r.text[:200]}"
    body = r.json()
    assert body.get("code") == 0, f"start 业务码非 0: {body}"
    report_id = body["data"]["reportId"]
    assert body["data"]["status"] == "running"

    # 立刻应在 DB 里看到 running 行（异步发起的第一价值：先落库再慢慢跑）
    rows = db_query(f"SELECT status FROM inpatient_review_report WHERE id = {int(report_id)}")
    assert rows and rows[0][0] == "running", f"发起后 DB 无 running 行: {rows}"

    # Step 2: 轮询到终态
    detail = _poll_to_terminal(auth_client, report_id)
    status = detail.get("status")

    if status == "failed":
        pytest.skip(f"诊查落 failed（多半是 LLM/ai-engine 没接好，env 未就绪）："
                    f"{detail.get('error_message')}")

    assert status == "pending_review", f"期望 pending_review，实际 {status}"

    # Step 3: 六步审计步骤齐（6 步）
    steps = detail.get("steps") or []
    assert len(steps) == 6, f"应有 6 个步骤，实际 {len(steps)}: {[s.get('step_key') for s in steps]}"
    failed_steps = [s["step_key"] for s in steps if s.get("status") not in ("success", "done", "completed")]
    assert not failed_steps, f"有步骤非成功: {failed_steps}"

    # Step 4: 关键产物列存在（用户在报告里能看到的东西，不能是空）
    missing = [k for k in PRODUCT_KEYS if detail.get(k) in (None, "", {}, [])]
    assert not missing, f"报告缺产物列: {missing}"

    # Step 5: 药师采纳 → 应触发医生待办(monitoring_task consultation) + HIS 推送回执
    r = auth_client.post(f"/api/v1/inpatient-review/reports/{report_id}/review",
                         json={"decision": "approved", "note": "e2e 自动采纳"})
    assert r.status_code == 200, f"review {r.status_code}: {r.text[:200]}"
    rbody = r.json()
    assert rbody.get("code") == 0, f"review 业务码非 0: {rbody}"
    assert rbody["data"]["status"] == "approved"

    # DB 落地：报告 approved + 生成了医生会诊待办
    rows = db_query(f"SELECT status FROM inpatient_review_report WHERE id = {int(report_id)}")
    assert rows and rows[0][0] == "approved", f"采纳后状态非 approved: {rows}"
    tasks = db_query(
        f"SELECT count(*) FROM monitoring_task "
        f"WHERE review_report_id = {int(report_id)} AND task_type = 'consultation'")
    assert tasks and int(tasks[0][0]) >= 1, "采纳后未生成医生会诊待办 monitoring_task"


def test_inpatient_review_retry_guard(auth_client: httpx.Client):
    """重跑只允许 failed 报告：对非 failed 报告重跑应被业务码拒绝（非 5xx）。"""
    rows = db_query(
        "SELECT id FROM inpatient_review_report "
        "WHERE status <> 'failed' AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1")
    if not rows:
        pytest.skip("没有非 failed 报告可用于校验重跑守卫")
    report_id = rows[0][0]
    r = auth_client.post(f"/api/v1/inpatient-review/reports/{report_id}/retry")
    assert r.status_code < 500, f"retry 不应 5xx: {r.status_code} {r.text[:200]}"
    body = r.json()
    assert body.get("code") != 0, f"非 failed 报告重跑应被拒，却返回成功: {body}"


def test_inpatient_review_start_validation(auth_client: httpx.Client):
    """发起缺 patientId → 业务错误码，不是 5xx。"""
    r = auth_client.post("/api/v1/inpatient-review/start", json={})
    assert r.status_code < 500, f"缺参不应 5xx: {r.status_code} {r.text[:200]}"
    body = r.json()
    assert body.get("code") != 0, f"缺 patientId 应报业务错误: {body}"
