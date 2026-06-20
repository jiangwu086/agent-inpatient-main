#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────
# qa-full.sh — 全量自检 QA 闸门
# 任何"修复完成"前必须跑通这个；不通过不向用户交付。
# ──────────────────────────────────────────────────────────────
set -e

cd "$(dirname "$0")"

PY=./.qa-venv/bin/python

if [ ! -x "$PY" ]; then
  echo "❌ .qa-venv 不存在。先建：python3 -m venv .qa-venv && .qa-venv/bin/pip install playwright httpx && .qa-venv/bin/playwright install chromium"
  exit 1
fi

# 0. 服务在跑？
echo "── 0. 服务健康检查 ──"
curl -fs -o /dev/null http://localhost:18080/actuator/health || { echo "❌ business-app 没起"; exit 2; }
curl -fs -o /dev/null http://localhost:18800/ || { echo "❌ frontend 没起"; exit 2; }
curl -fs -o /dev/null http://localhost:18000/health || { echo "❌ ai-engine 没起"; exit 2; }
echo "✅ 三个核心服务都在"

# 0.5. 非 HIS 平台能力不能返回 mock/placeholder 假成功
echo
echo "── 0.5. 非 HIS mock 假成功扫描 (qa-no-platform-mock-success.py) ──"
$PY qa-checks/qa-no-platform-mock-success.py || {
  echo "❌ 除 mock-his 外的平台能力不能用 mock/placeholder 假装成功"
  exit 2
}

# 0.6. 前端不能用 mock/演示按钮假装平台内部能力已接通
echo
echo "── 0.6. 前端 mock 假成功入口扫描 (qa-no-frontend-fake-actions.py) ──"
$PY qa-checks/qa-no-frontend-fake-actions.py || {
  echo "❌ 前端存在平台内部 mock/演示假成功入口"
  exit 2
}

# 1. 列表/新建路由扫描（已有）
echo
echo "── 1. 路由渲染扫描 (qa-crawl.py) ──"
$PY qa-crawl.py > /tmp/qa-crawl.log 2>&1 || {
  echo "❌ qa-crawl 发现问题，看 /tmp/qa-crawl.log 或 qa-report.json"
  tail -30 /tmp/qa-crawl.log
  exit 3
}
echo "✅ 路由扫描全部干净"

# 2. 详情/编辑路由扫描（新）
echo
echo "── 2. 详情页扫描 (qa-detail-crawl.py) ──"
$PY qa-checks/qa-detail-crawl.py || {
  echo "❌ 详情页有渲染/console 问题"
  exit 4
}

# 3. 业务级数据完整性断言（新 - 真捕业务 bug）
echo
echo "── 3. 数据完整性断言 (qa-data-assertions.py) ──"
$PY qa-checks/qa-data-assertions.py || {
  echo "❌ 业务数据断言有不通过 — 这是用户能用眼睛看到的问题"
  exit 5
}

# 3.5. 基础配置对象 CRUD 验收
echo
echo "── 3.5. 基础功能 CRUD 验收 (qa-crud-core.py) ──"
$PY qa-checks/qa-crud-core.py || {
  echo "❌ 基础功能 CRUD 验收失败"
  exit 5
}

# 4. Mock HIS bootstrap：确保 mock-his connector 的 6 个补丁 endpoint 已建好（幂等）
echo
echo "── 4. Mock HIS connector bootstrap (qa-bootstrap-mappings.py) ──"
$PY qa-checks/qa-bootstrap-mappings.py || {
  echo "❌ bootstrap 失败 — CDR 没法填满，下一步覆盖率检查也会挂"
  exit 6
}

# 5. Mock HIS 到药学平台的 CDS-Hooks 代理必须可用
echo
echo "── 5. Mock HIS CDS-Hooks 代理 (qa-mockhis-cds-proxy.py) ──"
$PY qa-checks/qa-mockhis-cds-proxy.py || {
  echo "❌ mock-his 到 business-app 的 CDS-Hooks 代理不可用 — HIS 开医嘱后不会触发药师待办"
  exit 7
}

# 5.5. HIS 真实对接契约：主数据 / 事件流 / 写回回执
echo
echo "── 5.5. HIS 真实对接契约 (qa-his-contract.py) ──"
$PY qa-checks/qa-his-contract.py || {
  echo "❌ mock-his 缺少真实对接所需的基础契约表/字段"
  exit 7
}

# 5.6. HIS 写回必须真实落到接口表，不能只改平台状态
echo
echo "── 5.6. HIS 写回落表 (qa-his-writeback.py) ──"
$PY qa-checks/qa-his-writeback.py || {
  echo "❌ HIS 写回没有真实落到接口表"
  exit 7
}

# 5.7. 入站 Webhook：验签 / raw_event / CDR / replay
echo
echo "── 5.7. Webhook 入站接入 (qa-webhook-inbound.py) ──"
$PY qa-checks/qa-webhook-inbound.py || {
  echo "❌ Webhook 入站接入链路不通"
  exit 7
}

# 6. CDR 表覆盖（mock-his 每张源表都该有对应 CDR 数据）
echo
echo "── 6. CDR 表覆盖 (qa-cdr-coverage.py) ──"
$PY qa-checks/qa-cdr-coverage.py || {
  echo "❌ mock-his 有数据但 CDR 没接通 — 用户在患者详情某些 tab 会看到'暂无'"
  exit 8
}

# 7. 全站页面扫（每个路由：渲染失败 / console error / 业务空态）
echo
echo "── 7. 全站页面扫 (qa-page-completeness.py) ──"
$PY qa-checks/qa-page-completeness.py || {
  echo "❌ 有页面渲染失败或关键页面空"
  exit 9
}

# 8. 工作台待办 URL / 提醒跳转必须选中真实任务
echo
echo "── 8. 工作台待办选中回归 (qa-dashboard-task-selection.py) ──"
$PY qa-checks/qa-dashboard-task-selection.py || {
  echo "❌ 工作台点击提醒/URL 待办后右栏没有选中真实任务"
  exit 10
}

echo
echo "════════════════════════════════════════════"
echo "  ✅ ALL GREEN — 可以交付"
echo "════════════════════════════════════════════"
