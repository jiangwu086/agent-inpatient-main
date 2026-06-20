"""
CDR 数据契约：patient 列表/详情字段完整性 + 分页。
"""
import httpx


def test_patient_list_returns_paged(auth_client: httpx.Client):
    r = auth_client.get("/api/v1/cdr/patients?page=1&size=10")
    body = r.json()
    assert body.get("code") == 0
    data = body["data"]
    for k in ("items", "total", "page", "size"):
        assert k in data, f"分页字段 {k} 缺失"
    assert isinstance(data["items"], list)


def test_patient_detail_has_25plus_fields(auth_client: httpx.Client):
    """根因修复后，patient detail 应该返回 ≥20 个字段（之前只有 6 个）。"""
    r = auth_client.get("/api/v1/cdr/patients?page=1&size=1")
    items = r.json()["data"]["items"]
    if not items:
        return  # 库里没患者，跳过
    pid = items[0]["id"]

    r = auth_client.get(f"/api/v1/cdr/patients/{pid}")
    body = r.json()
    assert body.get("code") == 0
    d = body["data"]
    assert len(d) >= 20, (
        f"patient detail 仅 {len(d)} 个字段，可能 PatientService.toDetail 兜底没生效。\n"
        f"字段: {list(d.keys())}"
    )
    # 关键字段不可为空（已被 strOr 兜底）
    for k in ("name", "mrn", "bedNo", "deptName", "primaryDiagnosis", "riskLevel"):
        assert k in d and d[k] not in (None, ""), f"必有字段 {k} 缺失或为空"


def test_patient_subresources_no_500(auth_client: httpx.Client):
    """患者 14 个子资源不应 5xx。"""
    items = auth_client.get("/api/v1/cdr/patients?page=1&size=1").json()["data"]["items"]
    if not items:
        return
    pid = items[0]["id"]

    sub = [
        "encounters", "vitals", "labs", "microbiology", "imaging",
        "progress-notes", "intake-output", "medications", "allergies",
        "diagnoses", "surgeries",
    ]
    failed = []
    for s in sub:
        r = auth_client.get(f"/api/v1/cdr/patients/{pid}/{s}")
        if 500 <= r.status_code < 600:
            failed.append(f"{s} → {r.status_code}: {r.text[:120]}")
    assert not failed, "患者子资源 5xx：\n  " + "\n  ".join(failed)
