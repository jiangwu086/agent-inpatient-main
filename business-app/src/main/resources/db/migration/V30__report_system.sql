-- ============================================================================
-- V30 · Report 报告系统：rpt_report / rpt_report_section / rpt_audit_event / rpt_reference
-- 合同 §2.9
-- ============================================================================

CREATE TABLE IF NOT EXISTS rpt_report (
    id                  BIGSERIAL    PRIMARY KEY,
    report_no           VARCHAR(64)  NOT NULL,
    title               VARCHAR(256) NOT NULL,
    type                VARCHAR(32)  NOT NULL,
    version             VARCHAR(16)  NOT NULL DEFAULT 'v1.0',

    agent_id            BIGINT,
    agent_name          VARCHAR(128),
    agent_version       VARCHAR(32),
    patient_id          BIGINT,
    patient_name        VARCHAR(128),
    encounter_id        BIGINT,
    cohort_id           BIGINT,
    cohort_name         VARCHAR(128),
    dept_id             BIGINT,
    dept_name           VARCHAR(128),

    creator_id          BIGINT,
    creator_name        VARCHAR(64),
    reviewer_id         BIGINT,
    reviewer_name       VARCHAR(64),
    publisher_id        BIGINT,
    publisher_name      VARCHAR(64),

    status              VARCHAR(16)  NOT NULL DEFAULT 'draft',
    summary             TEXT,

    view_count          INTEGER      NOT NULL DEFAULT 0,
    download_count      INTEGER      NOT NULL DEFAULT 0,

    extension_json      JSONB        NOT NULL DEFAULT '{}'::jsonb,

    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    submitted_at        TIMESTAMPTZ,
    reviewed_at         TIMESTAMPTZ,
    published_at        TIMESTAMPTZ,
    archived_at         TIMESTAMPTZ,
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,
    version_num         INTEGER      NOT NULL DEFAULT 0,
    org_id              BIGINT       NOT NULL DEFAULT 1,
    CONSTRAINT ck_rpt_type CHECK (type IN (
        'pharmacy_round','consultation','discharge_education','adr_signal','mtm',
        'antibiotic_review','drug_safety','individualized','chronic_followup',
        'tdm_interpretation','reconciliation','custom'
    )),
    CONSTRAINT ck_rpt_status CHECK (status IN (
        'draft','submitted','reviewing','approved','rejected','published','archived'
    ))
);
CREATE UNIQUE INDEX IF NOT EXISTS uk_rpt_no ON rpt_report(report_no) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_rpt_patient_time ON rpt_report(patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rpt_status_created ON rpt_report(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rpt_dept ON rpt_report(dept_id, status);
CREATE INDEX IF NOT EXISTS idx_rpt_cohort ON rpt_report(cohort_id);

CREATE TABLE IF NOT EXISTS rpt_report_section (
    id            BIGSERIAL    PRIMARY KEY,
    report_id     BIGINT       NOT NULL,
    sort_order    INTEGER      NOT NULL DEFAULT 0,
    title         VARCHAR(128),
    content_json  JSONB        NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    org_id        BIGINT       NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_rrs_report ON rpt_report_section(report_id, sort_order);

CREATE TABLE IF NOT EXISTS rpt_audit_event (
    id           BIGSERIAL    PRIMARY KEY,
    report_id    BIGINT       NOT NULL,
    action       VARCHAR(32)  NOT NULL,
    by_user_id   BIGINT,
    by_user_name VARCHAR(64),
    at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    comment      TEXT,
    meta_json    JSONB,
    org_id       BIGINT       NOT NULL DEFAULT 1,
    CONSTRAINT ck_rae_action CHECK (action IN (
        'created','submitted','approved','rejected','published','archived','revised','viewed'
    ))
);
CREATE INDEX IF NOT EXISTS idx_rae_report_time ON rpt_audit_event(report_id, at DESC);

CREATE TABLE IF NOT EXISTS rpt_reference (
    id          BIGSERIAL    PRIMARY KEY,
    report_id   BIGINT       NOT NULL,
    ref_type    VARCHAR(16)  NOT NULL,
    name        VARCHAR(256) NOT NULL,
    detail      TEXT,
    url         VARCHAR(512),
    sort_order  INTEGER      NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    org_id      BIGINT       NOT NULL DEFAULT 1,
    CONSTRAINT ck_rr_type CHECK (ref_type IN (
        'guideline','literature','ai_model','data_source','knowledge_base','custom'
    ))
);
CREATE INDEX IF NOT EXISTS idx_rr_report ON rpt_reference(report_id, sort_order);

COMMENT ON TABLE rpt_report         IS '药学报告（合规留痕主表）';
COMMENT ON TABLE rpt_report_section IS '报告章节正文（JSON 块结构）';
COMMENT ON TABLE rpt_audit_event    IS '报告状态切换审计事件';
COMMENT ON TABLE rpt_reference      IS '报告引用：指南 / 文献 / AI 模型 / 数据源';
