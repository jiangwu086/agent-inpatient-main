INSERT INTO ppi_review_workflow (
    id, review_id, skill_id, workflow_status, ppi_findings_json, created_at, updated_at
)
SELECT
    (EXTRACT(EPOCH FROM clock_timestamp()) * 1000000)::BIGINT + ROW_NUMBER() OVER (),
    r.id,
    s.id,
    'triggered',
    COALESCE(r.ai_findings_json, '[]'::jsonb),
    now(),
    now()
  FROM prescription_review r
  JOIN cdr_medication_request mr ON mr.id = r.medication_request_id
  LEFT JOIN skill s ON s.code = 'ppi_single.v1' AND s.deleted_at IS NULL
 WHERE r.deleted_at IS NULL
   AND (mr.drug_name ILIKE '%泮托%' OR mr.drug_name ILIKE '%奥美%' OR mr.drug_name ILIKE '%兰索%' OR mr.drug_name ILIKE '%雷贝%' OR mr.drug_name ILIKE '%艾司奥美%')
ON CONFLICT (review_id) DO NOTHING;
