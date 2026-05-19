import type { AgentItem } from '@/types';

export const agents: AgentItem[] = [
  {
    id: 8001, code: 'antimicrobial_review', name: '抗菌药物审查',
    category: '审方', currentVersion: 3.2 as any,
    status: 'active', triggerTypes: ['event', 'manual'],
    triggerEvent: 'medication_order_created',
    model: 'Qwen2.5-32B-Instruct', toolCount: 4,
    invocations7d: 1247, acceptanceRate: 0.87, avgDurationMs: 2800,
  },
  {
    id: 8002, code: 'anticoagulant_monitor', name: '抗凝药物监护',
    category: '监护', currentVersion: 1.8 as any,
    status: 'active', triggerTypes: ['cohort', 'cron'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 2,
    invocations7d: 312, acceptanceRate: 0.92, avgDurationMs: 3200,
  },
  {
    id: 8003, code: 'discharge_education_gen', name: '出院教育生成',
    category: '教育', currentVersion: 2.0 as any,
    status: 'canary', canaryPct: 50, triggerTypes: ['event'],
    triggerEvent: 'encounter_discharge_planned',
    model: 'Qwen2.5-32B-Instruct', toolCount: 1,
    invocations7d: 89, avgDurationMs: 8500,
  },
  {
    id: 8004, code: 'adr_detector', name: '不良反应监测',
    category: '监护', currentVersion: 1.0 as any,
    status: 'draft', triggerTypes: ['event'],
    triggerEvent: 'observation_critical_value',
    model: 'Qwen2.5-32B-Instruct', toolCount: 3,
    invocations7d: 0,
  },
  {
    id: 8005, code: 'critical_value_responder', name: '危急值响应',
    category: '审方', currentVersion: 0.3 as any,
    status: 'testing', triggerTypes: ['event'],
    triggerEvent: 'observation_critical_value',
    model: 'Qwen2.5-32B-Instruct', toolCount: 2,
    invocations7d: 14,
  },
  {
    id: 8006, code: 'tdm_recommender', name: 'TDM 浓度推荐',
    category: '监护', currentVersion: 1.2 as any,
    status: 'active', triggerTypes: ['manual', 'cohort'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 3,
    invocations7d: 56, acceptanceRate: 0.95, avgDurationMs: 4200,
  },
];
