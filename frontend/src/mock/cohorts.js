export const cohorts = [
    {
        id: 9001, name: '心内 ICU 在院患者',
        description: '心血管内科 ICU 当前所有在院患者',
        type: 'dynamic', memberCount: 38,
        riskDistribution: { high: 3, medium: 8, low: 5, normal: 22 },
        rule: {
            combine: 'AND',
            conditions: [
                { id: 'c1', field: 'dept', op: 'eq', value: '心血管内科' },
                { id: 'c2', field: 'ward', op: 'eq', value: 'RICU' },
                { id: 'c3', field: 'tag', op: 'eq', value: '在院' },
            ],
        },
        refreshInterval: '1h',
        lastRefreshedAt: '2026-05-18T08:00:00Z',
        ownerName: '张药师', visibility: 'department',
        subscriberCount: 12, isSubscribed: true,
        subscriberNames: ['张药师', '王药师', '李主任', '陈药师', '林药师', '钱药师', '孙药师', '周药师', '吴药师', '郑药师', '冯药师', '蒋药师'],
        createdAt: '2026-03-12T10:00:00Z',
        agentRunCount: 8421, alertCount: 137,
    },
    {
        id: 9002, name: 'eGFR<60 + 抗菌药物使用',
        description: '肾功能受损（eGFR<60 mL/min）且当前在用抗菌药物的患者，重点监护剂量调整与肾毒性',
        type: 'dynamic', memberCount: 12,
        riskDistribution: { high: 3, medium: 5, low: 2, normal: 2 },
        rule: {
            combine: 'AND',
            conditions: [
                { id: 'c1', field: 'lab', fieldDetail: 'eGFR', op: 'lt', value: 60, unit: 'mL/min' },
                { id: 'c2', field: 'medication', op: 'contains', value: '抗菌药' },
                { id: 'c3', field: 'tag', op: 'eq', value: '在院' },
            ],
        },
        refreshInterval: '4h',
        lastRefreshedAt: '2026-05-18T07:00:00Z',
        ownerName: '张药师', visibility: 'department',
        subscriberCount: 8, isSubscribed: true,
        subscriberNames: ['张药师', '王药师', '李主任', '陈药师', '林药师', '钱药师', '孙药师', '周药师'],
        createdAt: '2026-04-02T14:00:00Z',
        agentRunCount: 1284, alertCount: 56,
    },
    {
        id: 9003, name: '新入院 24h 内首次用药',
        description: '入院 24 小时内有首次医嘱的患者，用药重整 + 过敏核查',
        type: 'dynamic', memberCount: 7,
        riskDistribution: { high: 1, medium: 2, low: 1, normal: 3 },
        rule: {
            combine: 'AND',
            conditions: [
                { id: 'c1', field: 'admittedWithin', op: 'lte', value: 24, unit: '小时' },
                { id: 'c2', field: 'medication', op: 'exists', value: '首次医嘱' },
            ],
        },
        refreshInterval: '1h',
        lastRefreshedAt: '2026-05-18T08:00:00Z',
        ownerName: '李主任', visibility: 'public',
        subscriberCount: 24, isSubscribed: false,
        subscriberNames: ['李主任', '张药师', '王药师'],
        createdAt: '2026-02-18T09:00:00Z',
        agentRunCount: 3247, alertCount: 89,
    },
    {
        id: 9004, name: '抗凝药物使用监护',
        description: '在用华法林 / 利伐沙班 / 达比加群的患者，监测出血风险 + INR',
        type: 'dynamic', memberCount: 21,
        riskDistribution: { high: 1, medium: 6, low: 4, normal: 10 },
        rule: {
            combine: 'OR',
            conditions: [
                { id: 'c1', field: 'medication', op: 'contains', value: '华法林' },
                { id: 'c2', field: 'medication', op: 'contains', value: '利伐沙班' },
                { id: 'c3', field: 'medication', op: 'contains', value: '达比加群' },
            ],
        },
        refreshInterval: '4h',
        lastRefreshedAt: '2026-05-18T06:00:00Z',
        ownerName: '王药师', visibility: 'department',
        subscriberCount: 5, isSubscribed: false,
        subscriberNames: ['王药师', '李主任', '张药师', '陈药师', '林药师'],
        createdAt: '2026-04-15T11:30:00Z',
        agentRunCount: 2156, alertCount: 42,
    },
    {
        id: 9005, name: '5月入院糖尿病专项',
        description: '本月入院的糖尿病患者快照（静态群组，不再自动刷新）',
        type: 'static', memberCount: 124,
        riskDistribution: { high: 8, medium: 22, low: 35, normal: 59 },
        rule: {
            combine: 'AND',
            conditions: [
                { id: 'c1', field: 'diagnosis', op: 'contains', value: '糖尿病' },
                { id: 'c2', field: 'admittedWithin', op: 'between', value: 1, value2: 720, unit: '小时' },
            ],
        },
        refreshInterval: 'manual',
        lastRefreshedAt: '2026-05-01T00:00:00Z',
        ownerName: '张药师', visibility: 'private',
        subscriberCount: 0, isSubscribed: false,
        subscriberNames: [],
        createdAt: '2026-05-01T00:00:00Z',
        agentRunCount: 248, alertCount: 19,
    },
];
// 群组规则字段定义（给可视化构造器用）
export const cohortFieldMeta = [
    { value: 'dept', label: '科室', ops: ['eq', 'in', 'neq'], valueType: 'enum',
        options: ['心血管内科', '呼吸与危重症医学科', '消化内科', '神经内科', '肾内科', '内分泌科'] },
    { value: 'ward', label: '病区', ops: ['eq', 'in', 'neq'], valueType: 'enum',
        options: ['RICU', '心内 ICU', '心内普通病区', '消化普通病区'] },
    { value: 'diagnosis', label: '诊断', ops: ['contains', 'eq', 'in'], valueType: 'text', placeholder: '如：NSTEMI、糖尿病、肾移植术后' },
    { value: 'medication', label: '在用医嘱', ops: ['contains', 'eq', 'exists'], valueType: 'text', placeholder: '如：华法林、抗菌药' },
    { value: 'lab', label: '化验值', ops: ['lt', 'lte', 'gt', 'gte', 'between'], valueType: 'lab' },
    { value: 'age', label: '年龄', ops: ['gte', 'lte', 'between'], valueType: 'number', unit: '岁' },
    { value: 'gender', label: '性别', ops: ['eq'], valueType: 'enum', options: ['男', '女'] },
    { value: 'stayDays', label: '住院天数', ops: ['gte', 'lte', 'between'], valueType: 'number', unit: '天' },
    { value: 'riskLevel', label: '风险等级', ops: ['eq', 'in'], valueType: 'enum', options: ['高危', '中危', '关注', '正常'] },
    { value: 'allergy', label: '过敏', ops: ['contains', 'exists'], valueType: 'text', placeholder: '如：青霉素、磺胺' },
    { value: 'tag', label: '标签', ops: ['eq', 'contains'], valueType: 'text', placeholder: '如：在院、新入院' },
    { value: 'attendingPhysician', label: '主治医师', ops: ['eq'], valueType: 'text', placeholder: '主治医师姓名' },
    { value: 'admittedWithin', label: '入院 N 小时内', ops: ['lte', 'between'], valueType: 'number', unit: '小时' },
];
export const cohortLabFields = ['eGFR', 'CR (肌酐)', 'ALT', 'AST', 'K+', 'Na+', 'WBC', 'PLT', 'BNP', 'cTnI', 'INR', 'D-二聚体', '白蛋白'];
// 模板：常用群组规则一键创建
export const cohortTemplates = [
    {
        id: 'tpl1', name: 'eGFR<60 + 抗菌药',
        description: '肾功能损伤 + 在用抗菌药，必查剂量',
        rule: { combine: 'AND', conditions: [
                { id: 't1', field: 'lab', fieldDetail: 'eGFR', op: 'lt', value: 60, unit: 'mL/min' },
                { id: 't2', field: 'medication', op: 'contains', value: '抗菌药' },
            ] },
    },
    {
        id: 'tpl2', name: '心衰高危群组',
        description: 'BNP 升高 + NSTEMI/急性心衰',
        rule: { combine: 'AND', conditions: [
                { id: 't1', field: 'lab', fieldDetail: 'BNP', op: 'gt', value: 400, unit: 'pg/mL' },
                { id: 't2', field: 'diagnosis', op: 'contains', value: '心衰' },
            ] },
    },
    {
        id: 'tpl3', name: '抗凝药警示',
        description: '在用华法林 / NOAC',
        rule: { combine: 'OR', conditions: [
                { id: 't1', field: 'medication', op: 'contains', value: '华法林' },
                { id: 't2', field: 'medication', op: 'contains', value: '利伐沙班' },
                { id: 't3', field: 'medication', op: 'contains', value: '达比加群' },
            ] },
    },
    {
        id: 'tpl4', name: '新入院 24h 用药重整',
        description: '入院 24 小时内有首次医嘱',
        rule: { combine: 'AND', conditions: [
                { id: 't1', field: 'admittedWithin', op: 'lte', value: 24, unit: '小时' },
            ] },
    },
    {
        id: 'tpl5', name: '高龄多药联用',
        description: '年龄 ≥ 65 + 在用 ≥5 种',
        rule: { combine: 'AND', conditions: [
                { id: 't1', field: 'age', op: 'gte', value: 65, unit: '岁' },
                { id: 't2', field: 'medication', op: 'exists', value: '≥5 种' },
            ] },
    },
    {
        id: 'tpl6', name: '肝功能损伤监测',
        description: 'ALT 或 AST 升高 > 3 倍',
        rule: { combine: 'OR', conditions: [
                { id: 't1', field: 'lab', fieldDetail: 'ALT', op: 'gt', value: 120, unit: 'U/L' },
                { id: 't2', field: 'lab', fieldDetail: 'AST', op: 'gt', value: 120, unit: 'U/L' },
            ] },
    },
    {
        id: 'tpl7', name: '出院前 48 小时',
        description: '即将出院的患者，准备出院教育',
        rule: { combine: 'AND', conditions: [
                { id: 't1', field: 'tag', op: 'eq', value: '待出院' },
            ] },
    },
    {
        id: 'tpl8', name: '过敏患者用药警示',
        description: '有过敏史的在院患者',
        rule: { combine: 'AND', conditions: [
                { id: 't1', field: 'allergy', op: 'exists', value: '任意' },
                { id: 't2', field: 'tag', op: 'eq', value: '在院' },
            ] },
    },
];
// 群组的智能体执行历史 mock
export const cohortAgentRuns = {
    9002: [
        { id: 1, date: '2026-05-19T08:00:00Z', agentName: '医嘱审核 & 实时干预', agentCategory: '临床药学核心',
            membersTotal: 12, success: 10, attention: 2, triggeredBy: '张药师 · 手动' },
        { id: 2, date: '2026-05-18T14:00:00Z', agentName: 'TDM 解读 & 个体化推荐', agentCategory: '个体化',
            membersTotal: 12, success: 11, attention: 1, triggeredBy: '群组定时' },
        { id: 3, date: '2026-05-18T08:00:00Z', agentName: '药学监护', agentCategory: '临床药学核心',
            membersTotal: 11, success: 9, attention: 2, triggeredBy: '群组定时' },
        { id: 4, date: '2026-05-17T14:00:00Z', agentName: 'ADR 监测上报与评价', agentCategory: '用药安全ADR',
            membersTotal: 10, success: 9, attention: 1, triggeredBy: '王药师 · 手动' },
    ],
    9001: [
        { id: 1, date: '2026-05-19T09:00:00Z', agentName: '药学查房', agentCategory: '临床药学核心',
            membersTotal: 38, success: 35, attention: 3, triggeredBy: '群组定时' },
        { id: 2, date: '2026-05-18T15:00:00Z', agentName: '药学监护', agentCategory: '临床药学核心',
            membersTotal: 38, success: 32, attention: 6, triggeredBy: '群组定时' },
    ],
};
