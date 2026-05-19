// 全局共享类型

export type RiskLevel = 'high' | 'medium' | 'low' | 'normal';

export type Gender = 'male' | 'female' | 'unknown';

export interface User {
  id: number;
  username: string;
  displayName: string;
  avatarUrl?: string;
  primaryDeptName: string;
  roles: string[];
  permissions: string[];
}

export interface Department {
  id: number;
  code: string;
  name: string;
}

export interface Patient {
  id: number;
  mrn: string;
  name: string;
  gender: Gender;
  age: number;
  bedNo: string;
  deptName: string;
  admittedAt: string;          // ISO
  lengthOfStayDays: number;
  primaryDiagnosis: string;
  riskLevel: RiskLevel;
  aiAlerts: number;
  tags: string[];
  // 详情字段
  heightCm?: number;
  weightKg?: number;
  bmi?: number;
  egfr?: number;
  allergies?: string[];
  pastConditions?: string[];
  currentMedications?: Medication[];
  observations?: Observation[];
  chiefComplaint?: string;
}

export interface Medication {
  id: number;
  drugName: string;
  dosage: string;
  frequency: string;
  route: string;
  startedAt: string;
  status: 'active' | 'completed' | 'cancelled' | 'on_hold';
  aiFlag?: RiskLevel;
  aiNote?: string;
}

export interface Observation {
  code: string;
  label: string;
  values: { value: number; unit: string; observedAt: string; abnormal?: string }[];
}

export interface PrescriptionReview {
  id: number;
  patientId: number;
  patientName: string;
  bedNo: string;
  deptName: string;
  drugName: string;
  dosageText: string;            // "1g q12h iv"
  prescriberName: string;
  submittedAt: string;
  aiRiskLevel: RiskLevel;
  aiFindings: AiFinding[];
  aiSuggestion: string;
  reviewStatus: 'pending' | 'approved' | 'amendment_requested' | 'rejected';
  reviewerName?: string;
  reviewedAt?: string;
  reviewerNote?: string;
}

export interface AiFinding {
  level: RiskLevel;
  title: string;
  detail: string;
  evidence?: { source: string; quote: string; page?: number };
}

export interface Cohort {
  id: number;
  name: string;
  description?: string;
  type: 'dynamic' | 'static';
  memberCount: number;
  riskDistribution: { high: number; medium: number; low: number; normal: number };
  lastRefreshedAt: string;
  ownerName: string;
  visibility: 'private' | 'department' | 'public';
  subscriberCount?: number;
  isSubscribed?: boolean;
}

export interface AgentItem {
  id: number;
  code: string;
  name: string;
  category: string;
  currentVersion: number;
  status: 'draft' | 'testing' | 'canary' | 'active' | 'paused' | 'archived';
  triggerTypes: string[];
  triggerEvent?: string;
  model: string;
  toolCount: number;
  invocations7d: number;
  acceptanceRate?: number;
  avgDurationMs?: number;
  canaryPct?: number;
}

export interface ConnectorItem {
  id: number;
  code: string;
  name: string;
  sourceType: 'db_pull' | 'hl7_mllp' | 'fhir_subscription' | 'webhook' | 'file_watch';
  endpoint: string;
  status: 'active' | 'paused' | 'error';
  lastSyncAt: string;
  todayEvents: number;
  successRate: number;
  errorMessage?: string;
}

export interface DictionaryEntry {
  id: number;
  dictCode: string;
  sourceCode: string;
  sourceLabel: string;
  standardCode?: string;
  standardLabel?: string;
  confidence?: number;
  matchStatus: 'auto' | 'human_confirmed' | 'rejected' | 'unmatched';
}

export interface AuditLogEntry {
  id: number;
  occurredAt: string;
  userName: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  patientName?: string;
  result: 'success' | 'failure';
  detail?: string;
}

export interface DashboardSummary {
  pendingReviewCount: number;
  pendingMonitoringCount: number;
  pendingDoubleCheckCount: number;
  todayCompletedCount: number;
  weeklyChart: { date: string; reviewed: number; flagged: number }[];
}
