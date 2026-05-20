-- ============================================================================
-- V40 · 三方签字主表 prescription_signoff
-- 详见 docs/data-model.md §0.5 / §2.3.2 / ADR D24
-- ============================================================================

CREATE TABLE prescription_signoff (
  id                          BIGSERIAL PRIMARY KEY,
  prescription_review_id      BIGINT NOT NULL,

  -- AI 阶段
  ai_flagged_at               TIMESTAMPTZ,
  ai_agent_id                 BIGINT,
  ai_agent_version            VARCHAR(32),
  ai_finding_json             JSONB,
  ai_sign_hash                VARCHAR(64),

  -- 药师阶段
  pharmacist_decided_at       TIMESTAMPTZ,
  pharmacist_id               BIGINT,
  pharmacist_name             VARCHAR(64),
  pharmacist_decision         VARCHAR(16) CHECK (pharmacist_decision IS NULL OR pharmacist_decision IN ('accept','amend','reject')),
  pharmacist_comment          TEXT,
  pharmacist_sso_ticket_enc   VARCHAR(512),
  pharmacist_sign_hash        VARCHAR(64),

  -- 医生阶段
  physician_replied_at        TIMESTAMPTZ,
  physician_id                BIGINT,
  physician_name              VARCHAR(64),
  physician_response          VARCHAR(16) CHECK (physician_response IS NULL OR physician_response IN ('accept','disagree')),
  physician_reason            TEXT,
  physician_sso_ticket_enc    VARCHAR(512),
  physician_sign_hash         VARCHAR(64),

  -- 状态机
  status                      VARCHAR(32) NOT NULL DEFAULT 'ai_flagged' CHECK (
    status IN ('ai_flagged','pharmacist_decided','physician_replied','signoff_complete','billing_charged','writeback_done','closed_no_charge')
  ),
  status_updated_at           TIMESTAMPTZ DEFAULT NOW(),

  -- 链路
  billing_charge_id           BIGINT,
  writeback_progress_note_id  BIGINT,

  -- 元数据
  patient_id                  BIGINT,
  encounter_id                BIGINT,
  dept_id                     BIGINT,
  medication_request_id       BIGINT,

  created_at                  TIMESTAMPTZ DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ DEFAULT NOW(),
  deleted_at                  TIMESTAMPTZ,
  version                     INT DEFAULT 0,
  org_id                      BIGINT NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX uk_ps_pr ON prescription_signoff(prescription_review_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_ps_status_created ON prescription_signoff(status, created_at DESC);
CREATE INDEX idx_ps_patient ON prescription_signoff(patient_id);
CREATE INDEX idx_ps_encounter ON prescription_signoff(encounter_id);

COMMENT ON TABLE prescription_signoff IS '审方三方签字（AI / 药师 / 医生）+ 状态机';
