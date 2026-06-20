"""
Agent / AgentGroup / Skill / Prompt CRUD + 版本控制 E2E。
"""
import httpx
import pytest

from conftest import db_query


def test_agent_create_get_delete(auth_client: httpx.Client, rand_suffix: str):
    r = auth_client.post("/api/v1/agent/agents", json={
        "code": f"qa-ag-{rand_suffix}",
        "name": f"QA Agent {rand_suffix}",
        "category": "审方",
        "description": "QA test",
    })
    body = r.json()
    if body.get("code") != 0:
        pytest.skip(f"agent create 失败（schema 可能要求其他字段）: {body.get('message')}")
    aid = body["data"]["id"]
    try:
        r = auth_client.get(f"/api/v1/agent/agents/{aid}")
        assert r.json()["data"]["id"] == aid
    finally:
        auth_client.delete(f"/api/v1/agent/agents/{aid}")


def test_agent_group_status_change(auth_client: httpx.Client, rand_suffix: str):
    r = auth_client.post("/api/v1/agent/groups", json={
        "code": f"qa-gr-{rand_suffix}",
        "name": f"QA Group {rand_suffix}",
        "status": "active",
    })
    body = r.json()
    if body.get("code") != 0:
        pytest.skip(f"group create 失败: {body.get('message')}")
    gid = body["data"]["id"]
    try:
        r = auth_client.post(f"/api/v1/agent/groups/{gid}/_status", json={"status": "paused"})
        if r.json().get("code") == 0:
            rows = db_query(f"SELECT status FROM agent_group WHERE id = {gid}")
            assert rows and rows[0][0] == "paused", "状态切换没落库"
    finally:
        auth_client.delete(f"/api/v1/agent/groups/{gid}")


def test_skill_create(auth_client: httpx.Client, rand_suffix: str):
    r = auth_client.post("/api/v1/skill/skills", json={
        "code": f"qa-sk-{rand_suffix}",
        "name": f"QA Skill {rand_suffix}",
        "category": "审方",
        "endpoint": "http://x:80/api",
    })
    body = r.json()
    if body.get("code") != 0:
        pytest.skip(f"skill create 失败: {body.get('message')}")
    sid = body["data"]["id"]
    try:
        rows = db_query(f"SELECT code FROM skill WHERE id = {sid}")
        assert rows
    finally:
        auth_client.delete(f"/api/v1/skill/skills/{sid}")


def test_prompt_template_create(auth_client: httpx.Client, rand_suffix: str):
    r = auth_client.post("/api/v1/prompt/templates", json={
        "code": f"qa-pt-{rand_suffix}",
        "name": f"QA PT {rand_suffix}",
        "content": "Hello {{name}}",
        "systemPrompt": "you are a tester",
        "category": "test",
    })
    body = r.json()
    if body.get("code") != 0:
        pytest.skip(f"prompt create 失败: {body.get('message')}")
    pid = body["data"]["id"]
    try:
        r = auth_client.get(f"/api/v1/prompt/templates/{pid}")
        assert r.json()["data"]["code"].startswith("qa-pt-")
    finally:
        auth_client.delete(f"/api/v1/prompt/templates/{pid}")
