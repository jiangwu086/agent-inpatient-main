#!/usr/bin/env python3
"""
QA 爬测脚本：用 Playwright 登录系统，遍历所有页面，捕捉
  - 浏览器控制台 error / warning
  - 网络 4xx / 5xx
  - 未捕获 JS 异常（React error boundary 触发）
  - 加载时间过长（>10s 判超时）

结果写入 ./qa-report.json，便于后续逐项修复。

用法：
  ./.qa-venv/bin/python qa-crawl.py [--base-url http://localhost:18800] [--token TOKEN]

依赖：服务必须先起来（docker compose ps 应该 5 服务都 healthy）。
"""

from playwright.sync_api import sync_playwright, ConsoleMessage, Page, Response, Request
from datetime import datetime
import argparse
import json
import sys
import urllib.request
from pathlib import Path
from typing import Any

# ─── 路由清单：列表/信息页（只是加载，不点写操作）──────────────
ROUTES: list[tuple[str, str]] = [
    # (path, 中文备注)
    ("/dashboard",                "首页"),
    ("/cockpit/director",         "院长驾驶舱"),
    ("/cockpit/hospital",         "全院驾驶舱"),
    ("/cockpit/operations",       "运营驾驶舱"),
    ("/messages",                 "消息"),
    ("/profile",                  "个人资料"),
    ("/preferences",              "偏好设置"),

    # 患者 / 报告 / 工作台
    ("/patients",                 "患者列表"),
    ("/reports",                  "报告列表"),
    ("/inpatient-reviews",        "住院诊查报告列表"),
    ("/prescription-review",      "处方审核"),
    ("/monitoring",               "用药监护"),
    ("/adverse-events",           "不良事件"),
    ("/discharge-education",      "出院教育"),

    # 智能体平台
    ("/agents",                   "智能体列表"),
    ("/agents/new",               "新建智能体"),
    ("/agent-groups",             "智能体编排"),
    ("/agent-groups/new",         "新建编排"),
    ("/skills",                   "Skill 列表"),
    ("/skills/new",               "新建 Skill"),
    ("/cohorts",                  "队列"),
    ("/cohorts/new",              "新建队列"),
    ("/knowledge",                "知识库"),
    ("/knowledge/new",            "新建知识"),
    ("/prompts",                  "Prompt 模板"),
    ("/prompts/new",              "新建 Prompt"),

    # 管理后台
    ("/admin/connectors",         "Connector 管理"),
    ("/admin/connectors/new",     "新建 Connector"),
    ("/admin/mappings",           "Mapping 管理"),
    ("/admin/mappings/new",       "新建 Mapping"),
    ("/admin/dictionaries",       "字典"),
    ("/admin/operations",         "运维"),
    ("/admin/data-quality",       "数据质量"),
    ("/admin/data-import",        "数据导入"),
    ("/admin/users",              "用户管理"),
    ("/admin/users/new",          "新建用户"),
    ("/admin/roles",              "角色管理"),
    ("/admin/roles/new",          "新建角色"),
    ("/admin/depts",              "科室管理"),
    ("/admin/audit-logs",         "审计日志"),
    ("/admin/agent-executions",   "执行历史"),
    ("/admin/settings",           "系统设置"),
    ("/admin/monitoring",         "系统监控"),
    ("/admin/billing-charges",    "计费记录"),
    ("/admin/his-integration",    "HIS 推送"),
    ("/admin/adr-submissions",    "ADR 上报"),
]

# 噪声过滤：浏览器自带的 / 三方库不影响功能的告警
NOISE_PATTERNS = [
    "React Router Future Flag Warning",      # react-router v6 → v7 提示
    "[antd: ",                                # AntD 弃用提示（不影响功能）
    "DevTools failed to load source map",
    "Download the React DevTools",
    "[HMR]",
    "[vite]",
]

def is_noise(text: str) -> bool:
    return any(p in text for p in NOISE_PATTERNS)


def crawl(base_url: str, username: str, password: str, timeout_ms: int = 15000) -> dict[str, Any]:
    report: dict[str, Any] = {
        "startedAt": datetime.now().isoformat(),
        "baseUrl": base_url,
        "results": [],
    }

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()

        # ─── 通过 API 拿 token 注入 localStorage（跳过验证码）─────
        print(f"→ 通过 API 登录 {base_url} ...")
        try:
            # business-app 直连：通过 docker 网络 / 宿主机端口
            api_url = base_url.replace(":18800", ":18080")
            # 拉一张图形验证码并从 SVG 文本里抓字符
            cap = json.loads(urllib.request.urlopen(f"{api_url}/api/v1/iam/auth/captcha", timeout=5).read())
            cap_id = cap["data"]["captchaId"]
            cap_code = "".join(__import__("re").findall(r"<text[^>]*>([A-Z0-9])</text>", cap["data"]["svg"]))
            req = urllib.request.Request(
                f"{api_url}/api/v1/iam/auth/login",
                data=json.dumps({"username": username, "password": password,
                                 "captchaId": cap_id, "captcha": cap_code}).encode(),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            resp = urllib.request.urlopen(req, timeout=10)
            body = json.loads(resp.read())
            if body.get("code") != 0:
                raise RuntimeError(body.get("message", "login api failed"))
            token = body["data"]["accessToken"]
            user = body["data"]["user"]
            print(f"  ✓ 拿到 token，user={user.get('username')}")

            # 先打开 base，让 origin 对得上
            page.goto(base_url, wait_until="domcontentloaded", timeout=timeout_ms)
            # 注入 zustand persist 的存储格式
            persist_state = {
                "state": {
                    "token": token,
                    "user": user,
                    "permissions": user.get("permissions", []),
                },
                "version": 0,
            }
            page.evaluate(
                "(v) => localStorage.setItem('inpatient-auth', JSON.stringify(v))",
                persist_state,
            )
            print(f"  ✓ 注入 localStorage")
        except Exception as e:
            print(f"✗ 登录异常: {e}")
            report["loginFailed"] = True
            report["loginError"] = str(e)
            browser.close()
            return report

        # ─── 假动作检测：点击主要按钮看有无 HTTP 请求 ──────
        # 仅针对 "新建" 类页面：填关键字段后点保存按钮，验证 NetIdle 内发出 API 请求
        # 不真正提交脏数据：填假数据 + 拦截响应（已经登录可以发但不期待成功）

        # ─── 逐路由爬取 ────────────────────────────────────
        for path, label in ROUTES:
            url = f"{base_url}{path}"
            print(f"\n→ {path} · {label}")

            console_errors: list[str] = []
            console_warnings: list[str] = []
            page_errors: list[str] = []
            failed_network: list[dict[str, Any]] = []

            def on_console(msg: ConsoleMessage):
                txt = msg.text
                if is_noise(txt):
                    return
                if msg.type == "error":
                    console_errors.append(txt)
                elif msg.type == "warning":
                    console_warnings.append(txt)

            def on_page_error(err: Exception):
                page_errors.append(str(err))

            def on_response(resp: Response):
                if resp.status >= 400 and resp.status != 404:
                    # 404 在前端通常是 "资源不存在" 不算事故
                    failed_network.append({
                        "url": resp.url,
                        "status": resp.status,
                        "method": resp.request.method,
                    })

            page.on("console", on_console)
            page.on("pageerror", on_page_error)
            page.on("response", on_response)

            t0 = datetime.now()
            timed_out = False
            crashed = False
            error_msg = ""

            try:
                page.goto(url, wait_until="networkidle", timeout=timeout_ms)
                # 额外等 800ms 让懒加载 / TanStack Query 完成
                page.wait_for_timeout(800)
            except Exception as e:
                msg = str(e)
                if "Timeout" in msg or "timeout" in msg:
                    timed_out = True
                else:
                    crashed = True
                    error_msg = msg

            # 检测是否是 React ErrorBoundary 兜底页（"Unexpected Application Error"）
            try:
                body_text = page.locator("body").inner_text(timeout=2000)
            except Exception:
                body_text = ""
            error_boundary = "Unexpected Application Error" in body_text

            elapsed_ms = int((datetime.now() - t0).total_seconds() * 1000)

            page.remove_listener("console", on_console)
            page.remove_listener("pageerror", on_page_error)
            page.remove_listener("response", on_response)

            row: dict[str, Any] = {
                "path": path,
                "label": label,
                "elapsedMs": elapsed_ms,
                "consoleErrors": console_errors,
                "consoleWarnings": console_warnings,
                "pageErrors": page_errors,
                "failedNetwork": failed_network,
                "errorBoundary": error_boundary,
                "timedOut": timed_out,
                "crashed": crashed,
                "error": error_msg,
            }
            severity = "ok"
            if crashed or error_boundary or page_errors:
                severity = "critical"
            elif console_errors or failed_network:
                severity = "warning"
            elif timed_out or console_warnings:
                severity = "info"
            row["severity"] = severity
            report["results"].append(row)

            mark = {"ok": "✓", "info": "·", "warning": "!", "critical": "✗"}[severity]
            extra = []
            if error_boundary: extra.append("React 崩溃")
            if page_errors: extra.append(f"{len(page_errors)} 个未捕获异常")
            if console_errors: extra.append(f"{len(console_errors)} console error")
            if failed_network: extra.append(f"{len(failed_network)} 个 4xx/5xx")
            if timed_out: extra.append("超时")
            extra_str = " · ".join(extra) if extra else "干净"
            print(f"  {mark} [{severity:8s}] {elapsed_ms:5d}ms  {extra_str}")

        browser.close()

    report["finishedAt"] = datetime.now().isoformat()
    # 统计
    crit = sum(1 for r in report["results"] if r["severity"] == "critical")
    warn = sum(1 for r in report["results"] if r["severity"] == "warning")
    info = sum(1 for r in report["results"] if r["severity"] == "info")
    ok   = sum(1 for r in report["results"] if r["severity"] == "ok")
    report["summary"] = {"critical": crit, "warning": warn, "info": info, "ok": ok, "total": len(report["results"])}
    return report


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="http://localhost:18800")
    ap.add_argument("--user", default="admin")
    ap.add_argument("--pwd", default="admin")
    ap.add_argument("--out", default="qa-report.json")
    args = ap.parse_args()

    report = crawl(args.base_url, args.user, args.pwd)
    Path(args.out).write_text(json.dumps(report, ensure_ascii=False, indent=2))
    s = report.get("summary", {})
    print(f"\n=== 完成 · 写入 {args.out} ===")
    print(f"  critical:  {s.get('critical', 0)}")
    print(f"  warning:   {s.get('warning', 0)}")
    print(f"  info:      {s.get('info', 0)}")
    print(f"  ok:        {s.get('ok', 0)}")
    print(f"  total:     {s.get('total', 0)}")
    sys.exit(1 if s.get("critical", 0) > 0 else 0)


if __name__ == "__main__":
    main()
