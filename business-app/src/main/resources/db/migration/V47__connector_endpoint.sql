-- V47: REST 拉取适配器配置 + 多 endpoint 子表
--
-- 场景：HIS 厂商给一组 REST GET 接口（10 个），我们建 1 个 rest_api_pull Connector +
--      N 条 endpoint 子配置，每条配 path / method / schedule / mapping 关联。

-- connector_source.source_type 已支持 rest_api_pull（数据库无 CHECK 约束，软枚举）

-- 新表：每个 Connector 的多 endpoint
CREATE TABLE connector_endpoint (
    id                BIGSERIAL PRIMARY KEY,
    connector_id      BIGINT NOT NULL REFERENCES connector_source(id) ON DELETE CASCADE,
    name              VARCHAR(128) NOT NULL,
    http_method       VARCHAR(8)  NOT NULL DEFAULT 'GET',
    path              VARCHAR(512) NOT NULL,                -- 相对 base_url 的路径，含 query template
    schedule_cron     VARCHAR(64),                          -- 定时 cron，NULL = 手动 / 跟父
    body_template     TEXT,                                 -- POST/PUT body 模板 (jinja-like 占位)
    headers_json      JSONB        NOT NULL DEFAULT '{}',
    mapping_id        BIGINT REFERENCES connector_mapping(id) ON DELETE SET NULL,
    resource_type     VARCHAR(64),                          -- 期望产出的 CDR 资源（patient / encounter / labResult / ...）
    enabled           BOOLEAN      NOT NULL DEFAULT TRUE,
    last_pulled_at    TIMESTAMPTZ,
    last_status       VARCHAR(16),                          -- success / failed / pending
    last_error        TEXT,
    last_rows         INTEGER,
    sort_order        INTEGER      NOT NULL DEFAULT 0,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_connector_endpoint_conn ON connector_endpoint(connector_id, enabled);
CREATE INDEX idx_connector_endpoint_status ON connector_endpoint(last_status, last_pulled_at DESC);

COMMENT ON TABLE connector_endpoint IS 'Connector 子接口：REST API Pull 类型时承载一个 endpoint 列表';
COMMENT ON COLUMN connector_endpoint.path IS '相对 base_url，支持 {{lastSync}}/{{since}} 占位';
COMMENT ON COLUMN connector_endpoint.schedule_cron IS '定时拉取 cron；NULL 则使用 Connector 全局 syncIntervalSec';
