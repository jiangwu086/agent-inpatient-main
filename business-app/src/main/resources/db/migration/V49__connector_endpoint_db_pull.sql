-- V49: db_pull / webhook 适配器需要的 endpoint 扩展列
--   query_template : SELECT SQL，含 {{lastSync}} 占位（db_pull）
--   fetch_size     : JDBC fetch size，单批次行数封顶（流式读取大表）
--   extra_json     : 其它适配器自由扩展（webhook 校验密钥 hint、hl7 端口等）

ALTER TABLE connector_endpoint
    ADD COLUMN IF NOT EXISTS query_template TEXT,
    ADD COLUMN IF NOT EXISTS fetch_size     INTEGER NOT NULL DEFAULT 500,
    ADD COLUMN IF NOT EXISTS extra_json     JSONB   NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN connector_endpoint.query_template IS 'db_pull SQL 模板，支持 {{lastSync}} / {{since}}';
COMMENT ON COLUMN connector_endpoint.fetch_size IS 'JDBC fetchSize，避免一次性把整张表拽进内存';
COMMENT ON COLUMN connector_endpoint.extra_json IS '适配器特化扩展配置';
