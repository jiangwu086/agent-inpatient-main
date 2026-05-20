#!/usr/bin/env bash
# B7 e2e · 驾驶舱 + 外部镜像 + Prometheus
cd "$(dirname "$0")"
source ./_lib.sh

echo "════ B7 · Cockpit + External Mirror + Prom e2e ════"
login_admin
[[ -z "$ADMIN_TOKEN" ]] && { echo "FATAL"; exit 1; }

# Cockpit 3 视图（envelope: {asOf, generatedAt, data}）
for view in director hospital operations; do
  resp=$(call GET "/api/v1/cockpit/$view")
  assert_eq "cockpit/$view code=0" "0" "$(echo "$resp" | jq -r '.code')"
  assert_nonempty "cockpit/$view data" "$(echo "$resp" | jq -r '.data.data // .data')"
done

# Refresh
resp=$(call POST '/api/v1/cockpit/_refresh' '{}')
assert_eq "cockpit refresh code=0" "0" "$(echo "$resp" | jq -r '.code')"

# Monitoring snapshot 实接 Prom
resp=$(call GET '/api/v1/monitoring/snapshot')
assert_eq "monitoring snapshot code=0" "0" "$(echo "$resp" | jq -r '.code')"

# 字典
for d in units observation-codes atc; do
  resp=$(call GET "/api/v1/settings/dict/$d")
  assert_eq "dict/$d code=0" "0" "$(echo "$resp" | jq -r '.code')"
done

# SQL 验证：物化视图
MV=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM pg_matviews WHERE matviewname IN ('mv_cockpit_director','mv_cockpit_hospital','mv_cockpit_operations');" | tr -d ' \n')
assert_eq "3 个物化视图" "3" "$MV"

# 外部镜像 5 表
T=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('cdr_ward_status_daily','cdr_bed_day_stat','cdr_business_volume_daily','cdr_finance_drug_revenue','cdr_finance_drug_ratio','cdr_inventory_turnover','cdr_compliance_event','sys_security_event_mirror');" | tr -d ' \n')
assert_eq "外部镜像 8 张表" "8" "$T"

# 单位字典 seed
U=$(docker exec inpatient-postgres psql -U inpatient -d inpatient -t -A -c "SELECT count(*) FROM sys_unit_dictionary;" | tr -d ' \n')
assert_contains "单位字典 >=15" "15 16 17 18 19 20" "$U"

# 外部 connector 内部 endpoint（admin 可访问）
resp=$(call POST '/api/v1/cdr/_internal/ward-status/batch' '[]')
assert_contains "ward-status 内部 endpoint 业务码" "0 10001 10403" "$(echo "$resp" | jq -r '.code')"

e2e_summary
write_report "B7 · 驾驶舱 + 外部镜像"
exit $E2E_FAIL
