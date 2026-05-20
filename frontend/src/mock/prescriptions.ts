import type { PrescriptionReview, PrescriptionSignoff, BillingCharge, ProgressNoteWriteback } from '@/types';

// 工具：用伪 sha256 生成一致的签字哈希（前 8 位有意义即可）
function fakeHash(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const hex = h.toString(16).padStart(8, '0');
  // 拼到 64 长度
  return (hex + hex + hex + hex + hex + hex + hex + hex).slice(0, 64);
}

const sig = (k: string) => fakeHash(k);

const buildSignoff = (
  id: number,
  status: PrescriptionSignoff['status'],
  pharm?: { name: string; decision: 'approve' | 'amend' | 'reject'; at: string; summary: string },
  phys?: { name: string; response: 'accept' | 'decline'; at: string; reason?: string },
  bill?: { at?: string; hisStatus: PrescriptionSignoff['billingCharged'] extends infer T ? any : any; orderNo?: string; retry?: number },
  wb?: { at?: string; hisStatus: any; docId?: string; retry?: number; err?: string },
  closeReason?: string,
): PrescriptionSignoff => ({
  status,
  pharmacistDecision: pharm?.decision,
  physicianResponse: phys?.response,
  physicianReason: phys?.reason,
  closeReason,
  aiFlagged: {
    actor: 'ai',
    actorName: '抗菌药审方智能体 v3.2',
    occurredAt: '2026-05-20T09:32:14Z',
    signatureHash: sig(`ai-${id}`),
    summary: 'AI 标红 · 高危发现',
  },
  pharmacistDecided: pharm
    ? {
        actor: 'pharmacist',
        actorName: pharm.name,
        occurredAt: pharm.at,
        signatureHash: sig(`pharm-${id}`),
        summary: pharm.summary,
      }
    : undefined,
  physicianReplied: phys
    ? {
        actor: 'physician',
        actorName: phys.name,
        occurredAt: phys.at,
        signatureHash: sig(`phys-${id}`),
        summary: phys.response === 'accept' ? '医生同意药师建议' : `医生不同意 · ${phys.reason ?? '理由略'}`,
      }
    : undefined,
  billingCharged: bill
    ? {
        actor: 'system',
        actorName: '收费回写服务',
        occurredAt: bill.at,
        signatureHash: bill.at ? sig(`bill-${id}`) : undefined,
        summary: bill.orderNo ? `已写入 HIS · 单号 ${bill.orderNo}` : '排队中',
        hisStatus: bill.hisStatus,
      }
    : undefined,
  writebackDone: wb
    ? {
        actor: 'system',
        actorName: '病程回写服务',
        occurredAt: wb.at,
        signatureHash: wb.at ? sig(`wb-${id}`) : undefined,
        summary: wb.docId ? `病程已生成 · doc_id ${wb.docId}` : wb.err ?? '排队中',
        hisStatus: wb.hisStatus,
      }
    : undefined,
});

const buildBilling = (
  id: number, patient: string, mrn: string, bedNo: string, dept: string,
  admit: string, chargeDate: string, monthlyAccum: number,
  hisPushStatus: BillingCharge['hisPushStatus'], retry = 0, errMsg?: string,
  hisOrderNo?: string, capped = false,
): BillingCharge => ({
  id: `BC-2026-${String(100000 + id).padStart(6, '0')}`,
  prescriptionId: id,
  patientName: patient,
  patientMrn: mrn,
  bedNo,
  deptName: dept,
  admittedDate: admit,
  chargeDate,
  amountYuan: 15,
  monthlyAccumYuan: monthlyAccum,
  cappedReached: capped,
  hisOrderNo,
  hisPushStatus,
  hisPushedAt: hisPushStatus !== 'pending' ? `${chargeDate}T10:01:30Z` : undefined,
  hisAckedAt: hisPushStatus === 'acked' ? `${chargeDate}T10:01:34Z` : undefined,
  retryCount: retry,
  nextRetryAt: hisPushStatus === 'failed' ? `${chargeDate}T10:30:00Z` : undefined,
  errorMessage: errMsg,
});

const buildWriteback = (
  id: number, hisPushStatus: ProgressNoteWriteback['hisPushStatus'],
  retry = 0, docId?: string, errMsg?: string, summary = 'AI 审方 + 三方签字 · 自动生成病程记录'
): ProgressNoteWriteback => ({
  id: `PN-2026-${String(100000 + id).padStart(6, '0')}`,
  prescriptionId: id,
  docId,
  hisPushStatus,
  hisPushedAt: hisPushStatus !== 'pending' ? '2026-05-20T10:02:00Z' : undefined,
  hisAckedAt: hisPushStatus === 'acked' ? '2026-05-20T10:02:04Z' : undefined,
  retryCount: retry,
  errorMessage: errMsg,
  contentSummary: summary,
});

export const prescriptionReviews: PrescriptionReview[] = [
  // 1) 5001 · signoff_complete · 全流程跑通 · 已收费已写病程
  {
    id: 5001, patientId: 1001, patientName: '王某某', bedNo: '02-15', deptName: '心内 ICU',
    drugName: '万古霉素', dosageText: '1g q12h iv',
    prescriberName: '刘大夫', submittedAt: '2026-05-20T09:32:00Z',
    aiRiskLevel: 'high',
    aiFindings: [
      { level: 'high', title: '剂量过高', detail: 'eGFR 28 ml/min (CKD4) · 建议 1g q24h', evidence: { source: '《抗微生物指南》2024', quote: '严重肾不全 q24h', page: 142 } },
      { level: 'medium', title: '血药浓度监测', detail: '第 3 剂前测谷浓度 15-20 μg/mL' },
    ],
    aiSuggestion: '调整为 1g q24h iv',
    reviewStatus: 'approved', reviewerName: '张明华', reviewedAt: '2026-05-20T09:35:12Z',
    signoffStatus: 'writeback_done',
    signoff: buildSignoff(5001, 'writeback_done',
      { name: '张明华', decision: 'amend', at: '2026-05-20T09:35:12Z', summary: '建议改为 1g q24h iv' },
      { name: '刘大夫', response: 'accept', at: '2026-05-20T09:48:21Z' },
      { at: '2026-05-20T10:01:30Z', hisStatus: 'acked', orderNo: 'CHG-5001-880214' },
      { at: '2026-05-20T10:02:04Z', hisStatus: 'acked', docId: 'PN-2026-105001' },
    ),
    billingCharge: buildBilling(5001, '王某某', 'MRN-100123', '02-15', '心内 ICU', '2026-05-12', '2026-05-20', 120, 'acked', 0, undefined, 'CHG-5001-880214'),
    progressNoteWriteback: buildWriteback(5001, 'acked', 0, 'PN-2026-105001'),
  },
  // 2) 5002 · signoff_complete · 全流程跑通
  {
    id: 5002, patientId: 1002, patientName: '李某某', bedNo: '03-08', deptName: '心内',
    drugName: '阿司匹林', dosageText: '100mg qd po',
    prescriberName: '王大夫', submittedAt: '2026-05-20T09:08:00Z',
    aiRiskLevel: 'high',
    aiFindings: [{ level: 'high', title: '抗凝药相互作用', detail: '在用华法林 INR 2.5 · 联用风险' }],
    aiSuggestion: '建议沟通医生权衡',
    reviewStatus: 'approved', reviewerName: '李婉清', reviewedAt: '2026-05-20T09:12:00Z',
    signoffStatus: 'writeback_done',
    signoff: buildSignoff(5002, 'writeback_done',
      { name: '李婉清', decision: 'amend', at: '2026-05-20T09:12:00Z', summary: '建议停用阿司匹林' },
      { name: '王大夫', response: 'accept', at: '2026-05-20T09:24:00Z' },
      { at: '2026-05-20T09:30:00Z', hisStatus: 'acked', orderNo: 'CHG-5002-880220' },
      { at: '2026-05-20T09:30:08Z', hisStatus: 'acked', docId: 'PN-2026-105002' },
    ),
    billingCharge: buildBilling(5002, '李某某', 'MRN-100124', '03-08', '心内', '2026-05-15', '2026-05-20', 75, 'acked', 0, undefined, 'CHG-5002-880220'),
    progressNoteWriteback: buildWriteback(5002, 'acked', 0, 'PN-2026-105002'),
  },
  // 3) 5003 · physician_replied · 医生不接受 + 理由
  {
    id: 5003, patientId: 1003, patientName: '赵某某', bedNo: '01-22', deptName: '心内 ICU',
    drugName: '头孢曲松', dosageText: '2g qd iv',
    prescriberName: '陈大夫', submittedAt: '2026-05-20T08:42:00Z',
    aiRiskLevel: 'high',
    aiFindings: [{ level: 'high', title: '过敏交叉风险', detail: '青霉素过敏 · 头孢交叉 1-3%' }],
    aiSuggestion: '替换氨曲南或皮试',
    reviewStatus: 'amendment_requested', reviewerName: '王志刚', reviewedAt: '2026-05-20T08:50:00Z',
    signoffStatus: 'physician_replied',
    signoff: buildSignoff(5003, 'physician_replied',
      { name: '王志刚', decision: 'amend', at: '2026-05-20T08:50:00Z', summary: '建议改用氨曲南' },
      { name: '陈大夫', response: 'decline', at: '2026-05-20T09:10:00Z', reason: '患者既往用过头孢，无明显反应，坚持原方案' },
    ),
  },
  // 4) 5004 · pharmacist_decided · 等医生回复（>2h，需催办）
  {
    id: 5004, patientId: 1005, patientName: '孙某某', bedNo: '02-09', deptName: '心内',
    drugName: '阿托伐他汀', dosageText: '40mg qn po',
    prescriberName: '刘大夫', submittedAt: '2026-05-20T05:20:00Z',
    aiRiskLevel: 'medium',
    aiFindings: [{ level: 'medium', title: '剂量上限', detail: '40mg 为初始上限' }],
    aiSuggestion: '可使用 · 监测肝功能',
    reviewStatus: 'approved', reviewerName: '陈思源', reviewedAt: '2026-05-20T05:35:00Z',
    signoffStatus: 'pharmacist_decided',
    signoff: buildSignoff(5004, 'pharmacist_decided',
      { name: '陈思源', decision: 'approve', at: '2026-05-20T05:35:00Z', summary: '通过 · 监测 ALT/AST' },
    ),
  },
  // 5) 5005 · billing_charged · HIS 回写成功（病程还未写）
  {
    id: 5005, patientId: 1007, patientName: '吴某某', bedNo: '03-15', deptName: '心内',
    drugName: '华法林', dosageText: '3mg qd po',
    prescriberName: '王大夫', submittedAt: '2026-05-20T08:00:00Z',
    aiRiskLevel: 'medium',
    aiFindings: [{ level: 'medium', title: 'INR 监测', detail: '上次 INR 2.5 · 建议复查' }],
    aiSuggestion: '可使用 · 3 日内复查 INR',
    reviewStatus: 'approved', reviewerName: '林雨桐', reviewedAt: '2026-05-20T08:05:00Z',
    signoffStatus: 'billing_charged',
    signoff: buildSignoff(5005, 'billing_charged',
      { name: '林雨桐', decision: 'approve', at: '2026-05-20T08:05:00Z', summary: '通过 · 复查 INR' },
      { name: '王大夫', response: 'accept', at: '2026-05-20T08:20:00Z' },
      { at: '2026-05-20T08:30:00Z', hisStatus: 'acked', orderNo: 'CHG-5005-880225' },
      { hisStatus: 'pending' },
    ),
    billingCharge: buildBilling(5005, '吴某某', 'MRN-100127', '03-15', '心内', '2026-05-17', '2026-05-20', 45, 'acked', 0, undefined, 'CHG-5005-880225'),
    progressNoteWriteback: buildWriteback(5005, 'pending', 0),
  },
  // 6) 5006 · writeback_done · 一条已生成
  {
    id: 5006, patientId: 1002, patientName: '李某某', bedNo: '03-08', deptName: '心内',
    drugName: '美托洛尔', dosageText: '50mg bid po',
    prescriberName: '王大夫', submittedAt: '2026-05-19T16:00:00Z',
    aiRiskLevel: 'low',
    aiFindings: [{ level: 'low', title: '常规复核', detail: '剂量常规' }],
    aiSuggestion: '可使用',
    reviewStatus: 'approved', reviewerName: '张明华', reviewedAt: '2026-05-19T16:15:00Z',
    signoffStatus: 'writeback_done',
    signoff: buildSignoff(5006, 'writeback_done',
      { name: '张明华', decision: 'approve', at: '2026-05-19T16:15:00Z', summary: '通过' },
      { name: '王大夫', response: 'accept', at: '2026-05-19T16:30:00Z' },
      { at: '2026-05-19T16:35:00Z', hisStatus: 'acked', orderNo: 'CHG-5006-880131' },
      { at: '2026-05-19T16:35:18Z', hisStatus: 'acked', docId: 'PN-2026-105006' },
    ),
    billingCharge: buildBilling(5006, '李某某', 'MRN-100124', '03-08', '心内', '2026-05-15', '2026-05-19', 60, 'acked', 0, undefined, 'CHG-5006-880131'),
    progressNoteWriteback: buildWriteback(5006, 'acked', 0, 'PN-2026-105006'),
  },
  // 7) 5007 · billing_charged 失败（HIS 回写失败 + 错误信息 + 重试次数）
  {
    id: 5007, patientId: 1004, patientName: '钱某某', bedNo: '04-05', deptName: '心内',
    drugName: '地高辛', dosageText: '0.125mg qd po',
    prescriberName: '李大夫', submittedAt: '2026-05-20T07:30:00Z',
    aiRiskLevel: 'high',
    aiFindings: [{ level: 'high', title: '血药浓度警戒', detail: 'eGFR 32 · 蓄积风险 · 建议 0.0625mg' }],
    aiSuggestion: '减量为 0.0625mg qd',
    reviewStatus: 'approved', reviewerName: '赵宇轩', reviewedAt: '2026-05-20T07:45:00Z',
    signoffStatus: 'billing_charged',
    signoff: buildSignoff(5007, 'billing_charged',
      { name: '赵宇轩', decision: 'amend', at: '2026-05-20T07:45:00Z', summary: '建议减量 0.0625mg' },
      { name: '李大夫', response: 'accept', at: '2026-05-20T08:02:00Z' },
      { at: '2026-05-20T08:10:00Z', hisStatus: 'failed', retry: 3 },
      { hisStatus: 'pending' },
    ),
    billingCharge: {
      ...buildBilling(5007, '钱某某', 'MRN-100128', '04-05', '心内', '2026-05-18', '2026-05-20', 30, 'failed', 3, 'HTTP 502 · HIS billing endpoint not reachable'),
    },
    progressNoteWriteback: buildWriteback(5007, 'pending', 0),
  },
  // 8) 5008 · closed_no_charge · 药师驳回 + 不收费
  {
    id: 5008, patientId: 1009, patientName: '周某某', bedNo: '02-11', deptName: '心内',
    drugName: '硝苯地平', dosageText: '10mg tid po',
    prescriberName: '陈大夫', submittedAt: '2026-05-19T11:00:00Z',
    aiRiskLevel: 'high',
    aiFindings: [{ level: 'high', title: '速效硝苯地平禁用', detail: '高血压急症已禁用即释剂型' }],
    aiSuggestion: '改用控释/缓释剂型',
    reviewStatus: 'rejected', reviewerName: '吴佳蕊', reviewedAt: '2026-05-19T11:15:00Z',
    signoffStatus: 'closed_no_charge',
    signoff: buildSignoff(5008, 'closed_no_charge',
      { name: '吴佳蕊', decision: 'reject', at: '2026-05-19T11:15:00Z', summary: '驳回 · 即释剂型已禁用' },
      undefined, undefined, undefined,
      '药师驳回 · 医生未接受替代方案 · 处方未执行',
    ),
  },
  // 9) 5009 · ai_flagged · AI 刚标红，等药师（用于过滤计数）
  {
    id: 5009, patientId: 1010, patientName: '郑某某', bedNo: '03-22', deptName: '心内',
    drugName: '亚胺培南', dosageText: '0.5g q6h iv',
    prescriberName: '陈大夫', submittedAt: '2026-05-20T09:50:00Z',
    aiRiskLevel: 'high',
    aiFindings: [{ level: 'high', title: '特殊使用级 · 缺审批', detail: '需感染科+药学双签' }],
    aiSuggestion: '补特殊抗菌审批',
    reviewStatus: 'pending',
    signoffStatus: 'ai_flagged',
    signoff: buildSignoff(5009, 'ai_flagged'),
  },
];
