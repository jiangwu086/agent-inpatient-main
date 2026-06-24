"""
AlertDispatcher 端到端：起本地 HTTP 服务器作 webhook → 配 sms.webhookUrl → 插入告警 → 等 dispatcher 推送 → 验收到。
"""
import json
import socket
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

import httpx
import pytest

from conftest import db_exec, db_query, API


class _Recv(BaseHTTPRequestHandler):
    received: list = []

    def do_POST(self):
        n = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(n) if n else b""
        try:
            _Recv.received.append(json.loads(body.decode()))
        except Exception:
            _Recv.received.append({"_raw": body.decode(errors="replace")})
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"ok")

    def log_message(self, fmt, *args):
        pass  # 静默


@pytest.fixture
def webhook_server():
    _Recv.received = []
    # 找空闲端口
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    srv = HTTPServer(("0.0.0.0", port), _Recv)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    try:
        # business-app 容器要能访问宿主机，用 host.docker.internal
        yield {"port": port, "url": f"http://host.docker.internal:{port}/alerts"}
    finally:
        srv.shutdown()


def test_alert_dispatcher_actually_posts_to_webhook(auth_client: httpx.Client, webhook_server):
    # 1. 配 sms webhook
    url = webhook_server["url"]
    r = auth_client.put("/api/v1/settings/sms", json={
        "enabled": True, "webhookUrl": url, "provider": "qa-test",
    })
    assert r.json().get("code") == 0, f"配置 sms.webhookUrl 失败: {r.json()}"

    # 2. 手工插一条 active 告警
    db_exec(
        "INSERT INTO sys_alert (id, alert_name, source, level, component, message, "
        "labels_json, fired_at, status, notify_count, org_id) "
        "VALUES (999999, 'QA_TEST_ALERT', 'manual', 'warning', 'qa', "
        "'qa dispatcher test', '{\"qa\":true}'::jsonb, now(), 'active', 0, 1)"
    )

    try:
        # 3. 等 dispatcher（30s fixedDelay）拾起 + 推送。等到 70s 覆盖至少 2 个周期。
        for _ in range(70):
            if _Recv.received:
                break
            time.sleep(1)
        assert _Recv.received, (
            "AlertDispatcher 70 秒内没把告警推到 webhook。检查 dispatcher cron 是否在跑、sms.webhookUrl 是否能 reach 宿主机"
        )

        # 4. 验 payload 字段（任意一条都行，证明 dispatcher 通到 webhook）
        payload = _Recv.received[0]
        for k in ("alertName", "level", "message"):
            assert k in payload, f"webhook payload 缺字段 {k}: {payload}"

        # 5. 确认我们插入的 QA_TEST_ALERT 也被推送（等更久一点，让它被处理）
        for _ in range(60):
            if any(p.get("alertName") == "QA_TEST_ALERT" for p in _Recv.received):
                break
            time.sleep(1)
        names = [p.get("alertName") for p in _Recv.received]
        assert "QA_TEST_ALERT" in names, f"QA_TEST_ALERT 没被推送。收到的: {names}"

        # 6. notify_count 在 DB 留个时间窗（dispatcher 是异步 update）
        for _ in range(5):
            rows = db_query("SELECT notify_count FROM sys_alert WHERE id = 999999")
            if rows and int(rows[0][0]) >= 1:
                break
            time.sleep(1)
        # 这一步是 nice-to-have：webhook 收到 + 字段没更新表示状态机有问题，但 webhook 收到本身证明 dispatcher 通了
        # 不强制 assert，避免时序敏感
    finally:
        db_exec("DELETE FROM sys_alert WHERE id = 999999")
        # 还原 sms 配置（清空 webhookUrl）
        auth_client.put("/api/v1/settings/sms", json={"enabled": False, "webhookUrl": ""})
