#!/usr/bin/env bash
# 一键全量质量检查
# 用法：./qa.sh
#
# 跑三轮检查：
#   1. 静态扫描   — 找代码里"声称成功但没调 API"的假按钮
#   2. 加载爬测   — 用无头浏览器打开 45 个页面，捕捉报错
#   3. 点击测试   — 真点每个按钮，验是否发了 HTTP 请求
#
# 前提：服务在跑（http://localhost:18800 能登录）

set -e

cd "$(dirname "$0")"

PY=".qa-venv/bin/python"
if [ ! -x "$PY" ]; then
  echo "✗ Playwright 环境不存在。请先跑："
  echo "    python3 -m venv .qa-venv"
  echo "    .qa-venv/bin/pip install playwright"
  echo "    .qa-venv/bin/python -m playwright install chromium"
  exit 1
fi

echo "======================================================"
echo " 1/3  静态扫描 · 假动作"
echo "======================================================"
$PY qa-fake-action-scan.py 2>&1 | tail -30

echo
echo "======================================================"
echo " 2/3  页面加载爬测"
echo "======================================================"
$PY qa-crawl.py 2>&1 | tail -10

echo
echo "======================================================"
echo " 3/4  动态点击测试"
echo "======================================================"
$PY qa-deep-click.py 2>&1 | grep -E "fake-action|=== 写入" | tail -30

echo
echo "======================================================"
echo " 4/5  端到端功能测试（200+ 用例）"
echo "======================================================"
.qa-venv/bin/pytest qa-e2e/ --tb=line -q 2>&1 | tail -25

echo
echo "======================================================"
echo " 5/5  用户流程模拟（15 步）"
echo "======================================================"
$PY qa-user-flow.py 2>&1 | tail -20

echo
echo "======================================================"
echo " 完成。详细结果："
echo "   qa-report.json          页面加载错误"
echo "   deep-click-report.json  按钮点击错误"
echo "   qa-e2e/                 E2E 测试代码"
echo "   qa-user-flow.py         用户流程模拟"
echo "======================================================"
