#!/usr/bin/env bash
# e2e 测试通用库 —— curl + jq + 美化输出 + 结果汇总
# 每个测试脚本 source 本文件即可

set -u

BASE="${E2E_BASE:-http://localhost:18080}"

# 计数器
declare -i E2E_PASS=0
declare -i E2E_FAIL=0
declare -a E2E_RESULTS=()

# 颜色
if [[ -t 1 ]]; then
  C_GREEN='\033[32m'; C_RED='\033[31m'; C_YELLOW='\033[33m'; C_DIM='\033[2m'; C_RESET='\033[0m'
else
  C_GREEN=''; C_RED=''; C_YELLOW=''; C_DIM=''; C_RESET=''
fi

# admin token 缓存（登录一次复用）
ADMIN_TOKEN=""

login_admin() {
  if [[ -n "$ADMIN_TOKEN" ]]; then return 0; fi
  local resp
  resp=$(curl -s -X POST "$BASE/api/v1/iam/auth/login" \
    -H "Content-Type: application/json" \
    -d '{"username":"admin","password":"admin123"}')
  ADMIN_TOKEN=$(echo "$resp" | jq -r '.data.accessToken // empty')
  if [[ -z "$ADMIN_TOKEN" ]]; then
    echo "FATAL: admin login failed: $resp" >&2
    return 1
  fi
  return 0
}

# call <method> <path> [data]
# 自动注入 admin token，返回 body
call() {
  local method="$1" path="$2" data="${3:-}"
  if [[ -n "$data" ]]; then
    curl -s -X "$method" "$BASE$path" \
      -H "Content-Type: application/json" \
      -H "Authorization: Bearer $ADMIN_TOKEN" \
      -d "$data"
  else
    curl -s -X "$method" "$BASE$path" \
      -H "Authorization: Bearer $ADMIN_TOKEN"
  fi
}

# call_anon <method> <path> [data]
# 不带 token
call_anon() {
  local method="$1" path="$2" data="${3:-}"
  if [[ -n "$data" ]]; then
    curl -s -X "$method" "$BASE$path" -H "Content-Type: application/json" -d "$data"
  else
    curl -s -X "$method" "$BASE$path"
  fi
}

# assert_eq <name> <expected> <actual>
assert_eq() {
  local name="$1" exp="$2" act="$3"
  if [[ "$exp" == "$act" ]]; then
    E2E_PASS+=1
    E2E_RESULTS+=("PASS|$name|$act")
    echo -e "${C_GREEN}✓${C_RESET} $name ${C_DIM}=> $act${C_RESET}"
  else
    E2E_FAIL+=1
    E2E_RESULTS+=("FAIL|$name|expected=$exp actual=$act")
    echo -e "${C_RED}✗${C_RESET} $name  ${C_DIM}expected=$exp actual=$act${C_RESET}"
  fi
}

# assert_nonempty <name> <value>
assert_nonempty() {
  local name="$1" val="$2"
  if [[ -n "$val" && "$val" != "null" && "$val" != "[]" && "$val" != "{}" ]]; then
    E2E_PASS+=1
    E2E_RESULTS+=("PASS|$name|<non-empty>")
    echo -e "${C_GREEN}✓${C_RESET} $name"
  else
    E2E_FAIL+=1
    E2E_RESULTS+=("FAIL|$name|<empty>")
    echo -e "${C_RED}✗${C_RESET} $name  ${C_DIM}(empty)${C_RESET}"
  fi
}

# assert_contains <name> <haystack> <needle>
assert_contains() {
  local name="$1" haystack="$2" needle="$3"
  if [[ "$haystack" == *"$needle"* ]]; then
    E2E_PASS+=1
    E2E_RESULTS+=("PASS|$name|contains $needle")
    echo -e "${C_GREEN}✓${C_RESET} $name"
  else
    E2E_FAIL+=1
    E2E_RESULTS+=("FAIL|$name|missing $needle")
    echo -e "${C_RED}✗${C_RESET} $name  ${C_DIM}missing: $needle${C_RESET}"
  fi
}

# 汇总输出
e2e_summary() {
  local total=$((E2E_PASS + E2E_FAIL))
  echo ""
  echo -e "${C_DIM}────────────────${C_RESET}"
  if [[ $E2E_FAIL -eq 0 ]]; then
    echo -e "${C_GREEN}✓ $E2E_PASS/$total PASS${C_RESET}"
  else
    echo -e "${C_RED}✗ $E2E_FAIL/$total FAIL${C_RESET} (${C_GREEN}$E2E_PASS PASS${C_RESET})"
  fi
}

# 写 markdown 报告（追加到 docs/e2e-test-results.md）
# write_report <batch_label>
write_report() {
  local label="$1"
  local doc="/Users/baiyumi/chocwell/dm/agent-inpatient-main/docs/e2e-test-results.md"
  local total=$((E2E_PASS + E2E_FAIL))
  local status="PASS"
  if [[ $E2E_FAIL -gt 0 ]]; then status="FAIL"; fi
  local now
  now=$(date -u '+%Y-%m-%dT%H:%M:%SZ')

  # 文件不存在则建头
  if [[ ! -f "$doc" ]]; then
    cat > "$doc" <<EOF
# e2e 测试结果（按批次）

> 每个批次实施完后跑一遍端到端测试，结果落本档。

EOF
  fi

  {
    echo ""
    echo "## $label · $now"
    echo ""
    echo "**$status** · $E2E_PASS/$total 通过"
    echo ""
    echo "| 用例 | 结果 | 实际 |"
    echo "|---|---|---|"
    for r in "${E2E_RESULTS[@]}"; do
      local res name actual
      res=$(echo "$r" | cut -d'|' -f1)
      name=$(echo "$r" | cut -d'|' -f2)
      actual=$(echo "$r" | cut -d'|' -f3- | sed 's/|/\\|/g')
      # 截断过长的 actual
      if [[ ${#actual} -gt 80 ]]; then
        actual="${actual:0:77}..."
      fi
      local icon="✓"
      if [[ "$res" == "FAIL" ]]; then icon="✗"; fi
      echo "| $name | $icon $res | \`$actual\` |"
    done
    echo ""
  } >> "$doc"

  echo "→ 写入 $doc"
}
