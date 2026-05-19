import type { PromptTemplateItem } from '@/types';

export const promptTemplates: PromptTemplateItem[] = [
  {
    id: 1,
    code: 'antimicrobial_review',
    name: '抗菌药物审查',
    category: '审方',
    description: '审查抗菌药物医嘱合理性，包括剂量、给药途径、疗程、配伍禁忌等',
    currentVersion: 4.1,
    ownerName: '张药师',
    lastModifiedAt: '2026-05-15T14:30:00Z',
    usedByAgents: [
      { id: 5, name: '医嘱审核 & 实时干预' },
      { id: 7, name: '抗菌药物专项点评' },
    ],
    testCases: [
      { id: 'tc1', name: '万古霉素 + CKD3b', input: { drug: '万古霉素', dose: '1g q12h', egfr: '28' }, expectedKeywords: ['剂量过高', 'q24h', 'TDM'] },
      { id: 'tc2', name: '阿莫西林 + 过敏', input: { drug: '阿莫西林', allergy: '青霉素' }, expectedKeywords: ['禁用', '替代'] },
    ],
    versions: [
      {
        version: 4.1, status: 'active', canaryPct: 100,
        createdAt: '2026-05-15T14:30:00Z', createdBy: '张药师',
        changelog: '加入 Sanford 2024 指南最新剂量推荐；增强 TDM 触发条件判断',
        variables: ['drug', 'dose', 'route', 'patient', 'egfr', 'weight', 'allergy', 'currentMeds'],
        systemPrompt: '你是临床药学审方专家，严格按照《抗菌药物临床应用指导原则》及 Sanford 2024 指南审查医嘱。\n输出 JSON：{ result: pass|revise|reject, riskLevel: high|medium|low, reasons: [], suggestions: [] }',
        content: `请审查以下抗菌药物医嘱:

患者: {{patient.name}} {{patient.gender}} {{patient.age}}岁
体重: {{patient.weight}}kg
eGFR: {{patient.egfr}} mL/min
过敏史: {{patient.allergy}}
当前用药: {{patient.currentMeds}}

待审医嘱:
- 药品: {{drug}}
- 剂量: {{dose}}
- 给药途径: {{route}}

审查要点:
1. 适应证是否合理（结合患者诊断）
2. 剂量是否需要按肾功能/肝功能调整
3. 是否与现有用药存在相互作用
4. 是否有过敏禁忌
5. 是否需要 TDM 监测

请输出结构化审查意见。`,
      },
      {
        version: 4.0, status: 'archived', createdAt: '2026-04-10T10:00:00Z', createdBy: '张药师',
        changelog: '重构 prompt 结构，从纯文本输出改为 JSON Schema',
        variables: ['drug', 'dose', 'route', 'patient'],
        content: '审查抗菌药物医嘱合理性...',
      },
      {
        version: 3.5, status: 'archived', createdAt: '2026-03-22T15:00:00Z', createdBy: '王主任',
        changelog: '加入 DDI 检查',
        variables: ['drug', 'dose'],
        content: '审查抗菌药物...',
      },
      {
        version: 3.0, status: 'archived', createdAt: '2026-02-08T09:00:00Z', createdBy: '王主任',
        changelog: '初始版本',
        variables: ['drug'],
        content: '审查抗菌药物...',
      },
    ],
  },
  {
    id: 2,
    code: 'pharmacy_round',
    name: '药学查房',
    category: '查房',
    description: '汇总患者过去 24 小时所有医疗数据，生成查房要点',
    currentVersion: 3.2,
    ownerName: '王主任',
    lastModifiedAt: '2026-05-12T11:00:00Z',
    usedByAgents: [{ id: 1, name: '药学查房' }],
    testCases: [
      { id: 'tc1', name: 'ICU 患者 D3', input: { patient: '王某某', day: '3' }, expectedKeywords: ['评估', '关注点', '建议'] },
    ],
    versions: [
      {
        version: 3.2, status: 'active', canaryPct: 100,
        createdAt: '2026-05-12T11:00:00Z', createdBy: '王主任',
        changelog: '增加关键化验值异常的自动提醒',
        variables: ['patient', 'dayN', 'meds', 'vitals', 'labs', 'notes'],
        systemPrompt: '你是临床药师查房助手，汇总分析患者过去 24h 数据，给出查房要点。',
        content: `患者 {{patient.name}} 住院第 {{dayN}} 天。

过去 24h 数据:
- 体征: {{vitals}}
- 实验室: {{labs}}
- 当前医嘱: {{meds}}
- 病程: {{notes}}

请输出查房要点:
1. 病情评估
2. 关注点（异常指标、用药风险）
3. 用药建议
4. 后续监测计划`,
      },
      {
        version: 3.1, status: 'archived', createdAt: '2026-04-18T13:00:00Z', createdBy: '王主任',
        changelog: '调整输出结构', variables: [], content: '...',
      },
      {
        version: 3.0, status: 'archived', createdAt: '2026-03-30T10:00:00Z', createdBy: '陈药师',
        changelog: '初版', variables: [], content: '...',
      },
    ],
  },
  {
    id: 3,
    code: 'discharge_education',
    name: '出院教育生成',
    category: '教育',
    description: '基于带药清单 + 患者教育水平生成个性化出院用药教育材料',
    currentVersion: 2.0,
    ownerName: '李药师',
    lastModifiedAt: '2026-05-10T16:00:00Z',
    usedByAgents: [{ id: 25, name: '出院教育生成' }],
    testCases: [
      { id: 'tc1', name: '冠心病 PCI 术后', input: { meds: '阿司匹林 + 氯吡格雷 + 阿托伐他汀', level: '中等' } },
    ],
    versions: [
      {
        version: 2.0, status: 'active', canaryPct: 100,
        createdAt: '2026-05-10T16:00:00Z', createdBy: '李药师',
        changelog: '加入语言级别自适应（基础/中等/高级）',
        variables: ['meds', 'patient', 'languageLevel', 'diagnosis'],
        content: '基于患者带药生成个性化出院教育材料...',
      },
      {
        version: 1.0, status: 'archived', createdAt: '2026-03-15T14:00:00Z', createdBy: '李药师',
        changelog: '初版', variables: [], content: '...',
      },
    ],
  },
  {
    id: 4,
    code: 'adr_evaluation',
    name: 'ADR 关联性评价',
    category: '安全',
    description: 'Naranjo 量表 + Karch & Lasagna 标准评估药物与不良反应关联性',
    currentVersion: 1.7,
    ownerName: '王主任',
    lastModifiedAt: '2026-05-08T15:00:00Z',
    usedByAgents: [{ id: 22, name: 'ADR 监测上报与评价' }],
    testCases: [],
    versions: [
      {
        version: 1.7, status: 'active', canaryPct: 100,
        createdAt: '2026-05-08T15:00:00Z', createdBy: '王主任',
        changelog: '加入 Naranjo 量表自动评分',
        variables: ['drug', 'adr', 'patient', 'timeline'],
        content: 'ADR 关联性评价 prompt...',
      },
      {
        version: 1.6, status: 'archived', createdAt: '2026-04-02T10:00:00Z', createdBy: '王主任',
        changelog: '...', variables: [], content: '...',
      },
    ],
  },
  {
    id: 5,
    code: 'tdm_recommendation',
    name: 'TDM 浓度推荐',
    category: '监护',
    description: '基于 PK/PD 模型推荐 TDM 谷浓度目标范围 + 给药方案',
    currentVersion: 1.2,
    ownerName: '张药师',
    lastModifiedAt: '2026-05-05T11:00:00Z',
    usedByAgents: [{ id: 11, name: 'TDM 解读 & 个体化推荐' }],
    testCases: [],
    versions: [
      {
        version: 1.2, status: 'active', canaryPct: 100,
        createdAt: '2026-05-05T11:00:00Z', createdBy: '张药师',
        changelog: '加入万古霉素 AUC/MIC 计算',
        variables: ['drug', 'concentration', 'patient', 'mic'],
        content: 'TDM 推荐 prompt...',
      },
    ],
  },
  {
    id: 6,
    code: 'mtm_plan',
    name: 'MTM 用药管理',
    category: '查房',
    description: '门诊 / 出院后患者药物治疗管理计划生成',
    currentVersion: 1.3,
    ownerName: '张药师',
    lastModifiedAt: '2026-05-02T09:00:00Z',
    usedByAgents: [{ id: 24, name: '门诊咨询' }, { id: 26, name: '慢病管理' }],
    testCases: [],
    versions: [
      {
        version: 1.3, status: 'canary', canaryPct: 30,
        createdAt: '2026-05-02T09:00:00Z', createdBy: '张药师',
        changelog: '灰度测试：加入药物经济学考量',
        variables: ['patient', 'chronicConditions', 'meds'],
        content: 'MTM 计划生成 prompt...',
      },
      {
        version: 1.2, status: 'active', canaryPct: 70,
        createdAt: '2026-04-08T10:00:00Z', createdBy: '张药师',
        changelog: '稳定版本', variables: [], content: '...',
      },
    ],
  },
];
