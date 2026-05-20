-- ============================================================================
-- V43 · Connector push log（outbox 模式 / 5 重试 / 指数退避 / 死信）
-- 详见 docs/data-model.md §0.5 / ADR D25
-- ============================================================================

CREATE TABLE connector_push_log (
  id                  BIGSERIAL PRIMARY KEY,
  connector_id        BIGINT,
  resource_type       VARCHAR(64) NOT NULL,    -- billing_charge / progress_note / order_amendment / adr_notification / discharge_doc
  resource_id         BIGINT NOT NULL,

  endpoint_path       VARCHAR(256),
  request_method      VARCHAR(8) DEFAULT 'POST',
  request_payload     JSONB,
  request_headers     JSONB,
  request_sent_at     TIMESTAMPTZ,

  response_status     INT,
  response_body       TEXT,
  response_received_at TIMESTAMPTZ,
  duration_ms         INT,

  status              VARCHAR(16) NOT NULL DEFAULT 'queued' CHECK (
    status IN ('queued','sending','sent','acked','retrying','failed','dead')
  ),
  retry_count         INT DEFAULT 0,
  next_retry_at       TIMESTAMPTZ,
  last_error          TEXT,

  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  org_id              BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX idx_cpl_status_retry ON connector_push_log(status, next_retry_at);
CREATE INDEX idx_cpl_resource ON connector_push_log(resource_type, resource_id);
CREATE INDEX idx_cpl_created ON connector_push_log(created_at DESC);

COMMENT ON TABLE connector_push_log IS 'HIS / NMPA 等外部系统推送日志（outbox 模式）';
