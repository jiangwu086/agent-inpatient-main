// 患者 1001 (王某某) 的智能体执行记录
export const patientAgentRuns = [
    // === 入院期间 ===
    {
        id: 20001, patientId: 1001, agentId: 8, agentName: '用药重整',
        agentCategory: '临床药学核心', stage: 'admission',
        riskLevel: 'medium', status: 'success',
        recordedAt: '2026-05-15T10:35:00Z',
        reviewedAt: '2026-05-15T11:00:00Z', reviewerName: '张药师',
        title: '入院用药重整完成',
        summary: '识别既往用药 8 种，本次入院新增 2 种。发现 1 处可疑重复（β受体阻滞剂）已与医师沟通调整。',
    },
    {
        id: 20002, patientId: 1001, agentId: 22, agentName: 'ADR 监测上报与评价',
        agentCategory: '用药安全ADR', stage: 'admission',
        riskLevel: 'low', status: 'success',
        recordedAt: '2026-05-15T10:40:00Z',
        title: '入院 ADR 风险评估',
        summary: '基于患者既往青霉素+磺胺过敏史，本次需要规避 β-内酰胺类抗生素。已在患者档案标注高过敏风险。',
    },
    // === 治疗期间 ===
    {
        id: 20003, patientId: 1001, agentId: 5, agentName: '医嘱审核 & 实时干预',
        agentCategory: '临床药学核心', stage: 'inpatient',
        riskLevel: 'high', status: 'attention',
        recordedAt: '2026-05-18T09:32:00Z',
        title: '万古霉素 1g q12h iv - 剂量需调整',
        summary: '患者 eGFR 28 ml/min (CKD4)，万古霉素 1g q12h iv 剂量偏高，建议 1g q24h iv，第 3 剂前测谷浓度（目标 15-20 μg/mL）。',
    },
    {
        id: 20004, patientId: 1001, agentId: 5, agentName: '医嘱审核 & 实时干预',
        agentCategory: '临床药学核心', stage: 'inpatient',
        riskLevel: 'medium', status: 'pending',
        recordedAt: '2026-05-17T14:05:00Z',
        title: '阿托伐他汀 20mg qn - 相互作用警告',
        summary: '与本周新加的红霉素 0.5g qid 存在 CYP3A4 抑制相互作用，可能增加他汀类血药浓度致横纹肌溶解风险。建议替代或减量。',
    },
    {
        id: 20005, patientId: 1001, agentId: 2, agentName: '药学监护',
        agentCategory: '临床药学核心', stage: 'inpatient',
        riskLevel: 'high', status: 'attention',
        recordedAt: '2026-05-18T08:00:00Z',
        title: '肾功能恶化趋势预警',
        summary: 'eGFR 从入院 45 降至当前 28 ml/min，呈进行性下降。建议复评所有经肾排泄药物，特别关注万古霉素 / 美托洛尔代谢途径。',
    },
    {
        id: 20006, patientId: 1001, agentId: 1, agentName: '药学查房',
        agentCategory: '临床药学核心', stage: 'inpatient',
        riskLevel: 'low', status: 'success',
        recordedAt: '2026-05-18T07:00:00Z',
        reviewedAt: '2026-05-18T07:30:00Z', reviewerName: '王主任药师',
        title: '5月18日 晨间查房 - 王某某',
        summary: '过去 24h 用药情况：5 种在用药均已审核。K+ 升至 5.1 mmol/L 已关注。建议本日复查 BMP + 谷浓度。',
    },
    {
        id: 20007, patientId: 1001, agentId: 6, agentName: '个体化给药方案制定',
        agentCategory: '临床药学核心', stage: 'inpatient',
        riskLevel: 'medium', status: 'success',
        recordedAt: '2026-05-18T09:50:00Z',
        title: '万古霉素 TDM 推荐方案',
        summary: '基于患者 75kg / eGFR 28 / 当前感染（疑似 MRSA），推荐：负荷剂量 25mg/kg，维持 15mg/kg q24h iv。目标谷浓度 15-20 μg/mL。',
    },
    // === 转科评估（如有） ===
    // 王某某未转科，此处为空示例
    // === 出院期间（如出院时）===
    // 王某某仍在院，此处为空
    // === 院外随访 ===
    // 出院后会有
    // 患者 1002 (李某某) - 房颤+高血压
    {
        id: 20101, patientId: 1002, agentId: 5, agentName: '医嘱审核 & 实时干预',
        agentCategory: '临床药学核心', stage: 'inpatient',
        riskLevel: 'high', status: 'pending',
        recordedAt: '2026-05-18T09:08:00Z',
        title: '阿司匹林 + 华法林相互作用',
        summary: '患者当前在用华法林 (INR 2.5)，新增阿司匹林会显著增加出血风险。建议与医师沟通必要性。',
    },
    // 患者 1003 (赵某某) - 急性心衰
    {
        id: 20201, patientId: 1003, agentId: 5, agentName: '医嘱审核 & 实时干预',
        agentCategory: '临床药学核心', stage: 'inpatient',
        riskLevel: 'high', status: 'pending',
        recordedAt: '2026-05-18T08:42:00Z',
        title: '头孢曲松 - 过敏交叉风险',
        summary: '患者青霉素过敏史，头孢类与青霉素存在 1-3% 交叉过敏可能。建议替换为氨曲南或万古霉素。',
    },
];
export function runsByPatient(patientId) {
    return patientAgentRuns.filter((r) => r.patientId === patientId);
}
export function runsByPatientStage(patientId, stage) {
    return patientAgentRuns.filter((r) => r.patientId === patientId && r.stage === stage);
}
