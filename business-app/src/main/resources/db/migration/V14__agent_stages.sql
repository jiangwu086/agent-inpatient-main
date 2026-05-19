-- ============================================================================
-- V14 · agent 表扩展：四阶段标签 + 业务大类（对应 Excel 37 智能体清单）
-- ============================================================================

ALTER TABLE agent ADD COLUMN stages TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE agent ADD COLUMN business_category VARCHAR(64);

COMMENT ON COLUMN agent.stages IS '所属阶段（数组，可跨阶段）: admission/inpatient/discharge/post_discharge/cross_stage';
COMMENT ON COLUMN agent.business_category IS '业务大类（对应 Excel 10 大类）';

-- 按阶段筛选索引（GIN 用于数组包含查询）
CREATE INDEX idx_agent_stages ON agent USING gin(stages);
CREATE INDEX idx_agent_business_category ON agent(business_category) WHERE deleted_at IS NULL;
