import type {
  ConnectorItem, DictionaryEntry,
  MappingRuleItem, MappingFieldRule, ImportTaskItem,
} from '@/types';

/* ───────────────────────────── Connectors ───────────────────────────── */

function gen7dTrend(base: number, jitter: number): { date: string; ok: number; fail: number }[] {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date('2026-05-20T00:00:00Z');
    d.setDate(d.getDate() - i);
    const ok = Math.round(base + (Math.sin(i * 0.9) * jitter));
    const fail = Math.max(0, Math.round(jitter * 0.05 + (i === 2 ? jitter * 0.2 : 0)));
    out.push({ date: `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')}`, ok, fail });
  }
  return out;
}

export const connectorsFull: ConnectorItem[] = [
  {
    id: 7001, code: 'xy_his_main', name: '协和-HIS-主库',
    sourceType: 'db_pull', endpoint: '10.10.5.32:5432/his_prod',
    status: 'active', lastSyncAt: '2026-05-20T09:45:30Z',
    todayEvents: 12387, successRate: 0.997,
    vendor: '东软 HIS-Symphony', vendorVersion: 'v7.2.3',
    ownerName: '李工 / 信息科', createdAt: '2024-11-08T10:00:00Z',
    description: '南充市中心医院主 HIS 数据库（PostgreSQL）拉取通道，承载患者、就诊、医嘱、诊断的实时增量同步',
    resourceTypes: ['Patient', 'Encounter', 'MedicationRequest', 'Condition'],
    syncMode: 'incremental', syncIntervalSec: 30,
    retryPolicy: { maxRetries: 5, backoffMs: 2000 },
    dbConfig: { host: '10.10.5.32', port: 5432, database: 'his_prod', schema: 'public', username: 'agent_ro', sslMode: 'require' },
    dbPullSql: 'SELECT * FROM v_inpatient_realtime WHERE updated_at > :last_sync ORDER BY updated_at ASC LIMIT 500',
    syncTrend7d: gen7dTrend(12500, 800),
    recentEvents: [
      { ts: '2026-05-20T09:45:30Z', type: 'ok', resource: 'Patient', message: '增量同步 38 条' },
      { ts: '2026-05-20T09:45:00Z', type: 'ok', resource: 'MedicationRequest', message: '增量同步 124 条' },
      { ts: '2026-05-20T09:44:30Z', type: 'ok', resource: 'Encounter', message: '增量同步 12 条' },
      { ts: '2026-05-20T09:44:00Z', type: 'warn', resource: 'Patient', message: '字段 height_cm 为空（2 条），自动跳过' },
      { ts: '2026-05-20T09:43:30Z', type: 'ok', resource: 'Condition', message: '增量同步 5 条' },
      { ts: '2026-05-20T09:43:00Z', type: 'ok', resource: 'MedicationRequest', message: '增量同步 96 条' },
    ],
    errorLogs: [
      { id: 'e-9001', ts: '2026-05-19T03:22:11Z', level: 'warn', code: 'NULL_COLUMN', message: 'height_cm 字段为空，已 fallback 默认值' },
      { id: 'e-9002', ts: '2026-05-18T14:10:00Z', level: 'error', code: 'CONNECTION_RESET', message: 'connection reset by peer · 自动重试成功（重试 1 次）' },
      { id: 'e-9003', ts: '2026-05-17T08:33:00Z', level: 'warn', code: 'TYPE_COERCION', message: 'BIRTH_DATE 字段格式异常: "19580229", 已用 strict_parse 失败' },
    ],
    linkedMappingIds: [9001, 9002, 9003, 9004],
  },
  {
    id: 7002, code: 'xy_lis_lab', name: '协和-LIS-检验',
    sourceType: 'hl7_mllp', endpoint: '0.0.0.0:2575',
    status: 'active', lastSyncAt: '2026-05-20T09:45:55Z',
    todayEvents: 3201, successRate: 1.0,
    vendor: '卫宁 LIS', vendorVersion: 'v4.5',
    ownerName: '张工 / 检验科', createdAt: '2024-12-10T09:00:00Z',
    description: 'HL7 v2.5 MLLP 监听检验报告 ORU^R01，端口 2575',
    resourceTypes: ['Observation', 'DiagnosticReport'],
    syncMode: 'realtime',
    retryPolicy: { maxRetries: 3, backoffMs: 1000 },
    hl7Config: { listenHost: '0.0.0.0', listenPort: 2575, encoding: 'GB18030', ackMode: 'AL' },
    syncTrend7d: gen7dTrend(3200, 300),
    recentEvents: [
      { ts: '2026-05-20T09:45:55Z', type: 'ok', resource: 'Observation', message: 'ORU^R01 · 8 项检验值入库' },
      { ts: '2026-05-20T09:45:42Z', type: 'ok', resource: 'DiagnosticReport', message: '生化全套报告归档' },
      { ts: '2026-05-20T09:44:18Z', type: 'ok', resource: 'Observation', message: '血常规 22 项' },
    ],
    errorLogs: [
      { id: 'e-7201', ts: '2026-05-15T11:22:00Z', level: 'warn', code: 'HL7_PARSE_WARN', message: 'OBX-5 字段编码异常字符已替换' },
    ],
    linkedMappingIds: [9005, 9006],
  },
  {
    id: 7003, code: 'xy_pharmacy', name: '协和-药库系统',
    sourceType: 'webhook', endpoint: '/api/agent-inpatient/drug-stock',
    status: 'paused', lastSyncAt: '2026-05-20T07:45:00Z',
    todayEvents: 89, successRate: 0.952,
    errorMessage: '长时间无数据，请检查推送方配置',
    vendor: '嘉和药库', vendorVersion: 'v3.1',
    ownerName: '王主任 / 药库', createdAt: '2025-01-05T14:30:00Z',
    description: 'Webhook 接收药库出入库事件、库存调拨、效期预警',
    resourceTypes: ['MedicationAdministration', 'MedicationDispense'],
    syncMode: 'realtime',
    retryPolicy: { maxRetries: 2, backoffMs: 500 },
    webhookConfig: { path: '/api/agent-inpatient/drug-stock', secret: 'whsec_xy_drug_***', signatureHeader: 'X-Drug-Signature' },
    syncTrend7d: gen7dTrend(420, 80),
    recentEvents: [
      { ts: '2026-05-20T07:45:00Z', type: 'warn', message: '已超过 2 小时未收到推送' },
      { ts: '2026-05-20T05:43:00Z', type: 'ok', resource: 'MedicationDispense', message: '配药事件 12 条' },
    ],
    errorLogs: [
      { id: 'e-7301', ts: '2026-05-20T07:45:00Z', level: 'warn', code: 'NO_INBOUND', message: '已 2h+ 未收到 webhook 推送' },
      { id: 'e-7302', ts: '2026-05-19T22:11:00Z', level: 'error', code: 'SIGNATURE_INVALID', message: 'X-Drug-Signature 校验失败（3 条已丢弃）' },
    ],
    linkedMappingIds: [9007],
  },
  {
    id: 7004, code: 'xy_pacs', name: '协和-PACS 影像',
    sourceType: 'fhir_subscription', endpoint: 'http://pacs.xy.local/fhir',
    status: 'error', lastSyncAt: '2026-05-19T15:00:00Z',
    todayEvents: 0, successRate: 0,
    errorMessage: 'Connection refused (port 8443) · 已重试 12 次',
    vendor: 'GE Centricity PACS', vendorVersion: 'v6.0',
    ownerName: '陈工 / 影像科', createdAt: '2025-02-18T11:20:00Z',
    description: 'FHIR R4 Subscription 拉取放射检查报告 ImagingStudy / DiagnosticReport',
    resourceTypes: ['ImagingStudy', 'DiagnosticReport'],
    syncMode: 'realtime',
    retryPolicy: { maxRetries: 12, backoffMs: 30000 },
    fhirConfig: { baseUrl: 'http://pacs.xy.local/fhir', authType: 'oauth2', subscriptionId: 'sub-pacs-9821', resources: ['ImagingStudy', 'DiagnosticReport'] },
    syncTrend7d: gen7dTrend(820, 120).map((d, i) => i >= 5 ? { ...d, ok: 0, fail: 24 } : d),
    recentEvents: [
      { ts: '2026-05-20T09:30:00Z', type: 'error', message: 'POST /Subscription/ping 连接被拒绝' },
      { ts: '2026-05-20T09:00:00Z', type: 'error', message: 'POST /Subscription/ping 连接被拒绝' },
    ],
    errorLogs: [
      { id: 'e-7401', ts: '2026-05-20T09:30:00Z', level: 'error', code: 'CONN_REFUSED', message: 'tcp 10.10.6.21:8443: connect: connection refused' },
      { id: 'e-7402', ts: '2026-05-19T15:01:00Z', level: 'error', code: 'CONN_REFUSED', message: 'tcp 10.10.6.21:8443: connect: connection refused' },
      { id: 'e-7403', ts: '2026-05-19T15:00:00Z', level: 'error', code: 'CONN_REFUSED', message: 'tcp 10.10.6.21:8443: connect: connection refused' },
    ],
    linkedMappingIds: [9008],
  },
  {
    id: 7005, code: 'xy_ehr', name: '协和-EMR-病历',
    sourceType: 'db_pull', endpoint: '10.10.5.40:5432/emr_prod',
    status: 'active', lastSyncAt: '2026-05-20T09:46:12Z',
    todayEvents: 2890, successRate: 0.991,
    vendor: '嘉和病历系统', vendorVersion: 'v5.0',
    ownerName: '李工 / 信息科', createdAt: '2025-03-01T10:00:00Z',
    description: '电子病历主库，承载病程记录、查房记录、出院小结的同步',
    resourceTypes: ['DocumentReference', 'ClinicalImpression'],
    syncMode: 'incremental', syncIntervalSec: 60,
    retryPolicy: { maxRetries: 5, backoffMs: 2000 },
    dbConfig: { host: '10.10.5.40', port: 5432, database: 'emr_prod', schema: 'emr', username: 'agent_ro', sslMode: 'require' },
    dbPullSql: 'SELECT doc_id, encounter_id, doc_type, content_text, signed_at FROM v_emr_documents WHERE updated_at > :last_sync',
    syncTrend7d: gen7dTrend(2900, 250),
    recentEvents: [
      { ts: '2026-05-20T09:46:12Z', type: 'ok', resource: 'DocumentReference', message: '首次病程 18 份' },
      { ts: '2026-05-20T09:45:12Z', type: 'ok', resource: 'DocumentReference', message: '日常病程 42 份' },
      { ts: '2026-05-20T09:44:12Z', type: 'warn', message: 'content_text > 64KB（3 份），已切片存储' },
    ],
    errorLogs: [
      { id: 'e-7501', ts: '2026-05-18T16:00:00Z', level: 'warn', code: 'TEXT_TRUNCATED', message: '病程文本过长，已切片处理' },
    ],
    linkedMappingIds: [9009],
  },
  {
    id: 7006, code: 'xy_adr', name: '协和-ADR 上报系统',
    sourceType: 'file_watch', endpoint: '/data/exchange/adr/inbox',
    status: 'active', lastSyncAt: '2026-05-20T08:00:00Z',
    todayEvents: 4, successRate: 1.0,
    vendor: '国家 ADR 监测平台', vendorVersion: 'v2.0',
    ownerName: '赵主任 / 药剂科', createdAt: '2025-04-15T09:00:00Z',
    description: '监听 ADR 上报 XML 文件，解析后入 CDR',
    resourceTypes: ['AdverseEvent'],
    syncMode: 'batch', syncIntervalSec: 600,
    retryPolicy: { maxRetries: 3, backoffMs: 5000 },
    fileConfig: { watchDir: '/data/exchange/adr/inbox', pattern: 'ADR_*.xml', pollIntervalSec: 600, archiveDir: '/data/exchange/adr/archive' },
    syncTrend7d: gen7dTrend(8, 4),
    recentEvents: [
      { ts: '2026-05-20T08:00:00Z', type: 'ok', resource: 'AdverseEvent', message: 'ADR_20260520_001.xml 已入库' },
      { ts: '2026-05-19T18:00:00Z', type: 'ok', resource: 'AdverseEvent', message: 'ADR_20260519_003.xml 已入库' },
    ],
    errorLogs: [],
    linkedMappingIds: [9010],
  },
  {
    id: 7007, code: 'xy_lis_micro', name: '协和-LIS-微生物',
    sourceType: 'hl7_mllp', endpoint: '0.0.0.0:2576',
    status: 'active', lastSyncAt: '2026-05-20T09:42:00Z',
    todayEvents: 87, successRate: 0.989,
    vendor: '卫宁 LIS-微生物', vendorVersion: 'v4.5',
    ownerName: '吴工 / 微生物室', createdAt: '2025-05-08T10:00:00Z',
    description: 'HL7 v2.5 MLLP 监听微生物培养结果、药敏报告',
    resourceTypes: ['Observation', 'DiagnosticReport'],
    syncMode: 'realtime',
    retryPolicy: { maxRetries: 3, backoffMs: 1000 },
    hl7Config: { listenHost: '0.0.0.0', listenPort: 2576, encoding: 'GB18030', ackMode: 'AL' },
    syncTrend7d: gen7dTrend(85, 25),
    recentEvents: [
      { ts: '2026-05-20T09:42:00Z', type: 'ok', resource: 'DiagnosticReport', message: '血培养 ORU^R01 · 1 份' },
      { ts: '2026-05-20T09:21:00Z', type: 'ok', resource: 'Observation', message: '药敏 12 项' },
    ],
    errorLogs: [
      { id: 'e-7701', ts: '2026-05-18T20:00:00Z', level: 'warn', code: 'OBX_VALUE_NA', message: 'OBX-5 值为 "N/A"，已置 null' },
    ],
    linkedMappingIds: [9011],
  },
  {
    id: 7008, code: 'xy_nurse', name: '协和-护理文书',
    sourceType: 'webhook', endpoint: '/api/agent-inpatient/nursing',
    status: 'active', lastSyncAt: '2026-05-20T09:44:30Z',
    todayEvents: 1842, successRate: 0.998,
    vendor: '东软移动护理', vendorVersion: 'v3.8',
    ownerName: '孙护士长 / 护理部', createdAt: '2025-06-12T13:00:00Z',
    description: 'Webhook 推送护理评估、生命体征、出入量、用药执行',
    resourceTypes: ['Observation', 'Procedure', 'MedicationAdministration'],
    syncMode: 'realtime',
    retryPolicy: { maxRetries: 3, backoffMs: 1000 },
    webhookConfig: { path: '/api/agent-inpatient/nursing', secret: 'whsec_xy_nurse_***', signatureHeader: 'X-Nurse-Signature' },
    syncTrend7d: gen7dTrend(1850, 180),
    recentEvents: [
      { ts: '2026-05-20T09:44:30Z', type: 'ok', resource: 'Observation', message: '生命体征 24 条' },
      { ts: '2026-05-20T09:43:30Z', type: 'ok', resource: 'MedicationAdministration', message: '用药执行 16 条' },
    ],
    errorLogs: [],
    linkedMappingIds: [9012],
  },
];

// 旧的 connectors / dictionaryEntries 仍可继续 import（保持向后兼容）
export const connectors: ConnectorItem[] = connectorsFull;

/* ───────────────────────────── Mapping Rules ─────────────────────────── */

function genFields(resourceType: string): MappingFieldRule[] {
  const out: MappingFieldRule[] = [];
  const sets: Record<string, MappingFieldRule[]> = {
    patient: [
      { id: 'f1', sourceField: 'PAT.PAT_ID',       sourceType: 'VARCHAR(32)', sample: 'P00012345', targetField: 'patient.id_internal', targetType: 'string', required: true, type: 'direct', coverage: 1.0 },
      { id: 'f2', sourceField: 'PAT.PAT_NAME',     sourceType: 'VARCHAR(64)', sample: '王伟',       targetField: 'patient.name', targetType: 'string', required: true, type: 'direct', coverage: 1.0 },
      { id: 'f3', sourceField: 'PAT.SEX_CD',       sourceType: 'CHAR(1)',     sample: '1', targetField: 'patient.gender', targetType: 'enum', required: true, type: 'value_map', transformation: '{"1":"male","2":"female","9":"unknown"}', defaultValue: 'unknown', coverage: 0.98 },
      { id: 'f4', sourceField: 'PAT.BIRTH_DATE',   sourceType: 'DATE',        sample: '1958-03-21', targetField: 'patient.birth_date', targetType: 'date', required: true, type: 'direct', coverage: 1.0 },
      { id: 'f5', sourceField: 'PAT.IDCARD_NO',    sourceType: 'VARCHAR(18)', sample: '110108195803**', targetField: 'patient.id_card_hash', targetType: 'string', type: 'expression', transformation: 'sha256(value)', coverage: 0.95 },
      { id: 'f6', sourceField: 'PAT.PHONE',        sourceType: 'VARCHAR(20)', sample: '138****1234', targetField: 'patient.phone', targetType: 'string', type: 'direct', coverage: 0.87 },
      { id: 'f7', sourceField: 'PAT.NATION_CD',    sourceType: 'VARCHAR(8)',  sample: '01', targetField: 'patient.ethnicity', targetType: 'string', type: 'dictionary', transformation: 'ethnicity_gb3304', coverage: 0.96 },
      { id: 'f8', sourceField: 'PAT.ADDRESS',      sourceType: 'VARCHAR(255)', sample: '北京市朝阳区...', targetField: 'patient.address', targetType: 'string', type: 'direct', coverage: 0.81 },
      { id: 'f9', sourceField: 'PAT.HEIGHT_CM',    sourceType: 'NUMERIC(5,1)', sample: '172.0', targetField: 'patient.height_cm', targetType: 'decimal', type: 'direct', coverage: 0.42 },
      { id: 'f10', sourceField: 'PAT.WEIGHT_KG',   sourceType: 'NUMERIC(5,1)', sample: '75.5', targetField: 'patient.weight_kg', targetType: 'decimal', type: 'direct', coverage: 0.45 },
      { id: 'f11', sourceField: 'PAT.ALLERGY_TXT', sourceType: 'CLOB',        sample: '青霉素皮试阳性；磺胺类', targetField: 'patient.allergies', targetType: 'array', type: 'llm_extract', transformation: 'prompt: extract_allergies_v3', coverage: 0.68 },
      { id: 'f12', sourceField: 'PAT.MARRIAGE_CD', sourceType: 'CHAR(1)',     sample: '2', targetField: 'patient.marital_status', targetType: 'enum', type: 'value_map', transformation: '{"1":"未婚","2":"已婚","3":"离异","4":"丧偶"}', coverage: 0.92 },
      { id: 'f13', sourceField: 'PAT.INS_TYPE_CD', sourceType: 'VARCHAR(8)',  sample: 'YB01', targetField: 'patient.insurance_type', targetType: 'string', type: 'dictionary', transformation: 'insurance_type_xy', coverage: 0.99 },
    ],
    encounter: [
      { id: 'e1', sourceField: 'ENC.HZ_NO',         sourceType: 'VARCHAR(20)', sample: 'HZ-2026-008912', targetField: 'encounter.id_internal', targetType: 'string', required: true, type: 'direct', coverage: 1.0 },
      { id: 'e2', sourceField: 'ENC.PAT_ID',        sourceType: 'VARCHAR(32)', sample: 'P00012345', targetField: 'encounter.patient_id', targetType: 'string', required: true, type: 'direct', coverage: 1.0 },
      { id: 'e3', sourceField: 'ENC.ADMIT_DATE',    sourceType: 'TIMESTAMP',   sample: '2026-05-15 08:23', targetField: 'encounter.admit_date', targetType: 'datetime', required: true, type: 'direct', coverage: 1.0 },
      { id: 'e4', sourceField: 'ENC.DISCH_DATE',    sourceType: 'TIMESTAMP',   sample: '—', targetField: 'encounter.discharge_date', targetType: 'datetime', type: 'direct', coverage: 0.32 },
      { id: 'e5', sourceField: 'ENC.DEPT_CD',       sourceType: 'VARCHAR(16)', sample: 'CARDIO', targetField: 'encounter.department', targetType: 'string', required: true, type: 'dictionary', transformation: 'dept_standard_xy', coverage: 1.0 },
      { id: 'e6', sourceField: 'ENC.WARD_CD',       sourceType: 'VARCHAR(16)', sample: 'CCU-A', targetField: 'encounter.ward', targetType: 'string', type: 'direct', coverage: 0.98 },
      { id: 'e7', sourceField: 'ENC.BED_NO',        sourceType: 'VARCHAR(8)',  sample: '12-3', targetField: 'encounter.bed_no', targetType: 'string', type: 'direct', coverage: 1.0 },
      { id: 'e8', sourceField: 'ENC.ATTEND_DR',     sourceType: 'VARCHAR(32)', sample: '张主任', targetField: 'encounter.attending_physician', targetType: 'string', type: 'direct', coverage: 0.97 },
      { id: 'e9', sourceField: 'ENC.ADMIT_TYPE',    sourceType: 'CHAR(1)',     sample: '1', targetField: 'encounter.admit_type', targetType: 'enum', type: 'value_map', transformation: '{"1":"emergency","2":"elective","3":"transfer"}', coverage: 0.95 },
      { id: 'e10', sourceField: 'ENC.ADMIT_DIAG',   sourceType: 'CLOB',        sample: '急性非ST抬高心梗；2型糖尿病', targetField: 'encounter.admission_diagnoses', targetType: 'array', type: 'llm_extract', transformation: 'prompt: extract_admit_dx_v4 + ICD-10 lookup', coverage: 0.91 },
    ],
    medication_request: [
      { id: 'm1', sourceField: 'ORD.ORDER_ID',    sourceType: 'VARCHAR(32)', sample: 'ORD-2026-00012345', targetField: 'medication_request.id_internal', targetType: 'string', required: true, type: 'direct', coverage: 1.0 },
      { id: 'm2', sourceField: 'ORD.HZ_NO',       sourceType: 'VARCHAR(20)', sample: 'HZ-2026-008912', targetField: 'medication_request.encounter_id', targetType: 'string', required: true, type: 'direct', coverage: 1.0 },
      { id: 'm3', sourceField: 'ORD.DRUG_CD',     sourceType: 'VARCHAR(16)', sample: 'YPH0001', targetField: 'medication_request.drug_code', targetType: 'string', required: true, type: 'dictionary', transformation: 'drug_xy_to_atc', coverage: 0.94 },
      { id: 'm4', sourceField: 'ORD.DRUG_NAME',   sourceType: 'VARCHAR(128)', sample: '注射用万古霉素 0.5g', targetField: 'medication_request.drug_name', targetType: 'string', type: 'direct', coverage: 1.0 },
      { id: 'm5', sourceField: 'ORD.DOSE_TEXT',   sourceType: 'VARCHAR(64)', sample: '1g q12h ivgtt', targetField: 'medication_request.dose, .frequency, .route', targetType: 'object', type: 'llm_extract', transformation: 'prompt: parse_dose_text_v2 → {dose, freq, route}', coverage: 0.96 },
      { id: 'm6', sourceField: 'ORD.START_TIME',  sourceType: 'TIMESTAMP',   sample: '2026-05-15 10:00', targetField: 'medication_request.start_at', targetType: 'datetime', type: 'direct', coverage: 1.0 },
      { id: 'm7', sourceField: 'ORD.END_TIME',    sourceType: 'TIMESTAMP',   sample: '—', targetField: 'medication_request.stop_at', targetType: 'datetime', type: 'direct', coverage: 0.62 },
      { id: 'm8', sourceField: 'ORD.PRESCRIBER',  sourceType: 'VARCHAR(32)', sample: '李医生', targetField: 'medication_request.prescriber', targetType: 'string', type: 'direct', coverage: 0.99 },
      { id: 'm9', sourceField: 'ORD.TYPE_CD',     sourceType: 'CHAR(1)',     sample: '1', targetField: 'medication_request.intent', targetType: 'enum', type: 'value_map', transformation: '{"1":"long_term","2":"prn","3":"temp"}', coverage: 1.0 },
      { id: 'm10', sourceField: 'ORD.PURPOSE',    sourceType: 'VARCHAR(128)', sample: '抗感染', targetField: 'medication_request.indication', targetType: 'string', type: 'direct', coverage: 0.78 },
    ],
  };
  return sets[resourceType] ?? sets.patient;
}

function genVersionHistory(base: number): import('@/types').MappingVersionItem[] {
  return [
    { version: base, changelog: '增加 allergy LLM 抽取规则，提升 26% 覆盖率', createdAt: '2026-05-18T08:30:00Z', createdBy: '李工', status: 'active', fieldDiff: { added: 2, modified: 5, removed: 0 } },
    { version: base - 1, changelog: 'dept_standard_xy 字典对齐补充 12 条', createdAt: '2026-05-10T11:00:00Z', createdBy: '李工', status: 'archived', fieldDiff: { added: 0, modified: 3, removed: 0 } },
    { version: base - 2, changelog: '初版 mapping，覆盖核心 13 字段', createdAt: '2026-04-22T15:30:00Z', createdBy: '李工', status: 'archived', fieldDiff: { added: 13, modified: 0, removed: 0 } },
  ];
}

export const mappingRules: MappingRuleItem[] = [
  {
    id: 9001, code: 'patient_xy_his', connectorId: 7001, connectorName: '协和-HIS-主库',
    resourceType: 'patient', resourceLabel: '患者',
    version: 12, status: 'active', coverage: 0.94, fieldCount: 13,
    llmFieldCount: 1, dictFieldCount: 2, exprFieldCount: 1, directFieldCount: 7,
    ownerName: '李工', lastModifiedAt: '2026-05-18T08:30:00Z', createdAt: '2024-11-08T10:00:00Z',
    description: 'HIS V_PATIENT_INFO → CDR Patient 资源',
    testPassRate: 0.98, todayRunCount: 12387,
    fields: genFields('patient'),
    versionHistory: genVersionHistory(12),
    sampleInput: JSON.stringify({
      PAT_ID: 'P00012345', PAT_NAME: '王伟', SEX_CD: '1', BIRTH_DATE: '1958-03-21',
      IDCARD_NO: '110108195803211234', PHONE: '13812341234', NATION_CD: '01',
      HEIGHT_CM: 172.0, WEIGHT_KG: 75.5, ALLERGY_TXT: '青霉素皮试阳性；磺胺类',
      MARRIAGE_CD: '2', INS_TYPE_CD: 'YB01',
    }, null, 2),
    sampleOutput: JSON.stringify({
      id_internal: 'P00012345', name: '王伟', gender: 'male', birth_date: '1958-03-21',
      id_card_hash: 'sha256:a3f...', phone: '13812341234', ethnicity: '汉族',
      height_cm: 172.0, weight_kg: 75.5,
      allergies: [
        { substance: '青霉素', reaction: '皮试阳性', confidence: 0.95 },
        { substance: '磺胺类', confidence: 0.91 },
      ],
      marital_status: '已婚', insurance_type: '城镇职工',
    }, null, 2),
  },
  {
    id: 9002, code: 'encounter_xy_his', connectorId: 7001, connectorName: '协和-HIS-主库',
    resourceType: 'encounter', resourceLabel: '就诊',
    version: 5, status: 'active', coverage: 0.96, fieldCount: 10,
    llmFieldCount: 1, dictFieldCount: 1, exprFieldCount: 0, directFieldCount: 7,
    ownerName: '李工', lastModifiedAt: '2026-05-17T14:20:00Z', createdAt: '2024-12-01T11:00:00Z',
    description: 'HIS V_ENCOUNTER → CDR Encounter 资源',
    testPassRate: 1.0, todayRunCount: 942,
    fields: genFields('encounter'),
    versionHistory: genVersionHistory(5),
  },
  {
    id: 9003, code: 'medication_request_xy_his', connectorId: 7001, connectorName: '协和-HIS-主库',
    resourceType: 'medication_request', resourceLabel: '医嘱',
    version: 8, status: 'active', coverage: 0.91, fieldCount: 10,
    llmFieldCount: 1, dictFieldCount: 1, exprFieldCount: 0, directFieldCount: 7,
    ownerName: '李工', lastModifiedAt: '2026-05-18T08:30:00Z', createdAt: '2024-12-08T09:00:00Z',
    description: 'HIS V_INPATIENT_ORDER → CDR MedicationRequest 资源',
    testPassRate: 0.96, todayRunCount: 5821,
    fields: genFields('medication_request'),
    versionHistory: genVersionHistory(8),
  },
  {
    id: 9004, code: 'condition_xy_his', connectorId: 7001, connectorName: '协和-HIS-主库',
    resourceType: 'condition', resourceLabel: '诊断',
    version: 4, status: 'active', coverage: 0.96, fieldCount: 7,
    llmFieldCount: 0, dictFieldCount: 2, exprFieldCount: 0, directFieldCount: 5,
    ownerName: '李工', lastModifiedAt: '2026-05-15T11:00:00Z', createdAt: '2024-12-15T16:00:00Z',
    description: 'HIS V_DIAGNOSIS → CDR Condition (含 ICD-10 对齐)',
    testPassRate: 0.99, todayRunCount: 612,
    versionHistory: genVersionHistory(4),
  },
  {
    id: 9005, code: 'observation_xy_lis', connectorId: 7002, connectorName: '协和-LIS-检验',
    resourceType: 'observation', resourceLabel: '检验观察',
    version: 6, status: 'active', coverage: 0.93, fieldCount: 12,
    llmFieldCount: 0, dictFieldCount: 3, exprFieldCount: 2, directFieldCount: 7,
    ownerName: '张工', lastModifiedAt: '2026-05-16T10:15:00Z', createdAt: '2024-12-20T10:00:00Z',
    description: 'HL7 ORU^R01 OBX 段 → CDR Observation（含 LOINC 对齐）',
    testPassRate: 0.99, todayRunCount: 3201,
    versionHistory: genVersionHistory(6),
  },
  {
    id: 9006, code: 'diagnostic_report_xy_lis', connectorId: 7002, connectorName: '协和-LIS-检验',
    resourceType: 'diagnostic_report', resourceLabel: '报告',
    version: 2, status: 'draft', coverage: 0.78, fieldCount: 8,
    llmFieldCount: 1, dictFieldCount: 1, exprFieldCount: 0, directFieldCount: 5,
    ownerName: '张工', lastModifiedAt: '2026-05-18T09:00:00Z', createdAt: '2026-05-10T14:00:00Z',
    description: 'HL7 ORU^R01 NTE/OBX 综合解读 → DiagnosticReport',
    testPassRate: 0.85, todayRunCount: 412,
    versionHistory: genVersionHistory(2),
  },
  {
    id: 9007, code: 'medication_admin_xy_pharm', connectorId: 7003, connectorName: '协和-药库系统',
    resourceType: 'medication_administration', resourceLabel: '给药执行',
    version: 1, status: 'draft', coverage: 0.62, fieldCount: 9,
    llmFieldCount: 0, dictFieldCount: 1, exprFieldCount: 1, directFieldCount: 6,
    ownerName: '王主任', lastModifiedAt: '2026-05-17T16:45:00Z', createdAt: '2026-05-12T10:00:00Z',
    description: '药库出入库 webhook → CDR MedicationAdministration',
    testPassRate: 0.71, todayRunCount: 89,
    versionHistory: genVersionHistory(1),
  },
  {
    id: 9008, code: 'imaging_study_xy_pacs', connectorId: 7004, connectorName: '协和-PACS 影像',
    resourceType: 'imaging_study', resourceLabel: '影像检查',
    version: 3, status: 'active', coverage: 0.88, fieldCount: 11,
    llmFieldCount: 2, dictFieldCount: 1, exprFieldCount: 0, directFieldCount: 7,
    ownerName: '陈工', lastModifiedAt: '2026-05-14T11:30:00Z', createdAt: '2025-02-20T11:00:00Z',
    description: 'FHIR ImagingStudy + DiagnosticReport → CDR (含 LLM 抽取报告意见)',
    testPassRate: 0.92, todayRunCount: 0,
    versionHistory: genVersionHistory(3),
  },
];

/* ───────────────────────────── 字典扩展 ─────────────────────────── */

export const dictionaryEntriesFull: DictionaryEntry[] = [
  // 药品 drug · 20 条
  { id: 1,  dictCode: 'drug', sourceCode: 'YPH0001', sourceLabel: '万古霉素 0.5g',            standardCode: 'X45.001.01', standardLabel: '注射用盐酸万古霉素 500mg', confidence: 0.98, matchStatus: 'auto' },
  { id: 2,  dictCode: 'drug', sourceCode: 'YPH0002', sourceLabel: '阿托伐他汀 20mg',          standardCode: 'XB67.012.02', standardLabel: '阿托伐他汀钙片 20mg',     confidence: 0.99, matchStatus: 'human_confirmed' },
  { id: 3,  dictCode: 'drug', sourceCode: 'YPH0003', sourceLabel: 'asp 100',                  confidence: 0.65, matchStatus: 'unmatched' },
  { id: 4,  dictCode: 'drug', sourceCode: 'YPH0004', sourceLabel: '头孢曲松钠 1g',           standardCode: 'XJ01.005.01', standardLabel: '注射用头孢曲松钠 1g', confidence: 0.97, matchStatus: 'auto' },
  { id: 5,  dictCode: 'drug', sourceCode: 'YPH0005', sourceLabel: '美罗培南 0.5g',           standardCode: 'XJ01.011.01', standardLabel: '注射用美罗培南 500mg', confidence: 0.96, matchStatus: 'auto' },
  { id: 6,  dictCode: 'drug', sourceCode: 'YPH0006', sourceLabel: '哌拉西林他唑巴坦 4.5g',   standardCode: 'XJ01.014.03', standardLabel: '注射用哌拉西林钠他唑巴坦钠 4.5g', confidence: 0.95, matchStatus: 'human_confirmed' },
  { id: 7,  dictCode: 'drug', sourceCode: 'YPH0007', sourceLabel: '左氧氟沙星片 0.5',        standardCode: 'XJ01.034.02', standardLabel: '左氧氟沙星片 500mg',     confidence: 0.94, matchStatus: 'auto' },
  { id: 8,  dictCode: 'drug', sourceCode: 'YPH0008', sourceLabel: '华法林钠片 3mg',          standardCode: 'XB01.001.03', standardLabel: '华法林钠片 3mg',         confidence: 1.0,  matchStatus: 'human_confirmed' },
  { id: 9,  dictCode: 'drug', sourceCode: 'YPH0009', sourceLabel: '利伐沙班片 20mg',         standardCode: 'XB01.022.04', standardLabel: '利伐沙班片 20mg',        confidence: 0.97, matchStatus: 'auto' },
  { id: 10, dictCode: 'drug', sourceCode: 'YPH0010', sourceLabel: '依诺肝素钠注射液 4000IU', standardCode: 'XB01.005.04', standardLabel: '依诺肝素钠注射液 4000抗Xa IU', confidence: 0.93, matchStatus: 'auto' },
  { id: 11, dictCode: 'drug', sourceCode: 'YPH0011', sourceLabel: '美托洛尔缓释片',          confidence: 0.71, matchStatus: 'unmatched' },
  { id: 12, dictCode: 'drug', sourceCode: 'YPH0012', sourceLabel: '替格瑞洛片 90mg',         standardCode: 'XB01.011.02', standardLabel: '替格瑞洛片 90mg',        confidence: 0.99, matchStatus: 'human_confirmed' },
  { id: 13, dictCode: 'drug', sourceCode: 'YPH0013', sourceLabel: '硝酸甘油 0.5mg sl',       confidence: 0.55, matchStatus: 'unmatched' },
  { id: 14, dictCode: 'drug', sourceCode: 'YPH0014', sourceLabel: '呋塞米注射液 20mg',       standardCode: 'XC03.001.02', standardLabel: '呋塞米注射液 20mg/2ml',  confidence: 0.98, matchStatus: 'auto' },
  { id: 15, dictCode: 'drug', sourceCode: 'YPH0015', sourceLabel: '螺内酯片 20mg',           standardCode: 'XC03.004.01', standardLabel: '螺内酯片 20mg',          confidence: 0.97, matchStatus: 'auto' },
  { id: 16, dictCode: 'drug', sourceCode: 'YPH0016', sourceLabel: '泮托拉唑钠肠溶片 40mg',   standardCode: 'XA02.014.02', standardLabel: '泮托拉唑钠肠溶片 40mg',  confidence: 0.96, matchStatus: 'auto' },
  { id: 17, dictCode: 'drug', sourceCode: 'YPH0017', sourceLabel: '二甲双胍缓释片 0.5',      standardCode: 'XA10.013.02', standardLabel: '盐酸二甲双胍缓释片 500mg', confidence: 0.95, matchStatus: 'human_confirmed' },
  { id: 18, dictCode: 'drug', sourceCode: 'YPH0018', sourceLabel: '甘精胰岛素注射液',        standardCode: 'XA10.022.01', standardLabel: '甘精胰岛素注射液 3ml:300单位', confidence: 0.90, matchStatus: 'auto' },
  { id: 19, dictCode: 'drug', sourceCode: 'YPH0019', sourceLabel: '青霉素皮试液',            confidence: 0.62, matchStatus: 'rejected' },
  { id: 20, dictCode: 'drug', sourceCode: 'YPH0020', sourceLabel: '葡萄糖注射液 5%/500ml',  standardCode: 'XB05.005.10', standardLabel: '葡萄糖注射液 5% 500ml',  confidence: 1.0,  matchStatus: 'human_confirmed' },

  // ICD10 · 17 条
  { id: 101, dictCode: 'icd10', sourceCode: 'XY-I21.4', sourceLabel: '急性非ST段抬高心梗', standardCode: 'I21.4', standardLabel: '急性非 ST 段抬高型心肌梗死', confidence: 0.99, matchStatus: 'human_confirmed' },
  { id: 102, dictCode: 'icd10', sourceCode: 'XY-N18.3', sourceLabel: 'CKD3期',            standardCode: 'N18.3', standardLabel: '慢性肾病 3 期',            confidence: 0.95, matchStatus: 'auto' },
  { id: 103, dictCode: 'icd10', sourceCode: 'XY-E11.9', sourceLabel: '2型糖尿病',          standardCode: 'E11.9', standardLabel: '2 型糖尿病不伴并发症',     confidence: 0.93, matchStatus: 'auto' },
  { id: 104, dictCode: 'icd10', sourceCode: 'XY-I10', sourceLabel: '高血压病',             standardCode: 'I10',   standardLabel: '原发性高血压',             confidence: 0.97, matchStatus: 'auto' },
  { id: 105, dictCode: 'icd10', sourceCode: 'XY-I50.9', sourceLabel: '心力衰竭',           standardCode: 'I50.9', standardLabel: '心力衰竭不特指',           confidence: 0.96, matchStatus: 'auto' },
  { id: 106, dictCode: 'icd10', sourceCode: 'XY-J18.9', sourceLabel: '肺炎',               standardCode: 'J18.9', standardLabel: '肺炎不特指',               confidence: 0.92, matchStatus: 'human_confirmed' },
  { id: 107, dictCode: 'icd10', sourceCode: 'XY-J44.9', sourceLabel: 'COPD',              standardCode: 'J44.9', standardLabel: '慢性阻塞性肺疾病不特指',   confidence: 0.94, matchStatus: 'auto' },
  { id: 108, dictCode: 'icd10', sourceCode: 'XY-K70.3', sourceLabel: '酒精肝硬化',         standardCode: 'K70.3', standardLabel: '酒精性肝硬化',             confidence: 0.91, matchStatus: 'auto' },
  { id: 109, dictCode: 'icd10', sourceCode: 'XY-I63', sourceLabel: '脑梗',                 standardCode: 'I63.9', standardLabel: '脑梗死不特指',             confidence: 0.88, matchStatus: 'auto' },
  { id: 110, dictCode: 'icd10', sourceCode: 'XY-C34', sourceLabel: '肺癌',                                                          confidence: 0.78, matchStatus: 'unmatched' },
  { id: 111, dictCode: 'icd10', sourceCode: 'XY-E78.5', sourceLabel: '高脂血症',           standardCode: 'E78.5', standardLabel: '高脂血症不特指',           confidence: 0.95, matchStatus: 'auto' },
  { id: 112, dictCode: 'icd10', sourceCode: 'XY-I48', sourceLabel: '房颤',                 standardCode: 'I48.91', standardLabel: '心房颤动不特指',           confidence: 0.92, matchStatus: 'human_confirmed' },
  { id: 113, dictCode: 'icd10', sourceCode: 'XY-N17.9', sourceLabel: '急性肾损伤',         standardCode: 'N17.9', standardLabel: '急性肾衰竭不特指',         confidence: 0.86, matchStatus: 'auto' },
  { id: 114, dictCode: 'icd10', sourceCode: 'XY-K25', sourceLabel: '胃溃疡',              standardCode: 'K25.9', standardLabel: '胃溃疡不特指急慢性也未提到出血或穿孔', confidence: 0.81, matchStatus: 'auto' },
  { id: 115, dictCode: 'icd10', sourceCode: 'XY-D50', sourceLabel: '缺铁性贫血',          standardCode: 'D50.9', standardLabel: '缺铁性贫血不特指',          confidence: 0.94, matchStatus: 'auto' },
  { id: 116, dictCode: 'icd10', sourceCode: 'XY-X-XX', sourceLabel: '不明原因发热',                                                  confidence: 0.42, matchStatus: 'unmatched' },
  { id: 117, dictCode: 'icd10', sourceCode: 'XY-E03', sourceLabel: '甲减',                 standardCode: 'E03.9', standardLabel: '甲状腺功能减退不特指',     confidence: 0.95, matchStatus: 'human_confirmed' },

  // LOINC · 16 条
  { id: 201, dictCode: 'loinc', sourceCode: 'LIS-K',    sourceLabel: '血钾',          standardCode: '2823-3',  standardLabel: 'Potassium [Moles/volume] in Serum or Plasma',  confidence: 0.99, matchStatus: 'human_confirmed' },
  { id: 202, dictCode: 'loinc', sourceCode: 'LIS-Na',   sourceLabel: '血钠',          standardCode: '2951-2',  standardLabel: 'Sodium [Moles/volume] in Serum or Plasma',    confidence: 0.99, matchStatus: 'human_confirmed' },
  { id: 203, dictCode: 'loinc', sourceCode: 'LIS-CR',   sourceLabel: '肌酐',          standardCode: '2160-0',  standardLabel: 'Creatinine [Mass/volume] in Serum or Plasma', confidence: 0.99, matchStatus: 'auto' },
  { id: 204, dictCode: 'loinc', sourceCode: 'LIS-eGFR', sourceLabel: 'eGFR',          standardCode: '33914-3', standardLabel: 'Glomerular filtration rate/1.73 sq M.predicted', confidence: 0.97, matchStatus: 'auto' },
  { id: 205, dictCode: 'loinc', sourceCode: 'LIS-ALT',  sourceLabel: '丙氨酸氨基转移酶', standardCode: '1742-6', standardLabel: 'Alanine aminotransferase [Enzymatic activity/volume] in Serum or Plasma', confidence: 0.98, matchStatus: 'auto' },
  { id: 206, dictCode: 'loinc', sourceCode: 'LIS-AST',  sourceLabel: '天冬氨酸氨基转移酶', standardCode: '1920-8', standardLabel: 'Aspartate aminotransferase [Enzymatic activity/volume] in Serum or Plasma', confidence: 0.98, matchStatus: 'auto' },
  { id: 207, dictCode: 'loinc', sourceCode: 'LIS-WBC',  sourceLabel: '白细胞计数',     standardCode: '6690-2',  standardLabel: 'Leukocytes [#/volume] in Blood by Automated count', confidence: 0.97, matchStatus: 'auto' },
  { id: 208, dictCode: 'loinc', sourceCode: 'LIS-HB',   sourceLabel: '血红蛋白',      standardCode: '718-7',   standardLabel: 'Hemoglobin [Mass/volume] in Blood',           confidence: 0.99, matchStatus: 'human_confirmed' },
  { id: 209, dictCode: 'loinc', sourceCode: 'LIS-PLT',  sourceLabel: '血小板计数',    standardCode: '777-3',   standardLabel: 'Platelets [#/volume] in Blood by Automated count', confidence: 0.97, matchStatus: 'auto' },
  { id: 210, dictCode: 'loinc', sourceCode: 'LIS-INR',  sourceLabel: 'INR',           standardCode: '6301-6',  standardLabel: 'INR in Platelet poor plasma by Coagulation assay', confidence: 0.96, matchStatus: 'auto' },
  { id: 211, dictCode: 'loinc', sourceCode: 'LIS-PT',   sourceLabel: '凝血酶原时间',   standardCode: '5902-2',  standardLabel: 'Prothrombin time (PT)', confidence: 0.95, matchStatus: 'auto' },
  { id: 212, dictCode: 'loinc', sourceCode: 'LIS-CRP',  sourceLabel: 'C 反应蛋白',     standardCode: '1988-5',  standardLabel: 'C reactive protein [Mass/volume] in Serum or Plasma', confidence: 0.96, matchStatus: 'auto' },
  { id: 213, dictCode: 'loinc', sourceCode: 'LIS-PCT',  sourceLabel: '降钙素原',      standardCode: '33959-8', standardLabel: 'Procalcitonin [Mass/volume] in Serum or Plasma', confidence: 0.92, matchStatus: 'auto' },
  { id: 214, dictCode: 'loinc', sourceCode: 'LIS-tnI',  sourceLabel: '肌钙蛋白 I',    standardCode: '10839-9', standardLabel: 'Troponin I.cardiac [Mass/volume] in Serum or Plasma', confidence: 0.93, matchStatus: 'human_confirmed' },
  { id: 215, dictCode: 'loinc', sourceCode: 'LIS-XX1',  sourceLabel: '尿素氮 (BUN-XY)',                                          confidence: 0.71, matchStatus: 'unmatched' },
  { id: 216, dictCode: 'loinc', sourceCode: 'LIS-XX2',  sourceLabel: '血糖（不区分餐时）',                                       confidence: 0.55, matchStatus: 'unmatched' },
];

// 兼容旧 import { dictionaryEntries }
export const dictionaryEntries = dictionaryEntriesFull;

/* 字典候选推荐（drawer 用） */
export const dictCandidates: Record<string, { code: string; label: string; similarity: number; meta?: string }[]> = {
  // 万古霉素
  'YPH0001': [
    { code: 'X45.001.01', label: '注射用盐酸万古霉素 500mg', similarity: 0.98, meta: 'ATC: J01XA01' },
    { code: 'X45.001.02', label: '注射用盐酸万古霉素 1g',    similarity: 0.84, meta: 'ATC: J01XA01' },
    { code: 'X45.002.01', label: '注射用替考拉宁 200mg',     similarity: 0.42, meta: 'ATC: J01XA02' },
  ],
  'asp 100': [
    { code: 'XB01.010.01', label: '阿司匹林肠溶片 100mg',     similarity: 0.71, meta: 'ATC: B01AC06' },
    { code: 'XB01.010.02', label: '阿司匹林肠溶片 25mg',      similarity: 0.62, meta: 'ATC: B01AC06' },
    { code: 'XN02.001.01', label: '阿司匹林片 0.3g',          similarity: 0.55, meta: 'ATC: N02BA01' },
  ],
  'YPH0011': [
    { code: 'XC07.005.02', label: '美托洛尔缓释片 47.5mg',   similarity: 0.78, meta: 'ATC: C07AB02' },
    { code: 'XC07.005.04', label: '美托洛尔缓释片 95mg',     similarity: 0.74, meta: 'ATC: C07AB02' },
    { code: 'XC07.004.01', label: '比索洛尔片 5mg',          similarity: 0.32, meta: 'ATC: C07AB07' },
  ],
  'YPH0013': [
    { code: 'XC01.005.01', label: '硝酸甘油片 0.5mg 舌下',    similarity: 0.91, meta: 'ATC: C01DA02' },
    { code: 'XC01.005.02', label: '硝酸甘油注射液 5mg',       similarity: 0.55, meta: 'ATC: C01DA02' },
    { code: 'XC01.006.01', label: '消心痛片 5mg',            similarity: 0.31, meta: 'ATC: C01DA08' },
  ],
  'XY-C34': [
    { code: 'C34.9',  label: '肺/支气管的恶性肿瘤，不特指部位', similarity: 0.84, meta: 'ICD-10' },
    { code: 'C34.1',  label: '肺上叶的恶性肿瘤',               similarity: 0.62, meta: 'ICD-10' },
    { code: 'C34.3',  label: '肺下叶的恶性肿瘤',               similarity: 0.58, meta: 'ICD-10' },
  ],
  'XY-X-XX': [
    { code: 'R50.9', label: '发热不特指', similarity: 0.71, meta: 'ICD-10' },
    { code: 'R50.0', label: '伴有寒战的发热', similarity: 0.45, meta: 'ICD-10' },
    { code: 'R50.8', label: '其他特指的发热', similarity: 0.42, meta: 'ICD-10' },
  ],
  'LIS-XX1': [
    { code: '3094-0',  label: 'Urea nitrogen [Mass/volume] in Serum or Plasma', similarity: 0.81, meta: 'LOINC' },
    { code: '14937-7', label: 'Creatinine [Moles/volume] in Serum or Plasma',  similarity: 0.31, meta: 'LOINC' },
    { code: '6299-2',  label: 'BUN [Mass/volume] in Blood',                    similarity: 0.78, meta: 'LOINC' },
  ],
  'LIS-XX2': [
    { code: '2345-7', label: 'Glucose [Mass/volume] in Serum or Plasma', similarity: 0.68, meta: 'LOINC' },
    { code: '2339-0', label: 'Glucose [Mass/volume] in Blood',           similarity: 0.71, meta: 'LOINC' },
    { code: '14771-0', label: 'Glucose [Moles/volume] post 2H 75g lactose PO in Serum or Plasma', similarity: 0.42, meta: 'LOINC' },
  ],
};

/* ───────────────────────────── Import Tasks ──────────────────────────── */

function gen7dRate(base: number): { date: string; rate: number }[] {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date('2026-05-20T00:00:00Z');
    d.setDate(d.getDate() - i);
    out.push({
      date: `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')}`,
      rate: Math.max(0, Math.round(base + Math.sin(i * 0.8) * base * 0.3)),
    });
  }
  return out;
}

export const importTasks: ImportTaskItem[] = [
  {
    id: 8001, name: '心内科 2020-2024 历史病历回灌',
    source: '协和-HIS-主库', connectorId: 7001,
    resourceTypes: ['Patient', 'Encounter', 'MedicationRequest', 'Condition'],
    rangeFrom: '2020-01', rangeTo: '2024-12',
    status: 'running', total: 524300, done: 384521, failed: 142,
    startedAt: '2026-05-18T20:00:00Z', eta: '约 4 小时',
    rateRowsPerSec: 245, creatorName: '李工',
    description: '心内科科主任要求，用于历史趋势分析与冷启动 RAG',
    rate7d: gen7dRate(250),
    events: [
      { ts: '2026-05-20T09:45:00Z', level: 'info', message: '已处理 384,521 / 524,300 · 速率 245 rows/s' },
      { ts: '2026-05-20T09:30:00Z', level: 'warn', message: 'batch #1421: 12 条 ALLERGY_TXT 字段过长被截断' },
      { ts: '2026-05-20T09:15:00Z', level: 'info', message: '批次 #1420 完成（512 条）' },
      { ts: '2026-05-20T09:00:00Z', level: 'info', message: 'checkpoint 已保存到 2026-05-20 09:00:00' },
      { ts: '2026-05-20T08:45:00Z', level: 'warn', message: 'LLM 抽取 allergy 超时（2 条），已 fallback 原文' },
      { ts: '2026-05-20T08:30:00Z', level: 'error', message: 'row 482113: ICD-10 字典未对齐 "XY-Z99.9"，已记录待人工处理' },
      { ts: '2026-05-20T08:15:00Z', level: 'info', message: '批次 #1418 完成（512 条）' },
    ],
    errorSamples: [
      { row: 482113, field: 'admission_diagnoses', reason: 'ICD-10 dict miss', raw: 'XY-Z99.9 未处理' },
      { row: 481902, field: 'allergies', reason: 'LLM timeout (>30s)', raw: 'ALLERGY_TXT 长度 9821 字符' },
      { row: 480215, field: 'birth_date', reason: 'invalid date', raw: '"19580229"' },
    ],
  },
  {
    id: 8002, name: '近 12 个月 LIS 检验回灌',
    source: '协和-LIS-检验', connectorId: 7002,
    resourceTypes: ['Observation', 'DiagnosticReport'],
    rangeFrom: '2025-05', rangeTo: '2026-04',
    status: 'completed', total: 8230000, done: 8230000, failed: 0,
    startedAt: '2026-05-15T22:00:00Z', finishedAt: '2026-05-17T11:25:00Z', eta: '—',
    rateRowsPerSec: 0, creatorName: '张工',
    description: '完整回灌 12 个月检验数据，用于 LOINC 字典训练与异常值规则学习',
    rate7d: gen7dRate(0),
    events: [
      { ts: '2026-05-17T11:25:00Z', level: 'info', message: '任务完成，总耗时 37h 25m · 平均 61 rows/s' },
      { ts: '2026-05-17T11:24:00Z', level: 'info', message: 'checkpoint 最终落盘' },
    ],
    errorSamples: [],
  },
  {
    id: 8003, name: '2024 全年 ADR 上报记录',
    source: '协和-ADR系统', connectorId: 7006,
    resourceTypes: ['AdverseEvent'],
    rangeFrom: '2024-01', rangeTo: '2024-12',
    status: 'pending', total: 2104, done: 0, failed: 0,
    eta: '待启动',
    rateRowsPerSec: 0, creatorName: '赵主任',
    description: '配合 ADR 监测年报，单独触发回灌',
    rate7d: gen7dRate(0),
    events: [
      { ts: '2026-05-20T10:00:00Z', level: 'info', message: '任务已创建，等待人工启动' },
    ],
    errorSamples: [],
  },
  {
    id: 8004, name: '药库出入库 2023-2024',
    source: '协和-药库系统', connectorId: 7003,
    resourceTypes: ['MedicationAdministration', 'MedicationDispense'],
    rangeFrom: '2023-01', rangeTo: '2024-12',
    status: 'paused', total: 1240000, done: 312050, failed: 4280,
    startedAt: '2026-05-17T08:00:00Z', eta: '已暂停',
    rateRowsPerSec: 0, creatorName: '王主任',
    description: '药库批次字段未完整对齐，等待 mapping v2 发布后继续',
    rate7d: gen7dRate(180).map((d, i) => i >= 5 ? { ...d, rate: 0 } : d),
    events: [
      { ts: '2026-05-19T14:20:00Z', level: 'warn', message: '失败率超过阈值 5%，已自动暂停' },
      { ts: '2026-05-19T14:18:00Z', level: 'error', message: 'batch #612: 312/512 失败 · medication_admin_xy_pharm mapping 异常' },
      { ts: '2026-05-19T14:10:00Z', level: 'info', message: '已处理 312,050 / 1,240,000' },
    ],
    errorSamples: [
      { row: 312044, field: 'drug_code', reason: '药品字典对齐失败', raw: 'YPH0011 未匹配到 ATC' },
      { row: 311892, field: 'dose', reason: 'parse_dose_text_v2 LLM 超时', raw: '"1袋 tid prn"' },
      { row: 311220, field: 'batch_no', reason: '字段缺失', raw: 'null' },
    ],
  },
  {
    id: 8005, name: '影像报告 2025 历史回灌',
    source: '协和-PACS 影像', connectorId: 7004,
    resourceTypes: ['ImagingStudy', 'DiagnosticReport'],
    rangeFrom: '2025-01', rangeTo: '2025-12',
    status: 'failed', total: 89400, done: 1280, failed: 1280,
    startedAt: '2026-05-19T15:00:00Z', finishedAt: '2026-05-19T15:08:00Z', eta: '已失败',
    rateRowsPerSec: 0, creatorName: '陈工',
    description: 'PACS 连接器异常，回灌任务中止',
    rate7d: gen7dRate(0),
    events: [
      { ts: '2026-05-19T15:08:00Z', level: 'error', message: '任务失败：connector 7004 异常，连续 12 次连接失败' },
      { ts: '2026-05-19T15:00:00Z', level: 'info', message: '任务启动' },
    ],
    errorSamples: [
      { row: 1280, reason: 'connector unavailable', raw: 'tcp 10.10.6.21:8443: connection refused' },
    ],
  },
  {
    id: 8006, name: '护理评估 2024 数据回灌',
    source: '协和-护理文书', connectorId: 7008,
    resourceTypes: ['Observation', 'Procedure'],
    rangeFrom: '2024-01', rangeTo: '2024-12',
    status: 'running', total: 1850000, done: 921400, failed: 18,
    startedAt: '2026-05-19T03:00:00Z', eta: '约 18 小时',
    rateRowsPerSec: 412, creatorName: '孙护士长',
    description: '配合压疮、跌倒预防的 AI 模型训练',
    rate7d: gen7dRate(400),
    events: [
      { ts: '2026-05-20T09:40:00Z', level: 'info', message: '已处理 921,400 / 1,850,000 · 速率 412 rows/s' },
      { ts: '2026-05-20T09:00:00Z', level: 'info', message: 'checkpoint 已保存' },
      { ts: '2026-05-20T05:30:00Z', level: 'warn', message: '生命体征 OBX-5 字段出现 "N/A"（18 条），已置 null' },
    ],
    errorSamples: [
      { row: 821002, field: 'value', reason: 'OBX-5 为 "N/A"', raw: 'N/A' },
    ],
  },
];

/* ───────────────────────────── Data Quality 扩展 ───────────────────────── */

export const cdrCoverageMatrix: { resource: string; perConnector: Record<string, number> }[] = [
  { resource: 'Patient',          perConnector: { xy_his_main: 0.98, xy_lis_lab: 0.0, xy_pharmacy: 0.0, xy_pacs: 0.0,   xy_ehr: 0.85, xy_adr: 0.92, xy_lis_micro: 0.0,  xy_nurse: 0.0 } },
  { resource: 'Encounter',        perConnector: { xy_his_main: 0.99, xy_lis_lab: 0.0, xy_pharmacy: 0.0, xy_pacs: 0.0,   xy_ehr: 0.91, xy_adr: 0.88, xy_lis_micro: 0.0,  xy_nurse: 0.95 } },
  { resource: 'MedicationRequest', perConnector: { xy_his_main: 0.91, xy_lis_lab: 0.0, xy_pharmacy: 0.62, xy_pacs: 0.0,  xy_ehr: 0.0,  xy_adr: 0.0,  xy_lis_micro: 0.0,  xy_nurse: 0.0 } },
  { resource: 'Observation',      perConnector: { xy_his_main: 0.0,  xy_lis_lab: 0.93, xy_pharmacy: 0.0, xy_pacs: 0.0,   xy_ehr: 0.0,  xy_adr: 0.0,  xy_lis_micro: 0.96, xy_nurse: 0.88 } },
  { resource: 'Procedure',        perConnector: { xy_his_main: 0.84, xy_lis_lab: 0.0, xy_pharmacy: 0.0, xy_pacs: 0.62,  xy_ehr: 0.71, xy_adr: 0.0,  xy_lis_micro: 0.0,  xy_nurse: 0.78 } },
  { resource: 'AllergyIntolerance', perConnector: { xy_his_main: 0.68, xy_lis_lab: 0.0, xy_pharmacy: 0.0, xy_pacs: 0.0,  xy_ehr: 0.81, xy_adr: 0.0,  xy_lis_micro: 0.0,  xy_nurse: 0.0 } },
];
