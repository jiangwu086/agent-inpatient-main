-- V74 · 修 wb_execution_batch.progress 列类型
-- 原 numeric(5,4) 只能存 0-9.9999；AgentRunner 写 100.00（百分比），溢出抛 numeric field overflow
-- 导致 batch 收尾 UPDATE 失败 → cohort_run 永远 pending / success_count=0
ALTER TABLE wb_execution_batch ALTER COLUMN progress TYPE numeric(5,2);
