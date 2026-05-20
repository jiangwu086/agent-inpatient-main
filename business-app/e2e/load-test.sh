#!/usr/bin/env bash
# 压测脚本：100 并发 x 60s，覆盖登录 + 患者列表 + 患者详情 + 审方列表
# 实现方式：纯 bash + curl + xargs（不引入 wrk/jmeter，避免私有化部署增加依赖）
#
# 用法：
#   ./load-test.sh                    # 默认 100 并发 / 60s / http://localhost:18080
#   CONCURRENCY=50 DURATION=30 ./load-test.sh
#   E2E_BASE=http://192.168.1.10:18080 ./load-test.sh
#
# 目标 SLO：
#   QPS > 50 / P95 < 1s / 错误率 < 1%
#
# 输出：QPS / P50 / P95 / P99 / 错误率，并对比 SLO

set -u

BASE="${E2E_BASE:-http://localhost:18080}"
CONCURRENCY="${CONCURRENCY:-100}"
DURATION="${DURATION:-60}"
USER="${LOAD_TEST_USER:-admin}"
PASS="${LOAD_TEST_PASS:-admin123}"
PATIENT_ID="${LOAD_TEST_PATIENT_ID:-1}"

OUT_DIR="$(mktemp -d)"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
OUT_REPORT_PATH="$SCRIPT_DIR/_load_test_result.json"
trap 'rm -rf "$OUT_DIR"' EXIT

# 颜色
if [[ -t 1 ]]; then
  C_GREEN='\033[32m'; C_RED='\033[31m'; C_YELLOW='\033[33m'; C_DIM='\033[2m'; C_RESET='\033[0m'
else
  C_GREEN=''; C_RED=''; C_YELLOW=''; C_DIM=''; C_RESET=''
fi

echo "==================================================================="
echo "  load-test"
echo "  BASE=$BASE  CONCURRENCY=$CONCURRENCY  DURATION=${DURATION}s"
echo "==================================================================="

# 1. 登录拿 token
echo -e "${C_DIM}[step 1] 登录管理员账号 …${C_RESET}"
LOGIN_RESP=$(curl -s -X POST "$BASE/api/v1/iam/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"$USER\",\"password\":\"$PASS\"}")
TOKEN=$(echo "$LOGIN_RESP" | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d.get("data",{}).get("accessToken",""))' 2>/dev/null)
if [[ -z "$TOKEN" ]]; then
  echo -e "${C_RED}FATAL: 登录失败: $LOGIN_RESP${C_RESET}"
  exit 1
fi
echo -e "${C_GREEN}[ok]${C_RESET} token=${TOKEN:0:24}…"

# 2. 单 worker 函数：循环执行直到收到 STOP 信号
#    把场景列表（4 个 endpoint）轮询执行
END_TS=$(( $(date +%s) + DURATION ))
export BASE TOKEN END_TS PATIENT_ID OUT_DIR OUT_REPORT_PATH

worker() {
  local idx="$1"
  local out="$OUT_DIR/w_${idx}.tsv"
  local scenarios=(
    "POST /api/v1/iam/auth/login"
    "GET /api/v1/cdr/patients?page=1&size=20"
    "GET /api/v1/cdr/patients/${PATIENT_ID}"
    "GET /api/v1/workbench/prescription-reviews?page=1&size=20"
  )
  local i=0
  # 用 curl -w 直接拿到 http_code + time_total（秒），避免每请求 fork python
  local fmt='%{http_code} %{time_total}\n'
  while [[ $(date +%s) -lt $END_TS ]]; do
    local sc="${scenarios[$(( i % ${#scenarios[@]} ))]}"
    local method="${sc%% *}"
    local path="${sc#* }"
    local result=""
    if [[ "$method" == "POST" && "$path" == *"/auth/login" ]]; then
      result=$(curl -s -o /dev/null -w "$fmt" \
        -X POST "$BASE$path" \
        -H "Content-Type: application/json" \
        -d "{\"username\":\"admin\",\"password\":\"admin123\"}" \
        --max-time 10 --connect-timeout 3)
    else
      result=$(curl -s -o /dev/null -w "$fmt" \
        -X "$method" "$BASE$path" \
        -H "Authorization: Bearer $TOKEN" \
        --max-time 10 --connect-timeout 3)
    fi
    # result 形如 "200 0.123456"
    local code="${result%% *}"
    local secs="${result##* }"
    # 写 TSV：endpoint \t http_code \t elapsed_ms
    printf "%s\t%s\t%s\n" "$method$path" "$code" "$secs" >> "$out"
    i=$(( i + 1 ))
  done
}
export -f worker

# 3. 并发执行
echo -e "${C_DIM}[step 2] 启动 $CONCURRENCY 个 worker，持续 ${DURATION}s …${C_RESET}"
seq 1 "$CONCURRENCY" | xargs -P "$CONCURRENCY" -I{} bash -c 'worker "$@"' _ {}
echo -e "${C_GREEN}[ok]${C_RESET} 压测结束，开始汇总"

# 4. 汇总：用 python 计算分位数和错误率
echo -e "${C_DIM}[step 3] 汇总结果 …${C_RESET}"
python3 - <<PYEOF
import os, glob, json

out_dir = os.environ['OUT_DIR']
duration = int("${DURATION}")
concurrency = int("${CONCURRENCY}")

times = []
errors = 0
by_endpoint = {}
for f in glob.glob(out_dir + '/w_*.tsv'):
    with open(f) as fh:
        for line in fh:
            parts = line.rstrip().split('\t')
            if len(parts) < 3: continue
            ep, code, secs = parts[0], parts[1], parts[2]
            try:
                # curl -w %{time_total} 输出秒，转毫秒
                ms = float(secs) * 1000.0
                code = int(code)
            except Exception:
                continue
            times.append(ms)
            ok = (200 <= code < 400)
            if not ok: errors += 1
            d = by_endpoint.setdefault(ep, {'ok':0,'err':0,'times':[]})
            d['ok' if ok else 'err'] += 1
            d['times'].append(ms)

n = len(times)
if n == 0:
    print('ERROR: 没有任何请求记录'); raise SystemExit(2)

times.sort()
def pct(p):
    if not times: return 0.0
    idx = max(0, min(len(times)-1, int(round(p*(len(times)-1)))))
    return times[idx]

qps = n / duration
err_rate = errors / n
p50 = pct(0.50); p95 = pct(0.95); p99 = pct(0.99)
mean = sum(times)/len(times)

GREEN = '\033[32m'; RED = '\033[31m'; YELLOW = '\033[33m'; RESET = '\033[0m'

def tick(ok): return f"{GREEN}PASS{RESET}" if ok else f"{RED}FAIL{RESET}"

print('')
print('=================================================================')
print(' 压测汇总')
print('=================================================================')
print(f'  并发: {concurrency}    时长: {duration}s    总请求: {n}    错误: {errors}')
print(f'  QPS:    {qps:8.2f}      [SLO > 50]    {tick(qps > 50)}')
print(f'  错误率: {err_rate*100:7.2f}%     [SLO < 1%]    {tick(err_rate < 0.01)}')
print(f'  平均:   {mean:7.2f} ms')
print(f'  P50:    {p50:7.2f} ms')
print(f'  P95:    {p95:7.2f} ms     [SLO < 1000]  {tick(p95 < 1000)}')
print(f'  P99:    {p99:7.2f} ms')
print('-----------------------------------------------------------------')
print(' 按 endpoint 分布:')
for ep, d in sorted(by_endpoint.items(), key=lambda x: -len(x[1]['times'])):
    t = sorted(d['times'])
    p95_e = t[int(round(0.95*(len(t)-1)))] if t else 0.0
    print(f'  {ep[:55]:55s}  n={d["ok"]+d["err"]:6d}  err={d["err"]:4d}  p95={p95_e:7.2f}ms')
print('=================================================================')

# 写一份 JSON 报告到 _load_test_result.json
report = {
  'baseUrl': '${BASE}',
  'concurrency': concurrency,
  'durationSeconds': duration,
  'totalRequests': n,
  'errors': errors,
  'qps': round(qps, 2),
  'errorRate': round(err_rate, 4),
  'p50Ms': round(p50, 2),
  'p95Ms': round(p95, 2),
  'p99Ms': round(p99, 2),
  'pass': (qps > 50) and (err_rate < 0.01) and (p95 < 1000),
}
report_path = '${OUT_REPORT_PATH}'
with open(report_path, 'w') as wf:
    json.dump(report, wf, ensure_ascii=False, indent=2)
print('结果已写入', report_path)
print('总体 SLO:', 'PASS' if report['pass'] else 'FAIL')
raise SystemExit(0 if report['pass'] else 1)
PYEOF
exit $?
