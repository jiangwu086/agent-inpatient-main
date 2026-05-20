-- ============================================================================
-- V44 · ADR 外报（NMPA / 省药监 / 院内）
-- 详见 docs/data-model.md §0.5
-- ============================================================================

CREATE TABLE adr_external_submission (
  id                  BIGSERIAL PRIMARY KEY,
  adr_report_id       BIGINT NOT NULL,
  target_system       VARCHAR(32) NOT NULL CHECK (
    target_system IN ('nmpa_national','prov_drug_admin','hospital_internal')
  ),

  submission_payload  JSONB NOT NULL,  -- 脱敏后数据
  submission_at       TIMESTAMPTZ,

  external_ref_no     VARCHAR(64),
  ack_status          VARCHAR(16) CHECK (
    ack_status IS NULL OR ack_status IN ('submitted','reviewing','accepted','rejected')
  ),
  ack_at              TIMESTAMPTZ,
  ack_message         TEXT,
  ack_payload         JSONB,

  retry_count         INT DEFAULT 0,
  withdrawn_at        TIMESTAMPTZ,
  withdrawn_reason    TEXT,

  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW(),
  deleted_at          TIMESTAMPTZ,
  org_id              BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX idx_aes_adr ON adr_external_submission(adr_report_id);
CREATE INDEX idx_aes_status ON adr_external_submission(ack_status, created_at DESC);

COMMENT ON TABLE adr_external_submission IS 'ADR 上报外部系统（NMPA / 省药监 / 院内）';
