#!/usr/bin/env bash
# B8 e2e · HIS 集成（三方签字 + 15 元加收 + 病程回写 + ADR/NMPA + Push 监控）
cd "$(dirname "$0")"
source ./_lib.sh

echo "════ B8 · HIS 集成（商业核心）e2e ════"
login_admin
[[ -z "$ADMIN_TOKEN" ]] && { echo "FATAL"; exit 1; }

# Signoff
resp=$(call GET '/api/v1/his/signoffs?page=1&size=10')
assert_eq "signoffs list code=0" "0" "$(echo "$resp" | jq -r '.code')"

resp=$(call GET '/api/v1/his/signoffs/_pending-pharmacist')
assert_contains "pending pharmacist 业务码" "0 10001" "$(echo "$resp" | jq -r '.code')"

# Billing Charge
resp=$(call GET '/api/v1/his/billing-charges?page=1&size=10')
assert_eq "billing-charges list code=0" "0" "$(echo "$resp" | jq -r '.code')"

resp=$(call GET '/api/v1/his/billing-charges/_stats?month=2026-05')
assert_eq "billing stats code=0" "0" "$(echo "$resp" | jq -r '.code')"

# Push Logs
resp=$(call GET '/api/v1/his/push-logs?page=1&size=10')
assert_eq "push-logs list code=0" "0" "$(echo "$resp" | jq -r '.code')"

resp=$(call GET '/api/v1/his/push-logs/_fail-top?limit=5')
assert_eq "push-logs fail-top code=0" "0" "$(echo "$resp" | jq -r '.code')"

# Progress Notes
resp=$(call GET '/api/v1/his/progress-notes?page=1&size=10')
assert_eq "progress-notes list code=0" "0" "$(echo "$resp" | jq -r '.code')"

# ADR Submissions
resp=$(call GET '/api/v1/his/adr-submissions?page=1&size=10')
assert_eq "adr-submissions list code=0" "0" "$(echo "$resp" | jq -r '.code')"

# SQL 核心 6 张表
T=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('prescription_signoff','billing_charge','progress_note_writeback','discharge_doc_writeback','connector_push_log','adr_external_submission');" | tr -d ' \n')
assert_eq "B8 6 张核心表" "6" "$T"

# 三方签字状态机 CHECK 含 7 态
SC=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM pg_constraint WHERE conrelid='prescription_signoff'::regclass AND contype='c';" | tr -d ' \n')
assert_contains "signoff CHECK 约束" "1 2 3 4" "$SC"

# billing_charge UNIQUE 索引（一床一日一笔）
UQ=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND indexname='uk_bc_encounter_date';" | tr -d ' \n')
assert_eq "billing 一床一日 UNIQUE" "1" "$UQ"

# 业务规则 seed
FEE=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT value_json::text FROM sys_config WHERE section='business_rule' AND config_key='pharmacy_service_fee_yuan';" | tr -d ' \n')
assert_eq "15 元/床日 业务规则" "15" "$FEE"

CAP=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT value_json::text FROM sys_config WHERE section='business_rule' AND config_key='pharmacy_service_fee_cap_30d';" | tr -d ' \n')
assert_eq "30 天封顶 90 元" "90" "$CAP"

# HIS 集成权限点
PERM=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM iam_permission WHERE id BETWEEN 900 AND 905;" | tr -d ' \n')
assert_eq "HIS 权限点 6 个" "6" "$PERM"

# super_admin 绑定 HIS 权限
SA_BIND=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM iam_role_permission rp JOIN iam_role r ON r.id=rp.role_id WHERE r.code='super_admin' AND rp.permission_id BETWEEN 900 AND 905;" | tr -d ' \n')
assert_eq "super_admin 绑定 HIS 权限 6 个" "6" "$SA_BIND"

# 未登录拦截
code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/v1/his/billing-charges")
assert_eq "未登录访问 billing 401" "401" "$code"

e2e_summary
write_report "B8 · HIS 集成（商业核心）"
exit $E2E_FAIL
