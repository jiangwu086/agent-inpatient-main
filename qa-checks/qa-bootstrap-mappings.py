#!/usr/bin/env python3
"""
qa-bootstrap-mappings.py
──────────────────────────────────────────────────────────────
通过 REST API 给 [DEV] Mock HIS 这个 connector 创建缺失的 mapping +
endpoint（diagnosis / lab_report / lab_item / exam_report / progress_note
/ vital_sign），并触发一次拉取。

幂等：如果某个 (connector_id, target_resource) 已经存在 mapping，跳过创建；
endpoint 也按名称查重。

这个脚本模拟"用户在配置页一步步建好"的最终态，是 QA 流水的一部分；
生产部署不会跑（生产由医院 IT 在 UI 里点出来）。
"""
import json
import sys
import urllib.error
import urllib.request

API = "http://localhost:18080"
CONNECTOR_CODE = "mock-his-dev"

def _req(method, path, token, body=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(f"{API}{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        txt = e.read().decode("utf-8", "replace")
        raise RuntimeError(f"{method} {path} -> {e.code}: {txt}") from None

def login():
    cap = _req("GET", "/api/v1/iam/auth/captcha", None)["data"]
    import re
    code = "".join(re.findall(r"<text[^>]*>([A-Z0-9])</text>", cap["svg"]))
    body = _req("POST", "/api/v1/iam/auth/login", None,
                {"username": "admin", "password": "admin",
                 "captchaId": cap["captchaId"], "captcha": code})
    if body.get("code") != 0:
        raise RuntimeError(f"login failed: {body}")
    return body["data"]["accessToken"]

def find_connector(token):
    res = _req("GET", "/api/v1/connector/connectors?size=100", token)
    for c in res["data"].get("items", []):
        if c.get("code") == CONNECTOR_CODE:
            return c["id"]
    raise RuntimeError(f"connector code={CONNECTOR_CODE} not found")

def list_mappings(token, connector_id):
    res = _req("GET", f"/api/v1/connector/mappings?size=200&connectorId={connector_id}", token)
    return res["data"].get("items", [])

def list_endpoints(token, connector_id):
    res = _req("GET", f"/api/v1/connector/connectors/{connector_id}/endpoints", token)
    data = res["data"]
    return data if isinstance(data, list) else data.get("items", [])

def create_mapping(token, connector_id, target_resource, fields, description):
    body = {
        "connectorId": connector_id,
        "targetResource": target_resource,
        "description": description,
        "status": "active",
        "fields": fields,
    }
    res = _req("POST", "/api/v1/connector/mappings", token, body)
    if res.get("code") != 0:
        raise RuntimeError(f"create mapping {target_resource} failed: {res}")
    return res["data"]["id"]

def create_endpoint(token, connector_id, name, resource_type, mapping_id, query_template):
    body = {
        "name": name,
        "httpMethod": "GET",
        "path": "",
        "resourceType": resource_type,
        "mappingId": mapping_id,
        "queryTemplate": query_template,
        "enabled": True,
    }
    res = _req("POST", f"/api/v1/connector/connectors/{connector_id}/endpoints", token, body)
    if res.get("code") != 0:
        raise RuntimeError(f"create endpoint {name} failed: {res}")
    return res["data"]["id"]

def get_mapping_detail(token, mapping_id):
    res = _req("GET", f"/api/v1/connector/mappings/{mapping_id}", token)
    return res.get("data") or {}

def delete_mapping(token, mapping_id):
    try: _req("DELETE", f"/api/v1/connector/mappings/{mapping_id}", token)
    except Exception as e: print(f"  ⚠ delete mapping {mapping_id}: {e}")

def delete_endpoint(token, endpoint_id):
    try: _req("DELETE", f"/api/v1/connector/connectors/endpoints/{endpoint_id}", token)
    except Exception as e: print(f"  ⚠ delete endpoint {endpoint_id}: {e}")

def ensure_extended_patient_mapping(token, cid, existing_mappings, existing_endpoints):
    """patient mapping 必须有 12 个 ext 字段 + endpoint SQL 拉全表 ext 列；不达标就重建。"""
    expected_targets = {x["targetField"] for x in EXT_PATIENT_FIELDS}
    m = existing_mappings.get("patient")
    needs_rebuild = True
    if m:
        det = get_mapping_detail(token, m["id"])
        cur = {f.get("targetField") for f in (det.get("fields") or [])}
        needs_rebuild = not expected_targets.issubset(cur)
    if not needs_rebuild:
        return
    print("  → 升级 patient mapping 到 ext 字段全集")
    # 先删旧 endpoint（关联）→ 再删旧 mapping
    for ep in list(existing_endpoints.values()):
        if ep.get("resourceType") == "patient":
            delete_endpoint(token, ep["id"])
    if m: delete_mapping(token, m["id"])
    mid = create_mapping(token, cid, "patient", EXT_PATIENT_FIELDS, description="患者 (ext)")
    eid = create_endpoint(token, cid, "患者", "patient", mid, EXT_PATIENT_SQL)
    run_endpoint(token, eid)

def ensure_extended_encounter_mapping(token, cid, existing_mappings, existing_endpoints):
    """encounter mapping 应该有 present_illness/past_history/family_history/resident_doctor；缺就升级。"""
    expected = {"presentIllness", "pastHistory", "familyHistory", "residentPhysicianName"}
    m = existing_mappings.get("encounter")
    needs_rebuild = True
    if m:
        det = get_mapping_detail(token, m["id"])
        cur = {f.get("targetField") for f in (det.get("fields") or [])}
        needs_rebuild = not expected.issubset(cur)
    if not needs_rebuild:
        return
    print("  → 升级 encounter mapping 加病史字段")
    # 现有 encounter mapping 完整保留前 12 字段，补 3 个新字段：用 GET detail 拿来再合并 PUT
    if m:
        det = get_mapping_detail(token, m["id"])
        cur_fields = det.get("fields") or []
        # 去掉空字段（防 invalid）
        cur_fields = [f for f in cur_fields if f.get("targetField")]
        for ef in EXT_ENCOUNTER_EXTRA_FIELDS:
            if ef["targetField"] not in {x.get("targetField") for x in cur_fields}:
                cur_fields.append(ef)
        # PUT update
        body = {"fields": cur_fields, "status": "active",
                "description": (det.get("description") or "") + " +ext-history"}
        res = _req("PUT", f"/api/v1/connector/mappings/{m['id']}", token, body)
        if res.get("code") != 0:
            print(f"  ⚠ encounter mapping PUT: {res}")
    # 升级 endpoint SQL（确保 SELECT 含 3 个新列）
    for ep in list_endpoints(token, cid):
        if ep.get("resourceType") == "encounter":
            new_body = dict(ep)
            new_body["queryTemplate"] = EXT_ENCOUNTER_SQL
            res = _req("PUT", f"/api/v1/connector/connectors/endpoints/{ep['id']}", token, new_body)
            if res.get("code") != 0:
                print(f"  ⚠ encounter endpoint PUT: {res}")
            run_endpoint(token, ep["id"])

def run_endpoint(token, endpoint_id):
    res = _req("POST", f"/api/v1/connector/connectors/endpoints/{endpoint_id}/_run", token)
    if res.get("code") != 0:
        print(f"  ⚠ run endpoint {endpoint_id} non-zero: {res}")
    else:
        print(f"  ✓ ran endpoint {endpoint_id}: rows={res['data'].get('rowsWritten')}")

# ============================ Spec ============================
# 每条：(target_resource, endpoint_name, resource_type_label, query_template, field_rules)
def f(src, tgt, rule="direct", trans=None, default=None):
    return {"sourceField": src, "targetField": tgt, "type": rule,
            "transformation": trans, "defaultValue": default}

# 扩展版 patient 字段映射 — 拉满 ext 表所需
EXT_PATIENT_FIELDS = [
    f("id", "sourceId"),
    f("name", "name"),
    f("gender", "gender", "value_map",
      '{"男":"male","女":"female","M":"male","F":"female","unknown":"unknown"}'),
    f("birth_date", "birthDate"),
    f("marital_status", "marriage"),
    f("blood_type", "bloodType"),
    f("occupation", "occupation"),
    f("address", "address"),
    f("emergency_contact_name", "emergencyContactName"),
    f("emergency_contact_relation", "emergencyContactRelation"),
    f("emergency_contact_phone", "emergencyContactPhone"),
    f("insurance_type", "insuranceType"),
    f("blood_transfusion", "bloodTransfusion"),
]

EXT_PATIENT_SQL = (
    "SELECT id, name, gender, birth_date, marital_status, blood_type, occupation, "
    "address, emergency_contact_name, emergency_contact_relation, emergency_contact_phone, "
    "insurance_type, blood_transfusion FROM mock_his.patient"
)

# 扩展版 encounter 字段映射 — 把 admission 上的"现病史 / 既往史 / 家族史 / 住院医师"也带出来
EXT_ENCOUNTER_EXTRA_FIELDS = [
    f("present_illness", "presentIllness"),
    f("past_history", "pastHistory"),
    f("family_history", "familyHistory"),
    f("resident_doctor", "residentPhysicianName"),
]

EXT_ENCOUNTER_SQL = (
    "SELECT id, patient_id, inpatient_no, bed_no, dept_name, admit_route, "
    "attending_doctor, admit_diagnosis, admit_date, discharge_date, chief_complaint, "
    "status, present_illness, past_history, family_history, resident_doctor "
    "FROM mock_his.admission"
)

SPECS = [
    (
        "condition", "诊断", "condition",
        "SELECT d.id, d.admission_id, a.patient_id, d.diag_code, d.diag_name, d.diag_type, d.diag_date "
        "FROM mock_his.diagnosis d JOIN mock_his.admission a ON a.id = d.admission_id",
        [
            f("id", "sourceId"),
            f("patient_id", "patientSourceId"),
            f("admission_id", "encounterSourceId"),
            f("diag_code", "sourceCode"),
            f("diag_code", "icd10Code"),
            f("diag_name", "sourceLabel"),
            f("diag_name", "icd10Label"),
            f("diag_type", "category", "value_map",
              '{"主诊断":"primary","次诊断":"secondary","入院诊断":"admit","出院诊断":"discharge"}'),
            f("diag_date", "onsetDate"),
        ],
    ),
    (
        "lab_report", "化验报告", "labReport",
        "SELECT id, patient_id, admission_id, report_no, category, specimen, "
        "ordered_at, collected_at, reported_at, conclusion, is_critical "
        "FROM mock_his.lab_report",
        [
            f("id", "sourceId"),
            f("patient_id", "patientSourceId"),
            f("admission_id", "encounterSourceId"),
            f("report_no", "panelCode"),
            f("category", "panelName"),
            f("specimen", "specimenType"),
            f("ordered_at", "orderedAt"),
            f("collected_at", "collectedAt"),
            f("reported_at", "reportedAt"),
            f("conclusion", "note"),
            f("is_critical", "hasCritical"),
        ],
    ),
    (
        "observation", "化验明细", "lab_item",
        "SELECT i.id, r.patient_id, r.admission_id, r.id AS report_id, "
        "lower(i.item_code) AS item_code, i.item_name, i.value_num, i.value_text, i.unit, "
        "i.ref_low, i.ref_high, i.abnormal_flag, r.reported_at "
        "FROM mock_his.lab_item i JOIN mock_his.lab_report r ON r.id = i.report_id",
        [
            f("id", "sourceId"),
            f("patient_id", "patientSourceId"),
            f("admission_id", "encounterSourceId"),
            f("report_id", "labReportSourceId"),
            f("item_code", "code"),
            f("item_name", "label"),
            f("value_num", "valueQuantity"),
            f("value_text", "valueString"),
            f("unit", "valueUnit"),
            f("ref_low", "referenceRangeLow"),
            f("ref_high", "referenceRangeHigh"),
            f("abnormal_flag", "abnormalFlag", "value_map",
              '{"H":"high","L":"low","HH":"critical_high","LL":"critical_low","N":"normal","":""}'),
            f("reported_at", "observedAt"),
            f("", "category", "constant", None, "lab"),
        ],
    ),
    (
        "diagnostic_report", "影像/超声报告", "diagnosticReport",
        "SELECT id, patient_id, admission_id, report_no, modality, body_part, exam_name, "
        "examined_at, reported_at, findings, impression "
        "FROM mock_his.exam_report",
        [
            f("id", "sourceId"),
            f("patient_id", "patientSourceId"),
            f("admission_id", "encounterSourceId"),
            f("modality", "category"),
            f("exam_name", "code"),
            f("findings", "reportText"),
            f("impression", "conclusion"),
            f("reported_at", "issuedAt"),
        ],
    ),
    (
        "progress_note", "病程记录", "progressNote",
        "SELECT id, admission_id, patient_id, note_type, recorded_at, recorded_by, content "
        "FROM mock_his.progress_note",
        [
            f("id", "sourceId"),
            f("patient_id", "patientSourceId"),
            f("admission_id", "encounterSourceId"),
            f("note_type", "category", "value_map",
              '{"首次病程":"first_record","日常":"daily","上级查房":"superior_round",'
              '"抢救":"rescue","会诊":"consultation","出院小结":"discharge_summary",'
              '"转科":"transfer","阶段小结":"other","其他":"other"}'),
            f("note_type", "title"),
            f("recorded_at", "recordedAt"),
            f("recorded_by", "authorName"),
            f("content", "content"),
        ],
    ),
    (
        "observation", "体征", "vital_sign",
        # 把多个体征列拆成多行用 unpivot 太重；保持一行多列由 mapping 端做不到。
        # 直接把每个体征当作独立 measurement → 用 SELECT … FROM 6-way LATERAL/UNION ALL。
        # 注：这里走 UNION ALL，得到 (measurement_id, patient_id, admission_id, code, label, value, unit, observed_at)
        """
        SELECT * FROM (
          SELECT id::text || '-temp' AS id, patient_id, admission_id,
                 '8310-5' AS code, '体温' AS label,
                 temperature::numeric AS value_num, '°C' AS unit, measured_at AS reported_at
            FROM mock_his.vital_sign WHERE temperature IS NOT NULL
          UNION ALL
          SELECT id::text || '-pulse', patient_id, admission_id,
                 '8867-4', '脉搏', pulse::numeric, '次/分', measured_at
            FROM mock_his.vital_sign WHERE pulse IS NOT NULL
          UNION ALL
          SELECT id::text || '-resp', patient_id, admission_id,
                 '9279-1', '呼吸', respiratory::numeric, '次/分', measured_at
            FROM mock_his.vital_sign WHERE respiratory IS NOT NULL
          UNION ALL
          SELECT id::text || '-sbp', patient_id, admission_id,
                 '8480-6', '收缩压', bp_systolic::numeric, 'mmHg', measured_at
            FROM mock_his.vital_sign WHERE bp_systolic IS NOT NULL
          UNION ALL
          SELECT id::text || '-dbp', patient_id, admission_id,
                 '8462-4', '舒张压', bp_diastolic::numeric, 'mmHg', measured_at
            FROM mock_his.vital_sign WHERE bp_diastolic IS NOT NULL
          UNION ALL
          SELECT id::text || '-spo2', patient_id, admission_id,
                 '59408-5', '血氧', spo2::numeric, '%', measured_at
            FROM mock_his.vital_sign WHERE spo2 IS NOT NULL
        ) v
        """,
        [
            f("id", "sourceId"),
            f("patient_id", "patientSourceId"),
            f("admission_id", "encounterSourceId"),
            f("code", "code"),
            f("label", "label"),
            f("value_num", "valueQuantity"),
            f("unit", "valueUnit"),
            f("reported_at", "observedAt"),
            f("", "category", "constant", None, "vital_sign"),
        ],
    ),
]

def main():
    print(f"→ 登录 {API}")
    token = login()
    print("→ 找 connector")
    cid = find_connector(token)
    print(f"  connector_id = {cid}")

    existing_mappings = {m["resourceType"]: m for m in list_mappings(token, cid)}
    existing_endpoints = {e["name"]: e for e in list_endpoints(token, cid)}

    print(f"  现有 mapping: {list(existing_mappings.keys())}")
    print(f"  现有 endpoint: {list(existing_endpoints.keys())}")

    # ── 先把 patient / encounter 这两个旧 mapping 升级到 ext 版本（字段不齐就重建）──
    ensure_extended_patient_mapping(token, cid, existing_mappings, existing_endpoints)
    ensure_extended_encounter_mapping(token, cid, existing_mappings, existing_endpoints)
    # 重新拉一次最新状态
    existing_mappings = {m["resourceType"]: m for m in list_mappings(token, cid)}
    existing_endpoints = {e["name"]: e for e in list_endpoints(token, cid)}

    created = 0
    for target, ep_name, res_type, query, fields in SPECS:
        # mapping 已存在按 (connector, target_resource) 复用第一条
        key = target
        existing = None
        # observation 类型有两个（lab_item / vital_sign），按 description 二级区分
        if target == "observation":
            for m in list_mappings(token, cid):
                if m["resourceType"] == "observation" and ep_name in (m.get("description") or m.get("code") or ""):
                    existing = m
                    break
            mapping_id = existing["id"] if existing else create_mapping(
                token, cid, target, fields, description=ep_name)
        else:
            existing = existing_mappings.get(key)
            mapping_id = existing["id"] if existing else create_mapping(
                token, cid, target, fields, description=ep_name)

        if not existing:
            print(f"  ✓ 建 mapping: target={target} name={ep_name} → id={mapping_id}")

        if ep_name in existing_endpoints:
            ep_id = existing_endpoints[ep_name]["id"]
            print(f"  ⟳ endpoint 已存在 {ep_name} → id={ep_id}")
        else:
            ep_id = create_endpoint(token, cid, ep_name, res_type, mapping_id, query)
            print(f"  ✓ 建 endpoint: name={ep_name} resourceType={res_type} → id={ep_id}")
            created += 1

        run_endpoint(token, ep_id)

    print(f"\n→ done. 新建 endpoint 数: {created}")

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"❌ {e}")
        sys.exit(1)
