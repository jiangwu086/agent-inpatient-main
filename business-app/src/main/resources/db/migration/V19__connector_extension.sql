-- ============================================================================
-- V19 · Connector 扩展：vendor_type / direction / 事件日志
-- 合同 §2.8 + §0.5.2
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) connector_source 扩列（兼容 V3 已建表）
-- ---------------------------------------------------------------------------
ALTER TABLE connector_source ADD COLUMN IF NOT EXISTS vendor_type        VARCHAR(32);
ALTER TABLE connector_source ADD COLUMN IF NOT EXISTS direction          VARCHAR(16) DEFAULT 'pull';
ALTER TABLE connector_source ADD COLUMN IF NOT EXISTS vendor_name        VARCHAR(64);
ALTER TABLE connector_source ADD COLUMN IF NOT EXISTS vendor_version     VARCHAR(32);
ALTER TABLE connector_source ADD COLUMN IF NOT EXISTS sync_mode          VARCHAR(16);
ALTER TABLE connector_source ADD COLUMN IF NOT EXISTS sync_interval_sec  INTEGER;
ALTER TABLE connector_source ADD COLUMN IF NOT EXISTS today_events       BIGINT DEFAULT 0;
ALTER TABLE connector_source ADD COLUMN IF NOT EXISTS success_rate       NUMERIC(5,4);
ALTER TABLE connector_source ADD COLUMN IF NOT EXISTS resource_types_json JSONB;
ALTER TABLE connector_source ADD COLUMN IF NOT EXISTS endpoint           VARCHAR(512);
ALTER TABLE connector_source ADD COLUMN IF NOT EXISTS owner_id           BIGINT;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_connector_source_vendor_type') THEN
        ALTER TABLE connector_source ADD CONSTRAINT ck_connector_source_vendor_type
            CHECK (vendor_type IS NULL OR vendor_type IN (
                'his','lis','cis','pacs','finance','nmpa','nhc','insurance',
                'ad_ldap','sso_cas','sso_oauth','compliance','security'
            ));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_connector_source_direction') THEN
        ALTER TABLE connector_source ADD CONSTRAINT ck_connector_source_direction
            CHECK (direction IN ('pull','push','bidirectional'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_connector_source_vendor_type ON connector_source(vendor_type) WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------------
-- 2) connector_event_log
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS connector_event_log (
    id              BIGSERIAL PRIMARY KEY,
    connector_id    BIGINT NOT NULL,
    ts              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    level           VARCHAR(16) NOT NULL CHECK (level IN ('info','warning','critical')),
    event_type      VARCHAR(32),
    resource_type   VARCHAR(64),
    resource_id     VARCHAR(64),
    message         TEXT,
    raw_payload     JSONB,
    org_id          BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_cel_connector_ts ON connector_event_log(connector_id, ts DESC);
CREATE INDEX IF NOT EXISTS idx_cel_level_ts     ON connector_event_log(level, ts DESC) WHERE level != 'info';

COMMENT ON TABLE connector_event_log IS 'Connector 推/拉事件日志（合规可审计）';
