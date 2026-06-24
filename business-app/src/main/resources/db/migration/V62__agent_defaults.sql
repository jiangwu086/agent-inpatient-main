-- V62 · agent.priority / stages / trigger_types 默认值
-- 这些 null 时 UI 显示 —，违反"不允许占位"
-- priority 列原本无值，加列；stages 已是 text[]

ALTER TABLE agent
  ADD COLUMN IF NOT EXISTS priority varchar(8);

UPDATE agent SET priority = 'P1' WHERE priority IS NULL OR priority = '';
UPDATE agent SET stages = ARRAY['inpatient'] WHERE stages IS NULL OR cardinality(stages) = 0;
UPDATE agent SET trigger_types = ARRAY['manual'] WHERE trigger_types IS NULL OR cardinality(trigger_types) = 0;
