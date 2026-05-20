#!/usr/bin/env bash
# B5 e2e · Cohort + Report + 工作台扩展
cd "$(dirname "$0")"
source ./_lib.sh

echo "════ B5 · Cohort + Report e2e ════"
login_admin
[[ -z "$ADMIN_TOKEN" ]] && { echo "FATAL"; exit 1; }

# Cohort
resp=$(call GET '/api/v1/cohort/cohorts?page=1&size=10')
assert_eq "cohorts list code=0" "0" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/cohort/cohorts/1')
assert_contains "cohort detail code" "0 10004" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/cohort/cohorts/1/members')
assert_contains "cohort members code" "0 10004" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/cohort/cohorts/1/snapshots')
assert_contains "cohort snapshots code" "0 10004" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/cohort/cohorts/1/runs')
assert_contains "cohort runs code" "0 10004" "$(echo "$resp" | jq -r '.code')"

# Report
resp=$(call GET '/api/v1/report/reports?page=1&size=10')
assert_eq "reports list code=0" "0" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/report/reports/1')
assert_contains "report detail code" "0 10004" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/report/reports/1/sections')
assert_contains "report sections code" "0 10004" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/report/reports/1/audit-events')
assert_contains "report audits code" "0 10004" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/report/reports/1/references')
assert_contains "report refs code" "0 10004" "$(echo "$resp" | jq -r '.code')"

# 工作台 ExecutionBatch 完整化
resp=$(call GET '/api/v1/workbench/execution-batches/1/items')
assert_contains "exec batch items code" "0 10004" "$(echo "$resp" | jq -r '.code')"

# SQL 新表
T=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('cohort_rule_condition','cohort_snapshot','cohort_run','rpt_report','rpt_report_section','rpt_audit_event','rpt_reference','wb_execution_batch_item');" | tr -d ' \n')
assert_eq "B5 8 张新表" "8" "$T"

# cohort 新列
C=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM information_schema.columns WHERE table_name='cohort' AND column_name IN ('code','owner_user_id','visibility','type','refresh_cron','member_count','risk_distribution_json');" | tr -d ' \n')
assert_eq "cohort 7 新列" "7" "$C"

# Report status CHECK
S=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM pg_constraint WHERE conrelid='rpt_report'::regclass AND contype='c';" | tr -d ' \n')
assert_contains "rpt_report CHECK 约束" "1 2 3 4" "$S"

e2e_summary
write_report "B5 · Cohort + Report"
exit $E2E_FAIL
