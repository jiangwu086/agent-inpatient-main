-- ============================================================================
-- V17 · CDR 域扩展：镜像层元数据列 + 子资源表（病程 / 出入量 / 手术 / 微生物 / 患者扩展）
-- 合同 §2.2 + §0.A
-- ============================================================================

-- 1. 镜像层元数据列（已存在跳过）
-- cdr_patient
ALTER TABLE cdr_patient ADD COLUMN IF NOT EXISTS sync_version VARCHAR(32);
ALTER TABLE cdr_patient ADD COLUMN IF NOT EXISTS synced_at    TIMESTAMPTZ;
-- source_system / source_id 已在 V4 存在

-- cdr_encounter
ALTER TABLE cdr_encounter ADD COLUMN IF NOT EXISTS source_system VARCHAR(64);
ALTER TABLE cdr_encounter ADD COLUMN IF NOT EXISTS synced_at    TIMESTAMPTZ;
ALTER TABLE cdr_encounter ADD COLUMN IF NOT EXISTS sync_version VARCHAR(32);
ALTER TABLE cdr_encounter ADD COLUMN IF NOT EXISTS created_by   BIGINT;
ALTER TABLE cdr_encounter ADD COLUMN IF NOT EXISTS updated_by   BIGINT;

-- cdr_condition
ALTER TABLE cdr_condition ADD COLUMN IF NOT EXISTS source_system VARCHAR(64);
ALTER TABLE cdr_condition ADD COLUMN IF NOT EXISTS source_id     VARCHAR(128);
ALTER TABLE cdr_condition ADD COLUMN IF NOT EXISTS synced_at     TIMESTAMPTZ;
ALTER TABLE cdr_condition ADD COLUMN IF NOT EXISTS sync_version  VARCHAR(32);

-- cdr_medication_request
ALTER TABLE cdr_medication_request ADD COLUMN IF NOT EXISTS source_system VARCHAR(64);
ALTER TABLE cdr_medication_request ADD COLUMN IF NOT EXISTS synced_at     TIMESTAMPTZ;
ALTER TABLE cdr_medication_request ADD COLUMN IF NOT EXISTS sync_version  VARCHAR(32);
ALTER TABLE cdr_medication_request ADD COLUMN IF NOT EXISTS created_by    BIGINT;
ALTER TABLE cdr_medication_request ADD COLUMN IF NOT EXISTS updated_by    BIGINT;

-- cdr_medication_administration
ALTER TABLE cdr_medication_administration ADD COLUMN IF NOT EXISTS source_system VARCHAR(64);
ALTER TABLE cdr_medication_administration ADD COLUMN IF NOT EXISTS source_id     VARCHAR(128);
ALTER TABLE cdr_medication_administration ADD COLUMN IF NOT EXISTS synced_at     TIMESTAMPTZ;
ALTER TABLE cdr_medication_administration ADD COLUMN IF NOT EXISTS sync_version  VARCHAR(32);

-- cdr_observation
ALTER TABLE cdr_observation ADD COLUMN IF NOT EXISTS source_system VARCHAR(64);
ALTER TABLE cdr_observation ADD COLUMN IF NOT EXISTS synced_at     TIMESTAMPTZ;
ALTER TABLE cdr_observation ADD COLUMN IF NOT EXISTS sync_version  VARCHAR(32);

-- cdr_allergy_intolerance
ALTER TABLE cdr_allergy_intolerance ADD COLUMN IF NOT EXISTS source_system VARCHAR(64);
ALTER TABLE cdr_allergy_intolerance ADD COLUMN IF NOT EXISTS source_id     VARCHAR(128);
ALTER TABLE cdr_allergy_intolerance ADD COLUMN IF NOT EXISTS synced_at     TIMESTAMPTZ;
ALTER TABLE cdr_allergy_intolerance ADD COLUMN IF NOT EXISTS sync_version  VARCHAR(32);

-- cdr_diagnostic_report
ALTER TABLE cdr_diagnostic_report ADD COLUMN IF NOT EXISTS source_system VARCHAR(64);
ALTER TABLE cdr_diagnostic_report ADD COLUMN IF NOT EXISTS synced_at     TIMESTAMPTZ;
ALTER TABLE cdr_diagnostic_report ADD COLUMN IF NOT EXISTS sync_version  VARCHAR(32);

-- 2. 病历号独立列（合同 A2 修订）
ALTER TABLE cdr_encounter ADD COLUMN IF NOT EXISTS hospitalization_no VARCHAR(32);
CREATE INDEX IF NOT EXISTS idx_cdr_encounter_hzno ON cdr_encounter(hospitalization_no);

-- 3. PatientMedication.aiFlag / aiNote GIN 索引（合同 A2）
CREATE INDEX IF NOT EXISTS idx_cdr_med_req_extension ON cdr_medication_request USING gin (extension_json);

-- 4. 统一观察值大小写 + CHECK
UPDATE cdr_observation SET code = lower(code) WHERE code != lower(code);
ALTER TABLE cdr_observation DROP CONSTRAINT IF EXISTS ck_cdr_obs_code_lower;
ALTER TABLE cdr_observation ADD CONSTRAINT ck_cdr_obs_code_lower CHECK (code = lower(code));

-- 5. 新增子表

-- 5.1 cdr_progress_note 病程记录
CREATE TABLE IF NOT EXISTS cdr_progress_note (
    id              BIGINT       PRIMARY KEY,
    encounter_id    BIGINT,
    patient_id      BIGINT       NOT NULL,
    recorded_at     TIMESTAMPTZ  NOT NULL,
    category        VARCHAR(32),
    title           VARCHAR(128),
    content         TEXT,
    author_id       BIGINT,
    author_name     VARCHAR(64),
    source_system   VARCHAR(64),
    source_id       VARCHAR(128),
    synced_at       TIMESTAMPTZ,
    sync_version    VARCHAR(32),
    extension_json  JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    org_id          BIGINT       NOT NULL DEFAULT 1,
    deleted_at      TIMESTAMPTZ,
    CONSTRAINT ck_cdr_pn_category CHECK (
        category IS NULL OR category IN (
            'first_record','daily','consultation','superior_round','rescue','discharge_summary','transfer','other'
        )
    )
);
CREATE INDEX IF NOT EXISTS idx_cdr_pn_patient ON cdr_progress_note(patient_id, recorded_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_cdr_pn_encounter ON cdr_progress_note(encounter_id, recorded_at DESC) WHERE deleted_at IS NULL;

-- 5.2 cdr_intake_output 出入量
CREATE TABLE IF NOT EXISTS cdr_intake_output (
    id              BIGINT       PRIMARY KEY,
    encounter_id    BIGINT,
    patient_id      BIGINT       NOT NULL,
    date            DATE         NOT NULL,
    intake_oral_ml  INTEGER,
    intake_iv_ml    INTEGER,
    intake_total_ml INTEGER,
    output_urine_ml INTEGER,
    output_drain_ml INTEGER,
    output_total_ml INTEGER,
    balance_ml      INTEGER,
    crrt_volume_ml  INTEGER,
    source_system   VARCHAR(64),
    source_id       VARCHAR(128),
    synced_at       TIMESTAMPTZ,
    sync_version    VARCHAR(32),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    org_id          BIGINT       NOT NULL DEFAULT 1,
    deleted_at      TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_cdr_io_patient_date ON cdr_intake_output(patient_id, date DESC) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cdr_io_patient_date ON cdr_intake_output(patient_id, date) WHERE deleted_at IS NULL;

-- 5.3 cdr_surgery 手术
CREATE TABLE IF NOT EXISTS cdr_surgery (
    id              BIGINT       PRIMARY KEY,
    encounter_id    BIGINT,
    patient_id      BIGINT       NOT NULL,
    surgery_date    TIMESTAMPTZ  NOT NULL,
    surgery_name    VARCHAR(256) NOT NULL,
    surgery_code    VARCHAR(64),
    surgeon_id      BIGINT,
    surgeon_name    VARCHAR(64),
    anesthesia_type VARCHAR(32),
    asa_grade       VARCHAR(8),
    duration_min    INTEGER,
    findings        TEXT,
    source_system   VARCHAR(64),
    source_id       VARCHAR(128),
    synced_at       TIMESTAMPTZ,
    sync_version    VARCHAR(32),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    org_id          BIGINT       NOT NULL DEFAULT 1,
    deleted_at      TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_cdr_surgery_patient ON cdr_surgery(patient_id, surgery_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_cdr_surgery_encounter ON cdr_surgery(encounter_id);

-- 5.4 cdr_microbiology 微生物
CREATE TABLE IF NOT EXISTS cdr_microbiology (
    id                BIGINT       PRIMARY KEY,
    patient_id        BIGINT       NOT NULL,
    encounter_id      BIGINT,
    specimen_type     VARCHAR(64),
    collected_at      TIMESTAMPTZ,
    reported_at       TIMESTAMPTZ,
    method            VARCHAR(32),
    organism          VARCHAR(128),
    colony_count      VARCHAR(32),
    sensitivity_json  JSONB        NOT NULL DEFAULT '[]'::jsonb,
    interpretation    TEXT,
    source_system     VARCHAR(64),
    source_id         VARCHAR(128),
    synced_at         TIMESTAMPTZ,
    sync_version      VARCHAR(32),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    org_id            BIGINT       NOT NULL DEFAULT 1,
    deleted_at        TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_cdr_micro_patient ON cdr_microbiology(patient_id, collected_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_cdr_micro_encounter ON cdr_microbiology(encounter_id);

-- 5.5 cdr_patient_ext 患者扩展
CREATE TABLE IF NOT EXISTS cdr_patient_ext (
    patient_id              BIGINT      PRIMARY KEY,
    risk_level              VARCHAR(16),
    marriage                VARCHAR(16),
    blood_type              VARCHAR(8),
    rh                      VARCHAR(8),
    occupation              VARCHAR(64),
    address                 TEXT,
    emergency_contact_name  VARCHAR(64),
    emergency_contact_relation VARCHAR(32),
    emergency_contact_phone VARCHAR(32),
    insurance_type          VARCHAR(32),
    admission_route         VARCHAR(32),
    chief_complaint         TEXT,
    present_illness         TEXT,
    past_history            TEXT,
    surgical_history        TEXT,
    blood_transfusion       TEXT,
    family_history          TEXT,
    social_history_json     JSONB       NOT NULL DEFAULT '{}'::jsonb,
    marriage_history        TEXT,
    extension_json          JSONB       NOT NULL DEFAULT '{}'::jsonb,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_cdr_patient_ext_risk CHECK (
        risk_level IS NULL OR risk_level IN ('high','medium','low','normal')
    )
);

COMMENT ON TABLE cdr_progress_note    IS 'CDR · 病程记录';
COMMENT ON TABLE cdr_intake_output    IS 'CDR · 出入量（按天）';
COMMENT ON TABLE cdr_surgery          IS 'CDR · 手术';
COMMENT ON TABLE cdr_microbiology     IS 'CDR · 微生物培养';
COMMENT ON TABLE cdr_patient_ext      IS 'CDR · 患者扩展信息（病史/紧急联系人/医保等）';
