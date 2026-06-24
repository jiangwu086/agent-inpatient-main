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
  /** 结构化当前诊断拼接（icd10_label / 分隔）— 群组筛选用 */
  diagnosesText?: string;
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
  deletedAt?: string;
  status?: 'draft' | 'active' | 'on_hold' | 'completed' | 'cancelled';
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
  medicationRequestId?: number | string;
  medicationStatus?: 'draft' | 'active' | 'on_hold' | 'completed' | 'cancelled' | string;
  medicationEndedAt?: string;
  medicationDeletedAt?: string;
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
  // 三方签字 + HIS 对接 + 15 元加收
  signoffStatus?: SignoffStatus;
  signoff?: PrescriptionSignoff;
  billingCharge?: BillingCharge;
  progressNoteWriteback?: ProgressNoteWriteback;
}

export interface AiFinding {
  level: RiskLevel;
  title: string;
  detail: string;
  evidence?: { source: string; quote: string; page?: number };
}

// ─── 三方签字 + HIS 回写 + 15 元加收 ──────────────────────────
export type SignoffStatus =
  | 'ai_flagged'
  | 'pharmacist_decided'
  | 'physician_replied'
  | 'signoff_complete'
  | 'billing_charged'
  | 'writeback_done'
  | 'closed_no_charge';

export type HisPushStatus = 'pending' | 'sent' | 'acked' | 'failed' | 'dead';

export interface SignoffStage {
  actor: 'ai' | 'pharmacist' | 'physician' | 'system';
  actorName: string;          // 智能体名 / 药师姓名 / 医生姓名 / "系统"
  actorAvatar?: string;       // 头像 / icon 名
  occurredAt?: string;        // ISO，未到为 undefined
  signatureHash?: string;     // 完整 sha256
  summary?: string;           // 关键内容预览
  hisStatus?: HisPushStatus;  // 仅 system 阶段使用
}

export interface PrescriptionSignoff {
  status: SignoffStatus;
  aiFlagged?: SignoffStage;
  pharmacistDecided?: SignoffStage;
  physicianReplied?: SignoffStage;
  billingCharged?: SignoffStage;
  writebackDone?: SignoffStage;
  pharmacistDecision?: 'approve' | 'accept' | 'amend' | 'reject';
  physicianResponse?: 'accept' | 'decline';
  physicianReason?: string;     // 医生不同意时的理由
  closeReason?: string;         // closed_no_charge 时的原因
}

export interface BillingCharge {
  id: string;                  // BC-2026-NNNNNN
  prescriptionId: number;
  patientName: string;
  patientMrn: string;
  bedNo: string;
  deptName: string;
  attendingPhysician?: string; // 主治医师
  admittedDate: string;        // 入院日（用于计算本月累计）
  chargeDate: string;          // 当天日期 yyyy-mm-dd
  amountYuan: number;          // 通常 15
  monthlyAccumYuan: number;    // 当月该患者已收（含本次）
  cappedReached?: boolean;     // 是否触顶
  hisOrderNo?: string;         // HIS 收费单号
  hisPushStatus: HisPushStatus;
  hisPushedAt?: string;
  hisAckedAt?: string;
  retryCount: number;
  nextRetryAt?: string;
  errorMessage?: string;
  manualHandled?: boolean;
  // 详情扩展字段（仅详情/月报使用，列表不要求填充）
  createdAt?: string;
  signoffCompleteAt?: string;
  writebackDoneAt?: string;
  encounterId?: string;
  progressNoteDocId?: string;
  aiSigned?: boolean;
  pharmacistSigned?: boolean;
  physicianSigned?: boolean;
  signoff?: PrescriptionSignoff;
  signoffStatus?: SignoffStatus;
}

export interface ProgressNoteWriteback {
  id: string;
  prescriptionId: number;
  docId?: string;              // HIS 病程 doc_id
  hisPushStatus: HisPushStatus;
  hisPushedAt?: string;
  hisAckedAt?: string;
  retryCount: number;
  errorMessage?: string;
  contentSummary: string;      // 病程摘要
}

// ─── 院内集成 - HIS push log ─────────────────────────────
export interface ConnectorPushLog {
  id: string;                  // PUSH-NNNN
  ts: string;
  resourceType: 'billing_charge' | 'progress_note' | 'order_amendment' | 'adr_notification';
  resourceId: string;
  targetEndpoint: string;
  targetSystem: string;        // HIS / EMR / NMPA
  status: HisPushStatus;
  retryCount: number;
  nextRetryAt?: string;
  errorMessage?: string;
  durationMs?: number;
  // 详情扩展
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  requestHeaders?: Record<string, string>;
  requestBody?: string;
  responseStatus?: number;
  responseHeaders?: Record<string, string>;
  responseBody?: string;
  retryHistory?: Array<{
    attempt: number;
    ts: string;
    durationMs?: number;
    status: HisPushStatus;
    errorMessage?: string;
  }>;
}

export interface BillingMonthlyReport {
  month: string;               // YYYY-MM
  receivable: number;          // 应收
  received: number;            // 实收
  failedCount: number;
  inflightCount: number;
  totalCount: number;
  ackedCount: number;
  avgPerBedDay: number;
  evidenceArchived: number;
  byDept: Array<{ dept: string; amount: number; count: number }>;
  byPhysician: Array<{ name: string; dept: string; amount: number; count: number }>;
  dailyTrend: Array<{ date: string; amount: number; count: number }>;
  failureReasons: Array<{ reason: string; count: number; color: string }>;
  pendingArchiveSamples?: Array<{ id: string; patient: string; issue: string; amount: number }>;
}

export interface HisConnectorConfigItem {
  vendor: string;             // 厂商代号
  vendorLabel: string;
  scene: string;              // 业务场景
  protocol: 'HL7 v2 ADT' | 'FHIR R4' | 'REST' | 'SOAP' | 'WebService';
  endpoint: string;
  authType: 'none' | 'basic' | 'oauth2' | 'token' | 'mTLS';
  status: 'active' | 'paused' | 'error';
  lastHeartbeatAt: string;
  routingMode: 'realtime' | 'batch' | 'async';
  retryStrategy: string;
}

export interface AdrSubmissionItem {
  id: string;                  // ADR-2026-NNN
  submittedAt: string;
  adrId: string;
  patientGender: '男' | '女';
  patientAgeBand: string;      // "60-69岁"
  patientMrnMasked?: string;   // 脱敏住院号末 4 位
  drugName: string;
  drugTradeName?: string;
  suspectedReaction: string;
  severity?: 'serious' | 'general';
  causality?: '确定' | '很可能' | '可能' | '可能无关';
  targetSystem: 'NMPA' | '省药监 ADR 监测中心' | '院内 ADR 库';
  receiptNo?: string;
  status: 'submitted' | 'accepted' | 'rejected' | 'pending';
  remark?: string;
  payloadPreview: string;      // 脱敏后的 JSON 预览
  responseEcho?: string;       // 国家系统回执
  // 详情扩展
  pharmacistName?: string;
  acceptedAt?: string;
  sourcePayload?: string;      // 脱敏前的原始 ADR 数据 JSON
  reviewerOpinion?: string;
  adrReportId?: string;
  patientId?: number;
  encounterId?: string;
  prescriptionId?: number;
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
  id: string | number;
  code: string;             // 唯一编码
  name: string;
  category: string;         // 审方/查房/教育/安全 等
  description?: string;
  currentVersion: number;
  versions: PromptVersion[];
  usedByAgents?: { id: string | number; name: string }[];  // 哪些智能体在用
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
  id: string | number;
  code: string;
  name: string;
  category: '药学计算' | '数据查询' | '风险评估' | '生成任务' | '通知' | '外部 API';
  type: 'function_call' | 'rag' | 'external_api' | 'external_async_api' | 'webhook';
  description: string;
  status: 'active' | 'inactive' | 'deprecated';
  source: string;               // 来源系统名 / Skill 系统标识
  version: string;
  invocationMode?: 'sync' | 'async';
  endpointUrl?: string;
  authMethod?: 'none' | 'bearer' | 'basic' | 'apikey' | 'api_key';
  invocations7d?: number;
  avgDurationMs?: number;
  timeoutMs?: number;
  timeoutSeconds?: number;
  retryCount?: number;
  inputSchema?: string;
  outputSchema?: string;
  example?: string;
  errorRate?: number;
  usedByAgents?: { id: string | number; name: string }[];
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

// REST API Pull 子接口（一个 Connector 下挂 N 个 endpoint）
export interface ConnectorEndpoint {
  id: number;
  connectorId: number;
  name: string;
  // REST API Pull
  httpMethod?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path?: string;
  bodyTemplate?: string;
  // DB Pull
  queryTemplate?: string;
  fetchSize?: number;
  // 通用
  scheduleCron?: string;
  mappingId?: number;
  resourceType?: string;
  enabled: boolean;
  lastPulledAt?: string;
  lastStatus?: 'success' | 'failed' | 'pending';
  lastError?: string;
  lastRows?: number;
  sortOrder?: number;
  extraJson?: string;
}

export interface ConnectorItem {
  id: number;
  code: string;
  name: string;
  sourceType: 'db_pull' | 'rest_api_pull' | 'hl7_mllp' | 'fhir_subscription' | 'webhook' | 'file_watch';
  endpoint: string;
  status: 'active' | 'paused' | 'error';
  lastSyncAt: string;
  todayEvents: number;
  successRate: number;
  errorMessage?: string;

  // 扩展配置（详情页用）
  vendor?: string;                     // 厂商：东软 / 卫宁 / 嘉和 等
  vendorVersion?: string;              // 厂商版本
  ownerName?: string;
  createdAt?: string;
  description?: string;
  resourceTypes?: string[];            // 该 connector 承接的资源类型
  syncMode?: 'realtime' | 'incremental' | 'batch';
  syncIntervalSec?: number;
  retryPolicy?: { maxRetries: number; backoffMs: number };

  // 按 sourceType 的具体配置
  dbConfig?: { host: string; port: number; database: string; schema: string; username: string; sslMode: 'disable' | 'require' | 'verify-ca' };
  dbPullSql?: string;
  hl7Config?: { listenHost: string; listenPort: number; encoding: 'UTF-8' | 'GB18030'; ackMode: 'AL' | 'AE' | 'NE' };
  fhirConfig?: { baseUrl: string; authType: 'none' | 'basic' | 'oauth2' | 'apikey'; subscriptionId?: string; resources: string[] };
  webhookConfig?: { path: string; secret: string; signatureHeader: string };
  fileConfig?: { watchDir: string; pattern: string; pollIntervalSec: number; archiveDir?: string };

  // 同步监控（mock）
  syncTrend7d?: { date: string; ok: number; fail: number }[];
  recentEvents?: { ts: string; type: 'ok' | 'warn' | 'error'; resource?: string; message: string }[];
  errorLogs?: { id: string; ts: string; level: 'error' | 'warn'; code: string; message: string; trace?: string }[];
  linkedMappingIds?: number[];
}

export type MappingRuleType = 'direct' | 'value_map' | 'dictionary' | 'expression' | 'llm_extract' | 'constant' | 'filter';

export interface MappingFieldRule {
  id: string;
  sourceField: string;          // 源字段路径 e.g. "PAT.PAT_NAME"
  sourceType: string;           // VARCHAR / CHAR(1) / DATETIME
  sample?: string;              // 样例值
  targetField: string;          // 目标字段 e.g. "patient.name"
  targetType: string;           // string / enum / int / array
  required?: boolean;
  type: MappingRuleType;
  transformation?: string;      // 表达式 / value_map JSON / dict code / LLM prompt
  defaultValue?: string;
  coverage?: number;            // 命中率
  note?: string;
}

export interface MappingRuleItem {
  id: number;
  code: string;                  // patient_xy_his
  connectorId: number;
  connectorName: string;
  resourceType: string;          // patient / encounter / medication_request ...
  resourceLabel: string;
  version: number;
  status: 'draft' | 'active' | 'archived';
  coverage: number;              // 字段命中率
  fieldCount: number;
  llmFieldCount: number;
  dictFieldCount: number;
  exprFieldCount: number;
  directFieldCount: number;
  ownerName: string;
  lastModifiedAt: string;
  createdAt: string;
  description?: string;
  testPassRate?: number;
  todayRunCount?: number;
  fields?: MappingFieldRule[];                       // 详细字段映射
  versionHistory?: MappingVersionItem[];
  sampleInput?: string;                              // 测试输入 JSON
  sampleOutput?: string;                             // 测试输出 JSON
}

export interface MappingVersionItem {
  version: number;
  changelog: string;
  createdAt: string;
  createdBy: string;
  status: 'draft' | 'active' | 'archived';
  fieldDiff?: { added: number; modified: number; removed: number };
}

export interface ImportTaskItem {
  id: number;
  name: string;
  source: string;
  connectorId?: number;
  resourceTypes: string[];        // patient / encounter / medication_request
  rangeFrom: string;              // ISO yyyy-mm
  rangeTo: string;
  status: 'pending' | 'running' | 'paused' | 'completed' | 'failed';
  total: number;
  done: number;
  failed: number;
  startedAt?: string;
  finishedAt?: string;
  eta?: string;
  rateRowsPerSec?: number;        // 当前速率
  creatorName: string;
  description?: string;

  // 详情用
  rate7d?: { date: string; rate: number }[];
  events?: { ts: string; level: 'info' | 'warn' | 'error'; message: string }[];
  errorSamples?: { row: number; field?: string; reason: string; raw?: string }[];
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

export type AuditActionCategory =
  | 'review'
  | 'agent_execution'
  | 'skill_invocation'
  | 'data_event'
  | 'config_change'
  | 'patient_view'
  | 'cohort_run'
  | 'dictionary'
  | 'auth'
  | 'export'
  | 'admin';

export interface AuditLogEntryExtended extends AuditLogEntry {
  category: AuditActionCategory;
  highRisk?: boolean;
  ip?: string;
  userAgent?: string;
  sessionId?: string;
  traceId?: string;
  requestBody?: string;
  responseBody?: string;
  diff?: { field: string; before: string; after: string }[];
  errorCode?: string;
  errorMessage?: string;
  durationMs?: number;
}

export type AgentExecutionStatus = 'success' | 'completed' | 'partial' | 'failed' | 'timeout' | 'running' | 'cancelled' | 'suspended';
export type AgentExecutionTrigger = 'manual' | 'event' | 'cron' | 'api' | 'cohort';

export interface AgentExecutionItem {
  id: string;
  agentId: number;
  agentName: string;
  agentVersion: string;
  trigger: AgentExecutionTrigger;
  triggerDetail?: string;
  triggeredBy: string;
  patientName?: string;
  patientMrn?: string;
  startedAt: string;
  durationMs: number;
  status: AgentExecutionStatus;
  tokensIn: number;
  tokensOut: number;
  stepCount: number;
  decision?: string;
  decisionBy?: number;
  decisionByName?: string;
  decisionAt?: string;
  decisionReason?: string;
  errorMessage?: string;
  errorCode?: string;
}

export type AgentExecutionStepType = 'agent' | 'skill' | 'llm' | 'rag' | 'branch';
export type AgentExecutionStepStatus = 'success' | 'failed' | 'skipped' | 'timeout';

export interface AgentExecutionStep {
  id: string;
  index: number;
  type: AgentExecutionStepType;
  name: string;
  startedAt: string;
  durationMs: number;
  status: AgentExecutionStepStatus;
  tokensIn?: number;
  tokensOut?: number;
  model?: string;
  input?: string;
  output?: string;
  errorMessage?: string;
  notes?: string;
}

export interface AgentExecutionDetail extends AgentExecutionItem {
  finishedAt: string;
  inputJson: string;
  outputJson: string;
  steps: AgentExecutionStep[];
  errorStack?: string;
  contextLog?: { id: string; ts: string; action: string }[];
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
  source?: 'todo' | 'prescription_review' | 'monitoring_task' | string;
  title: string;
  description: string;
  riskLevel?: RiskLevel;
  patientName?: string;
  bedNo?: string;
  patientMrn?: string;
  deptName?: string;
  primaryDiagnosis?: string;
  attendingPhysician?: string;
  medicationRequestId?: number | string;
  medicationStatus?: 'draft' | 'active' | 'on_hold' | 'completed' | 'cancelled' | string;
  medicationEndedAt?: string;
  medicationDeletedAt?: string;
  createdAt: string;
  slaDueAt?: string;
  status?: 'pending' | 'in_progress' | 'completed' | 'dismissed' | 'archived';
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

/* ─── 管理后台 / 组织 RBAC ─── */

export type UserStatus = 'active' | 'disabled' | 'locked' | 'pending';

export interface UserActivity {
  ts: string;
  action: string;
  resource?: string;
  result: 'success' | 'failure';
  ip?: string;
  detail?: string;
}

export interface UserSession {
  id: string;
  ip: string;
  location?: string;
  userAgent: string;
  device: string;
  loggedInAt: string;
  lastActiveAt: string;
  isCurrent?: boolean;
  active: boolean;
}

export interface UserLoginRecord {
  ts: string;
  ip: string;
  device: string;
  result: 'success' | 'failure';
  reason?: string;
}

export interface UserItem {
  id: number;
  staffNo: string;             // 工号 RX-001 / IT-001
  username: string;            // 登录名
  displayName: string;
  title?: string;              // 职称
  gender?: 'male' | 'female';
  phone?: string;
  email?: string;
  status: UserStatus;
  primaryDeptId: number;
  primaryDeptName: string;
  extraDeptIds?: number[];
  extraDeptNames?: string[];
  roleIds: string[];
  roleNames: string[];
  permissions?: string[];
  joinedAt: string;
  lastLoginAt?: string;
  lastLoginIp?: string;
  mustChangePassword?: boolean;
  mfaEnabled?: boolean;
  activities?: UserActivity[];
  sessions?: UserSession[];
  loginHistory?: UserLoginRecord[];
  remark?: string;
}

export type PermissionCategory = 'data' | 'agent' | 'config' | 'admin' | 'audit';

export interface Permission {
  code: string;
  name: string;
  description?: string;
  category: PermissionCategory;
  group: string;
  risk?: 'low' | 'medium' | 'high';
}

export interface RoleChange {
  ts: string;
  by: string;
  action: '创建' | '权限变更' | '改名' | '状态变更';
  detail: string;
}

export interface RoleItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  isSystem: boolean;
  status: 'active' | 'disabled';
  permissions: string[];
  userCount: number;
  createdBy: string;
  createdAt: string;
  lastModifiedAt?: string;
  changeLog?: RoleChange[];
}

export type DeptKind = 'hospital' | 'admin' | 'clinical' | 'medical_tech' | 'ward' | 'unit';

export interface DeptBusinessStat {
  date: string;
  prescriptions: number;
  orders: number;
  rounds: number;
  consults: number;
}

export interface DepartmentItem {
  id: number;
  code: string;
  name: string;
  parentId: number | null;
  path: string;
  kind: DeptKind;
  level: number;
  hisCode?: string;
  managerName?: string;
  pharmacistInChargeName?: string;
  phone?: string;
  location?: string;
  bedCount?: number;
  staffCount?: number;
  pharmacistCount?: number;
  physicianCount?: number;
  status: 'active' | 'closed';
  agentIds?: number[];
  agentNames?: string[];
  weeklyStats?: DeptBusinessStat[];
  createdAt: string;
  lastModifiedAt?: string;
}

// ─── 管理后台 / 系统设置 ─────────────────────────────
export interface SystemSettings {
  llm: {
    provider: 'vLLM' | 'MindIE' | 'OpenAI 兼容';
    baseUrl: string;
    apiKey: string;
    defaultModel: string;
    fallbackModel?: string;
    requestTimeoutMs: number;
    rateLimitRpm: number;
    rateLimitTpm: number;
    maxRetries: number;
    retryBackoffMs: number;
    streamEnabled: boolean;
    healthCheckedAt: string;
    healthStatus: 'healthy' | 'degraded' | 'down';
  };
  embedding: {
    provider: string;
    model: string;
    dim: number;
    endpoint: string;
    batchSize: number;
    cacheEnabled: boolean;
    candidateModels: {
      code: string; dim: number; sizeGb: number; active: boolean; source: string;
    }[];
  };
  smtp: {
    host: string; port: number; starttls: boolean;
    username: string; password: string;
    sender: string; poolSize: number; enabled: boolean;
    lastTestAt?: string;
    lastTestStatus?: 'success' | 'failed';
  };
  sms: {
    provider: string;
    webhookUrl: string;
    authHeader: string;
    rateLimitPerMin: number;
    enabled: boolean;
    templates: { code: string; name: string; channel: string; target: string }[];
  };
  password: {
    minLength: number;
    requireUpper: boolean; requireLower: boolean;
    requireDigit: boolean; requireSymbol: boolean;
    historyCount: number;
    expireDays: number;
    lockAfterFails: number;
    lockDurationMin: number;
    mfaEnabled: boolean;
    mfaMethod: string;
    sso: { code: string; name: string; enabled: boolean; domain: string; boundUsers: number }[];
  };
  security: {
    auditRetentionDays: number;
    auditAppendOnly: boolean;
    fieldEncryption: string[];
    dataMaskingForExport: boolean;
    tlsVersion: string;
    ipWhitelistEnabled: boolean;
    ipWhitelist: string[];
    sessionTimeoutMin: number;
    sensitiveOpDualReview: boolean;
  };
  backup: {
    enabled: boolean;
    schedule: string;
    scheduleHuman: string;
    retentionDays: number;
    storageTarget: string;
    encryptAtRest: boolean;
    incremental: boolean;
    lastBackupAt?: string;
    lastBackupStatus?: 'success' | 'warning' | 'failed';
    lastBackupSizeMb?: number;
    lastBackupDurationSec?: number;
    nextBackupAt?: string;
    history: {
      ts: string; sizeMb: number; durationSec: number;
      status: 'success' | 'warning' | 'failed';
    }[];
  };
  system: {
    productName: string;
    productCode: string;
    version: string;
    buildHash: string;
    buildAt: string;
    deployMode: string;
    chipPlatform: string;
    cluster: {
      host: string; ip: string; role: string;
      status: 'healthy' | 'degraded' | 'down';
      uptimeDays: number;
    }[];
    license: {
      organization: string;
      licenseNo: string;
      issuedAt: string;
      expiresAt: string;
      maxUsers: number;
      currentUsers: number;
      modules: string[];
    };
  };
}

export interface AvailableLLM {
  code: string;
  name: string;
  provider: string;
  endpoint: string;
  contextLen: number;
  gpuCount?: number;
  gpuType?: string;
  avgLatencyMs: number;
  tps: number;
  qps7d: number;
  status: 'active' | 'standby' | 'inactive';
  isDefault: boolean;
  healthCheckedAt: string;
  note?: string;
}

// ─── 监控 ─────────────────────────────────────────
export interface TimeSeriesPoint {
  t: number;     // epoch ms
  v: number;
}

export interface MetricSeries {
  current: number;
  threshold: number;
  unit: string;
  series: TimeSeriesPoint[];
}

export interface MonitorAlert {
  id: string;
  ts: string;
  level: 'info' | 'warning' | 'critical';
  component: string;
  message: string;
  status: 'active' | 'acked' | 'resolved';
  ackedBy?: string;
  resolvedAt?: string;
}

export interface MonitoringData {
  generatedAt: string;
  kpi: {
    overallStatus: 'healthy' | 'warning' | 'critical';
    activeAlerts: number;
    onlineUsers: number;
    agentQps: number;
  };
  system: {
    cpu: MetricSeries;
    memory: MetricSeries;
    disk: MetricSeries;
    netIn: MetricSeries;
    netOut: MetricSeries;
  };
  businessApp: {
    instances: number;
    jvmHeapMb: MetricSeries;
    gcPerMin: MetricSeries;
    httpQps: MetricSeries;
    errorRate: MetricSeries;
    p95LatencyMs: MetricSeries;
    threadPools: { name: string; active: number; max: number; queue: number }[];
  };
  aiEngine: {
    instances: number;
    qps: MetricSeries;
    avgLatencyMs: MetricSeries;
    pydanticFailRate: MetricSeries;
    vllmQueueLen: MetricSeries;
    tokenRate: MetricSeries;
    gpuUsage: {
      id: string; host: string; model: string;
      utilization: number; memUsedGb: number; memTotalGb: number; temp: number;
    }[];
  };
  database: {
    host: string;
    pgVersion: string;
    connections: MetricSeries;
    tps: MetricSeries;
    pgVectorQps: MetricSeries;
    dbSizeGb: number;
    walSizeGb: number;
    cacheHitRatio: number;
    slowQueriesTop5: {
      query: string; avgMs: number; calls: number; callsPerMin: number;
    }[];
  };
  redis: {
    host: string;
    version: string;
    hitRate: MetricSeries;
    memUsageGb: MetricSeries;
    memTotalGb: number;
    connections: number;
    opsPerSec: number;
    keysTotal: number;
    evictedKeys24h: number;
    expiredKeys24h: number;
  };
  alerts: MonitorAlert[];
}

// ─── 消息中心 ─────────────────────────────────────────
export type MessageCategory = 'task' | 'alert' | 'chat' | 'system' | 'approval';
export type MessagePriority = 'normal' | 'high' | 'urgent';
export type MessageStatus = 'unread' | 'read' | 'archived';

export interface MessageRelatedResource {
  type: 'patient' | 'agent' | 'order' | 'cohort' | 'report' | 'skill' | 'prompt' | 'prescription_review' | 'adr' | 'task';
  id: string | number;
  label: string;
  link: string;
}

export interface MessageItem {
  id: string;
  category: MessageCategory;
  priority: MessagePriority;
  status: MessageStatus;
  title: string;
  summary: string;
  body: string;
  sender: {
    name: string;
    role?: string;     // 系统 / 药师 / 主任 / 医生
    avatarColor?: string;
  };
  sentAt: string;       // ISO
  related?: MessageRelatedResource[];
  actionLabel?: string; // 例如 "去审方"
}

// ─── 个人资料扩展 ─────────────────────────────────────
export interface ProfileToken {
  id: string;
  name: string;
  token: string;       // 只展示前缀 + 撇号样式
  createdAt: string;
  lastUsedAt?: string;
  expiresAt?: string;
  scope: string[];
}

export interface LoginSession {
  id: string;
  ip: string;
  userAgent: string;
  location: string;
  loggedInAt: string;
  isCurrent?: boolean;
}

export interface UserProfile {
  id: number;
  staffNo: string;
  username: string;
  displayName: string;
  gender: 'male' | 'female';
  birthYear: number;
  email: string;
  phone: string;
  officeLocation: string;
  avatarColor: string;             // 当前头像背景
  primaryDeptName: string;
  extraDeptNames: string[];
  title: string;                   // 主管药师 / 副主任药师
  certificates: { name: string; no: string; issuedAt: string }[];
  joinedAt: string;
  passwordChangedAt: string;
  mfaEnabled: boolean;
  backupEmail?: string;
  securityQuestion?: string;
  tokens: ProfileToken[];
  sessions: LoginSession[];
  bindings: { provider: 'dingtalk' | 'wecom'; bound: boolean; account?: string; boundAt?: string }[];
}

// ─── 偏好设置 ────────────────────────────────────────
export type NotificationChannel = 'inapp' | 'email' | 'sms' | 'dingtalk';

export interface Preferences {
  appearance: {
    theme: 'light' | 'dark' | 'system';
    accent: 'blue' | 'green' | 'violet' | 'amber';
    fontSize: 'small' | 'medium' | 'large';
    dense: boolean;
    monoFont: 'jetbrains' | 'sf' | 'menlo';
  };
  workScene: { roleId: string };
  defaultView: {
    patients: 'cards' | 'list';
    cohorts: 'cards' | 'list';
    agents: 'cards' | 'list';
    skills: 'cards' | 'list';
    knowledge: 'cards' | 'list';
    pageSize: 10 | 20 | 50 | 100;
  };
  shortcuts: { id: string; combo: string; label: string; category: string }[];
  notifications: Record<MessageCategory, Record<NotificationChannel, boolean>>;
  data: {
    timeFormat: '24h' | '12h';
    dateMode: 'relative' | 'absolute';
    thousandSeparator: boolean;
    timezone: string;
    language: 'zh-CN' | 'en-US';
  };
  privacy: {
    showPatientAvatar: boolean;
    auditMyActions: boolean;
    autoLockMin: number;
  };
}

export interface ConnectorSyncRate {
  code: string;
  name: string;
  sourceType: string;
  host: string;
  eventsPerHour: number;
  last24hEvents: number;
  last7dEvents: number;
  status: 'active' | 'paused' | 'error';
  lagSec: number;
  series: TimeSeriesPoint[];
}

// ─── 驾驶舱 (Leadership Cockpit) ───────────────────────────
export interface CockpitDirectorData {
  hospital: string;
  department: string;
  asOf: string;
  /** 6 大工作量数字卡 · 当日 / 本月 */
  workload: {
    todayReview: number;     monthReview: number;
    todayRound: number;      monthRound: number;
    todayConsult: number;    monthConsult: number;
    todayEducation: number;  monthEducation: number;
  };
  /** 今日 15 元服务费 · 已收 / 应收 / 失败 */
  todayBilling?: {
    chargedCount: number;
    receivableCount: number;
    failedCount: number;
  };
  /** 临床干预 */
  intervention: {
    monthCount: number;
    acceptRate: number;       // 0~1
    highRiskBlocked: number;
    savedCostYuan: number;
  };
  /** 抗菌药物 */
  antibiotics: {
    monthDddTotal: number;
    intensity: number;          // DDDs/100 床日
    restrictedRatio: number;    // 限制级 + 特殊级占比 0~1
    trend7d: number[];          // 近 7 日强度
  };
  /** AI 智能体表现 */
  agents: {
    monthCalls: number;
    overallAcceptRate: number;
    top5: { name: string; calls: number; acceptRate: number }[];
  };
  /** 药师排行 */
  pharmacists: {
    name: string;
    dept: string;
    monthWorkload: number;
    acceptRate: number;
  }[];
  /** 质量警报 */
  quality: {
    irrationalRx: number;
    adrReports: number;
    criticalValueAvgMin: number;
  };

  // ─── 信息密度大幅提升 · 新增字段 ─────────────────────────
  /** 今日实时 · 审方 */
  todayReview?: {
    total: number;
    intercepted: number;
    interceptRate: number;
    byRisk: { level: '高危' | '中危' | '低危' | '提示'; count: number }[];
    deltaPct: number;
  };
  /** 今日 AI 智能体调用按类型 */
  todayAgentByType?: {
    type: string;
    calls: number;
    accepted: number;
    rejected: number;
    acceptRate: number;
  }[];
  /** 今日抗菌药特殊使用级审批 */
  todaySpecialAbApproval?: {
    pending: number;
    approved: number;
    rejected: number;
    slaTimeout: number;
    avgRespMin: number;
  };
  /** 今日 TDM 解读 4 大药物 */
  todayTdm?: {
    drug: string;
    samples: number;
    abnormal: number;
    avgConc: string;
  }[];
  /** 今日危急值 */
  todayCriticalValue?: {
    lab: number;
    pharm: number;
    avgRespMin: number;
    timeout: number;
  };
  /** 今日 ADR */
  todayAdr?: {
    spontaneous: number;
    aiDetected: number;
    severe: number;
    handled: number;
  };
  /** 当月处方点评 */
  monthRxReview?: {
    total: number;
    rationalRate: number;
    irrationalTop3: { type: string; count: number }[];
  };
  /** 当月专项点评 */
  monthSpecialReviews?: {
    name: string;
    target: number;
    done: number;
    irregularRate: number;
  }[];
  /** 当月临床干预细分 */
  monthInterventionBreakdown?: {
    category: string;
    count: number;
    accepted: number;
  }[];
  /** 近 7 天危急值响应耗时 P50/P95 */
  criticalRespTrend?: {
    dates: string[];
    p50: number[];
    p95: number[];
    timeouts: number[];
  };
  /** 近 30 天严重 ADR 时间线 */
  severeAdrTimeline?: {
    date: string;
    patient: string;
    drug: string;
    grade: number;
    outcome: string;
  }[];
  /** 高警示药品监督 */
  highAlertSupervision?: {
    drug: string;
    uses: number;
    abnormal: number;
  }[];
  /** 各智能体本月详情 */
  agentDetail?: {
    name: string;
    calls: number;
    acceptRate: number;
    p95Ms: number;
    errorRate: number;
    topError: string;
  }[];
  /** Prompt 版本灰度 */
  promptCanary?: {
    agent: string;
    version: string;
    canaryPct: number;
    canaryAccept: number;
    mainAccept: number;
  }[];
  /** Skill 调用 Top10 */
  skillTop?: {
    name: string;
    calls: number;
    errorRate: number;
  }[];
  /** 在线药师 */
  onlinePharmacists?: {
    name: string;
    dept: string;
    status: 'online' | 'busy' | 'offline';
    pending: number;
    todayDone: number;
  }[];
  /** 周排班 5x8 */
  weekSchedule?: {
    pharmacist: string;
    shifts: ('早' | '中' | '晚' | '休' | '夜')[];
  }[];
}

export interface CockpitHospitalData {
  hospital: string;
  asOf: string;
  ops: {
    inHouse: number;
    todayDischarge: number;
    todayAdmission: number;
    bedUseRate: number;       // 0~1
    avgLosDays: number;
    criticalCount: number;
  };
  drugSafety: {
    todayCriticalValue: number;
    todayAdr: number;
    highAlertUses: number;
    antibioticsDdd: number;
  };
  aiValue: {
    monthSavedYuan: number;
    monthSavedHours: number;
    monthAgentCalls: number;
    systemSla: number;        // 0~1
  };
  /** 三方签字 + 15 元加收 关键指标 */
  signoffKpi?: {
    monthBilledYuan: number;          // 本月 15 元服务费实收（元）
    monthBilledTrendSpark: number[];  // 12 期 sparkline
    monthSignoffCompleteRate: number; // 三方签字完成率 0~1
    monthHisWritebackSuccessRate: number;
    archivedEvidenceBundles: number;  // 累计医保抽查证据包归档量
  };
  /** 6 大科室药学工作量分布 */
  departments: { name: string; value: number }[];
  /** 系统健康度 */
  health: {
    connectors: { code: string; name: string; status: 'active' | 'paused' | 'error'; rate: number }[];
    ingestRatePerHour: number;
    sla7d: number[];          // 0~1 折线
  };
  /** 合规 */
  compliance: {
    insurance: { label: string; value: string; tone: 'ok' | 'warn' | 'danger' };
    pricing:   { label: string; value: string; tone: 'ok' | 'warn' | 'danger' };
    grade3:    { label: string; value: string; tone: 'ok' | 'warn' | 'danger' };
    rxReview:  { label: string; value: string; tone: 'ok' | 'warn' | 'danger' };
  };

  // ─── 信息密度提升 · 新增字段 ───────────────────────────
  /** 今日附加运营指标 */
  todayExtra?: {
    surgery: number;
    emergency: number;
    outpatient: number;
    drugTurnoverDays: number;
  };
  /** 30 天入院/出院/床位率折线 */
  ops30dTrend?: {
    dates: string[];
    admission: number[];
    discharge: number[];
    bedRate: number[];
  };
  /** 病区床位率热力 */
  wardBedHeat?: {
    ward: string;
    total: number;
    used: number;
    rate: number;
    tone: 'ok' | 'warn' | 'danger';
  }[];
  /** 药品安全扩展 */
  drugSafetyExt?: {
    rxCompliance: number;
    abIntensity: number;
    monthAdrTotal: number;
    monthAdrSevere: number;
    monthAdrReported: number;
    highAlertStockWarn: number;
    narcoticStockWarn: number;
  };
  /** 财务 */
  finance?: {
    monthDrugRevenueWan: number;
    drugRatioPct: number;
    drugConsRatioPct: number;
    centralProcRatePct: number;
    yoyPct: number;
    stockTurnoverDays: number;
    expiringStockWan: number;
  };
  /** AI 价值扩展 */
  aiValueExt?: {
    ytdSavedWan: number;
    ytdSavedHours: number;
    overallAcceptRate: number;
    coverage: { scene: string; pct: number }[];
  };
  /** 合规扩展 */
  complianceExt?: {
    rxReviewRate: number;
    abSpecialReviewRate: number;
    adrTimelyRate: number;
    drgUploadRate: number;
    smartAuditHit: number;
    himss: string;
    xinchuangProgress: number;
  };
  /** 系统健康度 SLA 模块 */
  moduleSla?: {
    name: string;
    sla: number;
    status: 'ok' | 'warn' | 'danger';
  }[];
  /** 安全事件 */
  securityEvents?: {
    type: string;
    count: number;
    tone: 'ok' | 'warn' | 'danger';
  }[];
  /** 外部对标 */
  benchmark?: {
    metric: string;
    ours: string;
    peer: string;
    rank: string;
    tone: 'ok' | 'warn' | 'danger';
  }[];
  /** 30d 关键指标 vs 上月 */
  monthlyTrend?: {
    metric: string;
    current: string;
    last: string;
    delta: number;
  }[];
  /** Connector 延迟 */
  connectorLag?: {
    code: string;
    lagSec: number;
  }[];
}

export interface CockpitOperationsData {
  hospital: string;
  asOf: string;
  /** 30 天调用量趋势 · 多智能体堆叠 */
  callTrend30d: {
    /** 30 个日期标签 */
    dates: string[];
    /** 智能体 -> 30 个值 */
    series: { agent: string; values: number[] }[];
  };
  /** 智能体本月采纳率 */
  agentAccept: {
    name: string;
    acceptRate: number;
    calls: number;
  }[];
  /** Skill Top10 */
  skillTop: {
    name: string;
    calls: number;
    errorRate: number;
  }[];
  /** Token */
  token: {
    monthInput: number;
    monthOutput: number;
    dailyAvg: number;
    trend7d: number[];
  };
  /** 模型分布 */
  modelDist: { model: string; pct: number; calls: number }[];
  /** Connector 7d sparkline */
  connectors: { code: string; name: string; ratePerHour: number; series: number[] }[];
  /** 告警 */
  alerts: { p0: number; p1: number; p2: number };

  // ─── 信息密度提升 · 新增字段 ───────────────────────────
  /** 全部智能体表 */
  allAgents?: {
    name: string;
    type: string;
    calls7d: number;
    acceptRate: number;
    errorRate: number;
    p95Ms: number;
    spark: number[];
    status: 'ok' | 'warn' | 'danger' | 'pilot';
  }[];
  /** 智能体灰度 */
  canaryAgents?: {
    agent: string;
    version: string;
    canaryPct: number;
    canaryAccept: number;
    mainAccept: number;
    delta: number;
  }[];
  /** 异常智能体 Top */
  anomalyAgents?: {
    name: string;
    errorRate: number;
    msg: string;
  }[];
  /** 新上线智能体进度 */
  newAgents?: {
    name: string;
    pilotDept: string;
    daysLive: number;
    acceptRate: number;
  }[];
  /** Skill Top20 扩展 */
  skillTop20?: {
    name: string;
    type: string;
    calls: number;
    errorRate: number;
    avgMs: number;
    avgToken: number;
  }[];
  /** Skill 异常分级 */
  skillAnomalies?: {
    level: 'P0' | 'P1' | 'P2';
    name: string;
    msg: string;
  }[];
  /** RAG */
  rag?: {
    qps: number;
    avgScore: number;
    topQueries: { query: string; count: number }[];
    topKbs: { name: string; refs: number }[];
  };
  /** Token 30d 折线 */
  token30d?: {
    dates: string[];
    input: number[];
    output: number[];
    monthBudgetWan: number;
    monthUsedPct: number;
  };
  /** GPU 状态 */
  gpu?: {
    name: string;
    util: number;
    queue: number;
    latencyMs: number;
  }[];
  /** 模型成本 */
  modelCost?: {
    monthCostWan: number;
    selfHostedSaveWan: number;
    perCallYuan: number;
  };
  /** Connector 累计统计 */
  connectorStats?: {
    code: string;
    totalIngested: number;
    errors: number;
    completeness: number;
  }[];
  /** 字典匹配 */
  dictMatch?: {
    matchRate: number;
    pendingManual: number;
    topAbnormalFields: { field: string; count: number }[];
  };
  /** 告警表 */
  alertList?: {
    time: string;
    level: 'P0' | 'P1' | 'P2' | 'P3';
    component: string;
    msg: string;
    handler: string;
  }[];
  /** 系统 SLA 30d 各组件 */
  sla30d?: {
    component: string;
    sla: number;
  }[];
  /** 数据导出 Top */
  exportTop?: {
    user: string;
    role: string;
    exports: number;
    apiCalls: number;
  }[];
  /** 用户活跃 */
  userActivity?: {
    online: number;
    dau7d: number[];
    wau: number;
    mau: number;
    topActive: { user: string; dept: string; workload: number }[];
  };
}
