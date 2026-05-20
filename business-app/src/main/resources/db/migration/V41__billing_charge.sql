-- ============================================================================
-- V41 · 15 元加收记录 billing_charge
-- 详见 docs/data-model.md §0.5 / ADR D28（幂等 UNIQUE）
-- ============================================================================

CREATE TABLE billing_charge (
  id                              BIGSERIAL PRIMARY KEY,
  encounter_id                    BIGINT NOT NULL,
  patient_id                      BIGINT NOT NULL,
  charge_date                     DATE NOT NULL,
  charge_type                     VARCHAR(32) NOT NULL DEFAULT 'pharmacy_service_15',
  amount_cents                    BIGINT NOT NULL DEFAULT 1500,

  signoff_id                      BIGINT NOT NULL,

  his_charge_no                   VARCHAR(64),
  his_writeback_at                TIMESTAMPTZ,
  his_writeback_status            VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (his_writeback_status IN ('pending','sent','acked','failed','dead')),
  his_writeback_error             TEXT,
  retry_count                     INT DEFAULT 0,

  monthly_accumulated_cents       BIGINT DEFAULT 0,
  rule_check_status               VARCHAR(16) NOT NULL DEFAULT 'within_cap'
    CHECK (rule_check_status IN ('within_cap','exceeded','waived')),
  rule_cap_reason                 TEXT,

  evidence_bundle_uri             VARCHAR(256),
  evidence_archived_at            TIMESTAMPTZ,

  created_at                      TIMESTAMPTZ DEFAULT NOW(),
  updated_at                      TIMESTAMPTZ DEFAULT NOW(),
  deleted_at                      TIMESTAMPTZ,
  version                         INT DEFAULT 0,
  org_id                          BIGINT NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX uk_bc_encounter_date ON billing_charge(encounter_id, charge_date, charge_type) WHERE deleted_at IS NULL;
CREATE INDEX idx_bc_status ON billing_charge(his_writeback_status, created_at DESC);
CREATE INDEX idx_bc_patient_date ON billing_charge(patient_id, charge_date DESC);

COMMENT ON TABLE billing_charge IS '15 元加收记录（一床一日一笔幂等）';
