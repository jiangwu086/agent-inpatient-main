-- ============================================================================
-- V31 · Workbench 扩展（接 V18）：execution_batch 补字段 + items 明细 + todo 补字段
-- 合同 §2.3
-- ============================================================================

-- 1) wb_execution_batch 补列
ALTER TABLE wb_execution_batch ADD COLUMN IF NOT EXISTS cohort_run_id            BIGINT;
ALTER TABLE wb_execution_batch ADD COLUMN IF NOT EXISTS attention_count          INTEGER NOT NULL DEFAULT 0;
ALTER TABLE wb_execution_batch ADD COLUMN IF NOT EXISTS estimated_completion_at  TIMESTAMPTZ;
ALTER TABLE wb_execution_batch ADD COLUMN IF NOT EXISTS triggered_by             VARCHAR(32);
ALTER TABLE wb_execution_batch DROP CONSTRAINT IF EXISTS ck_wb_batch_triggered_by;
ALTER TABLE wb_execution_batch ADD CONSTRAINT ck_wb_batch_triggered_by CHECK (
    triggered_by IS NULL OR triggered_by IN ('manual','cron','event','api')
);

-- 2) wb_execution_batch_item：批次明细
CREATE TABLE IF NOT EXISTS wb_execution_batch_item (
    id             BIGSERIAL    PRIMARY KEY,
    batch_id       BIGINT       NOT NULL,
    patient_id     BIGINT       NOT NULL,
    encounter_id   BIGINT,
    execution_id   BIGINT,
    status         VARCHAR(16)  NOT NULL DEFAULT 'pending',
    started_at     TIMESTAMPTZ,
    finished_at    TIMESTAMPTZ,
    duration_ms    INTEGER,
    error_message  TEXT,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    org_id         BIGINT       NOT NULL DEFAULT 1,
    CONSTRAINT ck_webi_status CHECK (status IN (
        'pending','running','done','failed','skipped','attention'
    ))
);
CREATE INDEX IF NOT EXISTS idx_webi_batch    ON wb_execution_batch_item(batch_id, status);
CREATE INDEX IF NOT EXISTS idx_webi_patient  ON wb_execution_batch_item(patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_webi_execution ON wb_execution_batch_item(execution_id);

-- 3) wb_todo_task 补列：resource 通用关联
ALTER TABLE wb_todo_task ADD COLUMN IF NOT EXISTS resource_type VARCHAR(32);
ALTER TABLE wb_todo_task ADD COLUMN IF NOT EXISTS resource_id   BIGINT;
CREATE INDEX IF NOT EXISTS idx_wb_todo_resource ON wb_todo_task(resource_type, resource_id);

COMMENT ON TABLE wb_execution_batch_item IS '批次执行明细：每个患者一条';
