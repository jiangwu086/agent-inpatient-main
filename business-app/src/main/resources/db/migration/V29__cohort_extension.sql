-- ============================================================================
-- V29 · Cohort 扩展：cohort 加列 / 规则条件子表 / 快照 / 执行记录
-- 合同 §2.4 + ADR D9（jsonb + 子表两套）/ D15（snapshot 派生策略）
-- ============================================================================

-- 1) cohort 加列：code / owner_user_id / refresh / 统计字段
ALTER TABLE cohort ADD COLUMN IF NOT EXISTS code            VARCHAR(64);
ALTER TABLE cohort ADD COLUMN IF NOT EXISTS owner_user_id   BIGINT;
ALTER TABLE cohort ADD COLUMN IF NOT EXISTS last_refreshed_at TIMESTAMPTZ;
ALTER TABLE cohort ADD COLUMN IF NOT EXISTS risk_distribution_json JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE cohort ADD COLUMN IF NOT EXISTS subscriber_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE cohort ADD COLUMN IF NOT EXISTS agent_run_count  INTEGER NOT NULL DEFAULT 0;
ALTER TABLE cohort ADD COLUMN IF NOT EXISTS alert_count      INTEGER NOT NULL DEFAULT 0;
ALTER TABLE cohort ADD COLUMN IF NOT EXISTS org_id           BIGINT  NOT NULL DEFAULT 1;
-- 兼容 B5 owner_user_id 与 V5 owner_id 共存：owner_user_id 是新规范字段
UPDATE cohort SET owner_user_id = owner_id WHERE owner_user_id IS NULL AND owner_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cohort_code ON cohort(code) WHERE code IS NOT NULL AND deleted_at IS NULL;

-- 2) cohort_subscription 补字段 + 兼容（V5 已有）
ALTER TABLE cohort_subscription ADD COLUMN IF NOT EXISTS subscribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE cohort_subscription ADD COLUMN IF NOT EXISTS org_id        BIGINT      NOT NULL DEFAULT 1;

-- 3) cohort_rule_condition：D9 jsonb + 子表两套，首版主用本表
CREATE TABLE IF NOT EXISTS cohort_rule_condition (
    id            BIGSERIAL    PRIMARY KEY,
    cohort_id     BIGINT       NOT NULL,
    field         VARCHAR(64)  NOT NULL,
    field_detail  VARCHAR(64),
    operator      VARCHAR(16)  NOT NULL,
    value_json    JSONB        NOT NULL,
    logic_op      VARCHAR(4)   NOT NULL DEFAULT 'AND',
    sort_order    INTEGER      NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    org_id        BIGINT       NOT NULL DEFAULT 1,
    CONSTRAINT ck_crc_operator CHECK (operator IN (
        '=','!=','>','<','>=','<=','in','not_in','within','contains','starts_with'
    )),
    CONSTRAINT ck_crc_logic CHECK (logic_op IN ('AND','OR'))
);
CREATE INDEX IF NOT EXISTS idx_crc_cohort ON cohort_rule_condition(cohort_id, sort_order);

-- 4) cohort_snapshot：定时刷新快照（合同 D15）
CREATE TABLE IF NOT EXISTS cohort_snapshot (
    id                  BIGSERIAL    PRIMARY KEY,
    cohort_id           BIGINT       NOT NULL,
    snapshot_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    member_count        INTEGER      NOT NULL DEFAULT 0,
    risk_high           INTEGER      NOT NULL DEFAULT 0,
    risk_medium         INTEGER      NOT NULL DEFAULT 0,
    risk_low            INTEGER      NOT NULL DEFAULT 0,
    risk_unknown        INTEGER      NOT NULL DEFAULT 0,
    members_json        JSONB,
    rule_snapshot_json  JSONB,
    created_by          BIGINT,
    org_id              BIGINT       NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_cs_cohort_time ON cohort_snapshot(cohort_id, snapshot_at DESC);

-- 5) cohort_run：群组上的智能体批次执行记录
CREATE TABLE IF NOT EXISTS cohort_run (
    id                  BIGSERIAL    PRIMARY KEY,
    cohort_id           BIGINT       NOT NULL,
    agent_id            BIGINT,
    triggered_by_id     BIGINT,
    triggered_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    status              VARCHAR(16)  NOT NULL DEFAULT 'pending',
    members_total       INTEGER      NOT NULL DEFAULT 0,
    success_count       INTEGER      NOT NULL DEFAULT 0,
    failed_count        INTEGER      NOT NULL DEFAULT 0,
    attention_count     INTEGER      NOT NULL DEFAULT 0,
    duration_ms         BIGINT,
    completed_at        TIMESTAMPTZ,
    execution_batch_id  BIGINT,
    org_id              BIGINT       NOT NULL DEFAULT 1,
    CONSTRAINT ck_cr_status CHECK (status IN (
        'pending','running','completed','partial','failed','cancelled'
    ))
);
CREATE INDEX IF NOT EXISTS idx_cr_cohort_time ON cohort_run(cohort_id, triggered_at DESC);
CREATE INDEX IF NOT EXISTS idx_cr_batch ON cohort_run(execution_batch_id);

COMMENT ON TABLE cohort_rule_condition IS 'Cohort 规则条件（D9：jsonb 主表 + 本子表，首版主用子表）';
COMMENT ON TABLE cohort_snapshot       IS 'Cohort 历史快照（D15 派生策略）';
COMMENT ON TABLE cohort_run            IS 'Cohort 智能体执行记录';
