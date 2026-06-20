UPDATE prescription_review r
   SET ai_findings_json = '[]'::jsonb,
       ai_risk_level = 'medium',
       ai_suggestion = 'AI 已主动识别该患者存在 PPI 在用医嘱，请运行 PPI-Single 后完成药师点评与留痕。',
       updated_at = now()
  FROM cdr_medication_request mr
 WHERE mr.id = r.medication_request_id
   AND r.deleted_at IS NULL
   AND (mr.drug_name ILIKE '%泮托%' OR mr.drug_name ILIKE '%奥美%' OR mr.drug_name ILIKE '%兰索%' OR mr.drug_name ILIKE '%雷贝%' OR mr.drug_name ILIKE '%艾司奥美%')
   AND NOT EXISTS (
       SELECT 1
         FROM skill_invocation si
        WHERE si.id = (r.extension_json #>> '{ppiWorkflow,skillInvocationId}')::BIGINT
          AND si.status = 'completed'
   );

UPDATE ppi_review_workflow
   SET ppi_findings_json = '[]'::jsonb,
       workflow_status = 'triggered',
       updated_at = now()
 WHERE workflow_status = 'triggered'
   AND skill_invocation_id IS NULL;
