-- V80 · 清理早期演示智能体 / 智能体组 / Prompt 模板
-- 只保留当前真实业务链路：abx-rx-review（抗菌药审方智能体）。

WITH fake_agents AS (
    SELECT id
    FROM agent
    WHERE deleted_at IS NULL
      AND code IN (
          'agent-ward-round',
          'agent-mtm-plan',
          'agent-discharge-edu',
          'agent-tdm-interp',
          'agent-indiv-dose'
      )
),
fake_execs AS (
    SELECT id
    FROM agent_execution
    WHERE agent_id IN (SELECT id FROM fake_agents)
)
DELETE FROM agent_execution_context_log
WHERE execution_id IN (SELECT id FROM fake_execs);

WITH fake_agents AS (
    SELECT id
    FROM agent
    WHERE deleted_at IS NULL
      AND code IN (
          'agent-ward-round',
          'agent-mtm-plan',
          'agent-discharge-edu',
          'agent-tdm-interp',
          'agent-indiv-dose'
      )
),
fake_execs AS (
    SELECT id
    FROM agent_execution
    WHERE agent_id IN (SELECT id FROM fake_agents)
)
DELETE FROM agent_execution_step
WHERE execution_id IN (SELECT id FROM fake_execs);

WITH fake_agents AS (
    SELECT id
    FROM agent
    WHERE deleted_at IS NULL
      AND code IN (
          'agent-ward-round',
          'agent-mtm-plan',
          'agent-discharge-edu',
          'agent-tdm-interp',
          'agent-indiv-dose'
      )
)
UPDATE agent_execution
SET deleted_at = NOW(),
    status = CASE WHEN status IN ('running', 'pending') THEN 'cancelled' ELSE status END
WHERE deleted_at IS NULL
  AND agent_id IN (SELECT id FROM fake_agents);

WITH fake_agents AS (
    SELECT id
    FROM agent
    WHERE deleted_at IS NULL
      AND code IN (
          'agent-ward-round',
          'agent-mtm-plan',
          'agent-discharge-edu',
          'agent-tdm-interp',
          'agent-indiv-dose'
      )
)
UPDATE wb_execution_batch
SET deleted_at = NOW(),
    status = CASE WHEN status IN ('running', 'pending') THEN 'paused' ELSE status END,
    updated_at = NOW()
WHERE deleted_at IS NULL
  AND agent_id IN (SELECT id FROM fake_agents);

WITH fake_agents AS (
    SELECT id
    FROM agent
    WHERE deleted_at IS NULL
      AND code IN (
          'agent-ward-round',
          'agent-mtm-plan',
          'agent-discharge-edu',
          'agent-tdm-interp',
          'agent-indiv-dose'
      )
)
DELETE FROM cohort_run
WHERE agent_id IN (SELECT id FROM fake_agents);

WITH fake_agents AS (
    SELECT id
    FROM agent
    WHERE deleted_at IS NULL
      AND code IN (
          'agent-ward-round',
          'agent-mtm-plan',
          'agent-discharge-edu',
          'agent-tdm-interp',
          'agent-indiv-dose'
      )
)
DELETE FROM agent_daily_stat
WHERE agent_id IN (SELECT id FROM fake_agents);

WITH fake_agents AS (
    SELECT id
    FROM agent
    WHERE deleted_at IS NULL
      AND code IN (
          'agent-ward-round',
          'agent-mtm-plan',
          'agent-discharge-edu',
          'agent-tdm-interp',
          'agent-indiv-dose'
      )
)
DELETE FROM agent_skill_ref
WHERE agent_id IN (SELECT id FROM fake_agents);

WITH fake_agents AS (
    SELECT id
    FROM agent
    WHERE deleted_at IS NULL
      AND code IN (
          'agent-ward-round',
          'agent-mtm-plan',
          'agent-discharge-edu',
          'agent-tdm-interp',
          'agent-indiv-dose'
      )
)
UPDATE agent_trigger_rule
SET deleted_at = NOW()
WHERE deleted_at IS NULL
  AND agent_id IN (SELECT id FROM fake_agents);

WITH fake_agents AS (
    SELECT id
    FROM agent
    WHERE deleted_at IS NULL
      AND code IN (
          'agent-ward-round',
          'agent-mtm-plan',
          'agent-discharge-edu',
          'agent-tdm-interp',
          'agent-indiv-dose'
      )
)
DELETE FROM agent_version
WHERE agent_id IN (SELECT id FROM fake_agents);

UPDATE agent
SET deleted_at = NOW(),
    status = 'archived',
    updated_at = NOW()
WHERE deleted_at IS NULL
  AND code IN (
      'agent-ward-round',
      'agent-mtm-plan',
      'agent-discharge-edu',
      'agent-tdm-interp',
      'agent-indiv-dose'
  );

WITH fake_groups AS (
    SELECT id
    FROM agent_group
    WHERE deleted_at IS NULL
      AND code IN (
          'group-cap-bundle',
          'group-discharge-bundle',
          'group-icu-monitor'
      )
)
UPDATE agent_group_node
SET deleted_at = NOW()
WHERE deleted_at IS NULL
  AND group_id IN (SELECT id FROM fake_groups);

WITH fake_groups AS (
    SELECT id
    FROM agent_group
    WHERE deleted_at IS NULL
      AND code IN (
          'group-cap-bundle',
          'group-discharge-bundle',
          'group-icu-monitor'
      )
)
UPDATE agent_group_edge
SET deleted_at = NOW()
WHERE deleted_at IS NULL
  AND group_id IN (SELECT id FROM fake_groups);

UPDATE agent_group
SET deleted_at = NOW(),
    status = 'archived',
    updated_at = NOW()
WHERE deleted_at IS NULL
  AND code IN (
      'group-cap-bundle',
      'group-discharge-bundle',
      'group-icu-monitor'
  );

WITH fake_prompts AS (
    SELECT id
    FROM prompt_template
    WHERE deleted_at IS NULL
      AND code IN (
          'pt-rx-review',
          'pt-ward-round',
          'pt-mtm-plan',
          'pt-discharge-edu',
          'pt-tdm-interp',
          'pt-adr-eval'
      )
)
DELETE FROM prompt_test_case
WHERE template_id IN (SELECT id FROM fake_prompts);

WITH fake_prompts AS (
    SELECT id
    FROM prompt_template
    WHERE deleted_at IS NULL
      AND code IN (
          'pt-rx-review',
          'pt-ward-round',
          'pt-mtm-plan',
          'pt-discharge-edu',
          'pt-tdm-interp',
          'pt-adr-eval'
      )
)
DELETE FROM prompt_template_version
WHERE template_id IN (SELECT id FROM fake_prompts);

UPDATE prompt_template
SET current_version_id = NULL,
    deleted_at = NOW(),
    updated_at = NOW()
WHERE deleted_at IS NULL
  AND code IN (
      'pt-rx-review',
      'pt-ward-round',
      'pt-mtm-plan',
      'pt-discharge-edu',
      'pt-tdm-interp',
      'pt-adr-eval'
  );
