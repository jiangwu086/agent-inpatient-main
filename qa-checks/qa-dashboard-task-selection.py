#!/usr/bin/env python3
"""
回归：工作台从 URL / 提醒跳转到新审方待办时，右栏必须选中真实任务。
之前大整数 ID 经前端 Number 转换后可能找不到任务，导致右侧空白。
"""
import json
import re
import sys
import urllib.request
from playwright.sync_api import sync_playwright

API, UI = "http://localhost:18080", "http://localhost:18800"


def request(path, token=None):
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    req = urllib.request.Request(f"{API}{path}", headers=headers)
    return json.loads(urllib.request.urlopen(req, timeout=10).read())


def login():
    cap = request("/api/v1/iam/auth/captcha")
    cid = cap["data"]["captchaId"]
    code = "".join(re.findall(r"<text[^>]*>([A-Z0-9])</text>", cap["data"]["svg"]))
    req = urllib.request.Request(
        f"{API}/api/v1/iam/auth/login",
        data=json.dumps({
            "username": "admin",
            "password": "admin",
            "captchaId": cid,
            "captcha": code,
        }).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    body = json.loads(urllib.request.urlopen(req, timeout=10).read())
    if body.get("code") != 0:
        raise RuntimeError(f"login failed: {body}")
    return body["data"]


def main():
    auth = login()
    token = auth["accessToken"]
    user = auth["user"]
    todo_page = request("/api/v1/workbench/todo-tasks?page=1&size=200", token)
    items = [
        item for item in todo_page.get("data", {}).get("items", [])
        if item.get("type") == "prescription_review" and item.get("status") == "pending"
    ]
    if not items:
        print("FAIL: no pending prescription_review todo to verify")
        return 1
    sorted_items = sorted(items, key=lambda x: x.get("createdAt") or "", reverse=True)
    task = sorted_items[0]
    task_id = str(task["id"])
    stale_task = sorted_items[1] if len(sorted_items) > 1 else task
    stale_task_id = str(stale_task["id"])
    failures = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        payload = json.dumps({"token": token, "user": user}, ensure_ascii=False)
        init_script = f"""
            (() => {{
              const {{ token, user }} = {payload};
              localStorage.setItem('inpatient-auth', JSON.stringify({{
                state: {{ token, user, permissions: user.permissions || [] }},
                version: 0
              }}));
              localStorage.setItem('inpatient-role', JSON.stringify({{
                state: {{ currentRoleId: 'pharmacist' }},
                version: 0
              }}));
            }})();
            """
        page.add_init_script(init_script)
        page.goto(f"{UI}/dashboard", wait_until="domcontentloaded", timeout=20000)
        page.wait_for_timeout(1800)
        if not page.get_by_text("PPI 审方待确认").first.is_visible():
            failures.append("工作台存在待审审方时未弹出 PPI 审方待确认")
        else:
            skip_all = page.get_by_role("button", name="全部稍后")
            if skip_all.count() != 1:
                failures.append("提醒弹窗没有提供“全部稍后”按钮")
            else:
                skip_all.click()
                page.wait_for_timeout(800)
                if page.get_by_text("PPI 审方待确认").first.is_visible():
                    failures.append("点击“全部稍后”后仍显示审方提醒，说明仍在逐条跳过")
        page.close()

        detail_page = browser.new_page(viewport={"width": 1440, "height": 900})
        detail_page.add_init_script(init_script)
        detail_page.goto(f"{UI}/dashboard?task={stale_task_id}", wait_until="domcontentloaded", timeout=20000)
        detail_page.wait_for_timeout(1800)
        body = detail_page.locator("body").inner_text(timeout=10000)
        current_url = detail_page.url
        reminder_visible = detail_page.get_by_text("PPI 审方待确认").first.is_visible()
        browser.close()

    if f"task={task_id}" not in current_url:
        failures.append(f"刷新旧 task 后未切到最新待办：expected task={task_id}, actual={current_url}")
    if reminder_visible:
        failures.append("URL 直达审方任务后仍弹出药师提醒，点击进入会再次触发 URL 回切")
    if "选择左侧任务查看详情" in body:
        failures.append("右栏仍是空态，没有选中 URL 指向的审方待办")
    if task.get("patientName") and task["patientName"] not in body:
        failures.append(f"右栏未显示目标患者：{task['patientName']}")
    if task.get("title") and task["title"] not in body:
        failures.append(f"右栏未显示目标医嘱：{task['title']}")
    if "PPI 服务闭环" not in body:
        failures.append("右栏未显示 PPI 服务闭环")
    if task.get("title") and "泮托拉唑" in task["title"] and "本次" not in body:
        failures.append("本次待审 PPI 医嘱未在右栏标记/置顶")

    if failures:
        print("FAIL: dashboard task selection regression")
        for f in failures:
            print(" - " + f)
        print(f"latest_task_id={task_id}, stale_task_id={stale_task_id}, latest_task={task}")
        return 1

    print(f"PASS: dashboard selects latest pending review task {task_id}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
