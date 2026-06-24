-- V65 · 给所有 agent 至少一个 version + 一条 trigger_rule
-- 智能体详情页面"版本历史"和"触发规则"为空 — bug。

INSERT INTO agent_version (id, agent_id, version, prompt_inline, model, temperature, max_tokens, change_note, published_at)
SELECT (50000 + a.id)::bigint,
       a.id, 1,
       '你是临床药师，请基于患者档案做专业判断。',
       'Qwen2.5-32B-Instruct', 0.2, 2048, '初版', NOW()
  FROM agent a
 WHERE a.deleted_at IS NULL
   AND NOT EXISTS (SELECT 1 FROM agent_version v WHERE v.agent_id = a.id);

-- 回填 agent.current_version_id
UPDATE agent SET current_version_id = (50000 + id)::bigint WHERE current_version_id IS NULL AND deleted_at IS NULL;

-- agent_trigger_rule: 每个 agent 一条 manual trigger
INSERT INTO agent_trigger_rule (agent_id, rule_type, enabled, conditions_json)
SELECT a.id, 'manual', true,
       jsonb_build_object('description', '人工触发：药师在工作台手动执行')::jsonb
  FROM agent a
 WHERE a.deleted_at IS NULL
   AND NOT EXISTS (SELECT 1 FROM agent_trigger_rule r WHERE r.agent_id = a.id);
