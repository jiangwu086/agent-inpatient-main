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
  attendingPhysician?: string;  // 主治医生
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

export type AgentStage = 'admission' | 'inpatient' | 'discharge' | 'post_discharge' | 'cross_stage';

export interface AgentItem {
  id: number;
  code: string;
  name: string;
  category: string;            // 业务大类（Excel 10 大类对应）
  stages: AgentStage[];        // 所属阶段（可跨）
  description?: string;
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
  priority?: 'P0' | 'P1' | 'P2';   // MVP / V2 / V3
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

// 智能体执行批次 - 工作台首页"运行中"列表
export interface ExecutionBatch {
  id: number;
  batchName: string;          // 批次名 e.g. "心内科抗菌药患者用药审核"
  agentName: string;          // 智能体名 e.g. "抗菌药物审查"
  agentCategory: string;      // 类别 tag
  status: 'running' | 'pending' | 'completed' | 'failed' | 'paused';
  progress: number;           // 0-100
  doneCount: number;
  totalCount: number;
  creatorName: string;
  deptName: string;
  lastActivityAt: string;
  cohortName?: string;
}

// 待办任务（药师视角）
export interface TodoTask {
  id: number;
  type: 'prescription_review' | 'monitoring' | 'consultation' | 'mdt' |
        'reconciliation' | 'individualized' | 'adr_followup' | 'critical_value' |
        'discharge_education' | 'chronic_followup' | 'outpatient_consult' |
        'pharmacy_clinic' | 'report_review';
  title: string;
  description: string;
  riskLevel?: RiskLevel;
  patientName?: string;
  bedNo?: string;
  patientMrn?: string;
  deptName?: string;
  primaryDiagnosis?: string;
  attendingPhysician?: string;
  createdAt: string;
  slaDueAt?: string;
  status?: 'pending' | 'in_progress' | 'completed' | 'dismissed';
  assignedTo?: string;
  link?: string;
}

// 患者维度的智能体执行记录
export interface PatientAgentRun {
  id: number;
  patientId: number;
  agentId: number;
  agentName: string;
  agentCategory: string;
  stage: AgentStage;
  riskLevel: RiskLevel;
  status: 'success' | 'attention' | 'pending' | 'failed';
  recordedAt: string;
  reviewedAt?: string;
  reviewerName?: string;
  title: string;
  summary: string;
}

// 报告
export interface ReportItem {
  id: number;
  title: string;
  type: 'prescription_review_summary' | 'drug_evaluation' | 'adr_signal' | 'chronic_disease_followup' | 'mtm_plan' | 'discharge_education' | 'special_review' | 'pharmacy_consultation';
  agentName: string;
  patientName?: string;
  cohortName?: string;
  creatorName: string;
  deptName: string;
  status: 'draft' | 'pending_review' | 'published' | 'archived';
  createdAt: string;
  publishedAt?: string;
  summary?: string;
}
