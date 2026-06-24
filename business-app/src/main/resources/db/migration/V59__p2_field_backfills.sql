-- V59 · P2 一组字段补齐
-- 用户截图审计抓到的"入职日期 / 编制床位 / HIS 源码 / LLM 上下文"全空 — 都补齐。

-- 1) iam_user_ext.joined_at（前端"入职日期"读这个）
INSERT INTO iam_user_ext (user_id, joined_at)
SELECT id, '2024-01-01T00:00:00Z'::timestamptz FROM iam_user WHERE deleted_at IS NULL
ON CONFLICT (user_id) DO UPDATE SET
  joined_at = COALESCE(iam_user_ext.joined_at, EXCLUDED.joined_at);

-- 2) iam_dept_ext.bed_count + his_code — 按部门名字灌默认
INSERT INTO iam_dept_ext (dept_id, kind, bed_count, his_code, status)
SELECT id,
       CASE WHEN name LIKE '%药%' THEN 'unit' ELSE 'clinical' END,
       CASE
         WHEN name LIKE '%肿瘤%'      THEN 60
         WHEN name LIKE '%心%'        THEN 50
         WHEN name LIKE '%呼吸%'      THEN 40
         WHEN name LIKE '%肾%'        THEN 35
         WHEN name LIKE '%重症%' OR name LIKE '%ICU%' THEN 20
         WHEN name LIKE '%药%'        THEN 30
         ELSE 30
       END,
       CASE
         WHEN name LIKE '%肿瘤%'      THEN 'ONCO'
         WHEN name LIKE '%心%'        THEN 'CARD'
         WHEN name LIKE '%呼吸%'      THEN 'RESP'
         WHEN name LIKE '%肾%'        THEN 'NEPH'
         WHEN name LIKE '%重症%' OR name LIKE '%ICU%' THEN 'ICU'
         WHEN name LIKE '%药%'        THEN 'PHARM'
         ELSE UPPER(LEFT(REGEXP_REPLACE(code, '[^A-Za-z0-9]', '', 'g'), 6))
       END,
       'active'
  FROM iam_dept
 WHERE deleted_at IS NULL
ON CONFLICT (dept_id) DO UPDATE SET
  bed_count = COALESCE(iam_dept_ext.bed_count, EXCLUDED.bed_count),
  his_code  = COALESCE(iam_dept_ext.his_code, EXCLUDED.his_code);

-- 3) sys_llm_endpoint.context_length
-- vLLM/MindIE 默认 32k；DeepSeek 默认 64k
UPDATE sys_llm_endpoint SET context_length = 32768
 WHERE context_length IS NULL AND provider IN ('vllm', 'mindie');
UPDATE sys_llm_endpoint SET context_length = 65536
 WHERE context_length IS NULL AND provider = 'deepseek';
UPDATE sys_llm_endpoint SET context_length = 8192
 WHERE context_length IS NULL;

-- 4) skill last_synced_at — 让 mock skill 9001 有上次同步时间
UPDATE skill SET last_synced_at = NOW() WHERE last_synced_at IS NULL AND id = 9001;

