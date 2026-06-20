-- V70 · prescription_review.ai_risk_level 加 'critical' 取值
-- LLM 输出常带 critical（如过敏交叉禁用药），原约束 high/medium/low/normal 不收 → 写入失败
ALTER TABLE prescription_review DROP CONSTRAINT IF EXISTS ck_rev_risk;
ALTER TABLE prescription_review
  ADD CONSTRAINT ck_rev_risk CHECK (
    ai_risk_level IS NULL OR ai_risk_level IN ('critical','high','medium','low','normal')
  );
