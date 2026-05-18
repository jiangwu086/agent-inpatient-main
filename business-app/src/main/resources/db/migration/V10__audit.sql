-- ============================================================================
-- V10 · Audit 域：审计日志（按月分区，保留 5 年）
-- ============================================================================

CREATE TABLE audit_log (
    id            BIGINT       NOT NULL,
    user_id       BIGINT,
    user_name     VARCHAR(64),
    user_ip       VARCHAR(64),
    user_agent    VARCHAR(512),
    action        VARCHAR(128) NOT NULL,
    module        VARCHAR(32),
    resource_type VARCHAR(32),
    resource_id   VARCHAR(128),
    patient_id    BIGINT,
    detail_json   JSONB        NOT NULL DEFAULT '{}'::jsonb,
    result        VARCHAR(16)  NOT NULL DEFAULT 'success',
    error_message TEXT,
    trace_id      VARCHAR(64),
    occurred_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id, occurred_at),
    CONSTRAINT ck_audit_result CHECK (result IN ('success','failure'))
) PARTITION BY RANGE (occurred_at);

CREATE INDEX idx_audit_user ON audit_log(user_id, occurred_at DESC);
CREATE INDEX idx_audit_patient ON audit_log(patient_id, occurred_at DESC);
CREATE INDEX idx_audit_action ON audit_log(action, occurred_at DESC);
CREATE INDEX idx_audit_resource ON audit_log(resource_type, resource_id);
CREATE INDEX idx_audit_trace ON audit_log(trace_id);

CREATE TABLE audit_log_2026_05 PARTITION OF audit_log
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE audit_log_2026_06 PARTITION OF audit_log
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');

COMMENT ON TABLE audit_log IS '审计日志（按月分区，保留 5 年，合规刚需）';
