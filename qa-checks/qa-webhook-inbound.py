#!/usr/bin/env python3
from __future__ import annotations

import hashlib
import hmac
import json
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

API = "http://localhost:18080"


def http(method: str, path: str, token: str = "", body: Any = None, headers: dict[str, str] | None = None,
         expect_ok: bool = True) -> Any:
    data = None if body is None else (body if isinstance(body, bytes) else json.dumps(body).encode("utf-8"))
    h = {"Content-Type": "application/json"}
    if token:
        h["Authorization"] = f"Bearer {token}"
    if headers:
        h.update(headers)
    req = urllib.request.Request(f"{API}{path}", data=data, headers=h, method=method)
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
    return http("POST", "/api/v1/iam/auth/login", body={
        "username": "admin",
        "password": "admin",
        "captchaId": cap["captchaId"],
        "captcha": code,
    })["accessToken"]


def app_psql_scalar(sql: str) -> str:
    proc = subprocess.run(
        [
            "docker", "compose", "exec", "-T", "postgres",
            "psql", "-U", "inpatient", "-d", "inpatient", "-tA", "-c", sql,
        ],
        capture_output=True,
        text=True,
        timeout=20,
    )
    if proc.returncode != 0:
        raise AssertionError(proc.stderr[-1000:])
    return proc.stdout.strip().splitlines()[-1].strip() if proc.stdout.strip() else ""


def cleanup(token: str, connector_id: int | None, code: str) -> None:
    if connector_id:
        try:
            http("DELETE", f"/api/v1/connector/connectors/{connector_id}", token)
        except Exception:
            pass
    try:
        app_psql_scalar(f"UPDATE cdr_patient SET deleted_at = now() WHERE source_system = '{code}'")
    except Exception:
        pass


def main() -> int:
    token = login()
    ts = int(time.time() * 1000)
    code = f"qa-webhook-{ts}"
    patient_source_id = f"WH-P-{ts}"
    secret = f"qa-secret-{ts}"
    connector_id = None
    try:
        connector = http("POST", "/api/v1/connector/connectors", token, {
            "code": code,
            "name": "QA Webhook HIS",
            "sourceType": "webhook",
            "vendorType": "his",
            "direction": "push",
            "syncMode": "realtime",
            "resourceTypes": ["patient"],
            "config": {"webhookConfig": {"path": f"/api/v1/connector/inbound/{code}", "secret": secret}},
        })
        connector_id = connector["id"]

        mapping = http("POST", "/api/v1/connector/mappings", token, {
            "connectorId": connector_id,
            "targetResource": "patient",
            "status": "active",
            "description": "qa webhook patient mapping",
            "fields": [
                {"sourceField": "id", "targetField": "id", "type": "direct", "required": True},
                {"sourceField": "name", "targetField": "name", "type": "direct", "required": True},
                {"sourceField": "gender", "targetField": "gender", "type": "direct"},
                {"sourceField": "birthDate", "targetField": "birthDate", "type": "direct"},
            ],
        })
        mapping_id = mapping["id"]

        http("POST", f"/api/v1/connector/connectors/{connector_id}/endpoints", token, {
            "name": "QA 入站患者事件",
            "path": "/",
            "mappingId": mapping_id,
            "resourceType": "patient",
            "enabled": True,
            "sortOrder": 1,
        })
        http("POST", f"/api/v1/connector/connectors/{connector_id}/_start", token)

        body = json.dumps({
            "id": patient_source_id,
            "name": "QA Webhook 患者",
            "gender": "male",
            "birthDate": "1980-01-02",
        }, ensure_ascii=False, separators=(",", ":")).encode("utf-8") + b"\n"
        timestamp = str(int(time.time() * 1000))
        signature = hmac.new(secret.encode("utf-8"), timestamp.encode("utf-8") + b"." + body,
                             hashlib.sha256).hexdigest()

        inbound = http("POST", f"/api/v1/connector/inbound/{urllib.parse.quote(code)}", body=body, headers={
            "X-Timestamp": timestamp,
            "X-Signature": signature,
            "X-Event-Type": "patient.created",
        })
        if not inbound.get("ok") or inbound.get("rowsWritten", 0) < 1:
            print(f"❌ Webhook 入站未写入 CDR: {inbound}")
            return 1
        event_id = inbound["eventId"]

        page = http("GET", f"/api/v1/connector/raw-events?sourceId={connector_id}&status=processed&page=1&size=5", token)
        if not any(str(x.get("id")) == str(event_id) for x in page.get("items", [])):
            print(f"❌ raw_event 列表未找到事件 {event_id}")
            return 1
        detail = http("GET", f"/api/v1/connector/raw-events/{event_id}", token)
        if detail.get("process_status") != "processed":
            print(f"❌ raw_event 详情状态异常: {detail.get('process_status')}")
            return 1
        replay = http("POST", f"/api/v1/connector/raw-events/{event_id}/_replay", token)
        if not replay.get("ok") or replay.get("rowsWritten", 0) < 1:
            print(f"❌ raw_event replay 未成功: {replay}")
            return 1

        cdr_count = app_psql_scalar(
            f"SELECT count(*) FROM cdr_patient WHERE source_system = '{code}' "
            f"AND source_id = '{patient_source_id}' AND name = 'QA Webhook 患者' AND deleted_at IS NULL"
        )
        if cdr_count != "1":
            print(f"❌ CDR 患者未落库或字段不正确: count={cdr_count}")
            return 1

        summary = http("GET", f"/api/v1/connector/raw-events/_summary?sourceId={connector_id}", token)
        if int(summary.get("processed", 0)) < 1:
            print(f"❌ raw_event summary 未统计 processed: {summary}")
            return 1

        print(f"✅ Webhook 入站接入链路可用: connector={code}, event={event_id}, patient={patient_source_id}")
        return 0
    finally:
        cleanup(token, connector_id, code)


if __name__ == "__main__":
    sys.exit(main())
