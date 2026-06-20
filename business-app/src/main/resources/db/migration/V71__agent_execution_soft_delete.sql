-- V71 · agent_execution 加软删除字段
-- 患者档案"AI 报告记录"删除按钮通过 UPDATE deleted_at 实现。

ALTER TABLE agent_execution
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_agent_execution_not_deleted
  ON agent_execution (patient_id, started_at DESC)
  WHERE deleted_at IS NULL;
