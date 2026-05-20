#!/usr/bin/env bash
# L19 · 性能测试
# 20 个核心 endpoint x 5 次 curl -w time_total 取平均，> 1s 标记慢。
# 关键场景：patient detail 360 < 3s / 列表 < 1s / 驾驶舱 < 2s
# 实现：调用 _l19_runner.py（Python 内置 urllib 计时，避免 curl -w 的 shell 兼容问题）

cd "$(dirname "$0")"

python3 ./_l19_runner.py perf
exit $?
