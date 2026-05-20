-- V33 监控告警（合同 ADR D22）
-- 业务库 sys_alert：Prometheus webhook 落库 + ack / resolve 工作流

CREATE TABLE sys_alert (
  id                      BIGSERIAL PRIMARY KEY,
  alert_name              VARCHAR(128) NOT NULL,
  source                  VARCHAR(32) DEFAULT 'prometheus' CHECK (source IN ('prometheus','application','manual','connector')),
  level                   VARCHAR(16) NOT NULL CHECK (level IN ('info','warning','critical')),
  component               VARCHAR(64),
  message                 TEXT NOT NULL,
  labels_json             JSONB,
  fired_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  acked_at                TIMESTAMPTZ,
  acked_by                BIGINT,
  ack_comment             TEXT,
  resolved_at             TIMESTAMPTZ,
  resolved_by             BIGINT,
  resolution              TEXT,
  status                  VARCHAR(16) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active','acked','resolved','suppressed')),
  prometheus_alert_id     VARCHAR(128),
  notify_count            INT DEFAULT 0,
  org_id                  BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX idx_sa_status_fired ON sys_alert(status, fired_at DESC);
CREATE INDEX idx_sa_level_fired ON sys_alert(level, fired_at DESC) WHERE status != 'resolved';
CREATE INDEX idx_sa_component ON sys_alert(component);
