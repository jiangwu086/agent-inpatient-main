-- V79 · 清理早期演示/测试 Skill
-- 这些 Skill 来自 V64 seed 或本地 httpbin 测试，没有真实 endpoint/schema/调用能力。
-- 保留真实接入的 ppi_single.v1，避免 Skill 列表展示不可用的空配置。

WITH placeholder_skills AS (
    SELECT id
    FROM skill
    WHERE deleted_at IS NULL
      AND code IN (
          'ddi_check',
          'guideline_rag',
          'dose_calc',
          'cdr_patient',
          'drug_dict',
          'tdm_sim',
          'rx_rule',
          'pubmed_search',
          'insurance_dict',
          'test_query_allergy'
      )
)
DELETE FROM skill_subscription
WHERE skill_id IN (SELECT id FROM placeholder_skills);

WITH placeholder_skills AS (
    SELECT id
    FROM skill
    WHERE deleted_at IS NULL
      AND code IN (
          'ddi_check',
          'guideline_rag',
          'dose_calc',
          'cdr_patient',
          'drug_dict',
          'tdm_sim',
          'rx_rule',
          'pubmed_search',
          'insurance_dict',
          'test_query_allergy'
      )
)
DELETE FROM agent_skill_ref
WHERE skill_id IN (SELECT id FROM placeholder_skills);

WITH placeholder_skills AS (
    SELECT id
    FROM skill
    WHERE deleted_at IS NULL
      AND code IN (
          'ddi_check',
          'guideline_rag',
          'dose_calc',
          'cdr_patient',
          'drug_dict',
          'tdm_sim',
          'rx_rule',
          'pubmed_search',
          'insurance_dict',
          'test_query_allergy'
      )
)
DELETE FROM skill_invocation
WHERE skill_id IN (SELECT id FROM placeholder_skills);

UPDATE skill
SET deleted_at = NOW(),
    updated_at = NOW()
WHERE deleted_at IS NULL
  AND code IN (
      'ddi_check',
      'guideline_rag',
      'dose_calc',
      'cdr_patient',
      'drug_dict',
      'tdm_sim',
      'rx_rule',
      'pubmed_search',
      'insurance_dict',
      'test_query_allergy'
  );
