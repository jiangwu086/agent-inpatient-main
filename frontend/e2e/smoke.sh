#!/usr/bin/env sh
# L17 浏览器 E2E 烟囱测试 - 不依赖 Playwright
# 验证 nginx SPA fallback + 静态资源 + nginx 反代 /api → business-app
# 用法：
#   宿主机：sh frontend/e2e/smoke.sh                       # 默认 http://localhost:18800
#   容器内：docker exec inpatient-frontend sh /e2e/smoke.sh # base = http://127.0.0.1
#   自定义：BASE=http://localhost:18800 sh frontend/e2e/smoke.sh
set -u

BASE="${BASE:-http://localhost:18800}"
USERNAME="${USERNAME:-admin}"
PASSWORD="${PASSWORD:-admin123}"

PASS=0
FAIL=0
FAILED_NAMES=""

assert() {
  # $1=name $2=expected $3=actual
  if [ "$2" = "$3" ]; then
    PASS=$((PASS+1))
    printf "  PASS  %-44s expect=%-8s got=%s\n" "$1" "$2" "$3"
  else
    FAIL=$((FAIL+1))
    FAILED_NAMES="$FAILED_NAMES\n  - $1 (expect=$2 got=$3)"
    printf "  FAIL  %-44s expect=%-8s got=%s\n" "$1" "$2" "$3"
  fi
}

contains() {
  # $1=name $2=needle $3=haystack
  if echo "$3" | grep -q "$2"; then
    PASS=$((PASS+1))
    printf "  PASS  %-44s contains %s\n" "$1" "$2"
  else
    FAIL=$((FAIL+1))
    FAILED_NAMES="$FAILED_NAMES\n  - $1 (no '$2')"
    printf "  FAIL  %-44s no '%s' in response\n" "$1" "$2"
  fi
}

gt() {
  # $1=name $2=min $3=actual (number)
  if [ "$3" -gt "$2" ] 2>/dev/null; then
    PASS=$((PASS+1))
    printf "  PASS  %-44s %s > %s\n" "$1" "$3" "$2"
  else
    FAIL=$((FAIL+1))
    FAILED_NAMES="$FAILED_NAMES\n  - $1 (got=$3 not > $2)"
    printf "  FAIL  %-44s %s !> %s\n" "$1" "$3" "$2"
  fi
}

echo "=========================================="
echo " L17 Frontend smoke (BASE=$BASE)"
echo "=========================================="

echo "[1/3] SPA HTML / 静态资源"
HOME_HTML=$(curl -s "$BASE/")
HOME_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/")
LOGIN_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/login")
DASH_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/dashboard")
HEALTHZ=$(curl -s "$BASE/healthz")
assert "T01 home http 200"             200    "$HOME_CODE"
contains "T02 home has <div id=root>" "<div id=\"root\">" "$HOME_HTML"
assert "T03 SPA fallback /login 200"    200    "$LOGIN_CODE"
assert "T04 SPA fallback /dashboard 200" 200   "$DASH_CODE"
assert "T05 nginx /healthz"             "ok"   "$HEALTHZ"

JS_PATH=$(echo "$HOME_HTML" | grep -oE "/assets/index-[A-Za-z0-9_-]+\.js" | head -1)
CSS_PATH=$(echo "$HOME_HTML" | grep -oE "/assets/index-[A-Za-z0-9_-]+\.css" | head -1)
JS_SIZE=$(curl -s -o /dev/null -w "%{size_download}" "$BASE$JS_PATH")
JS_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$BASE$JS_PATH")
CSS_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$BASE$CSS_PATH")
assert "T06 main JS 200"                200    "$JS_CODE"
gt     "T07 main JS size > 1MB"         1000000 "$JS_SIZE"
assert "T08 main CSS 200"               200    "$CSS_CODE"

echo
echo "[2/3] nginx /api 反代 + 鉴权"
LOGIN_BODY=$(curl -s -X POST -H "Content-Type: application/json" \
  -d "{\"username\":\"$USERNAME\",\"password\":\"$PASSWORD\"}" \
  "$BASE/api/v1/iam/auth/login")
TOKEN=$(echo "$LOGIN_BODY" | sed -n "s/.*\"accessToken\":\"\\([^\"]*\\)\".*/\\1/p")
LOGIN_CODE_BIZ=$(echo "$LOGIN_BODY" | sed -n "s/.*\"code\":\\([0-9-]*\\).*/\\1/p" | head -1)
assert "T09 login biz code=0"           "0"    "$LOGIN_CODE_BIZ"
gt     "T10 token len > 100"            100    "${#TOKEN}"
contains "T11 login permissions"        "super_admin" "$LOGIN_BODY"

BAD=$(curl -s -X POST -H "Content-Type: application/json" \
  -d "{\"username\":\"$USERNAME\",\"password\":\"wrong\"}" "$BASE/api/v1/iam/auth/login")
BAD_CODE=$(echo "$BAD" | sed -n "s/.*\"code\":\\([0-9-]*\\).*/\\1/p" | head -1)
assert "T12 bad-password biz=20003"     "20003" "$BAD_CODE"

NOAUTH=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/v1/cdr/patients")
assert "T13 unauthenticated http 401"   "401"  "$NOAUTH"

echo
echo "[3/3] 业务端点 biz code=0"
check() {
  body=$(curl -s -H "Authorization: Bearer $TOKEN" "$BASE$2")
  c=$(echo "$body" | sed -n "s/.*\"code\":\\([0-9-]*\\).*/\\1/p" | head -1)
  assert "$1" "0" "$c"
}
check "T14 GET /cdr/patients (患者列表)"             "/api/v1/cdr/patients?page=1&size=5"
check "T15 GET /workbench/dashboard (Dashboard)"     "/api/v1/workbench/dashboard/summary"
check "T16 GET /workbench/prescription-reviews (审方)" "/api/v1/workbench/prescription-reviews?page=1&size=5"
check "T17 GET /agent/agents (智能体)"               "/api/v1/agent/agents?page=1&size=5"
check "T18 GET /knowledge/bases (知识库)"            "/api/v1/knowledge/bases?page=1&size=5"
check "T19 GET /cockpit/director (驾驶舱)"           "/api/v1/cockpit/director"
check "T20 GET /cockpit/hospital (院级)"             "/api/v1/cockpit/hospital"
check "T21 GET /connector/connectors (HIS 接入)"     "/api/v1/connector/connectors?page=1&size=5"
check "T22 GET /settings/llm (管理后台)"             "/api/v1/settings/llm"
check "T23 GET /his/billing-charges (HIS 计费)"      "/api/v1/his/billing-charges?page=1&size=5"
check "T24 GET /his/signoffs (HIS 签字)"             "/api/v1/his/signoffs?page=1&size=5"
check "T25 GET /monitoring/snapshot (监控)"          "/api/v1/monitoring/snapshot"

echo
echo "=========================================="
TOTAL=$((PASS+FAIL))
echo " 结果: $PASS/$TOTAL PASS, $FAIL FAIL"
if [ "$FAIL" -gt 0 ]; then
  printf "失败用例:%b\n" "$FAILED_NAMES"
  exit 1
fi
echo " ALL PASS"
exit 0
