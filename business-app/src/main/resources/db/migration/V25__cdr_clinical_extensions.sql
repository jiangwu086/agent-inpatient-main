-- ============================================================================
-- V25 · CDR P1 临床扩展：化验单层级 / 抗菌特殊审批 / encounter+patient_ext 扩展
--                     / 微生物耐药机制 / 患者姓名加密
-- ============================================================================

-- 1. 化验单（panel 维度）
CREATE TABLE IF NOT EXISTS cdr_lab_report (
    id                      BIGSERIAL    PRIMARY KEY,
    patient_id              BIGINT       NOT NULL,
    encounter_id            BIGINT,
    panel_code              VARCHAR(64),
    panel_name              VARCHAR(128) NOT NULL,
    ordered_at              TIMESTAMPTZ,
    collected_at            TIMESTAMPTZ,
    reported_at             TIMESTAMPTZ,
    ordering_physician_id   BIGINT,
    reporting_physician_id  BIGINT,
    specimen_type           VARCHAR(64),
    status                  VARCHAR(16)  DEFAULT 'final',
    has_abnormal            BOOLEAN      DEFAULT false,
    has_critical            BOOLEAN      DEFAULT false,
    note                    TEXT,
    source_system           VARCHAR(64),
    source_id               VARCHAR(128),
    synced_at               TIMESTAMPTZ,
    created_at              TIMESTAMPTZ  DEFAULT NOW(),
    updated_at              TIMESTAMPTZ  DEFAULT NOW(),
    deleted_at              TIMESTAMPTZ,
    org_id                  BIGINT       NOT NULL DEFAULT 1,
    CONSTRAINT ck_clr_status CHECK (
        status IN ('preliminary','final','amended','cancelled')
    )
);
CREATE INDEX IF NOT EXISTS idx_clr_patient_time
    ON cdr_lab_report(patient_id, reported_at DESC);
CREATE INDEX IF NOT EXISTS idx_clr_encounter_time
    ON cdr_lab_report(encounter_id, reported_at DESC);

COMMENT ON TABLE cdr_lab_report IS 'CDR · 化验单（panel 维度，cdr_observation 通过 lab_report_id 挂接）';

-- cdr_observation 加 lab_report_id 关联 + linked_medication_request_id（TDM）
ALTER TABLE cdr_observation
    ADD COLUMN IF NOT EXISTS lab_report_id BIGINT;
ALTER TABLE cdr_observation
    ADD COLUMN IF NOT EXISTS linked_medication_request_id BIGINT;
CREATE INDEX IF NOT EXISTS idx_cdr_obs_lab_report
    ON cdr_observation(lab_report_id);
CREATE INDEX IF NOT EXISTS idx_cdr_obs_linked_med_req
    ON cdr_observation(linked_medication_request_id)
    WHERE linked_medication_request_id IS NOT NULL;

-- 2. 抗菌药特殊使用级审批流
CREATE TABLE IF NOT EXISTS wb_antibiotic_special_approval (
    id                          BIGSERIAL    PRIMARY KEY,
    medication_request_id       BIGINT       NOT NULL,
    patient_id                  BIGINT       NOT NULL,
    encounter_id                BIGINT,
    drug_name                   VARCHAR(256) NOT NULL,
    atc_code                    VARCHAR(16),

    applicant_id                BIGINT,
    applicant_name              VARCHAR(64),
    applicant_reason            TEXT,
    applied_at                  TIMESTAMPTZ,

    senior_physician_id         BIGINT,
    senior_physician_name       VARCHAR(64),
    senior_approved_at          TIMESTAMPTZ,
    senior_comment              TEXT,

    pharmacist_id               BIGINT,
    pharmacist_name             VARCHAR(64),
    pharmacy_approved_at        TIMESTAMPTZ,
    pharmacy_comment            TEXT,

    status                      VARCHAR(32)  NOT NULL DEFAULT 'pending_senior',
    rejected_reason             TEXT,
    expires_at                  TIMESTAMPTZ,

    approval_chain_json         JSONB,

    created_at                  TIMESTAMPTZ  DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ  DEFAULT NOW(),
    deleted_at                  TIMESTAMPTZ,
    version                     INT          DEFAULT 0,
    org_id                      BIGINT       NOT NULL DEFAULT 1,
    CONSTRAINT ck_wbasa_status CHECK (
        status IN ('pending_senior','senior_approved','pending_pharmacy','approved','rejected','expired','withdrawn')
    )
);
CREATE UNIQUE INDEX IF NOT EXISTS uk_wbasa_med_req
    ON wb_antibiotic_special_approval(medication_request_id)
    WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_wbasa_status_created
    ON wb_antibiotic_special_approval(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_wbasa_patient
    ON wb_antibiotic_special_approval(patient_id);

COMMENT ON TABLE wb_antibiotic_special_approval IS '工作台 · 抗菌药特殊使用级审批（申请→上级→药学）';

-- 3. encounter 临床扩展字段
ALTER TABLE cdr_encounter ADD COLUMN IF NOT EXISTS attending_physician_id    BIGINT;
ALTER TABLE cdr_encounter ADD COLUMN IF NOT EXISTS attending_physician_name  VARCHAR(64);
ALTER TABLE cdr_encounter ADD COLUMN IF NOT EXISTS previous_encounter_id     BIGINT;
ALTER TABLE cdr_encounter ADD COLUMN IF NOT EXISTS days_since_last_discharge INT;
ALTER TABLE cdr_encounter ADD COLUMN IF NOT EXISTS discharge_disposition     VARCHAR(32);
ALTER TABLE cdr_encounter ADD COLUMN IF NOT EXISTS death_at                  TIMESTAMPTZ;

ALTER TABLE cdr_encounter DROP CONSTRAINT IF EXISTS ck_cdr_enc_disposition;
ALTER TABLE cdr_encounter ADD CONSTRAINT ck_cdr_enc_disposition CHECK (
    discharge_disposition IS NULL OR
    discharge_disposition IN ('improved','cured','transferred','dead','left_against_medical_advice','other')
);

-- 4. patient_ext 临床扩展（妊娠 / 哺乳 / 母婴关联）
ALTER TABLE cdr_patient_ext ADD COLUMN IF NOT EXISTS pregnancy_status            VARCHAR(16);
ALTER TABLE cdr_patient_ext ADD COLUMN IF NOT EXISTS pregnancy_gestational_week  INT;
ALTER TABLE cdr_patient_ext ADD COLUMN IF NOT EXISTS expected_delivery_date      DATE;
ALTER TABLE cdr_patient_ext ADD COLUMN IF NOT EXISTS mother_patient_id           BIGINT;

ALTER TABLE cdr_patient_ext DROP CONSTRAINT IF EXISTS ck_cdr_pe_pregnancy;
ALTER TABLE cdr_patient_ext ADD CONSTRAINT ck_cdr_pe_pregnancy CHECK (
    pregnancy_status IS NULL OR
    pregnancy_status IN ('not_pregnant','pregnant','breastfeeding','postpartum','unknown')
);

-- 5. 微生物耐药机制专列（之前都在 sensitivity_json 不好索引）
ALTER TABLE cdr_microbiology
    ADD COLUMN IF NOT EXISTS resistance_mechanisms_json JSONB DEFAULT '[]';
CREATE INDEX IF NOT EXISTS idx_cdr_micro_resistance
    ON cdr_microbiology USING gin (resistance_mechanisms_json);

-- 6. 患者姓名加密列（过渡期共存：name 明文逐步迁移到 name_encrypted）
ALTER TABLE cdr_patient ADD COLUMN IF NOT EXISTS name_encrypted   VARCHAR(512);
ALTER TABLE cdr_patient ADD COLUMN IF NOT EXISTS name_first_char  VARCHAR(8);
CREATE INDEX IF NOT EXISTS idx_cdr_patient_name_first_char
    ON cdr_patient(name_first_char);
