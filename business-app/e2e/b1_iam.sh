#!/usr/bin/env bash
# B1 e2e · 通用基础设施 + IAM 模块
# 覆盖：healthz / 登录 / 鉴权 / 当前用户 / 用户分页 / 角色 / 科室 / 权限 / 审计

cd "$(dirname "$0")"
source ./_lib.sh

echo "════ B1 · IAM + 基础设施 e2e ════"

# 1. 健康
resp=$(call_anon GET /api/healthz)
assert_eq "healthz status" "ok" "$(echo "$resp" | jq -r '.status // empty')"

# 2. 白名单未带 token 应也能访问 healthz
code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/healthz")
assert_eq "healthz 白名单 200" "200" "$code"

# 3. 未登录 GET /api/v1/iam/users 应被拦截
code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/v1/iam/users")
assert_eq "未登录拦截 401" "401" "$code"

# 4. 错误密码登录
resp=$(call_anon POST /api/v1/iam/auth/login '{"username":"admin","password":"WRONG"}')
err_code=$(echo "$resp" | jq -r '.code // 0')
assert_eq "错误密码返业务错误码 20003" "20003" "$err_code"

# 5. 正确登录
login_admin
assert_nonempty "admin 登录返 JWT" "$ADMIN_TOKEN"

# 6. 当前用户
resp=$(call GET /api/v1/iam/auth/me)
assert_eq "当前用户 username" "admin" "$(echo "$resp" | jq -r '.data.username')"
assert_contains "权限包含 super_admin" "$(echo "$resp" | jq -c '.data.roleIds')" "super_admin"

# 7. 用户分页
resp=$(call GET '/api/v1/iam/users?page=1&size=5')
total=$(echo "$resp" | jq -r '.data.total // 0')
assert_nonempty "用户分页 total" "$total"
assert_eq "用户分页 page" "1" "$(echo "$resp" | jq -r '.data.page // 0')"

# 8. 用户详情
resp=$(call GET /api/v1/iam/users/1)
assert_eq "用户详情 id=1" "1" "$(echo "$resp" | jq -r '.data.id // 0')"
assert_eq "用户详情 username" "admin" "$(echo "$resp" | jq -r '.data.username')"
assert_contains "用户详情含 super_admin" "$(echo "$resp" | jq -c '.data.roleIds')" "super_admin"

# 9. 角色列表
resp=$(call GET /api/v1/iam/roles)
assert_nonempty "角色列表非空" "$(echo "$resp" | jq -c '.data // .data.items // [] | if type == "array" then . else .items end')"

# 10. 权限列表
resp=$(call GET /api/v1/iam/permissions)
perm_total=$(echo "$resp" | jq -r '(.data | if type == "array" then length else .total // 0 end)')
assert_nonempty "权限列表" "$perm_total"

# 11. 科室树
resp=$(call GET /api/v1/iam/depts/tree)
assert_nonempty "科室树" "$(echo "$resp" | jq -c '.data // []')"

# 12. 个人设置
resp=$(call GET /api/v1/iam/profile)
assert_eq "Profile 当前 user id=1" "1" "$(echo "$resp" | jq -r '.data.id // .data.userId // 0')"

# 13. 审计日志列表（应有近期登录的 audit）
resp=$(call GET '/api/v1/iam/audit-logs?page=1&size=10')
assert_nonempty "审计日志 list" "$(echo "$resp" | jq -r '.data.total // 0')"

# 14. 登出
resp=$(call POST /api/v1/iam/auth/logout)
assert_eq "登出 code=0" "0" "$(echo "$resp" | jq -r '.code // -1')"

# 15. 登出后旧 token 应失效
resp=$(curl -s -X GET "$BASE/api/v1/iam/auth/me" -H "Authorization: Bearer $ADMIN_TOKEN")
assert_eq "旧 token 失效" "10002" "$(echo "$resp" | jq -r '.code // 0')"

e2e_summary
write_report "B1 · IAM + 通用基础设施"
exit $E2E_FAIL
