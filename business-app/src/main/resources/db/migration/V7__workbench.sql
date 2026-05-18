-- ============================================================================
-- V7 · Workbench 域：药师业务前台表
-- ============================================================================

CREATE TABLE prescription_review (
    id                     BIGINT       PRIMARY KEY,
    tenant_id              BIGINT       NOT NULL DEFAULT 1,
    medication_request_id  BIGINT       NOT NULL,
    patient_id             BIGINT       NOT NULL,
    encounter_id           BIGINT,
    dept_id                BIGINT,
    agent_execution_id     BIGINT,
    ai_risk_level          VARCHAR(16),
    ai_findings_json       JSONB        NOT NULL DEFAULT '[]'::jsonb,
    ai_suggestion          TEXT,
    ai_generated_at        TIMESTAMPTZ,
    review_status          VARCHAR(16)  NOT NULL DEFAULT 'pending',
    reviewer_id            BIGINT,
    reviewed_at            TIMESTAMPTZ,
    reviewer_note          TEXT,
    decision               VARCHAR(16),
    notify_prescriber      BOOLEAN      NOT NULL DEFAULT FALSE,
    sla_due_at             TIMESTAMPTZ,
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    version                INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT ck_rev_risk CHECK (
        ai_risk_level IS NULL OR ai_risk_level IN ('high','medium','low','normal')
    ),
    CONSTRAINT ck_rev_status CHECK (
        review_status IN ('pending','approved','amendment_requested','rejected','expired')
    ),
    CONSTRAINT ck_rev_decision CHECK (
        decision IS NULL OR decision IN ('approve','amend','reject')
    )
);
CREATE INDEX idx_pres_rev_status ON prescription_review(review_status, sla_due_at) WHERE review_status='pending';
CREATE INDEX idx_pres_rev_reviewer ON prescription_review(reviewer_id, reviewed_at DESC);
CREATE INDEX idx_pres_rev_patient ON prescription_review(patient_id, created_at DESC);
CREATE INDEX idx_pres_rev_dept ON prescription_review(dept_id, review_status);

CREATE TABLE monitoring_task (
    id                  BIGINT       PRIMARY KEY,
    tenant_id           BIGINT       NOT NULL DEFAULT 1,
    patient_id          BIGINT       NOT NULL,
    cohort_id           BIGINT,
    agent_id            BIGINT,
    agent_execution_id  BIGINT,
    risk_level          VARCHAR(16),
    status              VARCHAR(16)  NOT NULL DEFAULT 'pending',
    findings_json       JSONB        NOT NULL DEFAULT '[]'::jsonb,
    assigned_to         BIGINT,
    handled_at          TIMESTAMPTZ,
    handled_by          BIGINT,
    handler_note        TEXT,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_mon_task_status CHECK (
        status IN ('pending','in_progress','handled','dismissed','expired')
    ),
    CONSTRAINT ck_mon_task_risk CHECK (
        risk_level IS NULL OR risk_level IN ('high','medium','low','normal')
    )
);
CREATE INDEX idx_mon_task_assigned ON monitoring_task(assigned_to, status, risk_level);
CREATE INDEX idx_mon_task_patient ON monitoring_task(patient_id, created_at DESC);
CREATE INDEX idx_mon_task_cohort ON monitoring_task(cohort_id);

CREATE TABLE adr_report (
    id                    BIGINT       PRIMARY KEY,
    tenant_id             BIGINT       NOT NULL DEFAULT 1,
    patient_id            BIGINT       NOT NULL,
    medication_request_id BIGINT,
    suspected_drug        VARCHAR(256) NOT NULL,
    reaction_desc         TEXT,
    severity              VARCHAR(16),
    causality             VARCHAR(32),
    reporter_id           BIGINT,
    reported_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    status                VARCHAR(16)  NOT NULL DEFAULT 'draft',
    follow_up_required    BOOLEAN      NOT NULL DEFAULT FALSE,
    follow_up_at          TIMESTAMPTZ,
    national_submitted    BOOLEAN      NOT NULL DEFAULT FALSE,
    extension_json        JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    deleted_at            TIMESTAMPTZ,
    CONSTRAINT ck_adr_severity CHECK (
        severity IS NULL OR severity IN ('mild','moderate','severe','life_threatening')
    ),
    CONSTRAINT ck_adr_status CHECK (
        status IN ('draft','submitted','closed','withdrawn')
    )
);
CREATE INDEX idx_adr_patient ON adr_report(patient_id);
CREATE INDEX idx_adr_reporter ON adr_report(reporter_id, reported_at DESC);

CREATE TABLE discharge_education (
    id                      BIGINT       PRIMARY KEY,
    tenant_id               BIGINT       NOT NULL DEFAULT 1,
    patient_id              BIGINT       NOT NULL,
    encounter_id            BIGINT,
    agent_execution_id      BIGINT,
    content_json            JSONB        NOT NULL DEFAULT '{}'::jsonb,
    language_level          VARCHAR(16)  NOT NULL DEFAULT 'intermediate',
    delivered_channels      TEXT[]       NOT NULL DEFAULT '{}',
    delivered_at            TIMESTAMPTZ,
    patient_acknowledged    BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_edu_lang CHECK (language_level IN ('basic','intermediate','advanced'))
);
CREATE INDEX idx_dis_edu_patient ON discharge_education(patient_id, created_at DESC);

COMMENT ON TABLE prescription_review IS '审方单（药师工作台核心）';
COMMENT ON TABLE monitoring_task IS '用药监护任务';
COMMENT ON TABLE adr_report IS '不良反应上报';
COMMENT ON TABLE discharge_education IS '出院教育材料';
