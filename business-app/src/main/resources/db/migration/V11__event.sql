-- ============================================================================
-- V11 · Event 域：域事件总线（替代 Kafka 的 outbox 模式）
-- ============================================================================

CREATE TABLE domain_event (
    id              BIGINT       NOT NULL,
    aggregate_type  VARCHAR(64)  NOT NULL,
    aggregate_id    VARCHAR(64)  NOT NULL,
    event_type      VARCHAR(64)  NOT NULL,
    payload_json    JSONB        NOT NULL DEFAULT '{}'::jsonb,
    occurred_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    published_at    TIMESTAMPTZ,
    status          VARCHAR(16)  NOT NULL DEFAULT 'pending',
    retry_count     INTEGER      NOT NULL DEFAULT 0,
    error_message   TEXT,
    trace_id        VARCHAR(64),
    PRIMARY KEY (id, occurred_at),
    CONSTRAINT ck_event_status CHECK (status IN ('pending','published','failed','skipped'))
) PARTITION BY RANGE (occurred_at);

CREATE INDEX idx_event_status_occurred ON domain_event(status, occurred_at)
    WHERE status = 'pending';
CREATE INDEX idx_event_aggregate ON domain_event(aggregate_type, aggregate_id);
CREATE INDEX idx_event_type ON domain_event(event_type, occurred_at DESC);

CREATE TABLE domain_event_2026_05 PARTITION OF domain_event
    FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE domain_event_2026_06 PARTITION OF domain_event
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');

COMMENT ON TABLE domain_event IS '域事件总线（Outbox 模式，替代 Kafka）';
