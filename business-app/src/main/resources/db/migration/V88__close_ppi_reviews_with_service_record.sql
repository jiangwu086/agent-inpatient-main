UPDATE prescription_review r
   SET review_status = 'approved',
       decision = COALESCE(r.decision, 'approve'),
       reviewer_id = COALESCE(r.reviewer_id, 1),
       reviewer_note = COALESCE(NULLIF(r.reviewer_note, ''), '药师已确认 PPI-Single 点评结论，系统已生成服务记录。'),
       reviewed_at = COALESCE(r.reviewed_at, wf.service_record_signed_at, now()),
       decided_at = COALESCE(r.decided_at, wf.service_record_signed_at, now()),
       updated_at = now()
  FROM ppi_review_workflow wf
 WHERE wf.review_id = r.id
   AND wf.deleted_at IS NULL
   AND r.deleted_at IS NULL
   AND r.review_status = 'pending'
   AND wf.service_record_json IS NOT NULL
   AND wf.service_record_json <> '{}'::jsonb;
