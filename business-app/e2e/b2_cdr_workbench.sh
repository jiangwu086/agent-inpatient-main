#!/usr/bin/env bash
# B2 e2e · CDR 患者域 + 工作台业务任务
# 覆盖：患者分页/详情/子资源(vitals/labs/microbiology/medications/progress-notes/intake-output/surgeries/allergies/diagnoses)
#       prescription-reviews / monitoring-tasks / adr-reports / discharge-education / todo-tasks / execution-batches / dashboard

cd "$(dirname "$0")"
source ./_lib.sh

echo "════ B2 · CDR + 工作台 e2e ════"

login_admin
if [[ -z "$ADMIN_TOKEN" ]]; then echo "FATAL: admin 登录失败"; exit 1; fi

# ─── CDR Patient ───
resp=$(call GET '/api/v1/cdr/patients?page=1&size=10')
assert_eq "patients 分页 code=0" "0" "$(echo "$resp" | jq -r '.code')"
assert_nonempty "patients 分页 total" "$(echo "$resp" | jq -r '.data.total // .data | if type == "object" then .total // 0 else 0 end')"
assert_eq "patients page" "1" "$(echo "$resp" | jq -r '.data.page // 0')"

# patient detail (任意一个，可能数据库还没数据)
resp=$(call GET '/api/v1/cdr/patients/1')
patient_code=$(echo "$resp" | jq -r '.code')
assert_contains "patient detail code (0 或 404)" "0 10004" "$patient_code"

# patient 子资源端点（即使返空 list 也应 200）
for path in encounters vitals labs imaging microbiology progress-notes intake-output surgeries medications allergies diagnoses; do
  resp=$(call GET "/api/v1/cdr/patients/1/$path")
  code=$(echo "$resp" | jq -r '.code')
  assert_contains "patient/1/$path 返业务码" "0 10004" "$code"
done

# ─── CDR Encounter ───
resp=$(call GET '/api/v1/cdr/encounters/_current-by-patient/1')
assert_contains "encounters _current code" "0 10004" "$(echo "$resp" | jq -r '.code')"

# ─── Workbench Prescription Review ───
resp=$(call GET '/api/v1/workbench/prescription-reviews?page=1&size=10')
assert_eq "prescription-reviews list code=0" "0" "$(echo "$resp" | jq -r '.code')"

# 批量动作（即使无目标也应不 500）
resp=$(call POST '/api/v1/workbench/prescription-reviews/_batch-approve' '{"ids":[1],"comment":"e2e test"}')
assert_contains "_batch-approve 业务码" "0 10001 10004" "$(echo "$resp" | jq -r '.code')"

# ─── Monitoring Tasks ───
resp=$(call GET '/api/v1/workbench/monitoring-tasks?page=1&size=10')
assert_eq "monitoring-tasks list code=0" "0" "$(echo "$resp" | jq -r '.code')"

# ─── ADR Reports ───
resp=$(call GET '/api/v1/workbench/adr-reports?page=1&size=10')
assert_eq "adr-reports list code=0" "0" "$(echo "$resp" | jq -r '.code')"

# ─── Discharge Education ───
resp=$(call GET '/api/v1/workbench/discharge-education?page=1&size=10')
assert_eq "discharge-education list code=0" "0" "$(echo "$resp" | jq -r '.code')"

# ─── Todo Task 聚合 ───
resp=$(call GET '/api/v1/workbench/todo-tasks')
assert_eq "todo-tasks list code=0" "0" "$(echo "$resp" | jq -r '.code')"

# ─── Execution Batch ───
resp=$(call GET '/api/v1/workbench/execution-batches?page=1&size=10')
assert_contains "execution-batches code" "0 10004" "$(echo "$resp" | jq -r '.code')"

# ─── Dashboard Summary ───
resp=$(call GET '/api/v1/workbench/dashboard/summary')
assert_eq "dashboard summary code=0" "0" "$(echo "$resp" | jq -r '.code')"

# ─── RBAC 验证：低权限用户访问 CDR 应被拒（admin 不会被拒，单独测） ───
# 这里只验证 anon 必被拒
code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/v1/cdr/patients?page=1&size=5")
assert_eq "未登录访问 cdr/patients 401" "401" "$code"

# ─── 镜像表 source 元数据列在 SQL 层已就位（不真插入，看 cdr_patient 列名） ───
COLS=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT column_name FROM information_schema.columns WHERE table_name='cdr_patient' AND column_name IN ('source_system','source_id','synced_at','sync_version') ORDER BY column_name;" 2>/dev/null | tr '\n' ',' | sed 's/,$//')
assert_eq "cdr_patient 镜像 4 列" "source_id,source_system,sync_version,synced_at" "$COLS"

# ─── 新子表 5 张全部建好 ───
NEW_TABLES=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('cdr_progress_note','cdr_intake_output','cdr_surgery','cdr_microbiology','cdr_patient_ext');" 2>/dev/null | tr -d ' \n')
assert_eq "CDR 5 张新子表" "5" "$NEW_TABLES"

# ─── 工作台 3 张新表 ───
WB_TABLES=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('wb_todo_task','wb_execution_batch','wb_dashboard_summary_daily');" 2>/dev/null | tr -d ' \n')
assert_eq "工作台 3 张新表" "3" "$WB_TABLES"

e2e_summary
write_report "B2 · CDR + 工作台"
exit $E2E_FAIL
