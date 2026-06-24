-- 给 connector_source.source_type 加上 rest_api_pull
ALTER TABLE connector_source DROP CONSTRAINT IF EXISTS ck_connector_source_type;
ALTER TABLE connector_source ADD CONSTRAINT ck_connector_source_type
  CHECK (source_type IN ('db_pull', 'rest_api_pull', 'hl7_mllp', 'fhir_subscription', 'webhook', 'file_watch'));
