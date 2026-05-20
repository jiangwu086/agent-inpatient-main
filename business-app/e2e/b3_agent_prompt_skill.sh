#!/usr/bin/env bash
# B3 e2e · 智能体 + Prompt + Skill
cd "$(dirname "$0")"
source ./_lib.sh

echo "════ B3 · 智能体 + Prompt + Skill e2e ════"
login_admin
[[ -z "$ADMIN_TOKEN" ]] && { echo "FATAL"; exit 1; }

# Agent
resp=$(call GET '/api/v1/agent/agents?page=1&size=10')
assert_eq "agents list code=0" "0" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/agent/agents/1')
assert_contains "agent detail code" "0 10004" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/agent/agents/1/versions')
assert_contains "agent versions code" "0 10004" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/agent/agents/1/triggers')
assert_contains "agent triggers code" "0 10004" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/agent/agents/1/skills')
assert_contains "agent skills code" "0 10004" "$(echo "$resp" | jq -r '.code')"

# Agent Group
resp=$(call GET '/api/v1/agent/groups?page=1&size=10')
assert_eq "agent groups list code=0" "0" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/agent/groups/1')
assert_contains "agent group detail code" "0 10004" "$(echo "$resp" | jq -r '.code')"

# Agent Execution
resp=$(call GET '/api/v1/agent/executions?page=1&size=10')
assert_eq "executions list code=0" "0" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/agent/patients/1/runs')
assert_eq "patient agent runs code=0" "0" "$(echo "$resp" | jq -r '.code')"

# Prompt Template
resp=$(call GET '/api/v1/prompt/templates?page=1&size=10')
assert_eq "prompt templates list code=0" "0" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/prompt/templates/1')
assert_contains "prompt detail code" "0 10004" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/prompt/templates/1/test-cases')
assert_contains "prompt test-cases code" "0 10004" "$(echo "$resp" | jq -r '.code')"

# Skill
resp=$(call GET '/api/v1/skill/skills?page=1&size=10')
assert_eq "skills list code=0" "0" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/skill/skills/1')
assert_contains "skill detail code" "0 10004" "$(echo "$resp" | jq -r '.code')"
resp=$(call GET '/api/v1/skill/skills/1/invocations')
assert_contains "skill invocations code" "0 10004" "$(echo "$resp" | jq -r '.code')"

# SQL 验证：新表
T=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('agent_group_edge','agent_skill_ref','agent_trigger_rule','agent_daily_stat','skill_daily_stat','agent_execution_context_log','prompt_test_case','skill_subscription');" | tr -d ' \n')
assert_eq "B3 8 张新表" "8" "$T"

# Prompt status CHECK 含 published
P=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM pg_constraint WHERE conname='ck_ptv_status';" | tr -d ' \n')
assert_eq "prompt_template_version status CHECK" "1" "$P"

# 鉴权拦截
code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/v1/agent/agents")
assert_eq "未登录访问 agents 401" "401" "$code"

e2e_summary
write_report "B3 · 智能体 + Prompt + Skill"
exit $E2E_FAIL
