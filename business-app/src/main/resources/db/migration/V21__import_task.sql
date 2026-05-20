-- ============================================================================
-- V21 · Import Task：历史数据导入任务 + 事件日志
-- 合同 §2.8
-- ============================================================================

CREATE TABLE IF NOT EXISTS connector_import_task (
    id                  BIGSERIAL PRIMARY KEY,
    task_name           VARCHAR(128) NOT NULL,
    source              VARCHAR(64),
    connector_id        BIGINT,
    resource_types_json JSONB,
    range_from          DATE,
    range_to            DATE,
    status              VARCHAR(16) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','running','paused','completed','failed','cancelled')),
    total_count         BIGINT DEFAULT 0,
    done_count          BIGINT DEFAULT 0,
    failed_count        BIGINT DEFAULT 0,
    rate_rows_per_sec   NUMERIC(10,2),
    eta_at              TIMESTAMPTZ,
    progress            NUMERIC(5,4),
    description         TEXT,
    started_at          TIMESTAMPTZ,
    finished_at         TIMESTAMPTZ,
    creator_id          BIGINT,
    extension_json      JSONB,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW(),
    org_id              BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_cit_status_created ON connector_import_task(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cit_connector ON connector_import_task(connector_id) WHERE connector_id IS NOT NULL;

COMMENT ON TABLE connector_import_task IS '历史数据导入任务';

CREATE TABLE IF NOT EXISTS connector_import_task_event (
    id          BIGSERIAL PRIMARY KEY,
    task_id     BIGINT NOT NULL,
    ts          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    level       VARCHAR(16) CHECK (level IN ('info','warning','critical')),
    message     TEXT,
    raw_payload JSONB,
    org_id      BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_cite_task_ts ON connector_import_task_event(task_id, ts DESC);

COMMENT ON TABLE connector_import_task_event IS '导入任务事件 / 错误样本';
