-- ============================================================================
-- V18 · Workbench 域扩展：业务字段补全 + source 元数据 + 新增聚合/待办/批次表
-- 合同 §2.3 + §0.A
-- ============================================================================

-- 1. prescription_review 业务字段补全
ALTER TABLE prescription_review ADD COLUMN IF NOT EXISTS source_system   VARCHAR(64);
ALTER TABLE prescription_review ADD COLUMN IF NOT EXISTS source_id       VARCHAR(128);
ALTER TABLE prescription_review ADD COLUMN IF NOT EXISTS synced_at       TIMESTAMPTZ;
ALTER TABLE prescription_review ADD COLUMN IF NOT EXISTS ai_agent_id     BIGINT;
ALTER TABLE prescription_review ADD COLUMN IF NOT EXISTS ai_agent_version VARCHAR(32);
ALTER TABLE prescription_review ADD COLUMN IF NOT EXISTS decided_at      TIMESTAMPTZ;
ALTER TABLE prescription_review ADD COLUMN IF NOT EXISTS extension_json  JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE prescription_review ADD COLUMN IF NOT EXISTS deleted_at      TIMESTAMPTZ;
-- 字段别名（合同要求）：ai_findings_json 已存在；这里补加 ai_finding_json 视图列?
-- 保留现有字段；仅补 ALIAS index
CREATE INDEX IF NOT EXISTS idx_pres_rev_ai_agent ON prescription_review(ai_agent_id);
CREATE INDEX IF NOT EXISTS idx_pres_rev_decided_at ON prescription_review(decided_at DESC);

-- 2. monitoring_task 业务字段补全
ALTER TABLE monitoring_task ADD COLUMN IF NOT EXISTS task_type     VARCHAR(32);
ALTER TABLE monitoring_task ADD COLUMN IF NOT EXISTS sla_due_at    TIMESTAMPTZ;
ALTER TABLE monitoring_task ADD COLUMN IF NOT EXISTS origins_json  JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE monitoring_task ADD COLUMN IF NOT EXISTS source_system VARCHAR(64);
ALTER TABLE monitoring_task ADD COLUMN IF NOT EXISTS source_id     VARCHAR(128);
ALTER TABLE monitoring_task ADD COLUMN IF NOT EXISTS synced_at     TIMESTAMPTZ;
ALTER TABLE monitoring_task ADD COLUMN IF NOT EXISTS dept_id       BIGINT;
ALTER TABLE monitoring_task ADD COLUMN IF NOT EXISTS title         VARCHAR(256);
ALTER TABLE monitoring_task ADD COLUMN IF NOT EXISTS description   TEXT;
ALTER TABLE monitoring_task ADD COLUMN IF NOT EXISTS deleted_at    TIMESTAMPTZ;
ALTER TABLE monitoring_task DROP CONSTRAINT IF EXISTS ck_mon_task_type;
ALTER TABLE monitoring_task ADD CONSTRAINT ck_mon_task_type CHECK (
    task_type IS NULL OR task_type IN (
        'monitoring','consultation','mdt','reconciliation','individualized',
        'adr_followup','critical_value','discharge_education','chronic_followup',
        'outpatient_consult','pharmacy_clinic','report_review'
    )
);
CREATE INDEX IF NOT EXISTS idx_mon_task_sla ON monitoring_task(sla_due_at) WHERE status IN ('pending','in_progress');
CREATE INDEX IF NOT EXISTS idx_mon_task_dept ON monitoring_task(dept_id, status);

-- 3. adr_report 字段补全
ALTER TABLE adr_report ADD COLUMN IF NOT EXISTS naranjo_score      INTEGER;
ALTER TABLE adr_report ADD COLUMN IF NOT EXISTS association        VARCHAR(16);
ALTER TABLE adr_report ADD COLUMN IF NOT EXISTS drug_id            BIGINT;
ALTER TABLE adr_report ADD COLUMN IF NOT EXISTS drug_name          VARCHAR(256);
ALTER TABLE adr_report ADD COLUMN IF NOT EXISTS reaction_type      VARCHAR(64);
ALTER TABLE adr_report ADD COLUMN IF NOT EXISTS reaction_onset_at  TIMESTAMPTZ;
ALTER TABLE adr_report ADD COLUMN IF NOT EXISTS source_system      VARCHAR(64);
ALTER TABLE adr_report ADD COLUMN IF NOT EXISTS source_id          VARCHAR(128);
ALTER TABLE adr_report ADD COLUMN IF NOT EXISTS synced_at          TIMESTAMPTZ;
ALTER TABLE adr_report ADD COLUMN IF NOT EXISTS dept_id            BIGINT;
ALTER TABLE adr_report DROP CONSTRAINT IF EXISTS ck_adr_association;
ALTER TABLE adr_report ADD CONSTRAINT ck_adr_association CHECK (
    association IS NULL OR association IN ('certain','probable','possible','unlikely','unrelated')
);
CREATE INDEX IF NOT EXISTS idx_adr_drug ON adr_report(drug_id);
CREATE INDEX IF NOT EXISTS idx_adr_dept ON adr_report(dept_id);

-- 4. discharge_education 字段补全
ALTER TABLE discharge_education ADD COLUMN IF NOT EXISTS target_education_level VARCHAR(16);
ALTER TABLE discharge_education ADD COLUMN IF NOT EXISTS language               VARCHAR(16) NOT NULL DEFAULT 'zh-CN';
ALTER TABLE discharge_education ADD COLUMN IF NOT EXISTS dispatch_status        VARCHAR(16) NOT NULL DEFAULT 'draft';
ALTER TABLE discharge_education ADD COLUMN IF NOT EXISTS sent_at                TIMESTAMPTZ;
ALTER TABLE discharge_education ADD COLUMN IF NOT EXISTS dispatch_channel       VARCHAR(32);
ALTER TABLE discharge_education ADD COLUMN IF NOT EXISTS source_system          VARCHAR(64);
ALTER TABLE discharge_education ADD COLUMN IF NOT EXISTS source_id              VARCHAR(128);
ALTER TABLE discharge_education ADD COLUMN IF NOT EXISTS synced_at              TIMESTAMPTZ;
ALTER TABLE discharge_education ADD COLUMN IF NOT EXISTS dept_id                BIGINT;
ALTER TABLE discharge_education ADD COLUMN IF NOT EXISTS deleted_at             TIMESTAMPTZ;
ALTER TABLE discharge_education DROP CONSTRAINT IF EXISTS ck_dis_edu_status;
ALTER TABLE discharge_education ADD CONSTRAINT ck_dis_edu_status CHECK (
    dispatch_status IN ('draft','generating','generated','sent','acknowledged','failed')
);
ALTER TABLE discharge_education DROP CONSTRAINT IF EXISTS ck_dis_edu_target_lvl;
ALTER TABLE discharge_education ADD CONSTRAINT ck_dis_edu_target_lvl CHECK (
    target_education_level IS NULL OR target_education_level IN ('basic','intermediate','advanced')
);
CREATE INDEX IF NOT EXISTS idx_dis_edu_status ON discharge_education(dispatch_status, created_at DESC);

-- 5. wb_todo_task 通用待办（合同红色 gap）
CREATE TABLE IF NOT EXISTS wb_todo_task (
    id                     BIGINT       PRIMARY KEY,
    task_type              VARCHAR(32)  NOT NULL,
    title                  VARCHAR(256) NOT NULL,
    description            TEXT,
    patient_id             BIGINT,
    encounter_id           BIGINT,
    dept_id                BIGINT,
    attending_physician_id BIGINT,
    risk_level             VARCHAR(16),
    sla_due_at             TIMESTAMPTZ,
    status                 VARCHAR(16)  NOT NULL DEFAULT 'pending',
    assigned_to_id         BIGINT,
    origins_json           JSONB        NOT NULL DEFAULT '[]'::jsonb,
    link_path              VARCHAR(256),
    source_ref_id          BIGINT,
    source_ref_type        VARCHAR(32),
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    org_id                 BIGINT       NOT NULL DEFAULT 1,
    deleted_at             TIMESTAMPTZ,
    CONSTRAINT ck_wb_todo_type CHECK (task_type IN (
        'prescription_review','monitoring','consultation','mdt','reconciliation',
        'individualized','adr_followup','critical_value','discharge_education',
        'chronic_followup','outpatient_consult','pharmacy_clinic','report_review'
    )),
    CONSTRAINT ck_wb_todo_status CHECK (status IN ('pending','in_progress','completed','dismissed')),
    CONSTRAINT ck_wb_todo_risk CHECK (
        risk_level IS NULL OR risk_level IN ('high','medium','low','normal')
    )
);
CREATE INDEX IF NOT EXISTS idx_wb_todo_assigned ON wb_todo_task(assigned_to_id, status, sla_due_at);
CREATE INDEX IF NOT EXISTS idx_wb_todo_dept ON wb_todo_task(dept_id, status);
CREATE INDEX IF NOT EXISTS idx_wb_todo_patient ON wb_todo_task(patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_wb_todo_sla ON wb_todo_task(sla_due_at) WHERE status IN ('pending','in_progress');

-- 6. wb_execution_batch 智能体批量执行
CREATE TABLE IF NOT EXISTS wb_execution_batch (
    id                BIGINT       PRIMARY KEY,
    batch_name        VARCHAR(256) NOT NULL,
    agent_id          BIGINT,
    agent_name        VARCHAR(128),
    agent_category    VARCHAR(64),
    cohort_id         BIGINT,
    cohort_name       VARCHAR(128),
    total_count       INTEGER      NOT NULL DEFAULT 0,
    done_count        INTEGER      NOT NULL DEFAULT 0,
    accepted_count    INTEGER      NOT NULL DEFAULT 0,
    failed_count      INTEGER      NOT NULL DEFAULT 0,
    status            VARCHAR(16)  NOT NULL DEFAULT 'pending',
    progress          NUMERIC(5,4) NOT NULL DEFAULT 0,
    creator_id        BIGINT,
    creator_name      VARCHAR(64),
    dept_id           BIGINT,
    dept_name         VARCHAR(128),
    started_at        TIMESTAMPTZ,
    completed_at      TIMESTAMPTZ,
    last_activity_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    extension_json    JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    org_id            BIGINT       NOT NULL DEFAULT 1,
    deleted_at        TIMESTAMPTZ,
    CONSTRAINT ck_wb_batch_status CHECK (status IN (
        'pending','running','completed','failed','paused'
    ))
);
CREATE INDEX IF NOT EXISTS idx_wb_batch_status ON wb_execution_batch(status, last_activity_at DESC);
CREATE INDEX IF NOT EXISTS idx_wb_batch_dept ON wb_execution_batch(dept_id, status);
CREATE INDEX IF NOT EXISTS idx_wb_batch_creator ON wb_execution_batch(creator_id, created_at DESC);

-- 7. wb_dashboard_summary_daily 聚合表
CREATE TABLE IF NOT EXISTS wb_dashboard_summary_daily (
    dept_id              BIGINT      NOT NULL,
    date                 DATE        NOT NULL,
    total_review         INTEGER     NOT NULL DEFAULT 0,
    total_intercepted    INTEGER     NOT NULL DEFAULT 0,
    total_amend          INTEGER     NOT NULL DEFAULT 0,
    total_reject         INTEGER     NOT NULL DEFAULT 0,
    total_approve        INTEGER     NOT NULL DEFAULT 0,
    total_monitoring     INTEGER     NOT NULL DEFAULT 0,
    total_adr            INTEGER     NOT NULL DEFAULT 0,
    total_discharge_edu  INTEGER     NOT NULL DEFAULT 0,
    token_cost_cents     BIGINT      NOT NULL DEFAULT 0,
    org_id               BIGINT      NOT NULL DEFAULT 1,
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (dept_id, date)
);
CREATE INDEX IF NOT EXISTS idx_wb_summary_date ON wb_dashboard_summary_daily(date DESC);

COMMENT ON TABLE wb_todo_task              IS '工作台 · 通用待办任务（多源聚合 / 直建）';
COMMENT ON TABLE wb_execution_batch        IS '工作台 · 智能体批量执行批次';
COMMENT ON TABLE wb_dashboard_summary_daily IS '工作台 · 日聚合（T+1 落库）';
