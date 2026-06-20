-- V72 · agent_execution 加药师决策字段
-- 药师点 通过/退改/驳回 后落库，刷新后报告归类到 已确认 / 退改 / 驳回 区。
-- 配合 V71 (deleted_at)，agent_execution 现在承担"AI 报告"的状态机。

ALTER TABLE agent_execution
  ADD COLUMN IF NOT EXISTS decision        varchar(16),
  ADD COLUMN IF NOT EXISTS decision_by     bigint,
  ADD COLUMN IF NOT EXISTS decision_by_name varchar(64),
  ADD COLUMN IF NOT EXISTS decision_at     timestamptz,
  ADD COLUMN IF NOT EXISTS decision_reason text;

ALTER TABLE agent_execution
  DROP CONSTRAINT IF EXISTS ck_agent_execution_decision;
ALTER TABLE agent_execution
  ADD CONSTRAINT ck_agent_execution_decision
  CHECK (decision IS NULL OR decision IN ('approve','revise','reject'));

CREATE INDEX IF NOT EXISTS idx_agent_execution_decision
  ON agent_execution (patient_id, decision)
  WHERE deleted_at IS NULL;
