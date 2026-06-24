UPDATE skill
SET
    source = 'PPI-Single 外部 Skill 系统',
    version = '2026-05-22 rev.2',
    invocation_mode = 'async',
    endpoint_url = 'https://myclaw.chocwell.com/api/v1/external/skill-runs',
    auth_method = COALESCE(NULLIF(auth_method, ''), 'bearer'),
    timeout_ms = 300000,
    timeout_seconds = 300,
    retry_count = 0,
    doc_url = '/Users/baiyumi/chocwell/药学/skill对接/3-ppi-single-external-api-contract-2026-05-22.md',
    description = '接收结构化处方 JSON，异步执行 PPI 合理用药点评，按处方记录返回 findings 结论、触发原因、建议动作与证据。',
    input_schema_json = $json$
{
  "type": "object",
  "required": ["external_skill_id", "input"],
  "properties": {
    "external_skill_id": {
      "type": "string",
      "const": "ppi_single.v1"
    },
    "input": {
      "type": "object",
      "required": ["records"],
      "properties": {
        "job_id": { "type": "string" },
        "user_id": { "type": "string" },
        "profile_codes": {
          "type": "array",
          "items": { "type": "string" },
          "default": ["comprehensive"]
        },
        "records": {
          "type": "array",
          "minItems": 1,
          "items": {
            "type": "object",
            "required": ["record_id", "drugs"],
            "properties": {
              "record_id": { "type": "string" },
              "row_index": { "type": ["number", "string", "null"] },
              "prescription_no": { "type": "string" },
              "patient": {
                "type": "object",
                "properties": {
                  "id": { "type": "string" },
                  "name": { "type": "string" },
                  "gender": { "type": "string" },
                  "age": { "type": ["number", "string"] }
                }
              },
              "department": { "type": "string" },
              "doctor_name": { "type": "string" },
              "diagnosis": {
                "type": "array",
                "items": { "type": "string" }
              },
              "visit_type": { "type": "string" },
              "drugs": {
                "type": "array",
                "minItems": 1,
                "items": {
                  "type": "object",
                  "required": ["drug_name"],
                  "properties": {
                    "drug_id": { "type": "string" },
                    "drug_name": { "type": "string" },
                    "spec": { "type": "string" },
                    "dose": { "type": ["number", "string"] },
                    "dose_unit": { "type": "string" },
                    "frequency": { "type": "string" },
                    "freq_per_day": { "type": "number" },
                    "route": { "type": "string" },
                    "days": { "type": ["number", "string", "null"] },
                    "quantity": { "type": "string" },
                    "raw_drug": { "type": "object" }
                  }
                }
              },
              "raw_record": { "type": "object" }
            }
          }
        }
      }
    },
    "options": {
      "type": "object",
      "properties": {
        "mode": { "type": "string", "default": "production" },
        "client_reference_id": { "type": "string" }
      }
    }
  }
}
$json$::jsonb,
    output_schema_json = $json$
{
  "type": "object",
  "required": ["external_run_id", "external_skill_id", "status", "result"],
  "properties": {
    "external_run_id": { "type": "string" },
    "external_skill_id": { "type": "string" },
    "status": { "type": "string" },
    "result": {
      "type": "object",
      "required": ["result_schema_version", "records"],
      "properties": {
        "result_schema_version": {
          "type": "string",
          "const": "record_findings_v1"
        },
        "task_id": { "type": "string" },
        "job_id": { "type": ["string", "null"] },
        "user_id": { "type": ["string", "null"] },
        "status": { "type": "string" },
        "progress": { "type": "integer" },
        "record_count": { "type": "integer" },
        "completed_count": { "type": "integer" },
        "failed_count": { "type": "integer" },
        "finding_count": { "type": "integer" },
        "records": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "record_id": { "type": "string" },
              "row_index": { "type": ["number", "string", "null"] },
              "prescription_no": { "type": ["string", "null"] },
              "patient_id": { "type": ["string", "null"] },
              "status": { "type": "string" },
              "findings": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "finding_id": { "type": "string" },
                    "finding_status": { "type": "string" },
                    "dimension": { "type": ["string", "null"] },
                    "rule_id": { "type": ["string", "null"] },
                    "severity": { "type": ["string", "null"] },
                    "title": { "type": ["string", "null"] },
                    "summary": { "type": ["string", "null"] },
                    "conclusion": { "type": ["string", "null"] },
                    "trigger_reason": { "type": ["string", "null"] },
                    "actual": { "type": "object" },
                    "expected": { "type": "object" },
                    "violations": { "type": "array" },
                    "recommendation": {},
                    "action_recommendation": {},
                    "evidence": { "type": "array" },
                    "error_code": { "type": ["string", "null"] },
                    "error_message": { "type": ["string", "null"] }
                  }
                }
              },
              "error_code": { "type": ["string", "null"] },
              "error_message": { "type": ["string", "null"] },
              "retryable": { "type": "boolean" }
            }
          }
        },
        "error_code": { "type": ["string", "null"] },
        "error_message": { "type": ["string", "null"] },
        "retryable": { "type": "boolean" },
        "updated_at": { "type": ["string", "null"] }
      }
    },
    "error": {},
    "created_at": { "type": "string" },
    "started_at": { "type": ["string", "null"] },
    "completed_at": { "type": ["string", "null"] }
  }
}
$json$::jsonb,
    example_json = $json$
{
  "external_skill_id": "ppi_single.v1",
  "input": {
    "job_id": "platform-ppi-single-json-v1-case-001",
    "user_id": "hospital-platform-user-001",
    "profile_codes": ["comprehensive"],
    "records": [
      {
        "record_id": "rx-record-001",
        "row_index": 1,
        "prescription_no": "53416",
        "patient": {
          "id": "c0983814",
          "name": "患者姓名",
          "gender": "女",
          "age": 27
        },
        "department": "消化内科门诊",
        "doctor_name": "医生姓名",
        "diagnosis": ["食管炎"],
        "visit_type": "门诊",
        "drugs": [
          {
            "drug_id": "drug-001",
            "drug_name": "艾司奥美拉唑肠溶胶囊",
            "spec": "20mg",
            "dose": 20,
            "dose_unit": "mg",
            "frequency": "qd",
            "freq_per_day": 1,
            "route": "口服",
            "days": 14,
            "quantity": "14",
            "raw_drug": {}
          }
        ],
        "raw_record": {}
      }
    ]
  },
  "options": {
    "mode": "production",
    "client_reference_id": "platform-ppi-single-json-v1-case-001"
  }
}
$json$::jsonb,
    updated_at = NOW()
WHERE code = 'ppi_single.v1'
  AND deleted_at IS NULL;
