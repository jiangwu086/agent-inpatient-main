import type { ConnectorItem, DictionaryEntry } from '@/types';

export const connectors: ConnectorItem[] = [
  {
    id: 7001, code: 'xy_his_main', name: '协和-HIS-主库',
    sourceType: 'db_pull', endpoint: '10.10.5.32:5432/his_prod',
    status: 'active', lastSyncAt: '2026-05-18T09:45:30Z',
    todayEvents: 12387, successRate: 0.997,
  },
  {
    id: 7002, code: 'xy_lis_lab', name: '协和-LIS-检验',
    sourceType: 'hl7_mllp', endpoint: '0.0.0.0:2575',
    status: 'active', lastSyncAt: '2026-05-18T09:45:55Z',
    todayEvents: 3201, successRate: 1.0,
  },
  {
    id: 7003, code: 'xy_pharmacy', name: '协和-药库',
    sourceType: 'webhook', endpoint: '/api/agent-inpatient/drug-stock',
    status: 'paused', lastSyncAt: '2026-05-18T07:45:00Z',
    todayEvents: 89, successRate: 0.952,
    errorMessage: '长时间无数据，请检查推送方',
  },
  {
    id: 7004, code: 'xy_pacs', name: '协和-PACS',
    sourceType: 'fhir_subscription', endpoint: 'http://pacs.xy.local/fhir',
    status: 'error', lastSyncAt: '2026-05-17T15:00:00Z',
    todayEvents: 0, successRate: 0,
    errorMessage: 'Connection refused (port 8443)',
  },
];

export const dictionaryEntries: DictionaryEntry[] = [
  { id: 1, dictCode: 'drug', sourceCode: 'YPH0001', sourceLabel: '万古霉素 0.5g',
    standardCode: 'X45.001.01', standardLabel: '注射用盐酸万古霉素 500mg',
    confidence: 0.98, matchStatus: 'auto' },
  { id: 2, dictCode: 'drug', sourceCode: 'YPH0002', sourceLabel: '阿托伐他汀 20mg',
    standardCode: 'XB67.012.02', standardLabel: '阿托伐他汀钙片 20mg',
    confidence: 0.99, matchStatus: 'human_confirmed' },
  { id: 3, dictCode: 'drug', sourceCode: 'YPH0003', sourceLabel: 'asp 100',
    confidence: 0.65, matchStatus: 'unmatched' },
  { id: 4, dictCode: 'drug', sourceCode: 'YPH0004', sourceLabel: '头孢曲松钠 1g',
    standardCode: 'XJ01.005.01', standardLabel: '注射用头孢曲松钠 1g',
    confidence: 0.97, matchStatus: 'auto' },
  { id: 5, dictCode: 'icd10', sourceCode: 'XY-I21.4', sourceLabel: '急性非ST段抬高心梗',
    standardCode: 'I21.4', standardLabel: '急性非 ST 段抬高型心肌梗死',
    confidence: 0.99, matchStatus: 'human_confirmed' },
  { id: 6, dictCode: 'icd10', sourceCode: 'XY-N18.3', sourceLabel: 'CKD3期',
    standardCode: 'N18.3', standardLabel: '慢性肾病 3 期',
    confidence: 0.95, matchStatus: 'auto' },
  { id: 7, dictCode: 'icd10', sourceCode: 'XY-E11.9', sourceLabel: '2型糖尿病',
    standardCode: 'E11.9', standardLabel: '2 型糖尿病不伴并发症',
    confidence: 0.93, matchStatus: 'auto' },
];

export const dataQualitySummary = {
  fieldCoverage: { value: 0.942, trend: 0.021, baseline: 0.95 },
  dictMatchRate: { value: 0.918, trend: -0.013, baseline: 0.95 },
  parseFailureRate: { value: 0.008, trend: 0.002, baseline: 0.01 },
  rawStorageGb: 12.5,
  sources: [
    { code: 'xy_his_main', name: '协和-HIS', coverage: 0.982, matchRate: 0.951, parseRate: 0.997, todayCount: 12387, status: 'active' as const },
    { code: 'xy_lis_lab', name: '协和-LIS', coverage: 0.925, matchRate: 0.984, parseRate: 1.0, todayCount: 3201, status: 'active' as const },
    { code: 'xy_pharmacy', name: '协和-药库', coverage: 0.871, matchRate: 0.762, parseRate: 0.952, todayCount: 89, status: 'paused' as const },
    { code: 'xy_pacs', name: '协和-PACS', coverage: 0, matchRate: 0, parseRate: 0, todayCount: 0, status: 'error' as const },
  ],
  topIssueFields: [
    { field: 'Patient.height_cm', value: 0, reason: '未配置映射' },
    { field: 'Patient.allergies', value: 0.42, reason: 'LLM 抽取置信度低' },
    { field: 'Medication.atc_code', value: 0.68, reason: '字典 mapping 缺失 37 条' },
    { field: 'Observation.loinc_code', value: 0.72, reason: '字典 mapping 缺失 12 条' },
  ],
};
