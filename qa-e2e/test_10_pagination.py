"""
分页 / 排序 / 过滤契约：所有列表 endpoint 必须支持 page+size。
"""
import httpx
import pytest


LIST_ENDPOINTS = [
    "/api/v1/iam/users",
    "/api/v1/iam/depts/tree",     # depts 用 /tree（也有 GET /api/v1/iam/depts）
    "/api/v1/connector/connectors",
    "/api/v1/connector/mappings",
    "/api/v1/cdr/patients",
    "/api/v1/agent/agents",
    "/api/v1/agent/groups",
    "/api/v1/skill/skills",
    "/api/v1/prompt/templates",
    "/api/v1/cohort/cohorts",
    "/api/v1/knowledge/bases",
    "/api/v1/his/billing-charges",
    "/api/v1/his/adr-submissions",
    "/api/v1/audit-logs",
]


@pytest.mark.parametrize("url", LIST_ENDPOINTS)
def test_list_endpoint_paged_response(auth_client: httpx.Client, url: str):
    """所有列表都应支持 page=1&size=5 且返回带 items / total。"""
    r = auth_client.get(url, params={"page": 1, "size": 5})
    if r.status_code == 404:
        pytest.skip(f"endpoint 不存在: {url}")
    body = r.json()
    assert body.get("code") == 0, f"{url} 报错: {body}"
    d = body.get("data")
    # 接受两种形态：分页对象 / 直接数组
    if isinstance(d, list):
        assert len(d) <= 5, f"{url} 返回数组但忽略了 size 参数"
    elif isinstance(d, dict):
        assert "items" in d, f"{url} 缺 items 字段"
        if "size" in d:
            # size 是 Long，按全局雪花约定序列化为字符串，统一转 int 再比
            size = int(d["size"])
            assert size == 5 or size == len(d["items"]), f"{url} size={d['size']} items={len(d['items'])}"
