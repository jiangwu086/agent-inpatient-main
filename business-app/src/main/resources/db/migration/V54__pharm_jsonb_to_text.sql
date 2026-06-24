-- V54 · MyBatis-Plus 默认不支持 jsonb，统一降级为 text 简化插入
-- （我们没有 jsonb 上的 GIN 索引或路径查询需求）

ALTER TABLE ai_recommendation     ALTER COLUMN candidate_payload     TYPE text USING candidate_payload::text;
ALTER TABLE pharmacist_review     ALTER COLUMN modified_payload      TYPE text USING modified_payload::text;
ALTER TABLE doctor_adoption       ALTER COLUMN his_callback_payload  TYPE text USING his_callback_payload::text;
ALTER TABLE evidence_chain_entry  ALTER COLUMN payload_json          TYPE text USING payload_json::text;
