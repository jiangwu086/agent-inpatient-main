CREATE TABLE IF NOT EXISTS ppi_review_workflow (
    id BIGINT PRIMARY KEY,
    review_id BIGINT NOT NULL REFERENCES prescription_review(id),
    skill_id BIGINT REFERENCES skill(id),
    skill_invocation_id BIGINT REFERENCES skill_invocation(id),
    external_run_id VARCHAR(128),
    workflow_status VARCHAR(32) NOT NULL DEFAULT 'triggered',
    input_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    output_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    ppi_findings_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    service_record_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    fee_candidate_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    his_writeback_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    evidence_bundle_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    evidence_hash VARCHAR(64),
    service_record_signed_at TIMESTAMPTZ,
    fee_candidate_created_at TIMESTAMPTZ,
    his_pushed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ,
    CONSTRAINT uk_ppi_review_workflow_review UNIQUE (review_id),
    CONSTRAINT ck_ppi_workflow_status CHECK (workflow_status IN (
        'triggered',
        'skill_running',
        'skill_completed',
        'skill_failed',
        'service_recorded',
        'fee_ready',
        'his_written',
        'evidence_archived'
    ))
);

CREATE INDEX IF NOT EXISTS idx_ppi_workflow_review ON ppi_review_workflow(review_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ppi_workflow_status ON ppi_review_workflow(workflow_status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ppi_workflow_skill_invocation ON ppi_review_workflow(skill_invocation_id) WHERE deleted_at IS NULL;

UPDATE prescription_review r
   SET source_system = COALESCE(r.source_system, 'ppi_active_trigger'),
       source_id = COALESCE(r.source_id, 'ppi-single-' || r.medication_request_id),
       ai_agent_version = COALESCE(r.ai_agent_version, 'ppi_single.v1'),
       ai_suggestion = CASE
           WHEN r.ai_suggestion IS NULL OR r.ai_suggestion = ''
           THEN 'AI 已识别该患者存在 PPI 在用医嘱，请药师结合适应证、疗程、剂量和风险因素完成点评。'
           ELSE r.ai_suggestion
       END,
       extension_json = COALESCE(r.extension_json, '{}'::jsonb) || jsonb_build_object(
           'ppiWorkflow', jsonb_build_object(
               'trigger', 'seeded_from_existing_ppi_order',
               'stage', 'triggered',
               'updatedAt', now()
           )
       )
  FROM cdr_medication_request mr
 WHERE mr.id = r.medication_request_id
   AND r.deleted_at IS NULL
   AND (mr.drug_name ILIKE '%泮托%' OR mr.drug_name ILIKE '%奥美%' OR mr.drug_name ILIKE '%兰索%' OR mr.drug_name ILIKE '%雷贝%' OR mr.drug_name ILIKE '%艾司奥美%');
