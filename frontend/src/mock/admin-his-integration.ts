// 院内集成 mock · 服务费收入 / HIS 对接日志 / ADR 上报日志
import type {
  BillingCharge, ConnectorPushLog, AdrSubmissionItem, HisPushStatus,
  BillingMonthlyReport, HisConnectorConfigItem, PrescriptionSignoff,
} from '@/types';

function pad(n: number, w = 6) { return String(n).padStart(w, '0'); }
function fakeHash(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const hex = h.toString(16).padStart(8, '0');
  return (hex + hex + hex + hex + hex + hex + hex + hex).slice(0, 64);
}

// ─── 80 条 15 元服务费记录 ─────────────────────────────
const depts = ['心内', '心内 ICU', '感染', '呼吸', '消化', 'RICU', 'CCU', '神外', '神内', '肾内', '血液', '肿瘤', '普外'];
const physicians = ['刘大夫', '陈大夫', '李大夫', '王大夫', '赵大夫', '孙大夫', '周大夫', '钱大夫', '马大夫'];
const patients = [
  '王某某', '李某某', '赵某某', '孙某某', '吴某某', '周某某', '钱某某', '郑某某',
  '冯某某', '陈某某', '储某某', '卫某某', '蒋某某', '沈某某', '韩某某', '杨某某',
];

export const billingCharges: BillingCharge[] = Array.from({ length: 80 }).map((_, i) => {
  // 状态分布：50 acked, 12 sent, 6 pending, 7 failed, 5 dead
  let status: HisPushStatus = 'acked';
  if (i >= 50 && i < 62) status = 'sent';
  else if (i >= 62 && i < 68) status = 'pending';
  else if (i >= 68 && i < 75) status = 'failed';
  else if (i >= 75) status = 'dead';

  // 分布到 2026-03 ~ 2026-05 三个月
  const monthIdx = i < 20 ? 3 : i < 50 ? 4 : 5;
  const month = String(monthIdx).padStart(2, '0');
  const day = ((i * 7) % 28) + 1;
  const chargeDate = `2026-${month}-${pad(day, 2)}`;
  const accumDays = (i % 7) + 1;
  const cappedReached = accumDays >= 7;
  const monthlyAccum = Math.min(accumDays, 7) * 15;
  const retry = status === 'failed' ? (i % 3) + 1 : status === 'dead' ? 6 : 0;
  const id = `BC-2026-${pad(900000 + i)}`;
  const presId = 6000 + i;
  const createdAt = `${chargeDate}T09:${pad((i * 3) % 60, 2)}:00Z`;
  const signoffCompleteAt = `${chargeDate}T10:0${i % 9}:10Z`;
  const writebackDoneAt = status === 'acked' ? `${chargeDate}T10:0${i % 9}:42Z` : undefined;

  const signoffStatus: PrescriptionSignoff['status'] =
    status === 'acked' ? 'writeback_done'
    : status === 'sent' ? 'billing_charged'
    : status === 'pending' ? 'signoff_complete'
    : status === 'failed' ? 'billing_charged'
    : 'billing_charged';

  const signoff: PrescriptionSignoff = {
    status: signoffStatus,
    pharmacistDecision: 'amend',
    physicianResponse: 'accept',
    aiFlagged: {
      actor: 'ai', actorName: '抗菌药审方智能体 v3.2',
      occurredAt: `${chargeDate}T09:32:14Z`,
      signatureHash: fakeHash(`ai-${id}`),
      summary: 'AI 标红 · 高危发现 · 建议剂量调整',
    },
    pharmacistDecided: {
      actor: 'pharmacist', actorName: '张明华',
      occurredAt: `${chargeDate}T09:38:10Z`,
      signatureHash: fakeHash(`pharm-${id}`),
      summary: '药师确认 · 建议医生改 q24h',
    },
    physicianReplied: {
      actor: 'physician', actorName: physicians[i % physicians.length],
      occurredAt: `${chargeDate}T09:50:32Z`,
      signatureHash: fakeHash(`phys-${id}`),
      summary: '医生同意药师建议',
    },
    billingCharged: {
      actor: 'system', actorName: '收费回写服务',
      occurredAt: status !== 'pending' ? `${chargeDate}T10:0${i % 9}:30Z` : undefined,
      signatureHash: status !== 'pending' ? fakeHash(`bill-${id}`) : undefined,
      summary: status === 'acked' || status === 'sent' ? `已写入 HIS · 单号 CHG-${pad(880000 + i)}` : status === 'failed' ? '写入失败 · 重试中' : '排队中',
      hisStatus: status,
    },
    writebackDone: status === 'acked' ? {
      actor: 'system', actorName: '病程回写服务',
      occurredAt: writebackDoneAt,
      signatureHash: fakeHash(`wb-${id}`),
      summary: `病程已生成 · doc_id PN-2026-${pad(100000 + i)}`,
      hisStatus: 'acked',
    } : undefined,
  };

  return {
    id,
    prescriptionId: presId,
    patientName: patients[i % patients.length],
    patientMrn: `MRN-${pad(200000 + i)}`,
    bedNo: `0${(i % 4) + 1}-${pad((i * 3 + 5) % 30 + 1, 2)}`,
    deptName: depts[i % depts.length],
    attendingPhysician: physicians[i % physicians.length],
    admittedDate: `2026-${month}-${pad(Math.max(1, day - accumDays + 1), 2)}`,
    chargeDate,
    amountYuan: 15,
    monthlyAccumYuan: monthlyAccum,
    cappedReached,
    hisOrderNo: status === 'acked' || status === 'sent' ? `CHG-${pad(880000 + i)}` : undefined,
    hisPushStatus: status,
    hisPushedAt: status !== 'pending' ? `${chargeDate}T10:0${i % 9}:30Z` : undefined,
    hisAckedAt: status === 'acked' ? `${chargeDate}T10:0${i % 9}:34Z` : undefined,
    retryCount: retry,
    nextRetryAt: status === 'failed' ? `${chargeDate}T11:00:00Z` : undefined,
    errorMessage: status === 'failed' ? 'HIS billing endpoint timeout (10s)' : status === 'dead' ? 'Max retries exceeded (6) · 已转入死信队列' : undefined,
    manualHandled: false,
    createdAt,
    signoffCompleteAt,
    writebackDoneAt,
    encounterId: `ENC-2026-${pad(50000 + i)}`,
    progressNoteDocId: status === 'acked' ? `PN-2026-${pad(100000 + i)}` : undefined,
    aiSigned: true,
    pharmacistSigned: true,
    physicianSigned: true,
    signoff,
  };
});

// ─── 120 条 HIS push log ─────────────────────────────
const resTypes: ConnectorPushLog['resourceType'][] = ['billing_charge', 'progress_note', 'order_amendment', 'adr_notification'];
const methods: Array<'GET' | 'POST' | 'PUT'> = ['POST', 'POST', 'PUT', 'POST'];

export const hisPushLogs: ConnectorPushLog[] = Array.from({ length: 120 }).map((_, i) => {
  // 状态分布：70 acked, 18 sent, 10 pending, 14 failed, 8 dead
  let status: HisPushStatus = 'acked';
  if (i >= 70 && i < 88) status = 'sent';
  else if (i >= 88 && i < 98) status = 'pending';
  else if (i >= 98 && i < 112) status = 'failed';
  else if (i >= 112) status = 'dead';

  const resType = resTypes[i % resTypes.length];
  const method = methods[i % 4];
  const hour = ((24 + 10 - (i % 18)) % 24);
  const min = (i * 7) % 60;
  const sec = (i * 11) % 60;
  const target = resType === 'adr_notification'
    ? 'https://nmpa-adr.example.cn/api/v1/submit'
    : `https://his.hospital.local/api/v2/${resType.replace('_', '-')}s`;
  const id = `PUSH-${pad(700000 + i)}`;
  const ts = `2026-05-${pad(20 - Math.floor(i / 17), 2)}T${pad(hour, 2)}:${pad(min, 2)}:${pad(sec, 2)}Z`;

  const resourceId =
    resType === 'billing_charge' ? `BC-2026-${pad(900000 + (i % 80))}`
    : resType === 'progress_note' ? `PN-2026-${pad(100000 + i)}`
    : resType === 'order_amendment' ? `OA-2026-${pad(500000 + i)}`
    : `ADR-2026-${pad(300 + (i % 40), 3)}`;

  const reqBody = JSON.stringify({
    resourceType: resType,
    resourceId,
    payload: {
      patientMrn: `MRN-${pad(200000 + (i % 80))}`,
      amount: resType === 'billing_charge' ? 15 : undefined,
      noteText: resType === 'progress_note' ? '抗菌药审方 + 三方签字 · 自动病程' : undefined,
      timestamp: ts,
    },
    idempotencyKey: `idem-${id}`,
  }, null, 2);

  const respBody = status === 'acked' ? JSON.stringify({
    success: true,
    hisOrderNo: `CHG-${pad(880000 + i)}`,
    ackTs: `2026-05-20T${pad(hour, 2)}:${pad((min + 1) % 60, 2)}:00Z`,
  }, null, 2) : status === 'failed' || status === 'dead' ? JSON.stringify({
    error: status === 'dead' ? 'MAX_RETRIES' : 'GATEWAY_TIMEOUT',
    detail: status === 'dead' ? 'Exceeded retry budget (6)' : 'Upstream HIS not responding in 10s',
    requestId: id,
  }, null, 2) : '';

  const retryHist = (status === 'failed' || status === 'dead') ? Array.from({ length: status === 'dead' ? 6 : (i % 3) + 1 }).map((_, j) => ({
    attempt: j + 1,
    ts: `2026-05-20T${pad(hour, 2)}:${pad((min + j * 5) % 60, 2)}:00Z`,
    durationMs: 1500 + (i * 13 + j) % 4000,
    status: 'failed' as HisPushStatus,
    errorMessage: 'HTTP 504 Gateway Timeout · upstream HIS',
  })) : status === 'acked' ? [{
    attempt: 1,
    ts,
    durationMs: 120 + ((i * 37) % 800),
    status: 'acked' as HisPushStatus,
  }] : undefined;

  return {
    id,
    ts,
    resourceType: resType,
    resourceId,
    targetEndpoint: target,
    targetSystem: resType === 'adr_notification' ? 'NMPA' : 'HIS · 惠众博',
    status,
    retryCount: status === 'failed' ? (i % 3) + 1 : status === 'dead' ? 6 : 0,
    nextRetryAt: status === 'failed' ? `2026-05-20T${pad(hour, 2)}:${pad((min + 30) % 60, 2)}:00Z` : undefined,
    errorMessage: status === 'failed' ? 'HTTP 504 Gateway Timeout · upstream HIS' : status === 'dead' ? 'Max retries (6) · 转入死信队列 · 待人工处理' : undefined,
    durationMs: status === 'pending' ? undefined : 120 + ((i * 37) % 800),
    method,
    requestHeaders: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer hsp-mock-token-***',
      'X-Idempotency-Key': `idem-${id}`,
      'X-Tenant-Id': 'hosp-001',
    },
    requestBody: reqBody,
    responseStatus: status === 'acked' ? 200 : status === 'failed' || status === 'dead' ? 504 : undefined,
    responseHeaders: status === 'acked' ? ({
      'Content-Type': 'application/json',
      'X-Request-Id': id,
    } as Record<string, string>) : status === 'failed' || status === 'dead' ? ({
      'Content-Type': 'application/json',
      'X-Error-Code': status === 'dead' ? 'MAX_RETRIES' : 'GATEWAY_TIMEOUT',
    } as Record<string, string>) : undefined,
    responseBody: respBody,
    retryHistory: retryHist,
  };
});

// ─── 40 条 ADR 上报 ─────────────────────────────
const drugs = ['头孢曲松', '万古霉素', '阿莫西林', '左氧氟沙星', '亚胺培南', '替考拉宁', '美罗培南', '依诺肝素', '吡格列酮', '阿托伐他汀'];
const tradeNames = ['罗氏芬', '稳可信', '阿莫西', '可乐必妥', '泰能', '他格适', '美平', '克赛', '艾汀', '立普妥'];
const reactions = ['皮疹', '过敏性休克', '肝功能损害', 'AKI', '血小板降低', 'QT 延长', '腹泻', '注射部位红肿', '横纹肌溶解', '低血糖'];
const ageBands = ['20-29岁', '30-39岁', '40-49岁', '50-59岁', '60-69岁', '70-79岁', '80岁以上'];
const causalities: Array<'确定' | '很可能' | '可能' | '可能无关'> = ['确定', '很可能', '可能', '可能无关'];

export const adrSubmissions: AdrSubmissionItem[] = Array.from({ length: 40 }).map((_, i) => {
  const status: AdrSubmissionItem['status'] = i < 26 ? 'accepted' : i < 32 ? 'submitted' : i < 36 ? 'pending' : 'rejected';
  const target: AdrSubmissionItem['targetSystem'] = i % 3 === 0 ? 'NMPA' : i % 3 === 1 ? '省药监 ADR 监测中心' : '院内 ADR 库';
  const day = 20 - (i % 18);
  const drug = drugs[i % drugs.length];
  const trade = tradeNames[i % tradeNames.length];
  const reaction = reactions[i % reactions.length];
  const gender: '男' | '女' = i % 2 === 0 ? '男' : '女';
  const ageBand = ageBands[i % ageBands.length];
  const severity: 'serious' | 'general' = i % 5 === 0 ? 'serious' : 'general';
  const causality = causalities[i % causalities.length];
  const submittedAt = `2026-05-${pad(day, 2)}T${pad(8 + (i % 10), 2)}:${pad((i * 13) % 60, 2)}:00Z`;

  const sourcePayloadObj = {
    patient: { name: '王某某', gender, ageYears: 60 + (i % 20), mrn: `MRN-${pad(200000 + i)}`, idCard: '110108198****' + pad(i, 4) },
    drug: { name: drug, tradeName: trade, dose: '1g', route: 'iv', startDate: '2026-05-15' },
    reaction: { type: reaction, onset: '用药后 2h', severity, description: '具体临床描述包含若干 PII 信息' },
    causality,
    reporter: { name: '张明华', tel: '138****' + pad(i % 10000, 4) },
  };

  const payloadObj = {
    patient: { gender, ageBand, mrnLast4: pad(i, 4) },
    drug: { name: drug, dose: '1g', route: 'iv' },
    reaction: { type: reaction, onset: '用药后 2h', severity },
    causality,
  };

  return {
    id: `ADR-2026-${pad(300 + i, 3)}`,
    submittedAt,
    adrId: `ADR-INT-${pad(20000 + i)}`,
    patientGender: gender,
    patientAgeBand: ageBand,
    patientMrnMasked: `****${pad(i, 4)}`,
    drugName: drug,
    drugTradeName: trade,
    suspectedReaction: reaction,
    severity,
    causality,
    targetSystem: target,
    receiptNo: status === 'accepted' ? `NMPA-${pad(770000 + i)}` : undefined,
    status,
    remark: status === 'rejected' ? '关联性评级不足，请补充检验数据' : status === 'pending' ? '待人工审核' : undefined,
    payloadPreview: JSON.stringify(payloadObj, null, 2),
    sourcePayload: JSON.stringify(sourcePayloadObj, null, 2),
    responseEcho: status === 'accepted'
      ? JSON.stringify({ receiptNo: `NMPA-${pad(770000 + i)}`, accepted: true, ts: '2026-05-20T10:14:22Z', reviewer: 'NMPA 监测中心' }, null, 2)
      : undefined,
    pharmacistName: '张明华',
    acceptedAt: status === 'accepted' ? `2026-05-${pad(day, 2)}T${pad(10 + (i % 5), 2)}:14:22Z` : undefined,
    reviewerOpinion: status === 'accepted' ? '已纳入国家级监测系统 · 关联性评价采纳' : status === 'rejected' ? '材料不全 · 请补充用药前后的肝肾功能' : undefined,
    adrReportId: `ADR-RPT-${pad(60000 + i)}`,
    patientId: 1001 + (i % 20),
    encounterId: `ENC-2026-${pad(50000 + i)}`,
    prescriptionId: 6000 + i,
  };
});

// ─── 趋势数据用 (7d) ─────────────────────────────
export const hisPush7dTrend = {
  dates: Array.from({ length: 7 }).map((_, i) => `5-${14 + i}`),
  ok:     [382, 412, 408, 437, 462, 487, 511],
  failed: [12, 8, 15, 9, 11, 7, 6],
  dead:   [2, 1, 3, 1, 1, 0, 1],
};

export const hisResourceTypeDist = [
  { type: '15 元加收医嘱', count: 187, color: '#16a34a' },
  { type: '病程回写',     count: 142, color: '#2563eb' },
  { type: '医嘱修改回写', count: 64,  color: '#d97706' },
  { type: 'ADR 上报',     count: 18,  color: '#7c3aed' },
];

// ─── 月度报表 ─────────────────────────────
export const billingMonthlyReport: BillingMonthlyReport = {
  month: '2026-05',
  receivable: 87645,
  received: 78950,
  failedCount: 12,
  inflightCount: 18,
  totalCount: 5843,
  ackedCount: 5263,
  avgPerBedDay: 15,
  evidenceArchived: 5263,
  byDept: [
    { dept: '心内 ICU', amount: 14250, count: 950 },
    { dept: 'RICU',     amount: 13680, count: 912 },
    { dept: '感染',     amount: 11430, count: 762 },
    { dept: '心内',     amount: 10125, count: 675 },
    { dept: '呼吸',     amount: 9420,  count: 628 },
    { dept: '消化',     amount: 7305,  count: 487 },
    { dept: 'CCU',      amount: 5640,  count: 376 },
    { dept: '神外',     amount: 4515,  count: 301 },
    { dept: '神内',     amount: 4275,  count: 285 },
    { dept: '肾内',     amount: 3540,  count: 236 },
    { dept: '血液',     amount: 1875,  count: 125 },
    { dept: '肿瘤',     amount: 1590,  count: 106 },
  ],
  byPhysician: Array.from({ length: 20 }).map((_, i) => ({
    name: physicians[i % physicians.length] + (i < 9 ? '' : ` ${Math.floor(i / 9) + 1}`),
    dept: depts[i % depts.length],
    amount: 2400 - i * 95,
    count: 160 - i * 6,
  })),
  dailyTrend: Array.from({ length: 30 }).map((_, i) => ({
    date: `5-${pad(i + 1, 2)}`,
    amount: 2400 + Math.round(Math.sin(i / 4) * 600) + (i * 35),
    count: 160 + Math.round(Math.sin(i / 4) * 30) + i * 2,
  })),
  failureReasons: [
    { reason: 'HIS 网关超时',   count: 5, color: '#dc2626' },
    { reason: '认证 token 过期', count: 3, color: '#d97706' },
    { reason: '患者 MRN 异常',   count: 2, color: '#7c3aed' },
    { reason: '收费规则冲突',   count: 1, color: '#0891b2' },
    { reason: '其他',           count: 1, color: '#71717a' },
  ],
  pendingArchiveSamples: [
    { id: 'BC-2026-900012', patient: '王某某 02-15', issue: '缺 HIS 回执',       amount: 105 },
    { id: 'BC-2026-900015', patient: '李某某 03-08', issue: '缺病程 doc_id',     amount: 90 },
    { id: 'BC-2026-900023', patient: '张某某 03-22', issue: '缺医生签字',         amount: 75 },
    { id: 'BC-2026-900031', patient: '陈某某 04-04', issue: '缺 HIS 回执',       amount: 60 },
    { id: 'BC-2026-900048', patient: '刘某某 04-19', issue: '缺病程 doc_id + 缺医生签字', amount: 45 },
  ],
};

// ─── HIS Connector 配置（5 厂商 × 多场景） ─────────────────────────────
export const hisConnectorConfig: Record<string, { label: string; scenes: HisConnectorConfigItem[] }> = {
  neusoft: {
    label: '东软 NeuMed',
    scenes: [
      { vendor: 'neusoft', vendorLabel: '东软 NeuMed', scene: '患者入科 ADT', protocol: 'HL7 v2 ADT', endpoint: 'mllp://his.hospital.local:6661', authType: 'mTLS', status: 'active', lastHeartbeatAt: '2026-05-20T11:21:33Z', routingMode: 'realtime', retryStrategy: '3 次 · 指数退避 1s/2s/4s' },
      { vendor: 'neusoft', vendorLabel: '东软 NeuMed', scene: '15 元加收',   protocol: 'REST',       endpoint: 'https://his.hospital.local/api/v2/billing-charges', authType: 'token', status: 'active', lastHeartbeatAt: '2026-05-20T11:21:30Z', routingMode: 'realtime', retryStrategy: '6 次 · 1s/5s/30s/2m/10m/30m' },
      { vendor: 'neusoft', vendorLabel: '东软 NeuMed', scene: '病程回写',   protocol: 'FHIR R4',    endpoint: 'https://his.hospital.local/fhir/DocumentReference', authType: 'oauth2', status: 'active', lastHeartbeatAt: '2026-05-20T11:21:28Z', routingMode: 'async', retryStrategy: '6 次 · 指数退避' },
      { vendor: 'neusoft', vendorLabel: '东软 NeuMed', scene: '医嘱修改',   protocol: 'REST',       endpoint: 'https://his.hospital.local/api/v2/orders/amendments', authType: 'token', status: 'paused', lastHeartbeatAt: '2026-05-20T08:00:00Z', routingMode: 'async', retryStrategy: '3 次 · 1s/5s/30s' },
    ],
  },
  winning: {
    label: '卫宁 WiNEX',
    scenes: [
      { vendor: 'winning', vendorLabel: '卫宁 WiNEX', scene: '患者入科 ADT', protocol: 'HL7 v2 ADT', endpoint: 'mllp://his-winning.local:6661', authType: 'basic', status: 'active', lastHeartbeatAt: '2026-05-20T11:21:00Z', routingMode: 'realtime', retryStrategy: '3 次 · 1s/5s/30s' },
      { vendor: 'winning', vendorLabel: '卫宁 WiNEX', scene: '15 元加收',   protocol: 'SOAP',       endpoint: 'https://his-winning.local/ws/BillingService?wsdl', authType: 'basic', status: 'active', lastHeartbeatAt: '2026-05-20T11:20:55Z', routingMode: 'realtime', retryStrategy: '6 次 · 指数退避' },
      { vendor: 'winning', vendorLabel: '卫宁 WiNEX', scene: '病程回写',   protocol: 'SOAP',       endpoint: 'https://his-winning.local/ws/EmrService?wsdl',     authType: 'basic', status: 'error',  lastHeartbeatAt: '2026-05-20T09:14:21Z', routingMode: 'async',   retryStrategy: '6 次 · 指数退避' },
    ],
  },
  jiahe: {
    label: '嘉和 EMR',
    scenes: [
      { vendor: 'jiahe', vendorLabel: '嘉和 EMR', scene: '患者入科 ADT', protocol: 'HL7 v2 ADT', endpoint: 'mllp://his-jiahe.local:6661', authType: 'none', status: 'active', lastHeartbeatAt: '2026-05-20T11:20:50Z', routingMode: 'realtime', retryStrategy: '3 次 · 1s/5s/30s' },
      { vendor: 'jiahe', vendorLabel: '嘉和 EMR', scene: '病程回写',     protocol: 'REST',       endpoint: 'https://his-jiahe.local/api/emr/document', authType: 'token', status: 'active', lastHeartbeatAt: '2026-05-20T11:20:48Z', routingMode: 'async', retryStrategy: '6 次 · 指数退避' },
    ],
  },
  haitai: {
    label: '海泰 HealthOne',
    scenes: [
      { vendor: 'haitai', vendorLabel: '海泰 HealthOne', scene: '患者入科 ADT', protocol: 'FHIR R4', endpoint: 'https://his-haitai.local/fhir/Encounter', authType: 'oauth2', status: 'active', lastHeartbeatAt: '2026-05-20T11:20:42Z', routingMode: 'realtime', retryStrategy: '3 次 · 指数退避' },
      { vendor: 'haitai', vendorLabel: '海泰 HealthOne', scene: '15 元加收',   protocol: 'FHIR R4', endpoint: 'https://his-haitai.local/fhir/ChargeItem', authType: 'oauth2', status: 'active', lastHeartbeatAt: '2026-05-20T11:20:40Z', routingMode: 'realtime', retryStrategy: '6 次 · 指数退避' },
      { vendor: 'haitai', vendorLabel: '海泰 HealthOne', scene: 'ADR 上报',     protocol: 'REST',    endpoint: 'https://nmpa-adr.example.cn/api/v1/submit', authType: 'token', status: 'active', lastHeartbeatAt: '2026-05-20T11:00:00Z', routingMode: 'batch', retryStrategy: '3 次 · 1m/5m/30m' },
    ],
  },
  selfdev: {
    label: '自研 / 院内 ESB',
    scenes: [
      { vendor: 'selfdev', vendorLabel: '自研 ESB', scene: '统一总线接入', protocol: 'REST', endpoint: 'https://esb.hospital.local/router', authType: 'mTLS', status: 'active', lastHeartbeatAt: '2026-05-20T11:21:33Z', routingMode: 'realtime', retryStrategy: '由 ESB 处理' },
    ],
  },
};
