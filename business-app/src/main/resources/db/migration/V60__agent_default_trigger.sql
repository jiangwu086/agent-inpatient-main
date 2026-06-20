-- V60 · agent.trigger_event 默认 manual（null 时 UI 显示 —，违反"不允许占位"规则）
UPDATE agent SET trigger_event = 'manual' WHERE trigger_event IS NULL OR trigger_event = '';
