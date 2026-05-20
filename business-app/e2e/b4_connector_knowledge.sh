#!/usr/bin/env bash
# B4 e2e · 数据接入 + 知识库
# 覆盖：Connector / Mapping / Dictionary / ImportTask / DataQuality / KnowledgeBase / Search
# 并验证 V23-V25 补丁 SQL 是否真落地（医嘱历史/转科/审批流/字典/审计访问 等）

cd "$(dirname "$0")"
source ./_lib.sh

echo "════ B4 · 数据接入 + 知识库 + 补丁 e2e ════"

login_admin
if [[ -z "$ADMIN_TOKEN" ]]; then echo "FATAL: admin 登录失败"; exit 1; fi

# ─── Connector ───
resp=$(call GET '/api/v1/connector/connectors?page=1&size=10')
assert_eq "connectors list code=0" "0" "$(echo "$resp" | jq -r '.code')"

resp=$(call GET '/api/v1/connector/connectors/1')
assert_contains "connector detail code" "0 10004" "$(echo "$resp" | jq -r '.code')"

resp=$(call GET '/api/v1/connector/connectors/1/events')
assert_contains "connector events code" "0 10004" "$(echo "$resp" | jq -r '.code')"

# Connector 测试连接（新建态，无 id）
resp=$(call POST '/api/v1/connector/connectors/_test' '{"sourceType":"db_pull","dbConfig":{"host":"127.0.0.1","port":5432}}')
assert_contains "connector new-state _test 业务码" "0 10001" "$(echo "$resp" | jq -r '.code')"

# ─── Mapping ───
resp=$(call GET '/api/v1/connector/mappings?page=1&size=10')
assert_eq "mappings list code=0" "0" "$(echo "$resp" | jq -r '.code')"

resp=$(call GET '/api/v1/connector/mappings/1')
assert_contains "mapping detail code" "0 10004" "$(echo "$resp" | jq -r '.code')"

resp=$(call GET '/api/v1/connector/mappings/1/versions')
assert_contains "mapping versions code" "0 10004" "$(echo "$resp" | jq -r '.code')"

# ─── Dictionary ───
resp=$(call GET '/api/v1/connector/dictionaries')
assert_eq "dictionaries list code=0" "0" "$(echo "$resp" | jq -r '.code')"

# ─── Import Task ───
resp=$(call GET '/api/v1/connector/import-tasks?page=1&size=10')
assert_eq "import-tasks list code=0" "0" "$(echo "$resp" | jq -r '.code')"

# ─── Data Quality ───
resp=$(call GET '/api/v1/connector/data-quality/summary')
assert_eq "data-quality summary code=0" "0" "$(echo "$resp" | jq -r '.code')"

resp=$(call GET '/api/v1/connector/data-quality/coverage')
assert_eq "data-quality coverage code=0" "0" "$(echo "$resp" | jq -r '.code')"

# ─── Knowledge Base ───
resp=$(call GET '/api/v1/knowledge/bases?page=1&size=10')
assert_eq "knowledge bases list code=0" "0" "$(echo "$resp" | jq -r '.code')"

resp=$(call GET '/api/v1/knowledge/bases/1')
assert_contains "kb detail code" "0 10004" "$(echo "$resp" | jq -r '.code')"

# ─── Search ───
resp=$(call POST '/api/v1/knowledge/_search' '{"query":"万古霉素","topK":3}')
assert_eq "knowledge search code=0" "0" "$(echo "$resp" | jq -r '.code')"

# ─── 鉴权拦截 ───
code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/v1/connector/connectors")
assert_eq "未登录访问 connectors 401" "401" "$code"

# ═══════════ 补丁 V23-V25 验证 ═══════════
echo ""
echo "─── 补丁 V23-V25 表 / 字典确认 ───"

# V23 P0 五张新表
PATCH_TABLES=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('cdr_medication_request_history','cdr_encounter_transfer','cdr_patient_merge','audit_data_access','cdr_lab_report','wb_antibiotic_special_approval');" 2>/dev/null | tr -d ' \n')
assert_eq "V23-V25 6 张新表" "6" "$PATCH_TABLES"

# V23 prescription_review UNIQUE 索引
UQ=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND tablename='prescription_review' AND indexname='uk_pr_med_req';" 2>/dev/null | tr -d ' \n')
assert_eq "审方 UNIQUE 索引" "1" "$UQ"

# V23 audit_data_access 分区表
PARTITIONS=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name LIKE 'audit_data_access_%';" 2>/dev/null | tr -d ' \n')
assert_eq "audit_data_access 月分区(>=2)" "2" "$PARTITIONS"

# V23 cdr_patient.merged_into_id 字段
MERGED_COL=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM information_schema.columns WHERE table_name='cdr_patient' AND column_name='merged_into_id';" 2>/dev/null | tr -d ' \n')
assert_eq "cdr_patient.merged_into_id" "1" "$MERGED_COL"

# V24 observation 字典 20 条
DICT_COUNT=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM sys_observation_code_dict;" 2>/dev/null | tr -d ' \n')
assert_eq "observation code 字典 20 条" "20" "$DICT_COUNT"

# V24 ATC 字典 18 条
ATC_COUNT=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM sys_atc_dict;" 2>/dev/null | tr -d ' \n')
assert_eq "ATC 字典 18 条" "18" "$ATC_COUNT"

# V24 J01XA (万古) 是 high_alert
HIGH_ALERT_VAN=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT is_high_alert FROM sys_atc_dict WHERE atc_code='J01XA';" 2>/dev/null | tr -d ' \n')
assert_eq "万古 J01XA is_high_alert" "t" "$HIGH_ALERT_VAN"

# V25 cdr_encounter.attending_physician_id
ATTEND_COL=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM information_schema.columns WHERE table_name='cdr_encounter' AND column_name='attending_physician_id';" 2>/dev/null | tr -d ' \n')
assert_eq "encounter.attending_physician_id" "1" "$ATTEND_COL"

# V25 cdr_patient_ext.pregnancy_status
PREG_COL=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM information_schema.columns WHERE table_name='cdr_patient_ext' AND column_name='pregnancy_status';" 2>/dev/null | tr -d ' \n')
assert_eq "patient_ext.pregnancy_status" "1" "$PREG_COL"

# V25 cdr_observation.lab_report_id + linked_medication_request_id
OBS_NEW=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM information_schema.columns WHERE table_name='cdr_observation' AND column_name IN ('lab_report_id','linked_medication_request_id');" 2>/dev/null | tr -d ' \n')
assert_eq "observation 2 新关联列" "2" "$OBS_NEW"

# V25 cdr_microbiology.resistance_mechanisms_json
RM_COL=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM information_schema.columns WHERE table_name='cdr_microbiology' AND column_name='resistance_mechanisms_json';" 2>/dev/null | tr -d ' \n')
assert_eq "microbiology.resistance_mechanisms_json" "1" "$RM_COL"

# V25 cdr_patient.name_encrypted
NAME_ENC_COL=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM information_schema.columns WHERE table_name='cdr_patient' AND column_name='name_encrypted';" 2>/dev/null | tr -d ' \n')
assert_eq "patient.name_encrypted" "1" "$NAME_ENC_COL"

# V23 抗菌药审批表状态机 CHECK (查 pg_constraint)
APPROVAL_CHECK=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM pg_constraint WHERE contype='c' AND conrelid='wb_antibiotic_special_approval'::regclass;" 2>/dev/null | tr -d ' \n')
assert_contains "抗菌药审批 status CHECK 存在" "1 2 3" "$APPROVAL_CHECK"

e2e_summary
write_report "B4 · 数据接入 + 知识库 + V23-V25 补丁"
exit $E2E_FAIL
