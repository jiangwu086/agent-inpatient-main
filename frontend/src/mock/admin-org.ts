// 管理后台 / 组织 RBAC mock —— 南充市中心医院药学场景
import type {
  UserItem, RoleItem, Permission, DepartmentItem,
  UserActivity, UserSession, UserLoginRecord, DeptBusinessStat,
  UserStatus,
} from '@/types';

/* ─── 权限定义（~40 个，5 大类） ───────────────── */
export const permissions: Permission[] = [
  // 数据 data
  { code: 'patient:view',          name: '查看患者', category: 'data',   group: '患者数据' },
  { code: 'patient:export',        name: '导出患者数据', category: 'data', group: '患者数据', risk: 'high' },
  { code: 'patient:edit_tag',      name: '编辑患者标签', category: 'data', group: '患者数据' },
  { code: 'prescription:view',     name: '查看处方', category: 'data',   group: '处方与医嘱' },
  { code: 'prescription:review',   name: '审方决策', category: 'data',   group: '处方与医嘱' },
  { code: 'prescription:override', name: '处方强签', category: 'data',   group: '处方与医嘱', risk: 'high' },
  { code: 'monitoring:handle',     name: '处理监护任务', category: 'data', group: '监护与会诊' },
  { code: 'monitoring:reassign',   name: '改派监护任务', category: 'data', group: '监护与会诊' },
  { code: 'consultation:handle',   name: '处理会诊', category: 'data',   group: '监护与会诊' },
  { code: 'report:view',           name: '查看报告', category: 'data',   group: '报告' },
  { code: 'report:publish',        name: '发布报告', category: 'data',   group: '报告', risk: 'medium' },
  { code: 'report:archive',        name: '归档报告', category: 'data',   group: '报告' },

  // 智能体 agent
  { code: 'agent:view',            name: '查看智能体', category: 'agent', group: '智能体' },
  { code: 'agent:edit',            name: '编辑智能体', category: 'agent', group: '智能体' },
  { code: 'agent:publish',         name: '发布智能体版本', category: 'agent', group: '智能体', risk: 'medium' },
  { code: 'agent_group:edit',      name: '编辑智能体组', category: 'agent', group: '智能体' },
  { code: 'agent_run:trigger',     name: '触发智能体执行', category: 'agent', group: '智能体' },
  { code: 'skill:view',            name: '查看 Skill', category: 'agent', group: 'Skill 与提示词' },
  { code: 'skill:edit',            name: '编辑 Skill', category: 'agent', group: 'Skill 与提示词' },
  { code: 'prompt:edit',           name: '编辑 Prompt 模板', category: 'agent', group: 'Skill 与提示词' },
  { code: 'knowledge:edit',        name: '编辑知识库', category: 'agent', group: 'Skill 与提示词' },

  // 配置 config
  { code: 'connector:view',        name: '查看 Connector', category: 'config', group: '数据接入' },
  { code: 'connector:manage',      name: '管理 Connector', category: 'config', group: '数据接入', risk: 'medium' },
  { code: 'mapping:view',          name: '查看 Mapping', category: 'config', group: '数据接入' },
  { code: 'mapping:edit',          name: '编辑 Mapping', category: 'config', group: '数据接入' },
  { code: 'dictionary:edit',       name: '编辑字典', category: 'config', group: '数据接入' },
  { code: 'cohort:view',           name: '查看群组', category: 'config', group: '群组' },
  { code: 'cohort:manage',         name: '管理群组', category: 'config', group: '群组' },

  // 管理 admin
  { code: 'iam:user_manage',       name: '用户管理', category: 'admin',  group: '组织', risk: 'high' },
  { code: 'iam:role_manage',       name: '角色与权限管理', category: 'admin', group: '组织', risk: 'high' },
  { code: 'iam:dept_manage',       name: '科室管理', category: 'admin',  group: '组织', risk: 'medium' },
  { code: 'iam:reset_password',    name: '重置密码', category: 'admin',  group: '组织', risk: 'high' },
  { code: 'system:settings',       name: '系统设置', category: 'admin',  group: '系统', risk: 'high' },
  { code: 'system:monitoring',     name: '系统监控', category: 'admin',  group: '系统' },
  { code: 'system:backup',         name: '备份与恢复', category: 'admin', group: '系统', risk: 'high' },

  // 审计 audit
  { code: 'audit:view_self',       name: '查看本人操作日志', category: 'audit', group: '审计' },
  { code: 'audit:view_dept',       name: '查看本科室审计', category: 'audit', group: '审计' },
  { code: 'audit:view_all',        name: '查看全院审计', category: 'audit', group: '审计', risk: 'high' },
  { code: 'audit:export',          name: '导出审计日志', category: 'audit', group: '审计', risk: 'high' },
];

/* ─── 角色（6 + 1 = 7 个） ──────────────────────── */
export const roles: RoleItem[] = [
  {
    id: 'super_admin', code: 'super_admin', name: '系统管理员',
    description: '拥有系统全部权限，仅限实施 / 运维使用',
    isSystem: true, status: 'active',
    permissions: permissions.map((p) => p.code),
    userCount: 2,
    createdBy: '系统初始化', createdAt: '2025-03-01T00:00:00Z',
    lastModifiedAt: '2025-03-01T00:00:00Z',
    changeLog: [
      { ts: '2025-03-01T00:00:00Z', by: '系统初始化', action: '创建', detail: '系统首次部署时创建' },
    ],
  },
  {
    id: 'implementor', code: 'implementor', name: '实施工程师',
    description: '负责数据接入、Mapping、字典、系统监控（不涉及临床决策）',
    isSystem: true, status: 'active',
    permissions: [
      'patient:view',
      'connector:view', 'connector:manage', 'mapping:view', 'mapping:edit', 'dictionary:edit',
      'system:monitoring', 'system:backup',
      'audit:view_all', 'audit:export',
      'agent:view', 'skill:view',
    ],
    userCount: 2,
    createdBy: '系统初始化', createdAt: '2025-03-01T00:00:00Z',
    lastModifiedAt: '2026-02-14T10:30:00Z',
    changeLog: [
      { ts: '2025-03-01T00:00:00Z', by: '系统初始化', action: '创建', detail: '内置实施工程师角色' },
      { ts: '2026-02-14T10:30:00Z', by: '李实施', action: '权限变更', detail: '新增 audit:export' },
    ],
  },
  {
    id: 'pharmacy_director', code: 'pharmacy_director', name: '药剂科主任',
    description: '药学部全院管理，含报告审核与发布、智能体编排',
    isSystem: true, status: 'active',
    permissions: [
      'patient:view', 'patient:export', 'patient:edit_tag',
      'prescription:view', 'prescription:review', 'prescription:override',
      'monitoring:handle', 'monitoring:reassign', 'consultation:handle',
      'report:view', 'report:publish', 'report:archive',
      'agent:view', 'agent:edit', 'agent:publish', 'agent_group:edit', 'agent_run:trigger',
      'skill:view', 'skill:edit', 'prompt:edit', 'knowledge:edit',
      'cohort:view', 'cohort:manage',
      'iam:dept_manage',
      'audit:view_all', 'audit:view_dept', 'audit:view_self',
    ],
    userCount: 1,
    createdBy: '系统初始化', createdAt: '2025-03-01T00:00:00Z',
    lastModifiedAt: '2026-04-22T16:00:00Z',
    changeLog: [
      { ts: '2025-03-01T00:00:00Z', by: '系统初始化', action: '创建', detail: '内置主任角色' },
      { ts: '2026-04-22T16:00:00Z', by: '王志远', action: '权限变更', detail: '新增 patient:export' },
    ],
  },
  {
    id: 'clinical_pharmacist', code: 'clinical_pharmacist', name: '临床药师',
    description: '分管病区的临床药师，可处理审方/监护/会诊/出院教育',
    isSystem: true, status: 'active',
    permissions: [
      'patient:view',
      'prescription:view', 'prescription:review',
      'monitoring:handle', 'consultation:handle',
      'report:view', 'report:publish',
      'agent:view', 'agent_run:trigger',
      'skill:view', 'prompt:edit',
      'cohort:view', 'cohort:manage',
      'audit:view_self',
    ],
    userCount: 8,
    createdBy: '系统初始化', createdAt: '2025-03-01T00:00:00Z',
    lastModifiedAt: '2026-01-10T09:00:00Z',
    changeLog: [
      { ts: '2025-03-01T00:00:00Z', by: '系统初始化', action: '创建', detail: '内置临床药师角色' },
      { ts: '2026-01-10T09:00:00Z', by: '王志远', action: '权限变更', detail: '新增 prompt:edit，授权微调提示词' },
    ],
  },
  {
    id: 'pharmacist', code: 'pharmacist', name: '普通药师',
    description: '基础药师权限，仅审方 + 查看患者',
    isSystem: true, status: 'active',
    permissions: [
      'patient:view',
      'prescription:view', 'prescription:review',
      'report:view',
      'agent:view',
      'cohort:view',
      'audit:view_self',
    ],
    userCount: 5,
    createdBy: '系统初始化', createdAt: '2025-03-01T00:00:00Z',
    lastModifiedAt: '2025-03-01T00:00:00Z',
    changeLog: [
      { ts: '2025-03-01T00:00:00Z', by: '系统初始化', action: '创建', detail: '内置药师角色' },
    ],
  },
  {
    id: 'auditor', code: 'auditor', name: '只读审计员',
    description: '院感 / 纪检 / 等保审计专用，只读全院数据',
    isSystem: true, status: 'active',
    permissions: [
      'patient:view',
      'prescription:view',
      'report:view',
      'agent:view', 'skill:view',
      'audit:view_all', 'audit:view_dept', 'audit:view_self', 'audit:export',
    ],
    userCount: 1,
    createdBy: '系统初始化', createdAt: '2025-03-01T00:00:00Z',
    lastModifiedAt: '2025-03-01T00:00:00Z',
    changeLog: [
      { ts: '2025-03-01T00:00:00Z', by: '系统初始化', action: '创建', detail: '院感 / 纪检审计角色' },
    ],
  },
  {
    id: 'data_analyst', code: 'data_analyst', name: '数据分析师',
    description: '自定义角色：群组分析 + 报告查阅 + 审计导出',
    isSystem: false, status: 'active',
    permissions: [
      'patient:view',
      'cohort:view', 'cohort:manage',
      'report:view',
      'audit:view_dept', 'audit:export',
    ],
    userCount: 1,
    createdBy: '王志远', createdAt: '2026-03-15T14:00:00Z',
    lastModifiedAt: '2026-05-08T11:20:00Z',
    changeLog: [
      { ts: '2026-03-15T14:00:00Z', by: '王志远', action: '创建', detail: '为数据团队新建分析角色' },
      { ts: '2026-04-02T09:00:00Z', by: '王志远', action: '权限变更', detail: '新增 audit:export' },
      { ts: '2026-05-08T11:20:00Z', by: '王志远', action: '权限变更', detail: '新增 cohort:manage' },
    ],
  },
];

/* ─── 科室树（约 25 节点） ────────────────────── */
function genStats(seed: number, base: { p: number; o: number; r: number; c: number }): DeptBusinessStat[] {
  const out: DeptBusinessStat[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date('2026-05-19T00:00:00Z');
    d.setDate(d.getDate() - i);
    const wobble = ((seed * (i + 1)) % 7) / 10 + 0.7;
    out.push({
      date: d.toISOString().slice(0, 10),
      prescriptions: Math.round(base.p * wobble),
      orders: Math.round(base.o * wobble),
      rounds: Math.round(base.r * wobble),
      consults: Math.round(base.c * wobble),
    });
  }
  return out;
}

export const departments: DepartmentItem[] = [
  // L1
  {
    id: 1, code: 'PUMCH', name: '南充市中心医院',
    parentId: null, path: '/1/', kind: 'hospital', level: 1,
    hisCode: 'PUMCH-001', managerName: '院办',
    bedCount: 1800, staffCount: 4200, status: 'active',
    createdAt: '2025-03-01T00:00:00Z',
  },
  // L2 - 大科系
  {
    id: 10, code: 'PHARM_DEPT', name: '药剂科',
    parentId: 1, path: '/1/10/', kind: 'admin', level: 2,
    hisCode: 'PUMCH-PHARM', managerName: '王志远（主任药师）',
    phone: '010-65295010', location: '门诊楼 1F',
    staffCount: 36, pharmacistCount: 32, status: 'active',
    agentIds: [101, 102, 103], agentNames: ['抗菌药物审方', '高警示药物预警', '出院用药教育'],
    weeklyStats: genStats(10, { p: 1280, o: 0, r: 0, c: 12 }),
    createdAt: '2025-03-01T00:00:00Z', lastModifiedAt: '2026-04-12T10:00:00Z',
  },
  {
    id: 20, code: 'INTERNAL', name: '内科',
    parentId: 1, path: '/1/20/', kind: 'clinical', level: 2,
    hisCode: 'PUMCH-INT', managerName: '陈泽明（主任医师）',
    bedCount: 520, staffCount: 280, physicianCount: 180, status: 'active',
    weeklyStats: genStats(20, { p: 0, o: 2400, r: 38, c: 18 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 30, code: 'SURGERY', name: '外科',
    parentId: 1, path: '/1/30/', kind: 'clinical', level: 2,
    hisCode: 'PUMCH-SUR', managerName: '赵承启（主任医师）',
    bedCount: 480, staffCount: 220, physicianCount: 160, status: 'active',
    weeklyStats: genStats(30, { p: 0, o: 2100, r: 32, c: 14 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 40, code: 'CRITICAL', name: '重症与急诊',
    parentId: 1, path: '/1/40/', kind: 'clinical', level: 2,
    hisCode: 'PUMCH-CRIT', managerName: '吴一鸣（主任医师）',
    bedCount: 120, staffCount: 95, physicianCount: 60, status: 'active',
    weeklyStats: genStats(40, { p: 0, o: 1800, r: 28, c: 22 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 50, code: 'MEDTECH', name: '医技科室',
    parentId: 1, path: '/1/50/', kind: 'medical_tech', level: 2,
    hisCode: 'PUMCH-MT', managerName: '林博远',
    staffCount: 180, status: 'active',
    createdAt: '2025-03-01T00:00:00Z',
  },

  // L3 - 药剂科下属
  {
    id: 100, code: 'PHARM_CLINICAL', name: '临床药学组',
    parentId: 10, path: '/1/10/100/', kind: 'unit', level: 3,
    hisCode: 'PUMCH-PHARM-CL', managerName: '王志远',
    staffCount: 12, pharmacistCount: 12, status: 'active',
    agentIds: [101, 102], agentNames: ['抗菌药物审方', '高警示药物预警'],
    weeklyStats: genStats(100, { p: 580, o: 0, r: 0, c: 8 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 101, code: 'PHARM_DISP', name: '门诊药房',
    parentId: 10, path: '/1/10/101/', kind: 'unit', level: 3,
    hisCode: 'PUMCH-PHARM-OUT', managerName: '钟雅芝',
    staffCount: 14, pharmacistCount: 14, status: 'active',
    weeklyStats: genStats(101, { p: 700, o: 0, r: 0, c: 2 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 102, code: 'PHARM_INV', name: '药库与采购',
    parentId: 10, path: '/1/10/102/', kind: 'unit', level: 3,
    hisCode: 'PUMCH-PHARM-INV', managerName: '高景明',
    staffCount: 6, status: 'active',
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 103, code: 'PIVAS', name: '静脉用药调配中心',
    parentId: 10, path: '/1/10/103/', kind: 'unit', level: 3,
    hisCode: 'PUMCH-PIVAS', managerName: '陈晓',
    staffCount: 8, pharmacistCount: 6, status: 'active',
    weeklyStats: genStats(103, { p: 320, o: 0, r: 0, c: 1 }),
    createdAt: '2025-03-01T00:00:00Z',
  },

  // L3 - 内科下属
  {
    id: 200, code: 'CARDIO', name: '心血管内科',
    parentId: 20, path: '/1/20/200/', kind: 'clinical', level: 3,
    hisCode: 'PUMCH-CARDIO', managerName: '陈泽明',
    pharmacistInChargeName: '张静怡',
    bedCount: 96, staffCount: 56, physicianCount: 38, pharmacistCount: 2,
    location: '住院楼 6F', phone: '010-65295200', status: 'active',
    agentIds: [101], agentNames: ['抗菌药物审方'],
    weeklyStats: genStats(200, { p: 0, o: 520, r: 8, c: 4 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 201, code: 'NEPHRO', name: '肾内科',
    parentId: 20, path: '/1/20/201/', kind: 'clinical', level: 3,
    hisCode: 'PUMCH-NEPH', managerName: '李娟',
    pharmacistInChargeName: '李婧',
    bedCount: 64, staffCount: 42, physicianCount: 28, pharmacistCount: 1,
    location: '住院楼 7F', status: 'active',
    agentIds: [102], agentNames: ['高警示药物预警'],
    weeklyStats: genStats(201, { p: 0, o: 410, r: 6, c: 3 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 202, code: 'RESP', name: '呼吸内科',
    parentId: 20, path: '/1/20/202/', kind: 'clinical', level: 3,
    hisCode: 'PUMCH-RESP', managerName: '周建新',
    pharmacistInChargeName: '周宁',
    bedCount: 72, staffCount: 48, physicianCount: 32, pharmacistCount: 1,
    location: '住院楼 5F', status: 'active',
    agentIds: [101], agentNames: ['抗菌药物审方'],
    weeklyStats: genStats(202, { p: 0, o: 480, r: 7, c: 3 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 203, code: 'INFEC', name: '感染内科',
    parentId: 20, path: '/1/20/203/', kind: 'clinical', level: 3,
    hisCode: 'PUMCH-INF', managerName: '林一峰',
    pharmacistInChargeName: '陈思琪',
    bedCount: 56, staffCount: 38, physicianCount: 24, pharmacistCount: 2,
    location: '感染楼 3F', status: 'active',
    agentIds: [101], agentNames: ['抗菌药物审方'],
    weeklyStats: genStats(203, { p: 0, o: 360, r: 6, c: 5 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 204, code: 'GI', name: '消化内科',
    parentId: 20, path: '/1/20/204/', kind: 'clinical', level: 3,
    hisCode: 'PUMCH-GI', managerName: '柳明阳',
    bedCount: 78, staffCount: 46, physicianCount: 30, status: 'active',
    weeklyStats: genStats(204, { p: 0, o: 420, r: 6, c: 2 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 205, code: 'HEMA', name: '血液内科',
    parentId: 20, path: '/1/20/205/', kind: 'clinical', level: 3,
    hisCode: 'PUMCH-HEM', managerName: '黄子涵',
    pharmacistInChargeName: '林晓东',
    bedCount: 54, staffCount: 36, physicianCount: 22, pharmacistCount: 1,
    location: '住院楼 8F', status: 'active',
    weeklyStats: genStats(205, { p: 0, o: 310, r: 5, c: 2 }),
    createdAt: '2025-03-01T00:00:00Z',
  },

  // L3 - 外科下属
  {
    id: 300, code: 'GS', name: '普外科',
    parentId: 30, path: '/1/30/300/', kind: 'clinical', level: 3,
    hisCode: 'PUMCH-GS', managerName: '赵承启',
    pharmacistInChargeName: '吴禾',
    bedCount: 88, staffCount: 52, physicianCount: 36, pharmacistCount: 1,
    location: '外科楼 5F', status: 'active',
    weeklyStats: genStats(300, { p: 0, o: 540, r: 7, c: 3 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 301, code: 'NEURO_SURG', name: '神经外科',
    parentId: 30, path: '/1/30/301/', kind: 'clinical', level: 3,
    hisCode: 'PUMCH-NS', managerName: '王宇航',
    bedCount: 60, staffCount: 40, physicianCount: 26, status: 'active',
    weeklyStats: genStats(301, { p: 0, o: 380, r: 5, c: 2 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 302, code: 'ORTHO', name: '骨科',
    parentId: 30, path: '/1/30/302/', kind: 'clinical', level: 3,
    hisCode: 'PUMCH-OR', managerName: '柳子安',
    bedCount: 72, staffCount: 46, physicianCount: 30, status: 'active',
    weeklyStats: genStats(302, { p: 0, o: 420, r: 6, c: 2 }),
    createdAt: '2025-03-01T00:00:00Z',
  },

  // L3 - 重症与急诊下属
  {
    id: 400, code: 'ICU', name: '综合 ICU',
    parentId: 40, path: '/1/40/400/', kind: 'ward', level: 3,
    hisCode: 'PUMCH-ICU', managerName: '吴一鸣',
    pharmacistInChargeName: '林晓东',
    bedCount: 32, staffCount: 38, physicianCount: 18, pharmacistCount: 1,
    location: '住院楼 1F', status: 'active',
    agentIds: [102], agentNames: ['高警示药物预警'],
    weeklyStats: genStats(400, { p: 0, o: 720, r: 12, c: 8 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 401, code: 'CCU', name: '心脏监护室 CCU',
    parentId: 40, path: '/1/40/401/', kind: 'ward', level: 3,
    hisCode: 'PUMCH-CCU', managerName: '陈泽明',
    pharmacistInChargeName: '张静怡',
    bedCount: 16, staffCount: 22, physicianCount: 12, pharmacistCount: 1,
    location: '住院楼 6F', status: 'active',
    weeklyStats: genStats(401, { p: 0, o: 340, r: 6, c: 3 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 402, code: 'RICU', name: '呼吸 RICU',
    parentId: 40, path: '/1/40/402/', kind: 'ward', level: 3,
    hisCode: 'PUMCH-RICU', managerName: '周建新',
    pharmacistInChargeName: '周宁',
    bedCount: 12, staffCount: 18, physicianCount: 10, pharmacistCount: 1,
    location: '住院楼 5F', status: 'active',
    weeklyStats: genStats(402, { p: 0, o: 240, r: 5, c: 3 }),
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 403, code: 'ER', name: '急诊科',
    parentId: 40, path: '/1/40/403/', kind: 'clinical', level: 3,
    hisCode: 'PUMCH-ER', managerName: '吴一鸣',
    bedCount: 60, staffCount: 80, physicianCount: 40, status: 'active',
    weeklyStats: genStats(403, { p: 0, o: 880, r: 0, c: 12 }),
    createdAt: '2025-03-01T00:00:00Z',
  },

  // L3 - 医技下属
  {
    id: 500, code: 'LAB', name: '检验科',
    parentId: 50, path: '/1/50/500/', kind: 'medical_tech', level: 3,
    hisCode: 'PUMCH-LAB', managerName: '林博远',
    staffCount: 56, status: 'active',
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 501, code: 'PACS', name: '影像科',
    parentId: 50, path: '/1/50/501/', kind: 'medical_tech', level: 3,
    hisCode: 'PUMCH-IMG', managerName: '何安雯',
    staffCount: 48, status: 'active',
    createdAt: '2025-03-01T00:00:00Z',
  },
  {
    id: 502, code: 'MICRO', name: '微生物室',
    parentId: 50, path: '/1/50/502/', kind: 'medical_tech', level: 3,
    hisCode: 'PUMCH-MICRO', managerName: '柯一川',
    staffCount: 18, status: 'active',
    createdAt: '2025-03-01T00:00:00Z',
  },
];

/* ─── 通用 mock 子数据生成 ───────────────────── */
function genActivities(seed: number): UserActivity[] {
  const actions = [
    { a: '审方决策', r: 'prescription', d: '通过' },
    { a: '审方决策', r: 'prescription', d: '建议修改' },
    { a: '查看患者', r: 'patient', d: '住 7F-23-A' },
    { a: '导出报告', r: 'report', d: 'RPT-2026-0042' },
    { a: '触发智能体', r: 'agent_run', d: '抗菌药物审方' },
    { a: '编辑群组', r: 'cohort', d: 'CKD 患者群组' },
    { a: '处理监护', r: 'monitoring', d: '万古霉素血药浓度' },
    { a: '登录', r: 'auth', d: 'Web 登录' },
  ];
  const out: UserActivity[] = [];
  for (let i = 0; i < 18; i++) {
    const d = new Date('2026-05-20T09:30:00Z');
    d.setMinutes(d.getMinutes() - i * 47 - (seed % 11));
    const t = actions[(seed + i) % actions.length];
    const fail = (seed + i) % 17 === 0;
    out.push({
      ts: d.toISOString(),
      action: t.a, resource: t.r,
      result: fail ? 'failure' : 'success',
      ip: `10.20.${(seed % 50) + 10}.${(seed * 7 + i) % 250 + 1}`,
      detail: fail ? '权限不足，被拒绝' : t.d,
    });
  }
  return out;
}

function genSessions(seed: number): UserSession[] {
  return [
    {
      id: `s${seed}-1`,
      ip: `10.20.${(seed % 50) + 10}.${(seed * 7) % 250 + 1}`,
      location: '院区内网',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120',
      device: 'Windows · Chrome',
      loggedInAt: '2026-05-20T08:15:00Z',
      lastActiveAt: '2026-05-20T09:42:00Z',
      isCurrent: true, active: true,
    },
    {
      id: `s${seed}-2`,
      ip: `10.20.${(seed % 50) + 10}.${(seed * 7 + 22) % 250 + 1}`,
      location: '院区内网',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2) Mobile Safari',
      device: 'iPhone · Safari',
      loggedInAt: '2026-05-19T14:20:00Z',
      lastActiveAt: '2026-05-19T18:05:00Z',
      isCurrent: false, active: false,
    },
  ];
}

function genLoginHistory(seed: number): UserLoginRecord[] {
  const out: UserLoginRecord[] = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date('2026-05-20T08:00:00Z');
    d.setDate(d.getDate() - i);
    const fail = (seed + i) % 19 === 0;
    out.push({
      ts: d.toISOString(),
      ip: `10.20.${(seed % 50) + 10}.${(seed * 7 + i * 3) % 250 + 1}`,
      device: i % 3 === 0 ? 'iPhone · Safari' : 'Windows · Chrome',
      result: fail ? 'failure' : 'success',
      reason: fail ? '密码错误' : undefined,
    });
  }
  return out;
}

/* ─── 用户（20 个） ─────────────────────────────── */

const mkUser = (
  id: number,
  staffNo: string,
  username: string,
  displayName: string,
  title: string | undefined,
  primaryDeptId: number,
  primaryDeptName: string,
  roleIds: string[],
  status: UserStatus,
  options: Partial<UserItem> = {},
): UserItem => {
  const roleNames = roleIds.map((rid) => roles.find((r) => r.id === rid)?.name ?? rid);
  const perms = Array.from(new Set(
    roleIds.flatMap((rid) => roles.find((r) => r.id === rid)?.permissions ?? []),
  ));
  return {
    id, staffNo, username, displayName, title,
    gender: id % 2 === 0 ? 'female' : 'male',
    phone: `1${[3,5,7,8,9][id % 5]}${String(8000000000 + id * 137).slice(0, 9)}`,
    email: `${username}@pumch.cn`,
    status,
    primaryDeptId, primaryDeptName,
    roleIds, roleNames, permissions: perms,
    joinedAt: options.joinedAt ?? '2025-03-15T00:00:00Z',
    lastLoginAt: status === 'active' ? options.lastLoginAt ?? '2026-05-20T08:15:00Z' : options.lastLoginAt,
    lastLoginIp: status === 'active' ? `10.20.${id + 10}.${(id * 7) % 250 + 1}` : undefined,
    mustChangePassword: options.mustChangePassword ?? false,
    mfaEnabled: options.mfaEnabled ?? (roleIds.includes('super_admin') || roleIds.includes('pharmacy_director')),
    activities: genActivities(id),
    sessions: status === 'active' ? genSessions(id) : [],
    loginHistory: genLoginHistory(id),
    ...options,
  };
};

export const users: UserItem[] = [
  mkUser(1, 'RX-001', 'wangzy', '王志远', '主任药师', 10, '药剂科', ['pharmacy_director'], 'active', {
    joinedAt: '2020-09-01T00:00:00Z', lastLoginAt: '2026-05-20T07:42:00Z', mfaEnabled: true,
    extraDeptIds: [100, 101], extraDeptNames: ['临床药学组', '门诊药房'],
    remark: '药剂科主任，全院药事质量管理负责人',
  }),
  mkUser(2, 'RX-002', 'zhangjy', '张静怡', '主管药师', 200, '心血管内科', ['clinical_pharmacist'], 'active', {
    joinedAt: '2022-07-01T00:00:00Z', lastLoginAt: '2026-05-20T08:32:00Z',
    extraDeptIds: [401], extraDeptNames: ['CCU'], remark: '分管 CCU + 心内 6F',
  }),
  mkUser(3, 'RX-003', 'lijing', '李婧', '主管药师', 201, '肾内科', ['clinical_pharmacist'], 'active', {
    joinedAt: '2022-09-12T00:00:00Z', lastLoginAt: '2026-05-20T09:01:00Z',
    remark: '分管肾内血液净化中心',
  }),
  mkUser(4, 'RX-004', 'linxd', '林晓东', '主管药师', 400, '综合 ICU', ['clinical_pharmacist'], 'active', {
    joinedAt: '2021-06-01T00:00:00Z', lastLoginAt: '2026-05-20T08:50:00Z',
    extraDeptIds: [205], extraDeptNames: ['血液内科'], remark: '分管 ICU + 血液病房',
  }),
  mkUser(5, 'RX-005', 'chensq', '陈思琪', '主管药师', 203, '感染内科', ['clinical_pharmacist'], 'active', {
    joinedAt: '2023-01-10T00:00:00Z', lastLoginAt: '2026-05-19T19:33:00Z',
  }),
  mkUser(6, 'RX-006', 'zhouning', '周宁', '主管药师', 202, '呼吸内科', ['clinical_pharmacist'], 'active', {
    joinedAt: '2022-04-22T00:00:00Z', lastLoginAt: '2026-05-20T09:17:00Z',
    extraDeptIds: [402], extraDeptNames: ['RICU'],
  }),
  mkUser(7, 'RX-007', 'wuhe', '吴禾', '药师', 300, '普外科', ['clinical_pharmacist'], 'active', {
    joinedAt: '2023-08-15T00:00:00Z', lastLoginAt: '2026-05-20T08:08:00Z',
  }),
  mkUser(8, 'RX-008', 'zhongyz', '钟雅芝', '主管药师', 101, '门诊药房', ['pharmacist'], 'active', {
    joinedAt: '2019-03-10T00:00:00Z', lastLoginAt: '2026-05-20T07:35:00Z',
    remark: '门诊药房组长',
  }),
  mkUser(9, 'RX-009', 'gaojm', '高景明', '药师', 102, '药库与采购', ['pharmacist'], 'active', {
    joinedAt: '2020-11-08T00:00:00Z', lastLoginAt: '2026-05-19T17:22:00Z',
  }),
  mkUser(10, 'RX-010', 'chenxiao', '陈晓', '主管药师', 103, '静脉用药调配中心', ['clinical_pharmacist'], 'active', {
    joinedAt: '2021-12-20T00:00:00Z', lastLoginAt: '2026-05-20T07:18:00Z',
    remark: 'PIVAS 班组长',
  }),
  mkUser(11, 'RX-011', 'luyu', '陆雨欣', '药师', 100, '临床药学组', ['pharmacist'], 'active', {
    joinedAt: '2024-03-01T00:00:00Z', lastLoginAt: '2026-05-20T08:55:00Z',
  }),
  mkUser(12, 'RX-012', 'songj', '宋俊宇', '实习药师', 100, '临床药学组', ['pharmacist'], 'pending', {
    joinedAt: '2026-05-06T00:00:00Z', mustChangePassword: true,
    remark: '规培药师 · 入职 14 天',
  }),
  mkUser(13, 'RX-013', 'maot', '毛婷', '药师', 101, '门诊药房', ['pharmacist'], 'active', {
    joinedAt: '2023-05-10T00:00:00Z', lastLoginAt: '2026-05-19T18:00:00Z',
  }),
  mkUser(14, 'RX-014', 'zhaoym', '赵颖梦', '主管药师', 100, '临床药学组', ['pharmacist'], 'disabled', {
    joinedAt: '2021-09-01T00:00:00Z', lastLoginAt: '2026-03-12T14:00:00Z',
    remark: '调离至外院，账号停用',
  }),
  mkUser(15, 'RX-015', 'liangsh', '梁淑华', '药师', 100, '临床药学组', ['pharmacist'], 'locked', {
    joinedAt: '2024-09-01T00:00:00Z', lastLoginAt: '2026-05-15T10:22:00Z',
    remark: '连续 5 次密码错误，账号锁定',
  }),
  mkUser(16, 'IT-001', 'lishishi', '李实施', '实施工程师', 10, '药剂科', ['implementor'], 'active', {
    joinedAt: '2025-02-20T00:00:00Z', lastLoginAt: '2026-05-20T09:10:00Z', mfaEnabled: true,
    remark: '驻场实施 · 数据接入与运维负责人',
  }),
  mkUser(17, 'IT-002', 'wangr', '汪睿', '数据工程师', 10, '药剂科', ['data_analyst'], 'active', {
    joinedAt: '2025-11-15T00:00:00Z', lastLoginAt: '2026-05-20T08:00:00Z',
    remark: '自定义角色 · 数据分析师',
  }),
  mkUser(18, 'IT-003', 'admin', 'admin', '系统管理员', 10, '药剂科', ['super_admin'], 'active', {
    joinedAt: '2025-02-01T00:00:00Z', lastLoginAt: '2026-05-20T06:00:00Z', mfaEnabled: true,
    username: 'admin',
    remark: '系统超级管理员（实施期默认账号）',
  }),
  mkUser(19, 'AUD-001', 'auditor1', '苏明月', '审计员', 1, '南充市中心医院', ['auditor'], 'active', {
    joinedAt: '2025-04-10T00:00:00Z', lastLoginAt: '2026-05-19T16:30:00Z', mfaEnabled: true,
    remark: '院感办 / 等保审计专员',
  }),
  mkUser(20, 'RX-020', 'guoyt', '郭一桐', '主管药师', 203, '感染内科', ['clinical_pharmacist', 'data_analyst'], 'active', {
    joinedAt: '2022-10-08T00:00:00Z', lastLoginAt: '2026-05-20T08:48:00Z',
    extraDeptIds: [400], extraDeptNames: ['综合 ICU'],
    remark: '双角色（临床药师 + 数据分析师），AMS 项目负责人',
  }),
];

/* ─── 派生统计 ─────────────────────────────────── */
// 重新计算每个 role 的真实 userCount（不依赖手工填写）
for (const r of roles) {
  r.userCount = users.filter((u) => u.roleIds.includes(r.id) && u.status === 'active').length;
}
