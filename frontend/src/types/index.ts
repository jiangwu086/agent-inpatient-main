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
  // 病案首页 / 人口学
  id: number;
  mrn: string;                       // 病案号
  hzNo?: string;                     // 住院号（HZ-）
  name: string;
  gender: Gender;
  age: number;
  ageUnit?: 'year' | 'month';
  birthDate?: string;
  phone?: string;
  emergencyContact?: { name: string; relation: string; phone: string };
  insuranceType?: string;            // 医保类型
  admissionRoute?: string;           // 入院途径

  // 入院信息
  bedNo: string;
  deptName: string;
  attendingPhysician?: string;
  resident?: string;                 // 住院医师
  admittedAt: string;
  expectedDischargeAt?: string;
  lengthOfStayDays: number;

  // 入院 vital signs
  vitals?: {
    heightCm?: number;
    weightKg?: number;
    bmi?: number;
    t?: number;     // 体温 °C
    p?: number;     // 脉搏 次/分
    r?: number;     // 呼吸 次/分
    bpSys?: number; // 收缩压 mmHg
    bpDia?: number; // 舒张压 mmHg
    spo2?: number;  // 血氧 %
  };

  // 病史
  chiefComplaint?: string;           // 主诉
  presentIllness?: string;            // 现病史
  pastHistory?: string[];             // 既往史
  surgicalHistory?: string[];         // 手术外伤史
  bloodTransfusion?: string;          // 输血史
  familyHistory?: string;             // 家族史
  socialHistory?: { smoking?: string; drinking?: string; occupation?: string; birthPlace?: string };
  marriageHistory?: string;           // 婚育/月经史

  // 过敏
  allergyDetails?: { substance: string; reaction?: string; severity?: 'mild' | 'moderate' | 'severe' }[];

  // 诊断
  admissionDiagnoses?: PatientDiagnosis[];
  dischargeDiagnoses?: PatientDiagnosis[];
  currentDiagnoses?: PatientDiagnosis[];

  // 用药（结构化）
  medications?: PatientMedication[];

  // 实验室（多时点多面板）
  labResults?: LabPanel[];

  // 微生物
  microbiology?: MicrobiologyResult[];

  // 影像
  imagings?: Imaging[];

  // 病程记录
  progressNotes?: ProgressNote[];

  // 手术记录
  surgeries?: Surgery[];

  // 出入量
  intakeOutput?: { date: string; intake: number; output: number; urine?: number; crrt?: number }[];

  // AI 评估
  riskLevel: RiskLevel;
  aiAlerts: number;
  tags: string[];

  // 兼容旧字段
  primaryDiagnosis: string;
  heightCm?: number;
  weightKg?: number;
  bmi?: number;
  egfr?: number;
  allergies?: string[];
  pastConditions?: string[];
  currentMedications?: Medication[];
  observations?: Observation[];
}

export interface PatientDiagnosis {
  code?: string;     // ICD-10
  name: string;
  primary?: boolean;
  addedAt?: string;
}

export interface PatientMedication {
  id?: number;
  drug: string;
  spec?: string;           // 规格
  dose: string;            // 单次剂量
  freq: string;            // 频次
  route: string;           // 途径
  startedAt: string;
  stoppedAt?: string;
  type: 'long_term' | 'temp';
  prescriber: string;
  purpose?: string;
  isAntibiotic?: boolean;
  isAnticoagulant?: boolean;
  isHighRisk?: boolean;
  aiFlag?: RiskLevel;
  aiNote?: string;
}

export interface LabPanel {
  panel: string;
  measuredAt: string;
  sampleType?: string;
  items: LabItem[];
}

export interface LabItem {
  name: string;
  shortName?: string;
  value: number | string;
  unit: string;
  refLow?: number;
  refHigh?: number;
  flag?: 'high' | 'low' | 'critical' | 'normal';
}

export interface MicrobiologyResult {
  sample: string;          // 样本类型
  collectedAt: string;
  method?: string;          // 培养 / mNGS / 涂片
  result: string;
  sensitivity?: { drug: string; result: 'S' | 'I' | 'R' }[];
}

export interface Imaging {
  type: string;             // CT / MRI / X-ray / 超声 / ECG
  site: string;             // 部位
  examinedAt: string;
  finding: string;
  conclusion: string;
}

export interface ProgressNote {
  date: string;
  type?: '首次病程' | '日常病程' | '会诊记录' | '上级查房' | '抢救记录';
  note: string;
  by: string;
}

export interface Surgery {
  name: string;
  performedAt: string;
  surgeon: string;
  anesthesia?: string;
  findings?: string;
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

// 群组规则条件
export type CohortField =
  | 'dept'          // 科室
  | 'ward'          // 病区
  | 'diagnosis'     // 诊断（含 ICD-10）
  | 'medication'    // 在用医嘱（药品名/类别）
  | 'lab'           // 化验值（eGFR/K/CR/ALT 等）
  | 'age'           // 年龄
  | 'gender'        // 性别
  | 'stayDays'      // 住院天数
  | 'riskLevel'     // 风险等级
  | 'allergy'       // 过敏
  | 'tag'           // 标签
  | 'attendingPhysician'  // 主治医师
  | 'admittedWithin';     // 入院 N 小时内

export type CohortOp = 'eq' | 'neq' | 'in' | 'notIn' | 'contains' | 'gt' | 'gte' | 'lt' | 'lte' | 'between' | 'exists';

export interface CohortCondition {
  id: string;
  field: CohortField;
  fieldDetail?: string;        // lab 字段细化：'eGFR' / 'K+' / 'CR' 等
  op: CohortOp;
  value: string | number | (string | number)[];
  value2?: string | number;    // between 的上限
  unit?: string;
}

export interface CohortRule {
  combine: 'AND' | 'OR';       // 顶层组合
  conditions: CohortCondition[];
}

export interface Cohort {
  id: number;
  name: string;
  description?: string;
  type: 'dynamic' | 'static';
  rule?: CohortRule;           // 动态群组的规则定义
  memberCount: number;
  riskDistribution: { high: number; medium: number; low: number; normal: number };
  refreshInterval?: '1h' | '4h' | '24h' | 'manual';   // 动态群组刷新频率
  lastRefreshedAt: string;
  ownerName: string;
  visibility: 'private' | 'department' | 'public';
  subscriberCount?: number;
  subscriberNames?: string[];   // 订阅者列表
  isSubscribed?: boolean;
  createdAt?: string;
  agentRunCount?: number;       // 累计跑过的智能体次数
  alertCount?: number;          // 该群组累计产生的 AI 预警数
}

export type AgentStage = 'admission' | 'inpatient' | 'discharge' | 'post_discharge' | 'cross_stage';

export interface AgentVersion {
  version: number;            // 4.1
  changelog: string;          // 这次更新做了什么
  createdAt: string;
  createdBy: string;
  status: 'draft' | 'testing' | 'canary' | 'active' | 'archived';
  canaryPct?: number;         // 灰度比例（active/canary 时有意义）
}

export interface AgentSkill {
  id: number;
  name: string;
  type: 'function_call' | 'rag' | 'external_api';
  description: string;
}

export interface AgentTriggerRule {
  id: string;
  type: 'cron' | 'event' | 'manual' | 'cohort';
  description: string;
  detail?: string;            // cron 表达式 / 事件名 / 群组名
  enabled: boolean;
}

export interface AgentDailyStat {
  date: string;
  invocations: number;
  accepted: number;
  rejected: number;
  avgDurationMs: number;
  tokenCost: number;          // 消耗 token
}

export interface AgentItem {
  id: number;
  code: string;
  name: string;
  category: string;
  stages: AgentStage[];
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
  priority?: 'P0' | 'P1' | 'P2';

  // 详情页用：
  promptTemplate?: string;
  systemPrompt?: string;
  inputSchema?: string;       // JSON Schema 或简述
  outputSchema?: string;
  temperature?: number;
  maxTokens?: number;
  versionHistory?: AgentVersion[];
  skills?: AgentSkill[];      // 关联的工具/Skill
  triggers?: AgentTriggerRule[];
  dailyStats?: AgentDailyStat[];
  ownerName?: string;
  createdAt?: string;
  lastModifiedAt?: string;
}

/* ─── Agent Group (DAG 编排) ─── */
export interface AgentGroupNode {
  id: string;             // 节点 id，如 'n1'
  agentId: number;        // 关联的 agentId
  agentName: string;
  position: { x: number; y: number };
  config?: Record<string, unknown>;     // 节点级覆盖参数
}

export interface AgentGroupEdge {
  from: string;           // node id
  to: string;
  condition?: string;     // 条件分支 / 'success' / 'fail'
}

export interface AgentGroupItem {
  id: number;
  name: string;
  description?: string;
  category?: string;
  status: 'draft' | 'active' | 'canary' | 'paused';
  nodes: AgentGroupNode[];
  edges: AgentGroupEdge[];
  invocations7d: number;
  acceptanceRate?: number;
  avgDurationMs?: number;
  ownerName: string;
  createdAt: string;
  lastModifiedAt: string;
  lastRunAt?: string;
  triggerType?: 'manual' | 'cron' | 'event';
  triggerDetail?: string;
}

/* ─── Prompt 模板 ─── */
export interface PromptVersion {
  version: number;          // 4.1
  content: string;          // 模板正文
  systemPrompt?: string;
  changelog: string;
  createdAt: string;
  createdBy: string;
  status: 'draft' | 'testing' | 'canary' | 'active' | 'archived';
  canaryPct?: number;
  variables?: string[];     // 提取的 {{xxx}} 占位符
}

export interface PromptTemplateItem {
  id: number;
  code: string;             // 唯一编码
  name: string;
  category: string;         // 审方/查房/教育/安全 等
  description?: string;
  currentVersion: number;
  versions: PromptVersion[];
  usedByAgents?: { id: number; name: string }[];  // 哪些智能体在用
  ownerName: string;
  lastModifiedAt: string;
  testCases?: Array<{
    id: string;
    name: string;
    input: Record<string, string>;
    expectedKeywords?: string[];   // 期望出现的关键词
  }>;
}

/* ─── Skill 库（来自外部 Skill 系统）─── */
export interface SkillItem {
  id: number;
  code: string;
  name: string;
  category: '药学计算' | '数据查询' | '风险评估' | '生成任务' | '通知' | '外部 API';
  type: 'function_call' | 'rag' | 'external_api' | 'webhook';
  description: string;
  status: 'active' | 'inactive' | 'deprecated';
  source: string;               // 来源系统名 / Skill 系统标识
  version: string;
  invocations7d?: number;
  avgDurationMs?: number;
  timeoutMs?: number;
  inputSchema?: string;
  outputSchema?: string;
  example?: string;
  errorRate?: number;
  usedByAgents?: { id: number; name: string }[];
  isSubscribed?: boolean;
  syncedAt: string;             // 最后同步时间
  docUrl?: string;
}

/* ─── 知识库 ─── */
export interface KnowledgeDocument {
  id: number;
  filename: string;
  size: number;                 // KB
  type: 'pdf' | 'docx' | 'txt' | 'md' | 'html';
  uploadedAt: string;
  uploadedBy: string;
  chunks: number;
  status: 'processing' | 'ready' | 'failed';
  tags?: string[];
}

export interface KnowledgeBaseItem {
  id: number;
  name: string;
  code: string;
  description?: string;
  category: string;
  ownerName: string;
  visibility: 'public' | 'department' | 'private';
  docs: number;
  chunks: number;
  totalSize: number;            // KB
  embedModel: string;
  vectorDim: number;
  chunkStrategy: string;
  createdAt: string;
  lastUpdatedAt: string;
  documents?: KnowledgeDocument[];
  usedByAgents?: { id: number; name: string }[];
  queryStats7d?: number;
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
export type TaskOriginType = 'ward' | 'dept' | 'physician' | 'cohort' | 'drug_specialty' | 'dispatch';

export interface TaskOrigin {
  type: TaskOriginType;
  label: string;       // 短标签，显示在徽章上："分管 RICU"
  detail?: string;     // 详情说明，鼠标悬停或上下文条展示
}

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
  origins?: TaskOrigin[];    // 为什么这个任务是我的（可能多个匹配规则同时命中）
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
export type ReportType =
  | 'prescription_review_summary'
  | 'drug_evaluation'
  | 'adr_signal'
  | 'chronic_disease_followup'
  | 'mtm_plan'
  | 'discharge_education'
  | 'special_review'
  | 'pharmacy_consultation';

export type ReportStatus = 'draft' | 'pending_review' | 'published' | 'archived';

export interface ReportSectionContent {
  title: string;
  paragraphs: ({ type: 'text'; text: string } | { type: 'list'; items: string[] })[];
}

export interface ReportAuditEvent {
  action: '创建' | '提交审核' | '审核通过' | '退回' | '发布' | '归档';
  by: string;
  at: string;
  comment?: string;
}

export interface ReportItem {
  id: number;
  reportNo: string;                  // 报告编号 RPT-YYYY-NNNN
  version: number;                   // 版本号 1.0 / 1.1
  title: string;
  type: ReportType;
  agentName: string;                 // 来源智能体
  patientName?: string;              // 关联患者（二选一）
  patientId?: number;
  cohortName?: string;               // 关联群组（二选一）
  cohortId?: number;
  creatorName: string;
  reviewerName?: string;             // 审核人
  reviewedAt?: string;
  publishedBy?: string;              // 发布人
  deptName: string;
  status: ReportStatus;
  createdAt: string;
  publishedAt?: string;
  summary?: string;
  // 报告正文
  sections?: ReportSectionContent[];
  // 审核流程
  audit?: ReportAuditEvent[];
  // 数据来源（参考文献 / AI 模型 / 引用证据）
  references?: { type: '指南' | '文献' | 'AI 模型' | '数据源'; name: string; detail?: string }[];
  // 阅读 / 下载次数
  viewCount?: number;
  downloadCount?: number;
}
