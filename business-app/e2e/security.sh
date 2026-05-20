#!/usr/bin/env bash
# L19 · 安全测试
# 10 项：401 / 403 / SQLi / XSS / CSRF/CORS / Rate Limit / 密码暴破 / JWT 篡改 / 敏感信息 / 安全 header
# 实现：调用 _l19_runner.py

cd "$(dirname "$0")"

python3 ./_l19_runner.py sec
exit $?
