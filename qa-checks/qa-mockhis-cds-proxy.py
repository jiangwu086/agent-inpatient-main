#!/usr/bin/env python3
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path


def main():
    payload = json.dumps({
        "patientId": 1001,
        "encounterId": 2001,
        "doctorUserId": 1,
        "includeHistory": True,
    }).encode("utf-8")
    req = urllib.request.Request(
        "http://localhost:18099/api/cds-hooks/order-sign",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            body = resp.read().decode("utf-8")
            status = resp.status
    except urllib.error.HTTPError as exc:
        print(f"❌ Mock HIS CDS-Hooks 代理返回 HTTP {exc.code}: {exc.read().decode('utf-8', 'ignore')[:500]}")
        return 1
    except Exception as exc:
        print(f"❌ Mock HIS CDS-Hooks 代理不可用: {exc}")
        return 1

    if status != 200:
        print(f"❌ Mock HIS CDS-Hooks 代理返回 HTTP {status}")
        return 1

    try:
        data = json.loads(body)
    except json.JSONDecodeError:
        print(f"❌ Mock HIS CDS-Hooks 代理返回非 JSON: {body[:500]}")
        return 1

    if data.get("code") != 0 or not isinstance(data.get("data"), dict):
        print(f"❌ Mock HIS CDS-Hooks 代理响应结构异常: {body[:500]}")
        return 1

    app_js = Path("mock-his/ui/html/app.js").read_text(encoding="utf-8")
    forbidden_copy = ["读取异常", "药师建议暂不可查看", "不会按药名自动套用历史建议"]
    found = [text for text in forbidden_copy if text in app_js]
    if found:
        print(f"❌ Mock HIS 药师建议提示仍有内部/含混文案: {found}")
        return 1

    print("✅ Mock HIS CDS-Hooks 代理可用")
    return 0


if __name__ == "__main__":
    sys.exit(main())
