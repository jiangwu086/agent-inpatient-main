-- ============================================================================
-- V26 · Agent 域扩展（B3）：DAG 边表 / Skill 关联 / 触发规则 / 日聚合 / 执行上下文日志
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. agent / agent_version 补列
-- ----------------------------------------------------------------------------
-- agent 表的 business_category 在 V14 已加；这里只补 trigger_event 之外的可能缺列
ALTER TABLE agent ADD COLUMN IF NOT EXISTS owner_user_id BIGINT;
-- 兼容旧字段名（V14 已有 business_category；忽略重复 add 时的 IF NOT EXISTS）

-- agent_version 部分列在 V6 已有（prompt_template_id / canary_pct），这里补缺失
ALTER TABLE agent_version ADD COLUMN IF NOT EXISTS llm_model VARCHAR(64);
-- canary_percent 是合同要求的字段名；如果已有 canary_pct 则映射保留
ALTER TABLE agent_version ADD COLUMN IF NOT EXISTS canary_percent INT DEFAULT 0;

-- ----------------------------------------------------------------------------
-- 2. agent_group_node 补列（前端 'n1' 节点 id + position + config）
-- ----------------------------------------------------------------------------
ALTER TABLE agent_group_node ADD COLUMN IF NOT EXISTS node_id VARCHAR(64);
-- position_x / position_y / config_json 在 V6 已有；用 IF NOT EXISTS 兜底
ALTER TABLE agent_group_node ADD COLUMN IF NOT EXISTS position_x INT DEFAULT 0;
ALTER TABLE agent_group_node ADD COLUMN IF NOT EXISTS position_y INT DEFAULT 0;
ALTER TABLE agent_group_node ADD COLUMN IF NOT EXISTS config_json JSONB;
ALTER TABLE agent_group_node ADD COLUMN IF NOT EXISTS agent_name VARCHAR(128);
ALTER TABLE agent_group_node ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE agent_group_node ADD COLUMN IF NOT EXISTS org_id BIGINT NOT NULL DEFAULT 1;
ALTER TABLE agent_group_node ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

-- ----------------------------------------------------------------------------
-- 3. agent_group_edge 新表
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS agent_group_edge (
    id              BIGSERIAL    PRIMARY KEY,
    group_id        BIGINT       NOT NULL,
    from_node_id    VARCHAR(64)  NOT NULL,
    to_node_id      VARCHAR(64)  NOT NULL,
    condition       TEXT,
    sort_order      INT          DEFAULT 0,
    created_at      TIMESTAMPTZ  DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    org_id          BIGINT       NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_age_group ON agent_group_edge(group_id) WHERE deleted_at IS NULL;

COMMENT ON TABLE agent_group_edge IS 'DAG 边（前端 nodeId 字符串关联）';

-- ----------------------------------------------------------------------------
-- 4. agent_skill_ref 关联表
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS agent_skill_ref (
    id              BIGSERIAL    PRIMARY KEY,
    agent_id        BIGINT       NOT NULL,
    skill_id        BIGINT       NOT NULL,
    skill_type      VARCHAR(32),
    required        BOOLEAN      DEFAULT TRUE,
    sort_order      INT          DEFAULT 0,
    created_at      TIMESTAMPTZ  DEFAULT NOW(),
    org_id          BIGINT       NOT NULL DEFAULT 1,
    CONSTRAINT uk_agent_skill_ref UNIQUE (agent_id, skill_id)
);
CREATE INDEX IF NOT EXISTS idx_asr_agent ON agent_skill_ref(agent_id);

COMMENT ON TABLE agent_skill_ref IS 'agent 关联 skill';

-- ----------------------------------------------------------------------------
-- 5. agent_trigger_rule
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS agent_trigger_rule (
    id              BIGSERIAL    PRIMARY KEY,
    agent_id        BIGINT       NOT NULL,
    rule_type       VARCHAR(32)  NOT NULL,
    trigger_event   VARCHAR(64),
    cron_expr       VARCHAR(64),
    conditions_json JSONB,
    enabled         BOOLEAN      DEFAULT TRUE,
    priority        INT          DEFAULT 100,
    description     TEXT,
    detail          TEXT,
    created_at      TIMESTAMPTZ  DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,
    org_id          BIGINT       NOT NULL DEFAULT 1,
    CONSTRAINT ck_atr_rule_type CHECK (rule_type IN ('event','cron','manual','api','rule','cohort'))
);
CREATE INDEX IF NOT EXISTS idx_atr_agent ON agent_trigger_rule(agent_id) WHERE deleted_at IS NULL;

COMMENT ON TABLE agent_trigger_rule IS '智能体触发规则';

-- ----------------------------------------------------------------------------
-- 6. agent_daily_stat（T+1 聚合，D14）
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS agent_daily_stat (
    agent_id            BIGINT       NOT NULL,
    stat_date           DATE         NOT NULL,
    invocations         BIGINT       DEFAULT 0,
    accepted            BIGINT       DEFAULT 0,
    rejected            BIGINT       DEFAULT 0,
    amended             BIGINT       DEFAULT 0,
    failed              BIGINT       DEFAULT 0,
    avg_duration_ms     INT          DEFAULT 0,
    p95_duration_ms     INT          DEFAULT 0,
    tokens_in_total     BIGINT       DEFAULT 0,
    tokens_out_total    BIGINT       DEFAULT 0,
    cost_cents          BIGINT       DEFAULT 0,
    updated_at          TIMESTAMPTZ  DEFAULT NOW(),
    org_id              BIGINT       NOT NULL DEFAULT 1,
    PRIMARY KEY (agent_id, stat_date)
);
CREATE INDEX IF NOT EXISTS idx_ads_date ON agent_daily_stat(stat_date DESC);

COMMENT ON TABLE agent_daily_stat IS 'agent T+1 聚合（B7 cron 写入）';

-- ----------------------------------------------------------------------------
-- 7. skill_daily_stat
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS skill_daily_stat (
    skill_id            BIGINT       NOT NULL,
    stat_date           DATE         NOT NULL,
    invocations         BIGINT       DEFAULT 0,
    succeeded           BIGINT       DEFAULT 0,
    failed              BIGINT       DEFAULT 0,
    timeout             BIGINT       DEFAULT 0,
    avg_duration_ms     INT          DEFAULT 0,
    p95_duration_ms     INT          DEFAULT 0,
    updated_at          TIMESTAMPTZ  DEFAULT NOW(),
    org_id              BIGINT       NOT NULL DEFAULT 1,
    PRIMARY KEY (skill_id, stat_date)
);
CREATE INDEX IF NOT EXISTS idx_sds_date ON skill_daily_stat(stat_date DESC);

COMMENT ON TABLE skill_daily_stat IS 'skill T+1 聚合（B7 cron 写入）';

-- ----------------------------------------------------------------------------
-- 8. agent_execution_context_log（A5 补漏）
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS agent_execution_context_log (
    id              BIGSERIAL    PRIMARY KEY,
    execution_id    BIGINT       NOT NULL,
    ts              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    action          VARCHAR(64),
    payload_json    JSONB,
    org_id          BIGINT       NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_aecl_exec_ts ON agent_execution_context_log(execution_id, ts);

COMMENT ON TABLE agent_execution_context_log IS 'agent 执行上下文日志（B6 写入）';

-- ----------------------------------------------------------------------------
-- 9. agent_execution / step 补列
-- ----------------------------------------------------------------------------
ALTER TABLE agent_execution ADD COLUMN IF NOT EXISTS tokens_in BIGINT DEFAULT 0;
ALTER TABLE agent_execution ADD COLUMN IF NOT EXISTS tokens_out BIGINT DEFAULT 0;
ALTER TABLE agent_execution ADD COLUMN IF NOT EXISTS error_code VARCHAR(32);
ALTER TABLE agent_execution ADD COLUMN IF NOT EXISTS error_stack TEXT;
ALTER TABLE agent_execution ADD COLUMN IF NOT EXISTS step_count INT DEFAULT 0;
ALTER TABLE agent_execution ADD COLUMN IF NOT EXISTS trigger_actor_id BIGINT;
ALTER TABLE agent_execution ADD COLUMN IF NOT EXISTS triggered_by_name VARCHAR(128);
ALTER TABLE agent_execution ADD COLUMN IF NOT EXISTS agent_name VARCHAR(128);
ALTER TABLE agent_execution ADD COLUMN IF NOT EXISTS agent_version_label VARCHAR(32);
ALTER TABLE agent_execution ADD COLUMN IF NOT EXISTS dept_id BIGINT;
ALTER TABLE agent_execution ADD COLUMN IF NOT EXISTS trigger_detail VARCHAR(256);
ALTER TABLE agent_execution ADD COLUMN IF NOT EXISTS patient_name VARCHAR(128);
ALTER TABLE agent_execution ADD COLUMN IF NOT EXISTS patient_mrn VARCHAR(64);

ALTER TABLE agent_execution_step ADD COLUMN IF NOT EXISTS tokens_in INT DEFAULT 0;
ALTER TABLE agent_execution_step ADD COLUMN IF NOT EXISTS tokens_out INT DEFAULT 0;
ALTER TABLE agent_execution_step ADD COLUMN IF NOT EXISTS step_index INT;
ALTER TABLE agent_execution_step ADD COLUMN IF NOT EXISTS step_name VARCHAR(128);
ALTER TABLE agent_execution_step ADD COLUMN IF NOT EXISTS model VARCHAR(64);
ALTER TABLE agent_execution_step ADD COLUMN IF NOT EXISTS notes TEXT;

-- ----------------------------------------------------------------------------
-- 10. agent_execution 历史月分区（运行需要）— 2026_05/06 已在 V6，补 07/08
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS agent_execution_2026_07 PARTITION OF agent_execution
    FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');
CREATE TABLE IF NOT EXISTS agent_execution_2026_08 PARTITION OF agent_execution
    FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
