import type { PrescriptionReview } from '@/types';

export const prescriptionReviews: PrescriptionReview[] = [
  {
    id: 5001, patientId: 1001, patientName: '王某某', bedNo: '02-15', deptName: '心内 ICU',
    drugName: '万古霉素', dosageText: '1g q12h iv',
    prescriberName: '刘大夫', submittedAt: '2026-05-18T09:32:00Z',
    aiRiskLevel: 'high',
    aiFindings: [
      {
        level: 'high',
        title: '剂量过高',
        detail: '患者 eGFR 28 ml/min (CKD4)，万古霉素 1g q12h iv。标准剂量 (eGFR 25-50): 15-20mg/kg q24h。本患者 75kg → 推荐 1g q24h。',
        evidence: { source: '《抗微生物指南》2024 版', quote: '严重肾功能不全患者需调整剂量为 q24h 给药', page: 142 },
      },
      {
        level: 'medium',
        title: '血药浓度监测',
        detail: '建议第 3 剂前测谷浓度，目标 15-20 μg/mL',
      },
    ],
    aiSuggestion: '调整为 1g q24h iv，第 3 剂前测谷浓度',
    reviewStatus: 'pending',
  },
  {
    id: 5002, patientId: 1002, patientName: '李某某', bedNo: '03-08', deptName: '心内',
    drugName: '阿司匹林', dosageText: '100mg qd po',
    prescriberName: '王大夫', submittedAt: '2026-05-18T09:08:00Z',
    aiRiskLevel: 'high',
    aiFindings: [
      {
        level: 'high', title: '抗凝药物相互作用',
        detail: '患者当前在用华法林 (INR 2.5)，新增阿司匹林会显著增加出血风险',
        evidence: { source: '抗血栓药物临床应用指南', quote: '华法林联用抗血小板药需评估出血/血栓风险' },
      },
    ],
    aiSuggestion: '建议与开方医师沟通，若必须联用应密切监测 INR 和出血表现',
    reviewStatus: 'pending',
  },
  {
    id: 5003, patientId: 1003, patientName: '赵某某', bedNo: '01-22', deptName: '心内 ICU',
    drugName: '头孢曲松', dosageText: '2g qd iv',
    prescriberName: '陈大夫', submittedAt: '2026-05-18T08:42:00Z',
    aiRiskLevel: 'high',
    aiFindings: [
      {
        level: 'high', title: '过敏史风险',
        detail: '患者有"青霉素"过敏史，头孢类与青霉素存在交叉过敏可能 (约 1-3%)',
        evidence: { source: '过敏反应处置指南', quote: '青霉素过敏患者使用头孢类需评估交叉过敏风险' },
      },
    ],
    aiSuggestion: '建议替换为氨曲南或万古霉素，或行皮试后谨慎使用',
    reviewStatus: 'pending',
  },
  {
    id: 5004, patientId: 1005, patientName: '孙某某', bedNo: '02-09', deptName: '心内',
    drugName: '阿托伐他汀', dosageText: '40mg qn po',
    prescriberName: '刘大夫', submittedAt: '2026-05-18T08:20:00Z',
    aiRiskLevel: 'medium',
    aiFindings: [
      { level: 'medium', title: '剂量上限提示', detail: '阿托伐他汀 40mg 为初始上限，建议肝功能稳定后再考虑加量' },
    ],
    aiSuggestion: '可使用，监测肝功能',
    reviewStatus: 'pending',
  },
  {
    id: 5005, patientId: 1007, patientName: '吴某某', bedNo: '03-15', deptName: '心内',
    drugName: '华法林', dosageText: '3mg qd po',
    prescriberName: '王大夫', submittedAt: '2026-05-18T08:00:00Z',
    aiRiskLevel: 'medium',
    aiFindings: [
      { level: 'medium', title: 'INR 监测', detail: 'INR 上次检测 2.5 (5-12)，建议本周内复查' },
    ],
    aiSuggestion: '可使用，3 日内复查 INR',
    reviewStatus: 'pending',
  },
  {
    id: 5006, patientId: 1002, patientName: '李某某', bedNo: '03-08', deptName: '心内',
    drugName: '美托洛尔', dosageText: '50mg bid po',
    prescriberName: '王大夫', submittedAt: '2026-05-17T16:00:00Z',
    aiRiskLevel: 'low',
    aiFindings: [{ level: 'low', title: '常规复核', detail: '剂量在常规范围内' }],
    aiSuggestion: '可使用',
    reviewStatus: 'approved',
    reviewerName: '张药师',
    reviewedAt: '2026-05-17T16:15:00Z',
  },
  {
    id: 5007, patientId: 1004, patientName: '钱某某', bedNo: '04-05', deptName: '心内',
    drugName: '阿司匹林', dosageText: '100mg qd po',
    prescriberName: '李大夫', submittedAt: '2026-05-17T14:00:00Z',
    aiRiskLevel: 'normal',
    aiFindings: [],
    aiSuggestion: '可使用',
    reviewStatus: 'approved',
    reviewerName: '张药师',
    reviewedAt: '2026-05-17T14:10:00Z',
  },
];
