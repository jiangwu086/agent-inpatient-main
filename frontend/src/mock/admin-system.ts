// 管理后台 / 系统 - 系统设置 + 监控 mock 数据
// 语境：南充市中心医院私有化部署，inpatient-app-01.xy.local，10.10.5.x 内网

import type {
  SystemSettings, AvailableLLM, MonitoringData, ConnectorSyncRate,
  TimeSeriesPoint, MonitorAlert,
} from '@/types';

// ─── 时间序列生成（24h，每 10min 一点 → 144 个点） ───
function genSeries(base: number, jitter: number, trend: number = 0, seed: number = 1): TimeSeriesPoint[] {
  const points: TimeSeriesPoint[] = [];
  const now = Date.now();
  // 锚定到 2026-05-20 15:00 (避免 every render 浮动)
  const anchor = new Date('2026-05-20T15:00:00+08:00').getTime();
  const t0 = anchor < now ? anchor : now;
  for (let i = 143; i >= 0; i--) {
    const t = t0 - i * 10 * 60 * 1000;
    // 多频段叠加：日周期 + 噪声
    const h = new Date(t).getHours() + new Date(t).getMinutes() / 60;
    const dayCycle = Math.sin((h - 9) / 24 * Math.PI * 2) * 0.45 + 0.55;  // 09:00-15:00 高峰
    const noise = (Math.sin(i * 0.7 + seed) + Math.cos(i * 1.3 + seed * 2)) * 0.5;
    const v = base + dayCycle * trend + noise * jitter;
    points.push({ t, v: Math.max(0, +v.toFixed(2)) });
  }
  return points;
}

// ─── 系统设置 ───
export const systemSettings: SystemSettings = {
  llm: {
    provider: 'vLLM',
    baseUrl: 'http://10.10.5.40:8000/v1',
    apiKey: 'sk-vllm-prod-7f3a••••••••••••••••5e21',
    defaultModel: 'Qwen2.5-72B-Instruct',
    fallbackModel: 'Qwen2.5-32B-Instruct',
    requestTimeoutMs: 120000,
    rateLimitRpm: 240,
    rateLimitTpm: 480000,
    maxRetries: 2,
    retryBackoffMs: 1500,
    streamEnabled: true,
    healthCheckedAt: '2026-05-20T14:55:32+08:00',
    healthStatus: 'healthy',
  },
  embedding: {
    provider: 'local-onnx',
    model: 'bge-m3',
    dim: 1024,
    endpoint: 'http://10.10.5.40:8100/embed',
    batchSize: 32,
    cacheEnabled: true,
    candidateModels: [
      { code: 'bge-m3',            dim: 1024, sizeGb: 2.27, active: true,  source: '本地 ONNX' },
      { code: 'm3e-base',          dim: 768,  sizeGb: 0.42, active: false, source: '本地 ONNX' },
      { code: 'text-embedding-3-small', dim: 1536, sizeGb: 0,   active: false, source: 'OpenAI 兼容' },
    ],
  },
  smtp: {
    host: 'smtp.xy.local',
    port: 587,
    starttls: true,
    username: 'noreply@xy.local',
    password: '••••••••••',
    sender: '协和院内 AI <noreply@xy.local>',
    poolSize: 4,
    enabled: true,
    lastTestAt: '2026-05-19T18:22:10+08:00',
    lastTestStatus: 'success',
  },
  sms: {
    provider: 'hospital-webhook',
    webhookUrl: 'http://msg.xy.local/api/v1/notify',
    authHeader: 'X-XY-TOKEN: ********',
    rateLimitPerMin: 60,
    enabled: true,
    templates: [
      { code: 'AGENT_HIGH_RISK',    name: '智能体高危预警',     channel: 'SMS+站内', target: '主治医师 + 临床药师' },
      { code: 'REVIEW_PENDING',     name: '审方待处理',         channel: '站内',     target: '当班药师' },
      { code: 'BATCH_DONE',         name: '群组批量执行完成',   channel: '站内+邮件', target: '发起人' },
      { code: 'SYSTEM_DEGRADED',    name: '系统降级通知',       channel: 'SMS+邮件', target: '系统管理员' },
      { code: 'LICENSE_EXPIRING',   name: '许可证临近到期',     channel: 'SMS+邮件', target: '系统管理员' },
    ],
  },
  password: {
    minLength: 10,
    requireUpper: true,
    requireLower: true,
    requireDigit: true,
    requireSymbol: true,
    historyCount: 5,
    expireDays: 90,
    lockAfterFails: 5,
    lockDurationMin: 30,
    mfaEnabled: true,
    mfaMethod: 'TOTP',
    sso: [
      { code: 'dingtalk',  name: '钉钉',     enabled: true,  domain: 'xiehe.dingtalk', boundUsers: 412 },
      { code: 'wecom',     name: '企业微信', enabled: true,  domain: 'wxc-xy',         boundUsers: 287 },
      { code: 'oauth2',    name: '院内 OAuth2', enabled: false, domain: 'sso.xy.local', boundUsers: 0 },
      { code: 'cas',       name: '统一身份认证 (CAS)', enabled: true, domain: 'cas.xy.local', boundUsers: 856 },
    ],
  },
  security: {
    auditRetentionDays: 1825,
    auditAppendOnly: true,
    fieldEncryption: ['身份证', '电话', '家庭地址', '银行卡'],
    dataMaskingForExport: true,
    tlsVersion: 'TLS 1.3',
    ipWhitelistEnabled: true,
    ipWhitelist: [
      '10.10.0.0/16',
      '10.20.5.0/24',
      '172.16.30.12',
    ],
    sessionTimeoutMin: 30,
    sensitiveOpDualReview: true,
  },
  backup: {
    enabled: true,
    schedule: '0 2 * * *',
    scheduleHuman: '每日 02:00',
    retentionDays: 90,
    storageTarget: 'minio://backup.xy.local/inpatient',
    encryptAtRest: true,
    incremental: true,
    lastBackupAt: '2026-05-20T02:00:18+08:00',
    lastBackupStatus: 'success',
    lastBackupSizeMb: 14823,
    lastBackupDurationSec: 642,
    nextBackupAt: '2026-05-21T02:00:00+08:00',
    history: [
      { ts: '2026-05-20T02:00:18+08:00', sizeMb: 14823, durationSec: 642, status: 'success' },
      { ts: '2026-05-19T02:00:11+08:00', sizeMb: 14710, durationSec: 631, status: 'success' },
      { ts: '2026-05-18T02:00:09+08:00', sizeMb: 14635, durationSec: 619, status: 'success' },
      { ts: '2026-05-17T02:00:21+08:00', sizeMb: 14589, durationSec: 1247, status: 'warning' },
      { ts: '2026-05-16T02:00:14+08:00', sizeMb: 14502, durationSec: 612, status: 'success' },
    ],
  },
  system: {
    productName: '院内 AI 工作平台',
    productCode: 'agent-inpatient',
    version: 'v1.4.2',
    buildHash: '8f3a72c',
    buildAt: '2026-05-12T11:24:08+08:00',
    deployMode: '私有化',
    chipPlatform: '标准 (NVIDIA A800 × 8)',
    cluster: [
      { host: 'inpatient-app-01.xy.local',    ip: '10.10.5.21', role: 'business-app',  status: 'healthy', uptimeDays: 47 },
      { host: 'inpatient-app-02.xy.local',    ip: '10.10.5.22', role: 'business-app',  status: 'healthy', uptimeDays: 47 },
      { host: 'inpatient-ai-01.xy.local',     ip: '10.10.5.40', role: 'ai-engine',     status: 'healthy', uptimeDays: 47 },
      { host: 'inpatient-ai-02.xy.local',     ip: '10.10.5.41', role: 'ai-engine',     status: 'healthy', uptimeDays: 12 },
      { host: 'inpatient-db-01.xy.local',     ip: '10.10.5.10', role: 'postgresql',    status: 'healthy', uptimeDays: 142 },
      { host: 'inpatient-redis-01.xy.local',  ip: '10.10.5.30', role: 'redis',         status: 'healthy', uptimeDays: 142 },
    ],
    license: {
      organization: '南充市中心医院',
      licenseNo: 'LIC-XY-2025-0418',
      issuedAt: '2025-04-18',
      expiresAt: '2027-05-20',
      maxUsers: 800,
      currentUsers: 412,
      modules: ['CDR', 'Mapping', 'Agent', '审方', '出院教育', '群组', 'Skill', '知识库'],
    },
  },
};

// ─── 可用 LLM 模型清单 ───
export const availableLLMs: AvailableLLM[] = [
  {
    code: 'Qwen2.5-72B-Instruct', name: 'Qwen2.5-72B (主力)', provider: 'vLLM',
    endpoint: 'http://10.10.5.40:8000/v1', contextLen: 32768,
    gpuCount: 4, gpuType: 'NVIDIA A800 80G',
    avgLatencyMs: 1840, tps: 38.4, qps7d: 12.7,
    status: 'active', isDefault: true, healthCheckedAt: '2026-05-20T14:55:32+08:00',
  },
  {
    code: 'Qwen2.5-32B-Instruct', name: 'Qwen2.5-32B (备用)', provider: 'vLLM',
    endpoint: 'http://10.10.5.40:8000/v1', contextLen: 32768,
    gpuCount: 2, gpuType: 'NVIDIA A800 80G',
    avgLatencyMs: 980, tps: 62.1, qps7d: 4.3,
    status: 'active', isDefault: false, healthCheckedAt: '2026-05-20T14:55:33+08:00',
  },
  {
    code: 'Qwen2.5-7B-Instruct', name: 'Qwen2.5-7B (轻量)', provider: 'vLLM',
    endpoint: 'http://10.10.5.41:8000/v1', contextLen: 32768,
    gpuCount: 1, gpuType: 'NVIDIA A800 80G',
    avgLatencyMs: 320, tps: 158.7, qps7d: 18.2,
    status: 'active', isDefault: false, healthCheckedAt: '2026-05-20T14:55:33+08:00',
  },
  {
    code: 'DeepSeek-V3', name: 'DeepSeek-V3 (外网备援)', provider: 'OpenAI 兼容',
    endpoint: 'https://api.deepseek.com/v1', contextLen: 65536,
    avgLatencyMs: 2480, tps: 22.0, qps7d: 0.4,
    status: 'standby', isDefault: false, healthCheckedAt: '2026-05-20T14:55:34+08:00',
    note: '仅在 vLLM 全部降级时启用',
  },
  {
    code: 'claude-sonnet-4.6', name: 'Claude Sonnet 4.6 (评估用)', provider: 'OpenAI 兼容',
    endpoint: 'https://api.anthropic.com/v1', contextLen: 200000,
    avgLatencyMs: 1620, tps: 28.4, qps7d: 0,
    status: 'inactive', isDefault: false, healthCheckedAt: '2026-05-20T14:55:35+08:00',
    note: '基线评测使用，不参与生产推理',
  },
  {
    code: 'Qwen2.5-72B-Instruct-MindIE', name: 'Qwen2.5-72B (昇腾备机)', provider: 'MindIE',
    endpoint: 'http://10.10.5.50:8000/v1', contextLen: 32768,
    gpuCount: 8, gpuType: 'Ascend 910B',
    avgLatencyMs: 2240, tps: 24.6, qps7d: 0,
    status: 'standby', isDefault: false, healthCheckedAt: '2026-05-20T14:55:36+08:00',
    note: '信创环境冷备份',
  },
];

// ─── 监控数据 ───
const cpuSeries     = genSeries(35, 8, 25, 1);
const memSeries     = genSeries(58, 6, 12, 2);
const diskSeries    = genSeries(42, 1, 2,  3);
const netInSeries   = genSeries(120, 40, 80, 4);
const netOutSeries  = genSeries(80, 30, 60, 5);

const jvmHeapSeries = genSeries(2400, 200, 600, 6);
const gcSeries      = genSeries(2, 1.2, 1, 7);
const httpQpsSeries = genSeries(48, 12, 30, 8);
const errRateSeries = genSeries(0.4, 0.2, 0.3, 9);
const p95Series     = genSeries(180, 40, 80, 10);

const aiQpsSeries   = genSeries(6, 2, 4, 11);
const aiLatSeries   = genSeries(1800, 250, 600, 12);
const pydanticFail  = genSeries(0.6, 0.3, 0.4, 13);
const vllmQueue     = genSeries(2, 1.5, 3, 14);
const tokenRate     = genSeries(820, 180, 400, 15);

const pgConnSeries  = genSeries(28, 6, 18, 16);
const pgTpsSeries   = genSeries(420, 60, 180, 17);
const pgVectorQps   = genSeries(8, 3, 6, 18);

const redisHit      = genSeries(94, 1.5, 2, 19);
const redisMem      = genSeries(38, 1, 3, 20);

export const monitoringData: MonitoringData = {
  generatedAt: '2026-05-20T15:00:00+08:00',
  kpi: {
    overallStatus: 'warning',
    activeAlerts: 3,
    onlineUsers: 47,
    agentQps: 6.4,
  },
  system: {
    cpu:     { current: 58, threshold: 80, unit: '%',    series: cpuSeries },
    memory:  { current: 67, threshold: 85, unit: '%',    series: memSeries },
    disk:    { current: 44, threshold: 80, unit: '%',    series: diskSeries },
    netIn:   { current: 184, threshold: 800, unit: 'MB/s', series: netInSeries },
    netOut:  { current: 132, threshold: 800, unit: 'MB/s', series: netOutSeries },
  },
  businessApp: {
    instances: 2,
    jvmHeapMb:     { current: 2940, threshold: 3686, unit: 'MB',  series: jvmHeapSeries },
    gcPerMin:      { current: 2.4,  threshold: 8,    unit: '次/分', series: gcSeries },
    httpQps:       { current: 72,   threshold: 200,  unit: 'r/s', series: httpQpsSeries },
    errorRate:     { current: 0.42, threshold: 1.5,  unit: '%',   series: errRateSeries },
    p95LatencyMs:  { current: 248,  threshold: 800,  unit: 'ms',  series: p95Series },
    threadPools: [
      { name: 'http-nio-8080',    active: 14, max: 200, queue: 0 },
      { name: 'agent-executor',   active: 6,  max: 32,  queue: 2 },
      { name: 'mapping-executor', active: 1,  max: 16,  queue: 0 },
      { name: 'scheduled-task',   active: 0,  max: 8,   queue: 0 },
    ],
  },
  aiEngine: {
    instances: 2,
    qps:           { current: 8.2,  threshold: 20,   unit: 'r/s', series: aiQpsSeries },
    avgLatencyMs:  { current: 2280, threshold: 5000, unit: 'ms',  series: aiLatSeries },
    pydanticFailRate: { current: 0.84, threshold: 2.5, unit: '%', series: pydanticFail },
    vllmQueueLen:  { current: 4, threshold: 16, unit: '',  series: vllmQueue },
    tokenRate:     { current: 1180, threshold: 4000, unit: 'tok/s', series: tokenRate },
    gpuUsage: [
      { id: 'gpu-0', host: 'inpatient-ai-01', model: 'A800 80G', utilization: 78, memUsedGb: 64.2, memTotalGb: 80, temp: 71 },
      { id: 'gpu-1', host: 'inpatient-ai-01', model: 'A800 80G', utilization: 74, memUsedGb: 62.8, memTotalGb: 80, temp: 69 },
      { id: 'gpu-2', host: 'inpatient-ai-01', model: 'A800 80G', utilization: 81, memUsedGb: 65.1, memTotalGb: 80, temp: 73 },
      { id: 'gpu-3', host: 'inpatient-ai-01', model: 'A800 80G', utilization: 76, memUsedGb: 63.4, memTotalGb: 80, temp: 70 },
      { id: 'gpu-4', host: 'inpatient-ai-02', model: 'A800 80G', utilization: 42, memUsedGb: 28.6, memTotalGb: 80, temp: 58 },
      { id: 'gpu-5', host: 'inpatient-ai-02', model: 'A800 80G', utilization: 38, memUsedGb: 26.9, memTotalGb: 80, temp: 56 },
    ],
  },
  database: {
    host: 'inpatient-db-01.xy.local',
    pgVersion: 'PostgreSQL 16.2 + pgvector 0.7',
    connections:   { current: 42, threshold: 100, unit: '',     series: pgConnSeries },
    tps:           { current: 524, threshold: 2000, unit: 't/s', series: pgTpsSeries },
    pgVectorQps:   { current: 12, threshold: 80,   unit: 'r/s',  series: pgVectorQps },
    dbSizeGb: 184.7,
    walSizeGb: 8.2,
    cacheHitRatio: 99.2,
    slowQueriesTop5: [
      { query: 'SELECT … FROM patient_lab_result WHERE measured_at > $1 AND patient_id = $2',
        avgMs: 1842, calls: 42, callsPerMin: 1.4 },
      { query: 'SELECT … FROM cdr_observation o JOIN cdr_patient p ON … WHERE o.code IN (…)',
        avgMs: 1240, calls: 86, callsPerMin: 2.9 },
      { query: 'SELECT embedding <=> $1 FROM knowledge_chunk ORDER BY … LIMIT 8',
        avgMs: 612, calls: 287, callsPerMin: 9.6 },
      { query: 'UPDATE agent_run SET status=$1, finished_at=$2 WHERE id=$3',
        avgMs: 184, calls: 1240, callsPerMin: 41 },
      { query: 'SELECT … FROM audit_log WHERE entity_type=$1 AND created_at > $2',
        avgMs: 142, calls: 92, callsPerMin: 3.1 },
    ],
  },
  redis: {
    host: 'inpatient-redis-01.xy.local',
    version: 'Redis 7.2.4',
    hitRate:      { current: 94.6, threshold: 80, unit: '%', series: redisHit },
    memUsageGb:   { current: 6.4, threshold: 16, unit: 'GB', series: redisMem },
    memTotalGb: 16,
    connections: 86,
    opsPerSec: 4280,
    keysTotal: 142_879,
    evictedKeys24h: 142,
    expiredKeys24h: 28_420,
  },
  alerts: genAlerts(),
};

// ─── Connector 7d 同步速率 ───
function genConnector7d(base: number, jitter: number, seed: number): TimeSeriesPoint[] {
  const points: TimeSeriesPoint[] = [];
  const anchor = new Date('2026-05-20T00:00:00+08:00').getTime();
  for (let i = 167; i >= 0; i--) {
    const t = anchor - i * 60 * 60 * 1000;
    const h = new Date(t).getHours();
    const dayCycle = h >= 7 && h <= 22 ? 1 : 0.3;
    const noise = (Math.sin(i * 0.4 + seed) + Math.cos(i * 0.7 + seed * 2)) * 0.5;
    points.push({ t, v: Math.max(0, Math.round(base * dayCycle + noise * jitter)) });
  }
  return points;
}

export const connectorSyncRates: ConnectorSyncRate[] = [
  {
    code: 'xy_his_main', name: '协和-HIS-主库',
    sourceType: 'HIS', host: '10.10.10.18',
    eventsPerHour: 1842, last24hEvents: 38_420, last7dEvents: 282_140,
    status: 'active', lagSec: 12,
    series: genConnector7d(1800, 600, 31),
  },
  {
    code: 'xy_lis_lab', name: '协和-LIS-检验',
    sourceType: 'LIS', host: '10.10.10.22',
    eventsPerHour: 412, last24hEvents: 8_820, last7dEvents: 62_840,
    status: 'active', lagSec: 8,
    series: genConnector7d(420, 140, 32),
  },
  {
    code: 'xy_pharmacy', name: '协和-药库',
    sourceType: 'Pharmacy', host: '10.10.10.30',
    eventsPerHour: 0, last24hEvents: 42, last7dEvents: 4_280,
    status: 'paused', lagSec: 4_142,
    series: genConnector7d(60, 30, 33),
  },
  {
    code: 'xy_pacs', name: '协和-PACS',
    sourceType: 'PACS', host: '10.10.10.45',
    eventsPerHour: 0, last24hEvents: 0, last7dEvents: 0,
    status: 'error', lagSec: 86_400,
    series: genConnector7d(0, 0, 34),
  },
  {
    code: 'xy_emr', name: '协和-EMR-病程',
    sourceType: 'EMR', host: '10.10.10.55',
    eventsPerHour: 286, last24hEvents: 6_240, last7dEvents: 44_120,
    status: 'active', lagSec: 18,
    series: genConnector7d(280, 100, 35),
  },
  {
    code: 'xy_nis', name: '协和-护理 NIS',
    sourceType: 'EMR', host: '10.10.10.60',
    eventsPerHour: 624, last24hEvents: 13_840, last7dEvents: 96_240,
    status: 'active', lagSec: 22,
    series: genConnector7d(620, 200, 36),
  },
];

// ─── 告警生成 ───
function genAlerts(): MonitorAlert[] {
  const base = [
    { lvl: 'warning' as const, comp: 'AI Engine',     msg: 'vLLM 推理队列持续偏高，当前 4 (阈值 16)，建议关注突发流量' },
    { lvl: 'warning' as const, comp: 'Connector',     msg: 'xy_pharmacy 同步延迟 1h+，可能数据源侧停机维护' },
    { lvl: 'critical' as const, comp: 'Connector',    msg: 'xy_pacs 连接失败，TCP RST，请检查 PACS 网关 10.10.10.45' },
    { lvl: 'info' as const,    comp: 'License',       msg: '许可证将在 365 天后到期 (2027-05-20)' },
    { lvl: 'warning' as const, comp: 'business-app',  msg: 'p95 延时 482ms 超过 P95 目标 400ms，最近 15 分钟' },
    { lvl: 'critical' as const, comp: 'PostgreSQL',   msg: '慢查询 patient_lab_result 单次 1842ms，建议加索引 (patient_id, measured_at)' },
    { lvl: 'warning' as const, comp: 'AI Engine',     msg: 'Pydantic 解析失败率 0.84%，主要来自 prompt:abx_review_v3' },
    { lvl: 'info' as const,    comp: 'Backup',        msg: '2026-05-17 备份耗时 1247s 高于均值，未失败' },
    { lvl: 'warning' as const, comp: 'Redis',         msg: '24h 内 evicted_keys 142，建议复核 TTL 策略' },
    { lvl: 'info' as const,    comp: 'business-app',  msg: 'inpatient-app-02 完成滚动重启，耗时 38s' },
    { lvl: 'warning' as const, comp: 'GPU',           msg: 'gpu-2 温度 73°C 高于历史均值 (68°C)' },
    { lvl: 'info' as const,    comp: 'Auth',          msg: '检测到用户 zhanglj 连续登录失败 3 次，未触发锁定' },
    { lvl: 'critical' as const, comp: 'AI Engine',    msg: '模型 DeepSeek-V3 上游 504，已自动降级到 Qwen2.5-72B' },
    { lvl: 'warning' as const, comp: 'Disk',          msg: '/var/lib/postgresql 使用 78%，预计 14 天后达 90%' },
    { lvl: 'info' as const,    comp: 'Settings',      msg: '管理员 admin 更新了「SMS 速率限制」' },
  ];
  const now = new Date('2026-05-20T15:00:00+08:00').getTime();
  return base.map((b, i) => {
    const ts = now - (i * 14 + (i * 7) % 33) * 60 * 1000;
    const isActive = i < 5;
    const isAcked = i >= 5 && i < 9;
    return {
      id: `alert-${10240 - i}`,
      ts: new Date(ts).toISOString(),
      level: b.lvl,
      component: b.comp,
      message: b.msg,
      status: isActive ? 'active' : isAcked ? 'acked' : 'resolved',
      ackedBy: isAcked ? '运维 · 王工' : (b.lvl === 'critical' && !isActive ? '运维 · 张工' : undefined),
      resolvedAt: !isActive && !isAcked ? new Date(ts + 30 * 60 * 1000).toISOString() : undefined,
    };
  });
}
