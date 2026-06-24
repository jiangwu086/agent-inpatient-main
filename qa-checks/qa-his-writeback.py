#!/usr/bin/env python3
import json
import re
import subprocess
import sys
import urllib.error
import urllib.request
from typing import Any

API = "http://localhost:18080"


def http(method: str, path: str, token: str = "", body: Any = None, expect_ok: bool = True) -> Any:
    data = None if body is None else json.dumps(body).encode("utf-8")
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(f"{API}{path}", data=data, headers=headers, method=method)
    try:
        raw = urllib.request.urlopen(req, timeout=20).read().decode("utf-8")
        payload = json.loads(raw) if raw else {"code": 0, "data": None}
    except urllib.error.HTTPError as exc:
        try:
            payload = json.loads(exc.read().decode("utf-8"))
        except Exception:
            payload = {"code": exc.code, "message": f"HTTP {exc.code}"}
    if expect_ok and payload.get("code") != 0:
        raise AssertionError(f"{method} {path} failed: code={payload.get('code')} message={payload.get('message')}")
    if not expect_ok and payload.get("code") == 0:
        raise AssertionError(f"{method} {path} expected failure, got ok")
    return payload.get("data") if expect_ok else payload


def login() -> str:
    cap = http("GET", "/api/v1/iam/auth/captcha")
    code = "".join(re.findall(r"<text[^>]*>([A-Z0-9])</text>", cap["svg"]))
    data = {
        "username": "admin",
        "password": "admin",
        "captchaId": cap["captchaId"],
        "captcha": code,
    }
    return http("POST", "/api/v1/iam/auth/login", body=data)["accessToken"]


def psql_scalar(sql: str) -> str:
    proc = subprocess.run(
        [
            "docker", "exec", "-i", "inpatient-mock-his",
            "psql", "-U", "mockhis", "-d", "mock_his", "-tA", "-c", sql,
        ],
        capture_output=True,
        text=True,
        timeout=20,
    )
    if proc.returncode != 0:
        raise AssertionError(proc.stderr[-1000:])
    return proc.stdout.strip().splitlines()[-1].strip()


def main() -> int:
    token = login()
    page = http("GET", "/api/v1/workbench/prescription-reviews?page=1&size=20", token)
    items = page.get("items") or []
    review = next((x for x in items if "PPI" in json.dumps(x, ensure_ascii=False)), items[0] if items else None)
    if not review:
        print("❌ 没有可用于 HIS 写回验证的审方任务")
        return 1
    review_id = review["id"]

    http("POST", f"/api/v1/workbench/prescription-reviews/{review_id}/_ppi-service-record", token, {
        "conclusion": "QA 验证：药师已确认 PPI 点评结论。",
        "advice": "QA 验证：写入 HIS 接口表后等待 HIS 回执。",
        "decision": "approve",
        "reviewerNote": "qa-his-writeback",
    })
    http("POST", f"/api/v1/workbench/prescription-reviews/{review_id}/_ppi-fee-candidate", token)
    wf = http("POST", f"/api/v1/workbench/prescription-reviews/{review_id}/_ppi-push-his", token)

    workflow = wf.get("workflow") or {}
    if workflow.get("workflowStatus") != "his_written":
        print(f"❌ 平台 workflow 未进入 his_written: {workflow.get('workflowStatus')}")
        return 1

    service_req = f"PPI-SERVICE-{review_id}"
    billing_req = f"PPI-BILLING-{review_id}"
    service_count = psql_scalar(
        f"SELECT count(*) FROM mock_his.pharmacy_service_writeback "
        f"WHERE request_no='{service_req}' AND status='received'"
    )
    billing_count = psql_scalar(
        f"SELECT count(*) FROM mock_his.billing_writeback "
        f"WHERE request_no='{billing_req}' AND status='received'"
    )
    if service_count != "1" or billing_count != "1":
        print(f"❌ HIS 接口表未写入预期记录: service={service_count}, billing={billing_count}")
        return 1

    print(f"✅ HIS 写回真实落表: review={review_id}, service={service_req}, billing={billing_req}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
