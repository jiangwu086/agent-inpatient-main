UPDATE prescription_review r
   SET patient_id = m.patient_id,
       encounter_id = m.encounter_id,
       updated_at = now()
  FROM cdr_medication_request m
 WHERE r.medication_request_id = m.id
   AND r.deleted_at IS NULL
   AND r.patient_id <> m.patient_id
   AND lower(coalesce(m.status, '')) = 'active'
   AND (
       coalesce(m.drug_name, '') LIKE '%泮托拉唑%'
    OR coalesce(m.drug_name, '') LIKE '%奥美拉唑%'
    OR coalesce(m.drug_name, '') LIKE '%兰索拉唑%'
    OR coalesce(m.drug_name, '') LIKE '%雷贝拉唑%'
    OR coalesce(m.drug_name, '') LIKE '%艾司奥美拉唑%'
   );

DELETE FROM ppi_review_workflow w
 WHERE NOT EXISTS (
       SELECT 1
         FROM prescription_review r
         JOIN cdr_medication_request m ON m.id = r.medication_request_id
        WHERE r.id = w.review_id
          AND r.deleted_at IS NULL
          AND r.patient_id = m.patient_id
          AND lower(coalesce(m.status, '')) = 'active'
          AND (
              coalesce(m.drug_name, '') LIKE '%泮托拉唑%'
           OR coalesce(m.drug_name, '') LIKE '%奥美拉唑%'
           OR coalesce(m.drug_name, '') LIKE '%兰索拉唑%'
           OR coalesce(m.drug_name, '') LIKE '%雷贝拉唑%'
           OR coalesce(m.drug_name, '') LIKE '%艾司奥美拉唑%'
          )
 );

UPDATE prescription_review r
   SET deleted_at = now(),
       updated_at = now()
  FROM cdr_medication_request m
 WHERE r.medication_request_id = m.id
   AND r.deleted_at IS NULL
   AND NOT (
       r.patient_id = m.patient_id
       AND lower(coalesce(m.status, '')) = 'active'
       AND (
           coalesce(m.drug_name, '') LIKE '%泮托拉唑%'
        OR coalesce(m.drug_name, '') LIKE '%奥美拉唑%'
        OR coalesce(m.drug_name, '') LIKE '%兰索拉唑%'
        OR coalesce(m.drug_name, '') LIKE '%雷贝拉唑%'
        OR coalesce(m.drug_name, '') LIKE '%艾司奥美拉唑%'
       )
   );

INSERT INTO ppi_review_workflow (review_id, skill_id, workflow_status, input_json, output_json, ppi_findings_json)
SELECT r.id,
       s.id,
       'triggered',
       '{}'::jsonb,
       '{}'::jsonb,
       coalesce(r.ai_findings_json, '[]'::jsonb)
  FROM prescription_review r
  JOIN cdr_medication_request m ON m.id = r.medication_request_id
  JOIN skill s ON s.code = 'ppi_single.v1' AND s.deleted_at IS NULL
 WHERE r.deleted_at IS NULL
   AND r.patient_id = m.patient_id
   AND lower(coalesce(m.status, '')) = 'active'
   AND (
       coalesce(m.drug_name, '') LIKE '%泮托拉唑%'
    OR coalesce(m.drug_name, '') LIKE '%奥美拉唑%'
    OR coalesce(m.drug_name, '') LIKE '%兰索拉唑%'
    OR coalesce(m.drug_name, '') LIKE '%雷贝拉唑%'
    OR coalesce(m.drug_name, '') LIKE '%艾司奥美拉唑%'
   )
   AND NOT EXISTS (
       SELECT 1
         FROM ppi_review_workflow w
        WHERE w.review_id = r.id
   );
