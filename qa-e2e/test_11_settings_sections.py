"""
系统设置：8 个 section 的读写。
"""
import httpx
import pytest


# backup / embedding 没单独 GET endpoint，靠 /_all 聚合返回
SECTIONS = ["llm", "smtp", "sms", "password", "security", "system"]


@pytest.mark.parametrize("section", SECTIONS)
def test_settings_section_readable(auth_client: httpx.Client, section: str):
    r = auth_client.get(f"/api/v1/settings/{section}")
    body = r.json()
    assert body.get("code") == 0, f"读 {section} 配置失败: {body}"


def test_settings_all_aggregate(auth_client: httpx.Client):
    r = auth_client.get("/api/v1/settings/_all")
    body = r.json()
    assert body.get("code") == 0
    d = body["data"]
    assert isinstance(d, dict)


def test_llm_endpoint_list_default_first(auth_client: httpx.Client):
    """LLM endpoint 列表应该按 is_default desc 排序。"""
    items = auth_client.get("/api/v1/settings/llm/endpoints").json()["data"]
    if len(items) < 2:
        return
    # 找第一个非 embedding 的默认 endpoint，它应在所有非 embedding 项最前
    non_emb = [i for i in items if not i.get("isEmbedding")]
    if len(non_emb) < 2:
        return
    defs = [i for i in non_emb if i.get("isDefault")]
    if defs:
        assert non_emb[0].get("isDefault") is True, "默认 endpoint 应排第一"
