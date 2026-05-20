-- ============================================================================
-- V42 · 病程回写 + 出院小结回写
-- 详见 docs/data-model.md §0.5
-- ============================================================================

CREATE TABLE progress_note_writeback (
  id                      BIGSERIAL PRIMARY KEY,
  encounter_id            BIGINT NOT NULL,
  patient_id              BIGINT NOT NULL,
  source_type             VARCHAR(32) NOT NULL,    -- prescription_review / pharmacy_round / consultation / discharge_education / adr_report / mtm
  source_id               BIGINT NOT NULL,

  note_title              VARCHAR(128),
  note_content            TEXT NOT NULL,
  note_template_code      VARCHAR(64),

  signed_by_pharmacist    BIGINT,
  signed_at               TIMESTAMPTZ,
  sign_hash               VARCHAR(64),

  his_doc_id              VARCHAR(64),
  his_writeback_at        TIMESTAMPTZ,
  his_writeback_status    VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (his_writeback_status IN ('pending','sent','acked','failed','dead')),
  his_writeback_error     TEXT,
  retry_count             INT DEFAULT 0,

  created_at              TIMESTAMPTZ DEFAULT NOW(),
  updated_at              TIMESTAMPTZ DEFAULT NOW(),
  deleted_at              TIMESTAMPTZ,
  org_id                  BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX idx_pnw_source ON progress_note_writeback(source_type, source_id);
CREATE INDEX idx_pnw_status ON progress_note_writeback(his_writeback_status, created_at DESC);

COMMENT ON TABLE progress_note_writeback IS '病程回写（药师签字 + HIS doc_id）';

CREATE TABLE discharge_doc_writeback (
  id                      BIGSERIAL PRIMARY KEY,
  encounter_id            BIGINT NOT NULL,
  patient_id              BIGINT NOT NULL,
  discharge_education_id  BIGINT,

  doc_title               VARCHAR(128),
  doc_content             TEXT NOT NULL,

  his_doc_id              VARCHAR(64),
  his_writeback_at        TIMESTAMPTZ,
  his_writeback_status    VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (his_writeback_status IN ('pending','sent','acked','failed','dead')),
  retry_count             INT DEFAULT 0,

  created_at              TIMESTAMPTZ DEFAULT NOW(),
  org_id                  BIGINT NOT NULL DEFAULT 1
);

COMMENT ON TABLE discharge_doc_writeback IS '出院小结回写';
