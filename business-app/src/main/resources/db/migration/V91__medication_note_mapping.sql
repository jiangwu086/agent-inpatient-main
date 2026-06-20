INSERT INTO connector_mapping_field (
    id, mapping_id, source_field, source_type, target_field, target_type,
    rule_type, transformation, default_value, required, coverage, sample,
    note, sort_order, created_at, org_id
)
SELECT
    316629990206926851,
    m.id,
    'remark',
    'string',
    'note',
    'string',
    'direct',
    NULL,
    NULL,
    false,
    1.00,
    '化疗期间护胃',
    'Mock HIS 长期医嘱 remark 映射为 CDR 医嘱目的/备注',
    COALESCE((SELECT max(sort_order) + 1 FROM connector_mapping_field WHERE mapping_id = m.id), 11),
    now(),
    1
FROM connector_mapping m
WHERE m.code = 'mock-his-medreq'
  AND NOT EXISTS (
      SELECT 1 FROM connector_mapping_field f
       WHERE f.mapping_id = m.id
         AND f.source_field = 'remark'
         AND f.target_field = 'note'
  );

UPDATE cdr_medication_request
   SET note = '化疗期间护胃'
 WHERE source_id = 'mock-his-dev:10108'
   AND (note IS NULL OR btrim(note) = '');

UPDATE cdr_medication_request
   SET note = 'HIS 未记录明确用药目的，需药师复核 PPI 适应证'
 WHERE drug_name LIKE '%泮托拉唑%'
   AND (note IS NULL OR btrim(note) = '');
