"""
Outbox 重投测试：connector_push_log 失败应按指数退避重试。
"""
import time

import httpx

from conftest import db_query, db_exec


def test_outbox_picks_up_queued_row(auth_client: httpx.Client):
    """插一条 queued 行（无效 connector_id），worker 应该在几秒内拾起并标 dead。"""
    db_exec(
        "INSERT INTO connector_push_log (connector_id, resource_type, resource_id, "
        "endpoint_path, request_payload, status, org_id) "
        "VALUES (99998, 'patient', 1, '/qa-test', '{}'::jsonb, 'queued', 1)"
    )
    try:
        # worker fixedDelay=15s, initialDelay=20s。等最多 45s。
        for _ in range(45):
            rows = db_query(
                "SELECT status FROM connector_push_log "
                "WHERE connector_id = 99998 ORDER BY id DESC LIMIT 1"
            )
            if rows and rows[0][0] in ("dead", "sent"):
                assert rows[0][0] == "dead", "无效 connector 应该被标 dead 而非 sent"
                return
            time.sleep(1)
        assert False, "45 秒内 outbox worker 没拾起该行（@Scheduled 没跑？）"
    finally:
        db_exec("DELETE FROM connector_push_log WHERE connector_id = 99998")
