-- ============================================================================
-- V4 · CDR 域：标准化患者档案 (FHIR R4 子集)
-- ============================================================================

CREATE TABLE cdr_patient (
    id              BIGINT       PRIMARY KEY,
    tenant_id       BIGINT       NOT NULL DEFAULT 1,
    mrn             VARCHAR(64)  NOT NULL,
    source_id       VARCHAR(128),
    source_system   VARCHAR(64),
    name            VARCHAR(64)  NOT NULL,
    name_pinyin     VARCHAR(128),
    id_card_hash    VARCHAR(64),
    id_card_last4   CHAR(4),
    gender          VARCHAR(16)  NOT NULL DEFAULT 'unknown',
    birth_date      DATE,
    phone_encrypted VARCHAR(512),
    address_encrypted TEXT,
    height_cm       DECIMAL(5,2),
    weight_kg       DECIMAL(5,2),
    ethnicity       VARCHAR(32),
    marital_status  VARCHAR(16),
    occupation      VARCHAR(64),
    extension_json  JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by      BIGINT,
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by      BIGINT,
    deleted_at      TIMESTAMPTZ,
    version         INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT ck_cdr_patient_gender CHECK (gender IN ('male','female','other','unknown'))
);
CREATE UNIQUE INDEX uk_cdr_patient_mrn ON cdr_patient(tenant_id, mrn) WHERE deleted_at IS NULL;
CREATE INDEX idx_cdr_patient_source ON cdr_patient(source_system, source_id);
CREATE INDEX idx_cdr_patient_name_pinyin ON cdr_patient(name_pinyin);

CREATE TABLE cdr_encounter (
    id                  BIGINT       PRIMARY KEY,
    patient_id          BIGINT       NOT NULL,
    source_id           VARCHAR(128),
    class               VARCHAR(16)  NOT NULL DEFAULT 'inpatient',
    status              VARCHAR(16)  NOT NULL DEFAULT 'in_progress',
    admit_dept_id       BIGINT,
    current_dept_id     BIGINT,
    bed_no              VARCHAR(32),
    admitted_at         TIMESTAMPTZ,
    discharged_at       TIMESTAMPTZ,
    length_of_stay_days INTEGER,
    admit_diagnosis     TEXT,
    chief_complaint     TEXT,
    discharge_summary   TEXT,
    extension_json      JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    version             INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT ck_cdr_encounter_class CHECK (
        class IN ('inpatient','outpatient','emergency','daycare')
    ),
    CONSTRAINT ck_cdr_encounter_status CHECK (
        status IN ('planned','in_progress','discharged','cancelled')
    )
);
CREATE INDEX idx_cdr_encounter_patient ON cdr_encounter(patient_id, admitted_at DESC);
CREATE INDEX idx_cdr_encounter_dept_status ON cdr_encounter(current_dept_id, status)
    WHERE status = 'in_progress';
CREATE INDEX idx_cdr_encounter_admitted_at ON cdr_encounter(admitted_at DESC);

CREATE TABLE cdr_condition (
    id            BIGINT       PRIMARY KEY,
    patient_id    BIGINT       NOT NULL,
    encounter_id  BIGINT,
    icd10_code    VARCHAR(32),
    icd10_label   VARCHAR(256),
    source_code   VARCHAR(64),
    source_label  VARCHAR(256),
    category      VARCHAR(32)  NOT NULL DEFAULT 'secondary',
    status        VARCHAR(16)  NOT NULL DEFAULT 'active',
    onset_date    DATE,
    recorded_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    extension_json JSONB       NOT NULL DEFAULT '{}'::jsonb,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at    TIMESTAMPTZ
);
CREATE INDEX idx_cdr_condition_patient ON cdr_condition(patient_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_cdr_condition_icd ON cdr_condition(icd10_code) WHERE deleted_at IS NULL;

CREATE TABLE cdr_medication_request (
    id                BIGINT       PRIMARY KEY,
    patient_id        BIGINT       NOT NULL,
    encounter_id      BIGINT,
    source_id         VARCHAR(128),
    drug_code         VARCHAR(64),
    drug_name         VARCHAR(256) NOT NULL,
    atc_code          VARCHAR(32),
    nrcm_code         VARCHAR(64),
    dosage            DECIMAL(10,3),
    dosage_unit       VARCHAR(16),
    frequency         VARCHAR(32),
    route             VARCHAR(32),
    duration_days     INTEGER,
    start_at          TIMESTAMPTZ,
    end_at            TIMESTAMPTZ,
    status            VARCHAR(16)  NOT NULL DEFAULT 'draft',
    prescriber_id     BIGINT,
    prescriber_name   VARCHAR(64),
    review_required   BOOLEAN      NOT NULL DEFAULT TRUE,
    review_status     VARCHAR(16)  NOT NULL DEFAULT 'pending',
    note              TEXT,
    extension_json    JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at        TIMESTAMPTZ,
    version           INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT ck_cdr_med_req_status CHECK (
        status IN ('draft','active','on_hold','completed','cancelled')
    ),
    CONSTRAINT ck_cdr_med_req_review CHECK (
        review_status IN ('pending','approved','rejected','amendment_requested','not_required')
    )
);
CREATE INDEX idx_cdr_med_req_patient_start ON cdr_medication_request(patient_id, start_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_cdr_med_req_review_pending ON cdr_medication_request(review_status, start_at) WHERE review_status='pending';
CREATE INDEX idx_cdr_med_req_atc ON cdr_medication_request(atc_code);
CREATE INDEX idx_cdr_med_req_encounter ON cdr_medication_request(encounter_id);

CREATE TABLE cdr_medication_administration (
    id                BIGINT       PRIMARY KEY,
    medication_request_id BIGINT   NOT NULL,
    patient_id        BIGINT       NOT NULL,
    encounter_id      BIGINT,
    actual_dosage     DECIMAL(10,3),
    actual_unit       VARCHAR(16),
    administered_at   TIMESTAMPTZ  NOT NULL,
    administered_by   BIGINT,
    status            VARCHAR(16)  NOT NULL DEFAULT 'completed',
    note              TEXT,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at        TIMESTAMPTZ
);
CREATE INDEX idx_cdr_med_adm_request ON cdr_medication_administration(medication_request_id, administered_at);
CREATE INDEX idx_cdr_med_adm_patient ON cdr_medication_administration(patient_id, administered_at DESC);

CREATE TABLE cdr_observation (
    id                  BIGINT       PRIMARY KEY,
    patient_id          BIGINT       NOT NULL,
    encounter_id        BIGINT,
    code                VARCHAR(64)  NOT NULL,
    label               VARCHAR(128),
    category            VARCHAR(32)  NOT NULL DEFAULT 'lab',
    value_quantity      DECIMAL(15,4),
    value_unit          VARCHAR(32),
    value_string        TEXT,
    reference_range_low DECIMAL(15,4),
    reference_range_high DECIMAL(15,4),
    abnormal_flag       VARCHAR(16),
    observed_at         TIMESTAMPTZ  NOT NULL,
    source_id           VARCHAR(128),
    extension_json      JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    CONSTRAINT ck_cdr_obs_category CHECK (
        category IN ('lab','vital_sign','imaging','social','exam')
    ),
    CONSTRAINT ck_cdr_obs_abnormal CHECK (
        abnormal_flag IS NULL OR abnormal_flag IN ('normal','low','high','critical_low','critical_high')
    )
);
CREATE INDEX idx_cdr_obs_patient_code_obs ON cdr_observation(patient_id, code, observed_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_cdr_obs_abnormal ON cdr_observation(patient_id, abnormal_flag, observed_at DESC)
    WHERE abnormal_flag IN ('critical_low','critical_high');

CREATE TABLE cdr_allergy_intolerance (
    id               BIGINT       PRIMARY KEY,
    patient_id       BIGINT       NOT NULL,
    substance_code   VARCHAR(64),
    substance_label  VARCHAR(256) NOT NULL,
    type             VARCHAR(16)  NOT NULL DEFAULT 'allergy',
    severity         VARCHAR(16),
    reaction         TEXT,
    recorded_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    extension_json   JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at       TIMESTAMPTZ,
    CONSTRAINT ck_cdr_allergy_type CHECK (type IN ('allergy','intolerance')),
    CONSTRAINT ck_cdr_allergy_severity CHECK (
        severity IS NULL OR severity IN ('mild','moderate','severe','life_threatening')
    )
);
CREATE INDEX idx_cdr_allergy_patient ON cdr_allergy_intolerance(patient_id) WHERE deleted_at IS NULL;

CREATE TABLE cdr_diagnostic_report (
    id              BIGINT       PRIMARY KEY,
    patient_id      BIGINT       NOT NULL,
    encounter_id    BIGINT,
    code            VARCHAR(64),
    category        VARCHAR(32),
    report_text     TEXT,
    conclusion      TEXT,
    issued_at       TIMESTAMPTZ,
    attached_doc_url VARCHAR(1024),
    source_id       VARCHAR(128),
    extension_json  JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ
);
CREATE INDEX idx_cdr_diag_report_patient ON cdr_diagnostic_report(patient_id, issued_at DESC);

COMMENT ON TABLE cdr_patient IS 'CDR · 患者主索引';
COMMENT ON TABLE cdr_encounter IS 'CDR · 就诊（住院/门诊/急诊）';
COMMENT ON TABLE cdr_condition IS 'CDR · 诊断';
COMMENT ON TABLE cdr_medication_request IS 'CDR · 医嘱';
COMMENT ON TABLE cdr_medication_administration IS 'CDR · 给药执行';
COMMENT ON TABLE cdr_observation IS 'CDR · 检验 / 生命体征';
COMMENT ON TABLE cdr_allergy_intolerance IS 'CDR · 过敏 / 不耐受';
COMMENT ON TABLE cdr_diagnostic_report IS 'CDR · 检查/检验综合报告';
