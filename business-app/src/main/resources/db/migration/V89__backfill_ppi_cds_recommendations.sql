INSERT INTO ai_recommendation (
    id, org_id, patient_id, encounter_id, kind, candidate_payload,
    ai_prompt_hash, ai_model_version, ai_input_snapshot_hash,
    generated_at, created_by_agent_id, status, expires_at
)
SELECT r.id,
       1,
       r.patient_id,
       r.encounter_id,
       'PPI干预',
       jsonb_build_object(
           'reviewId', r.id,
           'serviceRecordNo', wf.service_record_json ->> 'serviceRecordNo',
           'summary', '药师已确认 PPI 点评：' || COALESCE(wf.service_record_json ->> 'pharmacistAdvice', r.ai_suggestion, '请复核 PPI 医嘱'),
           'reason', COALESCE(wf.service_record_json ->> 'pharmacistConclusion', r.ai_suggestion, 'PPI 合理用药服务记录已签署'),
           'recommendation', COALESCE(wf.service_record_json ->> 'pharmacistAdvice', r.ai_suggestion, '请结合患者资料复核 PPI 适应证'),
           'decision', COALESCE(r.decision, 'approve'),
           'drug', CASE COALESCE(r.decision, 'approve')
                     WHEN 'reject' THEN '停用：' || COALESCE(mr.drug_name, 'PPI 医嘱')
                     WHEN 'amend' THEN '调整/复核：' || COALESCE(mr.drug_name, 'PPI 医嘱')
                     ELSE COALESCE(mr.drug_name, 'PPI 医嘱')
                   END,
           'spec', CONCAT(COALESCE(mr.dosage::text, ''), COALESCE(mr.dosage_unit, '')),
           'dose', COALESCE(mr.dosage::text, ''),
           'unit', COALESCE(mr.dosage_unit, ''),
           'route', COALESCE(mr.route, ''),
           'frequency', COALESCE(mr.frequency, ''),
           'source', 'ppi_service_workflow'
       )::text,
       md5('ppi_single.v1'),
       'ppi_single.v1',
       md5(COALESCE(r.ai_findings_json::text, '[]')),
       COALESCE(wf.service_record_signed_at, r.reviewed_at, now()),
       NULL,
       'confirmed',
       COALESCE(wf.service_record_signed_at, r.reviewed_at, now()) + interval '3 days'
  FROM prescription_review r
  JOIN ppi_review_workflow wf ON wf.review_id = r.id AND wf.deleted_at IS NULL
  LEFT JOIN cdr_medication_request mr ON mr.id = r.medication_request_id
 WHERE r.deleted_at IS NULL
   AND wf.service_record_json IS NOT NULL
   AND wf.service_record_json <> '{}'::jsonb
   AND NOT EXISTS (
       SELECT 1
         FROM ai_recommendation ar
        WHERE ar.candidate_payload LIKE '%"reviewId":' || r.id || '%'
   )
ON CONFLICT (id) DO NOTHING;

INSERT INTO pharmacist_review (
    id, recommendation_id, reviewer_user_id, reviewer_dept_id, reviewer_title,
    action, modified_payload, rationale, signed_at, signature_hash
)
SELECT r.id + 1000000000,
       r.id,
       COALESCE(r.reviewer_id, 1),
       r.dept_id,
       '药师',
       'confirm',
       ar.candidate_payload,
       COALESCE(NULLIF(r.reviewer_note, ''), wf.service_record_json ->> 'pharmacistConclusion', r.ai_suggestion, '药师已确认 PPI-Single 点评结论。'),
       COALESCE(wf.service_record_signed_at, r.reviewed_at, now()),
       md5(r.id::text || '|ppi-cds-backfill')
  FROM prescription_review r
  JOIN ppi_review_workflow wf ON wf.review_id = r.id AND wf.deleted_at IS NULL
  JOIN ai_recommendation ar ON ar.id = r.id
 WHERE r.deleted_at IS NULL
   AND NOT EXISTS (
       SELECT 1 FROM pharmacist_review pr WHERE pr.recommendation_id = r.id
   )
ON CONFLICT (id) DO NOTHING;
