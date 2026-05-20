// 院内集成 mock · 服务费收入 / HIS 对接日志 / ADR 上报日志
import type { BillingCharge, ConnectorPushLog, AdrSubmissionItem, HisPushStatus } from '@/types';

const STATUSES: HisPushStatus[] = ['pending', 'sent', 'acked', 'failed', 'dead'];

function pad(n: number, w = 6) { return String(n).padStart(w, '0'); }

// ─── 30 条 15 元服务费记录 ─────────────────────────────
const depts = ['心内', '心内 ICU', '感染', '呼吸', '消化', 'RICU', 'CCU', '神外'];
const patients = [
  '王某某', '李某某', '赵某某', '孙某某', '吴某某', '周某某', '钱某某', '郑某某',
  '冯某某', '陈某某', '储某某', '卫某某', '蒋某某', '沈某某', '韩某某', '杨某某',
];

export const billingCharges: BillingCharge[] = Array.from({ length: 30 }).map((_, i) => {
  // 状态分布：18 acked, 5 sent, 2 pending, 3 failed, 2 dead
  let status: HisPushStatus = 'acked';
  if (i >= 18 && i < 23) status = 'sent';
  else if (i >= 23 && i < 25) status = 'pending';
  else if (i >= 25 && i < 28) status = 'failed';
  else if (i >= 28) status = 'dead';

  const day = 20 - (i % 12);
  const chargeDate = `2026-05-${pad(day, 2)}`;
  const accumDays = (i % 7) + 1;
  const cappedReached = accumDays >= 7;
  const monthlyAccum = Math.min(accumDays, 7) * 15;
  const retry = status === 'failed' ? (i % 3) + 1 : status === 'dead' ? 6 : 0;

  return {
    id: `BC-2026-${pad(900000 + i)}`,
    prescriptionId: 6000 + i,
    patientName: patients[i % patients.length],
    patientMrn: `MRN-${pad(200000 + i)}`,
    bedNo: `0${(i % 4) + 1}-${pad((i * 3 + 5) % 30 + 1, 2)}`,
    deptName: depts[i % depts.length],
    admittedDate: `2026-05-${pad(Math.max(1, day - accumDays + 1), 2)}`,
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
  };
});

// ─── 50 条 HIS push log ─────────────────────────────
const resTypes: ConnectorPushLog['resourceType'][] = ['billing_charge', 'progress_note', 'order_amendment', 'adr_notification'];

export const hisPushLogs: ConnectorPushLog[] = Array.from({ length: 50 }).map((_, i) => {
  // 状态分布：30 acked, 8 sent, 4 pending, 5 failed, 3 dead
  let status: HisPushStatus = 'acked';
  if (i >= 30 && i < 38) status = 'sent';
  else if (i >= 38 && i < 42) status = 'pending';
  else if (i >= 42 && i < 47) status = 'failed';
  else if (i >= 47) status = 'dead';

  const resType = resTypes[i % resTypes.length];
  const hour = 10 - (i % 10);
  const min = (i * 7) % 60;
  const target = resType === 'adr_notification'
    ? 'https://nmpa-adr.example.cn/api/v1/submit'
    : `https://his.hospital.local/api/v2/${resType.replace('_', '-')}s`;

  return {
    id: `PUSH-${pad(700000 + i)}`,
    ts: `2026-05-20T${pad(hour, 2)}:${pad(min, 2)}:${pad((i * 11) % 60, 2)}Z`,
    resourceType: resType,
    resourceId: resType === 'billing_charge' ? `BC-2026-${pad(900000 + i)}`
              : resType === 'progress_note' ? `PN-2026-${pad(100000 + i)}`
              : resType === 'order_amendment' ? `OA-2026-${pad(500000 + i)}`
              : `ADR-2026-${pad(300 + i)}`,
    targetEndpoint: target,
    targetSystem: resType === 'adr_notification' ? 'NMPA' : 'HIS · 惠众博',
    status,
    retryCount: status === 'failed' ? (i % 3) + 1 : status === 'dead' ? 6 : 0,
    nextRetryAt: status === 'failed' ? `2026-05-20T${pad(hour, 2)}:${pad((min + 30) % 60, 2)}:00Z` : undefined,
    errorMessage: status === 'failed' ? 'HTTP 504 Gateway Timeout · upstream HIS' : status === 'dead' ? 'Max retries (6) · 转入死信队列 · 待人工处理' : undefined,
    durationMs: status === 'pending' ? undefined : 120 + ((i * 37) % 800),
  };
});

// ─── 15 条 ADR 上报 ─────────────────────────────
const drugs = ['头孢曲松', '万古霉素', '阿莫西林', '左氧氟沙星', '亚胺培南', '替考拉宁', '美罗培南', '依诺肝素'];
const reactions = ['皮疹', '过敏性休克', '肝功能损害', 'AKI', '血小板降低', 'QT 延长', '腹泻', '注射部位红肿'];
const ageBands = ['20-29岁', '30-39岁', '40-49岁', '50-59岁', '60-69岁', '70-79岁', '80岁以上'];

export const adrSubmissions: AdrSubmissionItem[] = Array.from({ length: 15 }).map((_, i) => {
  const status: AdrSubmissionItem['status'] = i < 10 ? 'accepted' : i < 12 ? 'submitted' : i < 14 ? 'pending' : 'rejected';
  const target: AdrSubmissionItem['targetSystem'] = i % 3 === 0 ? 'NMPA' : i % 3 === 1 ? '省药监 ADR 监测中心' : '院内 ADR 库';
  const day = 20 - (i % 18);
  const drug = drugs[i % drugs.length];
  const reaction = reactions[i % reactions.length];
  const gender: '男' | '女' = i % 2 === 0 ? '男' : '女';
  const ageBand = ageBands[i % ageBands.length];

  const payload = JSON.stringify({
    patient: { gender, ageBand, mrn: '****' + pad(i, 4) },
    drug: { name: drug, dose: '1g', route: 'iv' },
    reaction: { type: reaction, onset: '用药后 2h', severity: i % 5 === 0 ? '严重' : '一般' },
    causality: '很可能',
  }, null, 2);

  return {
    id: `ADR-2026-${pad(300 + i, 3)}`,
    submittedAt: `2026-05-${pad(day, 2)}T${pad(8 + (i % 10), 2)}:${pad((i * 13) % 60, 2)}:00Z`,
    adrId: `ADR-INT-${pad(20000 + i)}`,
    patientGender: gender,
    patientAgeBand: ageBand,
    drugName: drug,
    suspectedReaction: reaction,
    targetSystem: target,
    receiptNo: status === 'accepted' ? `NMPA-${pad(770000 + i)}` : undefined,
    status,
    remark: status === 'rejected' ? '关联性评级不足，请补充检验数据' : status === 'pending' ? '待人工审核' : undefined,
    payloadPreview: payload,
    responseEcho: status === 'accepted' ? JSON.stringify({ receiptNo: `NMPA-${pad(770000 + i)}`, accepted: true, ts: '2026-05-20T10:14:22Z' }, null, 2) : undefined,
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
