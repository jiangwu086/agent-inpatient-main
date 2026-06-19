-- 住院诊查报告：一个患者一次诊查 = 一行；六步产物各占一个 JSONB 列。
-- 配合 AgentGroupRunner（六步 DAG 执行器）落库；复用 agent_execution / agent_execution_step 审计。
CREATE TABLE inpatient_review_report (
    id              BIGINT      PRIMARY KEY,
    tenant_id       BIGINT      NOT NULL DEFAULT 1,
    patient_id      BIGINT      NOT NULL,
    encounter_id    BIGINT,
    agent_group_id  BIGINT      NOT NULL,
    execution_id    BIGINT,                          -- 关联 agent_execution.id（审计串联）
    batch_item_id   BIGINT,                          -- 关联 wb_execution_batch_item.id（进度回写）
    status          VARCHAR(32) NOT NULL DEFAULT 'running'
                    CHECK (status IN ('running','pending_review','approved','dismissed','failed')),
    current_step    SMALLINT    NOT NULL DEFAULT 0,  -- 跑到第几步（0-6），失败时定位
    -- 六步结构化产物
    timeline_json        JSONB,   -- step1 信息梳理（确定性取数，非 LLM）
    drug_findings_json   JSONB,   -- step2 单药合理性
    interactions_json    JSONB,   -- step3 联合用药 / 重复 / 重整
    effectiveness_json   JSONB,   -- step4 既往用药有效性（命门）
    adverse_signals_json JSONB,   -- step5 不良反应排查
    advice_doctor_json   JSONB,   -- step6 给医生
    advice_patient_json  JSONB,   -- step6 给患者
    -- 人工复核（合规：药师终审才出口）
    reviewer_id     BIGINT,
    reviewer_name   VARCHAR(64),
    reviewed_at     TIMESTAMPTZ,
    reviewer_note   TEXT,
    error_message   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at      TIMESTAMPTZ
);
CREATE INDEX idx_irr_patient ON inpatient_review_report(patient_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_irr_status  ON inpatient_review_report(status)     WHERE deleted_at IS NULL;
CREATE INDEX idx_irr_exec    ON inpatient_review_report(execution_id);

COMMENT ON TABLE inpatient_review_report IS '住院诊查六步整体用药分析报告';
