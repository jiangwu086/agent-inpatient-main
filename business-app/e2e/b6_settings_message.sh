#!/usr/bin/env bash
# B6 e2e · Settings + Alert + Message + Monitoring
cd "$(dirname "$0")"
source ./_lib.sh

echo "════ B6 · Settings + Message + Monitoring e2e ════"
login_admin
[[ -z "$ADMIN_TOKEN" ]] && { echo "FATAL"; exit 1; }

# Settings (8 sections)
for section in llm smtp sms password security system; do
  resp=$(call GET "/api/v1/settings/$section")
  assert_eq "settings/$section code=0" "0" "$(echo "$resp" | jq -r '.code')"
done

# LLM endpoints (V32 seed 3 条)
resp=$(call GET '/api/v1/settings/llm/endpoints')
assert_eq "llm endpoints code=0" "0" "$(echo "$resp" | jq -r '.code')"
LLM_TOTAL=$(echo "$resp" | jq -r '.data | if type == "array" then length else .total // 0 end')
assert_contains "llm endpoints >= 3" "3 4 5 6 7 8 9 10" "$LLM_TOTAL"

# SMS templates
resp=$(call GET '/api/v1/settings/sms/templates')
assert_eq "sms templates code=0" "0" "$(echo "$resp" | jq -r '.code')"

# SSO providers
resp=$(call GET '/api/v1/settings/sso/providers')
assert_eq "sso providers code=0" "0" "$(echo "$resp" | jq -r '.code')"

# Backup history
resp=$(call GET '/api/v1/settings/backup/history')
assert_eq "backup history code=0" "0" "$(echo "$resp" | jq -r '.code')"

# Alerts
resp=$(call GET '/api/v1/settings/alerts?page=1&size=10')
assert_eq "alerts list code=0" "0" "$(echo "$resp" | jq -r '.code')"

# Cluster
resp=$(call GET '/api/v1/settings/system/cluster')
assert_eq "cluster code=0" "0" "$(echo "$resp" | jq -r '.code')"

# Message
resp=$(call GET '/api/v1/message/messages?page=1&size=10')
assert_eq "messages list code=0" "0" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/message/inbox/unread-count')
assert_eq "inbox unread count code=0" "0" "$(echo "$resp" | jq -r '.code')"

# Monitoring
resp=$(call GET '/api/v1/monitoring/snapshot')
assert_eq "monitoring snapshot code=0" "0" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/monitoring/connector-rates')
assert_eq "monitoring connector-rates code=0" "0" "$(echo "$resp" | jq -r '.code')"

# SQL 验证
T=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('sys_config','sys_llm_endpoint','sys_sso_provider','sys_sms_template','sys_backup_history','sys_cluster_node','sys_license','sys_alert','msg_message','msg_message_resource');" | tr -d ' \n')
assert_eq "B6 10 张新表" "10" "$T"

# seed sys_config 17 条
CFG=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM sys_config;" | tr -d ' \n')
[[ $CFG -ge 12 ]] && assert_eq "sys_config seed >=12" "$CFG" "$CFG" || assert_eq "sys_config seed >=12" "12+" "$CFG"

# business_rule 关键值
FEE=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT value_json::text FROM sys_config WHERE section='business_rule' AND config_key='pharmacy_service_fee_yuan';" | tr -d ' \n')
assert_eq "15 元/床日 seed" "15" "$FEE"

# LLM 默认 qwen-72b
LLM=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT code FROM sys_llm_endpoint WHERE is_default=true AND is_embedding=false LIMIT 1;" | tr -d ' \n')
assert_eq "默认 LLM qwen-72b" "qwen-72b" "$LLM"

e2e_summary
write_report "B6 · Settings + Message + Monitoring"
exit $E2E_FAIL
