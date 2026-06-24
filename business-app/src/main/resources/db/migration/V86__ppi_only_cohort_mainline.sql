UPDATE cohort
   SET code = 'ppi-active-users',
       name = 'PPI 在用患者群',
       description = '当前存在 active PPI 医嘱的住院患者，用于 AI 主动提醒药师完成 PPI 合理用药点评。',
       filter_json = '{
         "logic": "and",
         "conditions": [
           {"field": "medication.status", "operator": "eq", "value": "active"},
           {"field": "medication.drugName", "operator": "containsAny", "value": ["泮托拉唑", "奥美拉唑", "兰索拉唑", "雷贝拉唑", "艾司奥美拉唑"]}
         ]
       }'::jsonb,
       updated_at = now(),
       deleted_at = NULL
 WHERE id = 316542568601251840;

UPDATE cohort_member cm
   SET removed_at = now()
 WHERE cm.cohort_id = 316542568601251840
   AND cm.removed_at IS NULL
   AND NOT EXISTS (
       SELECT 1
         FROM cdr_medication_request mr
        WHERE mr.patient_id = cm.patient_id
          AND lower(coalesce(mr.status, '')) = 'active'
          AND (
              coalesce(mr.drug_name, '') LIKE '%泮托拉唑%'
           OR coalesce(mr.drug_name, '') LIKE '%奥美拉唑%'
           OR coalesce(mr.drug_name, '') LIKE '%兰索拉唑%'
           OR coalesce(mr.drug_name, '') LIKE '%雷贝拉唑%'
           OR coalesce(mr.drug_name, '') LIKE '%艾司奥美拉唑%'
          )
   );

INSERT INTO cohort_member (id, cohort_id, patient_id, snapshot_at)
SELECT (900000000000000000 + row_number() OVER (ORDER BY p.patient_id))::bigint,
       316542568601251840,
       p.patient_id,
       now()
  FROM (
      SELECT DISTINCT mr.patient_id
        FROM cdr_medication_request mr
       WHERE lower(coalesce(mr.status, '')) = 'active'
         AND (
             coalesce(mr.drug_name, '') LIKE '%泮托拉唑%'
          OR coalesce(mr.drug_name, '') LIKE '%奥美拉唑%'
          OR coalesce(mr.drug_name, '') LIKE '%兰索拉唑%'
          OR coalesce(mr.drug_name, '') LIKE '%雷贝拉唑%'
          OR coalesce(mr.drug_name, '') LIKE '%艾司奥美拉唑%'
         )
  ) p
 WHERE NOT EXISTS (
       SELECT 1
         FROM cohort_member cm
        WHERE cm.cohort_id = 316542568601251840
          AND cm.patient_id = p.patient_id
          AND cm.removed_at IS NULL
 );

UPDATE cohort c
   SET member_count = (
       SELECT count(*)
         FROM cohort_member cm
        WHERE cm.cohort_id = c.id
          AND cm.removed_at IS NULL
   ),
       updated_at = now()
 WHERE c.id = 316542568601251840;

UPDATE cohort_member
   SET removed_at = now()
 WHERE cohort_id IN (
       SELECT id FROM cohort
        WHERE id <> 316542568601251840
          AND deleted_at IS NULL
 )
   AND removed_at IS NULL;

UPDATE cohort
   SET deleted_at = now(),
       updated_at = now(),
       member_count = 0
 WHERE id <> 316542568601251840
   AND deleted_at IS NULL;
