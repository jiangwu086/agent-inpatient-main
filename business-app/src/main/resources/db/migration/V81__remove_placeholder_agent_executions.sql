-- V81 · 清理 V63 生成的演示 agent_execution
-- 这些记录 id=7000001..7000010，患者/风险/token 均为 seed 展示数据，不代表真实执行。

WITH fake_execs AS (
    SELECT id
    FROM agent_execution
    WHERE id BETWEEN 7000001 AND 7000010
)
DELETE FROM agent_execution_context_log
WHERE execution_id IN (SELECT id FROM fake_execs);

WITH fake_execs AS (
    SELECT id
    FROM agent_execution
    WHERE id BETWEEN 7000001 AND 7000010
)
DELETE FROM agent_execution_step
WHERE execution_id IN (SELECT id FROM fake_execs);

UPDATE agent_execution
SET deleted_at = NOW()
WHERE deleted_at IS NULL
  AND id BETWEEN 7000001 AND 7000010;
