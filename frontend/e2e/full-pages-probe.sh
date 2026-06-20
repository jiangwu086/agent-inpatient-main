#!/usr/bin/env bash
# 全页面 HTTP 探测（无浏览器回退）
# - 验证每条路由 SPA 200
# - 模拟每个页面初始 GET：列表 + 详情（id=1001 / 或动态取真实 id）
# - 输出 errors.json + 文本汇总
set -u

BASE="${BASE:-http://localhost:18800}"
USERNAME="${USERNAME:-admin}"
PASSWORD="${PASSWORD:-admin123}"
OUT="${OUT:-frontend/e2e/full-pages-errors.json}"

login_body=$(curl -s -X POST -H "Content-Type: application/json" \
  -d "{\"username\":\"$USERNAME\",\"password\":\"$PASSWORD\"}" \
  "$BASE/api/v1/iam/auth/login")
TOKEN=$(echo "$login_body" | sed -n "s/.*\"accessToken\":\"\\([^\"]*\\)\".*/\\1/p")
if [ -z "$TOKEN" ]; then
  echo "LOGIN FAIL" >&2
  echo "$login_body" >&2
  exit 1
fi

echo "[1/3] SPA route 200 check"

ROUTES=(
  /dashboard
  /patients /patients/1001
  /runs/new
  /reports /reports/1001
  /agents /agents/new /agents/1001 /agents/1001/edit /agents/1001/executions
  /agent-groups /agent-groups/new /agent-groups/1001 /agent-groups/1001/edit
  /prompts /prompts/new /prompts/1001 /prompts/1001/edit
  /skills /skills/new /skills/1001 /skills/1001/edit
  /cohorts /cohorts/new /cohorts/1001 /cohorts/1001/edit
  /knowledge /knowledge/new /knowledge/1001 /knowledge/1001/edit
  /messages /profile /preferences
  /cockpit/director /cockpit/hospital /cockpit/operations
  /prescription-review /prescription-review/1001
  /monitoring /adverse-events /discharge-education
  /admin/connectors /admin/connectors/new /admin/connectors/1001 /admin/connectors/1001/edit
  /admin/mappings /admin/mappings/new /admin/mappings/1001 /admin/mappings/1001/edit
  /admin/dictionaries
  /admin/data-quality
  /admin/data-import
  /admin/users /admin/users/new /admin/users/1001 /admin/users/1001/edit
  /admin/roles /admin/roles/new /admin/roles/super_admin /admin/roles/super_admin/edit
  /admin/depts
  /admin/audit-logs
  /admin/agent-executions /admin/agent-executions/1001
  /admin/settings
  /admin/monitoring
  /admin/billing-charges /admin/billing-charges/1001
  /admin/his-integration /admin/his-integration/1001
  /admin/adr-submissions /admin/adr-submissions/1001
)

ROUTE_FAIL=0
ROUTE_OK=0
> /tmp/e2e_route_errs.txt
for r in "${ROUTES[@]}"; do
  code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE$r")
  if [ "$code" != "200" ]; then
    ROUTE_FAIL=$((ROUTE_FAIL+1))
    echo "  ROUTE $r => $code"
    printf '{"route":"%s","type":"spa","status":%s}\n' "$r" "$code" >> /tmp/e2e_route_errs.txt
  else
    ROUTE_OK=$((ROUTE_OK+1))
  fi
done
echo "  routes: $ROUTE_OK OK / $ROUTE_FAIL FAIL of ${#ROUTES[@]}"

echo "[2/3] API endpoints for each page"

# 探测函数：发起认证 GET，返回 status biz_code preview
> /tmp/e2e_api_errs.txt
probe() {
  local route="$1"; local api="$2"
  local body
  body=$(curl -s -w "\n@@%{http_code}" -H "Authorization: Bearer $TOKEN" "$BASE$api")
  local status
  status=$(printf "%s" "$body" | grep -oE "@@[0-9]+$" | tr -d "@")
  local payload
  payload=$(printf "%s" "$body" | sed -e 's/@@[0-9]*$//')
  local biz
  biz=$(printf "%s" "$payload" | sed -n "s/.*\"code\":\\([0-9-]*\\).*/\\1/p" | head -1)
  if [ "$status" != "200" ] || [ "$biz" != "0" ]; then
    printf "  API FAIL %-30s %-60s status=%s biz=%s\n" "$route" "$api" "$status" "$biz"
    local msg
    msg=$(printf "%s" "$payload" | sed -n "s/.*\"message\":\"\\([^\"]*\\)\".*/\\1/p" | head -1)
    printf '{"route":"%s","type":"http","status":%s,"biz":"%s","url":"%s","msg":"%s"}\n' \
      "$route" "${status:-0}" "${biz:-NA}" "$api" "${msg:-}" >> /tmp/e2e_api_errs.txt
  fi
}

# 取真实 id 用于探测详情
get_first_id() {
  local api="$1"
  curl -s -H "Authorization: Bearer $TOKEN" "$BASE$api" \
    | sed -n "s/.*\"id\":\\(\"[a-zA-Z0-9_-]*\"\\|[0-9]*\\).*/\\1/p" \
    | head -1 | tr -d '"'
}

# 列出每个页面对应的初始 GET
probe /dashboard        "/api/v1/workbench/dashboard/summary"
probe /dashboard        "/api/v1/workbench/todo-tasks?page=1&size=10"
probe /dashboard        "/api/v1/message/inbox/unread-count"

probe /patients         "/api/v1/cdr/patients?page=1&size=20"
PATIENT_ID=$(get_first_id "/api/v1/cdr/patients?page=1&size=5")
if [ -n "$PATIENT_ID" ]; then
  probe /patients/$PATIENT_ID "/api/v1/cdr/patients/$PATIENT_ID"
  probe /patients/$PATIENT_ID "/api/v1/cdr/patients/$PATIENT_ID/encounters"
  probe /patients/$PATIENT_ID "/api/v1/cdr/patients/$PATIENT_ID/diagnoses"
  probe /patients/$PATIENT_ID "/api/v1/cdr/patients/$PATIENT_ID/medications"
  probe /patients/$PATIENT_ID "/api/v1/cdr/patients/$PATIENT_ID/labs"
  probe /patients/$PATIENT_ID "/api/v1/cdr/patients/$PATIENT_ID/microbiology"
  probe /patients/$PATIENT_ID "/api/v1/cdr/patients/$PATIENT_ID/allergies"
  probe /patients/$PATIENT_ID "/api/v1/cdr/patients/$PATIENT_ID/observations"
  probe /patients/$PATIENT_ID "/api/v1/cdr/patients/$PATIENT_ID/imaging"
  probe /patients/$PATIENT_ID "/api/v1/cdr/patients/$PATIENT_ID/intake-output"
  probe /patients/$PATIENT_ID "/api/v1/cdr/patients/$PATIENT_ID/progress-notes"
  probe /patients/$PATIENT_ID "/api/v1/cdr/patients/$PATIENT_ID/surgeries"
fi

probe /reports          "/api/v1/report/reports?page=1&size=20"
REPORT_ID=$(get_first_id "/api/v1/report/reports?page=1&size=5")
[ -n "$REPORT_ID" ] && probe /reports/$REPORT_ID "/api/v1/report/reports/$REPORT_ID"

probe /agents           "/api/v1/agent/agents?page=1&size=20"
AGENT_ID=$(get_first_id "/api/v1/agent/agents?page=1&size=5")
if [ -n "$AGENT_ID" ]; then
  probe /agents/$AGENT_ID "/api/v1/agent/agents/$AGENT_ID"
  probe /agents/$AGENT_ID/executions "/api/v1/agent/executions?agentId=$AGENT_ID&page=1&size=20"
fi

probe /agent-groups     "/api/v1/agent/groups?page=1&size=20"
GROUP_ID=$(get_first_id "/api/v1/agent/groups?page=1&size=5")
[ -n "$GROUP_ID" ] && probe /agent-groups/$GROUP_ID "/api/v1/agent/groups/$GROUP_ID"

probe /prompts          "/api/v1/prompt/templates?page=1&size=20"
PROMPT_ID=$(get_first_id "/api/v1/prompt/templates?page=1&size=5")
[ -n "$PROMPT_ID" ] && probe /prompts/$PROMPT_ID "/api/v1/prompt/templates/$PROMPT_ID"

probe /skills           "/api/v1/skill/skills?page=1&size=20"
SKILL_ID=$(get_first_id "/api/v1/skill/skills?page=1&size=5")
[ -n "$SKILL_ID" ] && probe /skills/$SKILL_ID "/api/v1/skill/skills/$SKILL_ID"

probe /cohorts          "/api/v1/cohort/cohorts?page=1&size=20"
COHORT_ID=$(get_first_id "/api/v1/cohort/cohorts?page=1&size=5")
if [ -n "$COHORT_ID" ]; then
  probe /cohorts/$COHORT_ID "/api/v1/cohort/cohorts/$COHORT_ID"
  probe /cohorts/$COHORT_ID "/api/v1/cohort/cohorts/$COHORT_ID/members?page=1&size=20"
fi

probe /knowledge        "/api/v1/knowledge/bases?page=1&size=20"
KB_ID=$(get_first_id "/api/v1/knowledge/bases?page=1&size=5")
[ -n "$KB_ID" ] && probe /knowledge/$KB_ID "/api/v1/knowledge/bases/$KB_ID"
[ -n "$KB_ID" ] && probe /knowledge/$KB_ID "/api/v1/knowledge/bases/$KB_ID/documents?page=1&size=20"

probe /messages         "/api/v1/message/messages?page=1&size=20"
probe /profile          "/api/v1/iam/profile"
probe /profile          "/api/v1/iam/profile/bindings"
probe /profile          "/api/v1/iam/profile/sessions"
probe /profile          "/api/v1/iam/profile/tokens"
probe /preferences      "/api/v1/iam/profile/preferences"

probe /cockpit/director   "/api/v1/cockpit/director"
probe /cockpit/hospital   "/api/v1/cockpit/hospital"
probe /cockpit/operations "/api/v1/cockpit/operations"

probe /prescription-review "/api/v1/workbench/prescription-reviews?page=1&size=20"
RX_ID=$(get_first_id "/api/v1/workbench/prescription-reviews?page=1&size=5")
[ -n "$RX_ID" ] && probe /prescription-review/$RX_ID "/api/v1/workbench/prescription-reviews/$RX_ID"

probe /monitoring         "/api/v1/workbench/monitoring-tasks?page=1&size=20"
probe /adverse-events     "/api/v1/workbench/adr-reports?page=1&size=20"
probe /discharge-education "/api/v1/workbench/discharge-education?page=1&size=20"

probe /admin/connectors   "/api/v1/connector/connectors?page=1&size=20"
CONN_ID=$(get_first_id "/api/v1/connector/connectors?page=1&size=5")
[ -n "$CONN_ID" ] && probe /admin/connectors/$CONN_ID "/api/v1/connector/connectors/$CONN_ID"

probe /admin/mappings     "/api/v1/connector/mappings?page=1&size=20"
MAP_ID=$(get_first_id "/api/v1/connector/mappings?page=1&size=5")
[ -n "$MAP_ID" ] && probe /admin/mappings/$MAP_ID "/api/v1/connector/mappings/$MAP_ID"

probe /admin/dictionaries "/api/v1/connector/dictionaries?page=1&size=20"
probe /admin/data-quality "/api/v1/connector/data-quality/snapshot"
probe /admin/data-import  "/api/v1/connector/import-tasks?page=1&size=20"

probe /admin/users        "/api/v1/iam/users?page=1&size=20"
USER_ID=$(get_first_id "/api/v1/iam/users?page=1&size=5")
[ -n "$USER_ID" ] && probe /admin/users/$USER_ID "/api/v1/iam/users/$USER_ID"

probe /admin/roles        "/api/v1/iam/roles?page=1&size=20"
probe /admin/roles/super_admin "/api/v1/iam/roles/super_admin"

probe /admin/depts        "/api/v1/iam/depts"

probe /admin/audit-logs   "/api/v1/iam/audit-logs?page=1&size=20"

probe /admin/agent-executions "/api/v1/agent/executions?page=1&size=20"
EXEC_ID=$(get_first_id "/api/v1/agent/executions?page=1&size=5")
[ -n "$EXEC_ID" ] && probe /admin/agent-executions/$EXEC_ID "/api/v1/agent/executions/$EXEC_ID"

probe /admin/settings     "/api/v1/settings/llm"
probe /admin/monitoring   "/api/v1/monitoring/snapshot"
probe /admin/monitoring   "/api/v1/monitoring/snapshot/cluster"
probe /admin/monitoring   "/api/v1/monitoring/connector-rates"

probe /admin/billing-charges "/api/v1/his/billing-charges?page=1&size=20"
probe /admin/billing-charges "/api/v1/his/billing-charges/_stats"
BC_ID=$(get_first_id "/api/v1/his/billing-charges?page=1&size=5")
[ -n "$BC_ID" ] && probe /admin/billing-charges/$BC_ID "/api/v1/his/billing-charges/$BC_ID"

probe /admin/his-integration "/api/v1/his/push-logs?page=1&size=20"
probe /admin/his-integration "/api/v1/his/push-logs/_fail-top"
PL_ID=$(get_first_id "/api/v1/his/push-logs?page=1&size=5")
[ -n "$PL_ID" ] && probe /admin/his-integration/$PL_ID "/api/v1/his/push-logs/$PL_ID"

probe /admin/adr-submissions "/api/v1/his/adr-submissions?page=1&size=20"
ADR_ID=$(get_first_id "/api/v1/his/adr-submissions?page=1&size=5")
[ -n "$ADR_ID" ] && probe /admin/adr-submissions/$ADR_ID "/api/v1/his/adr-submissions/$ADR_ID"

echo "[3/3] write report"
{
  echo "["
  cat /tmp/e2e_route_errs.txt /tmp/e2e_api_errs.txt 2>/dev/null | sed 's/$/,/' | sed '$s/,$//'
  echo "]"
} > "$OUT"

API_FAIL=$(wc -l < /tmp/e2e_api_errs.txt | tr -d ' ')
echo
echo "================================================="
echo "  Routes:  $ROUTE_OK / ${#ROUTES[@]} OK    (fail=$ROUTE_FAIL)"
echo "  API:     $API_FAIL endpoint failures"
echo "  Report:  $OUT"
echo "================================================="
