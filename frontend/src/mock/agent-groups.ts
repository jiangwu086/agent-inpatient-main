import type { AgentGroupItem } from '@/types';

export const agentGroups: AgentGroupItem[] = [
  {
    id: 30001,
    name: '抗菌药物全流程审查组',
    description: '审查 → 剂量调整 → TDM 模拟 → 输出建议，一站式覆盖抗菌药使用全链路',
    category: '审方',
    status: 'active',
    invocations7d: 412, acceptanceRate: 0.89, avgDurationMs: 32500,
    ownerName: '张药师',
    createdAt: '2026-03-12T10:00:00Z', lastModifiedAt: '2026-05-15T14:30:00Z',
    lastRunAt: '2026-05-20T09:32:00Z',
    triggerType: 'event', triggerDetail: 'order_created (抗菌药)',
    nodes: [
      { id: 'n1', agentId: 5, agentName: '医嘱审核 & 实时干预', position: { x: 60,  y: 80 } },
      { id: 'n2', agentId: 11, agentName: 'TDM 解读 & 个体化推荐', position: { x: 280, y: 80 } },
      { id: 'n3', agentId: 6, agentName: '个体化给药方案制定', position: { x: 500, y: 80 } },
      { id: 'n4', agentId: 3, agentName: '药学会诊', position: { x: 720, y: 80 } },
      { id: 'n5', agentId: 25, agentName: '出院教育生成', position: { x: 940, y: 80 } },
    ],
    edges: [
      { from: 'n1', to: 'n2' },
      { from: 'n2', to: 'n3' },
      { from: 'n3', to: 'n4', condition: '高危' },
      { from: 'n3', to: 'n5', condition: '稳定' },
    ],
  },
  {
    id: 30002,
    name: '出院全流程组',
    description: '用药重整 → 教育生成 → 推送 → 随访，全自动出院药学闭环',
    category: '出院',
    status: 'active',
    invocations7d: 89, acceptanceRate: 0.95, avgDurationMs: 18200,
    ownerName: '王药师',
    createdAt: '2026-04-02T11:00:00Z', lastModifiedAt: '2026-05-18T09:00:00Z',
    lastRunAt: '2026-05-20T08:30:00Z',
    triggerType: 'event', triggerDetail: 'discharge_request_created',
    nodes: [
      { id: 'n1', agentId: 8,  agentName: '用药重整',     position: { x: 60,  y: 80 } },
      { id: 'n2', agentId: 25, agentName: '出院教育生成', position: { x: 280, y: 80 } },
      { id: 'n3', agentId: 27, agentName: '出院推送',     position: { x: 500, y: 80 } },
      { id: 'n4', agentId: 26, agentName: '慢病管理',     position: { x: 720, y: 80 } },
    ],
    edges: [
      { from: 'n1', to: 'n2' },
      { from: 'n2', to: 'n3' },
      { from: 'n3', to: 'n4' },
    ],
  },
  {
    id: 30003,
    name: '危急值响应组',
    description: '检验异常 → ADR 评估 → 通知，分钟级响应实验室危急值',
    category: '安全',
    status: 'canary',
    invocations7d: 14, acceptanceRate: 0.92, avgDurationMs: 8400,
    ownerName: '李主任',
    createdAt: '2026-05-01T10:00:00Z', lastModifiedAt: '2026-05-19T17:00:00Z',
    lastRunAt: '2026-05-20T07:15:00Z',
    triggerType: 'event', triggerDetail: 'critical_value_received',
    nodes: [
      { id: 'n1', agentId: 2, agentName: '药学监护',        position: { x: 60,  y: 80 } },
      { id: 'n2', agentId: 22, agentName: 'ADR 监测上报与评价', position: { x: 280, y: 80 } },
      { id: 'n3', agentId: 27, agentName: '通知推送',        position: { x: 500, y: 80 } },
    ],
    edges: [
      { from: 'n1', to: 'n2' },
      { from: 'n2', to: 'n3', condition: '阳性' },
    ],
  },
  {
    id: 30004,
    name: '入院 24h 用药重整组',
    description: '新入院患者用药重整 + 过敏核查 + 用药计划初评',
    category: '入院',
    status: 'active',
    invocations7d: 156, acceptanceRate: 0.87, avgDurationMs: 24800,
    ownerName: '陈药师',
    createdAt: '2026-04-10T15:00:00Z', lastModifiedAt: '2026-05-12T16:00:00Z',
    lastRunAt: '2026-05-20T08:00:00Z',
    triggerType: 'cron', triggerDetail: '每小时（命中入院 ≤24h 患者）',
    nodes: [
      { id: 'n1', agentId: 8,  agentName: '用药重整',              position: { x: 60,  y: 80 } },
      { id: 'n2', agentId: 22, agentName: 'ADR 监测上报与评价', position: { x: 280, y: 80 } },
      { id: 'n3', agentId: 1,  agentName: '药学查房',              position: { x: 500, y: 80 } },
    ],
    edges: [
      { from: 'n1', to: 'n2' },
      { from: 'n2', to: 'n3' },
    ],
  },
  {
    id: 30005,
    name: 'MTM 全程管理组',
    description: '门诊 / 出院后患者用药方案管理 + 随访 + 优化建议',
    category: '院外',
    status: 'draft',
    invocations7d: 0,
    ownerName: '林药师',
    createdAt: '2026-05-18T10:00:00Z', lastModifiedAt: '2026-05-19T15:00:00Z',
    triggerType: 'manual',
    nodes: [
      { id: 'n1', agentId: 8,  agentName: '用药重整',  position: { x: 60,  y: 80 } },
      { id: 'n2', agentId: 26, agentName: '慢病管理',  position: { x: 280, y: 80 } },
      { id: 'n3', agentId: 24, agentName: '门诊咨询',  position: { x: 500, y: 80 } },
    ],
    edges: [
      { from: 'n1', to: 'n2' },
      { from: 'n2', to: 'n3' },
    ],
  },
];

// 智能体组执行历史
export const agentGroupRuns: Record<number, Array<{
  id: number; date: string; patientName: string;
  status: 'success' | 'partial' | 'failed';
  durationMs: number; nodesTotal: number; nodesSuccess: number;
}>> = {
  30001: [
    { id: 1, date: '2026-05-20T09:32:00Z', patientName: '王某某', status: 'success', durationMs: 31200, nodesTotal: 5, nodesSuccess: 5 },
    { id: 2, date: '2026-05-20T08:14:00Z', patientName: '李某某', status: 'success', durationMs: 28500, nodesTotal: 5, nodesSuccess: 5 },
    { id: 3, date: '2026-05-19T22:01:00Z', patientName: '赵某某', status: 'partial', durationMs: 40100, nodesTotal: 5, nodesSuccess: 4 },
    { id: 4, date: '2026-05-19T15:43:00Z', patientName: '钱某某', status: 'success', durationMs: 29800, nodesTotal: 5, nodesSuccess: 5 },
    { id: 5, date: '2026-05-19T11:20:00Z', patientName: '孙某某', status: 'failed',  durationMs: 12500, nodesTotal: 5, nodesSuccess: 1 },
  ],
  30002: [
    { id: 1, date: '2026-05-20T08:30:00Z', patientName: '钱某某', status: 'success', durationMs: 17800, nodesTotal: 4, nodesSuccess: 4 },
    { id: 2, date: '2026-05-19T18:00:00Z', patientName: '周某某', status: 'success', durationMs: 18900, nodesTotal: 4, nodesSuccess: 4 },
  ],
  30003: [
    { id: 1, date: '2026-05-20T07:15:00Z', patientName: '赵某某', status: 'success', durationMs: 8200, nodesTotal: 3, nodesSuccess: 3 },
  ],
  30004: [
    { id: 1, date: '2026-05-20T08:00:00Z', patientName: '郑某某', status: 'success', durationMs: 24600, nodesTotal: 3, nodesSuccess: 3 },
  ],
};
