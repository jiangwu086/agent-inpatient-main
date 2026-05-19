import type { Cohort } from '@/types';

export const cohorts: Cohort[] = [
  {
    id: 9001, name: '心内 ICU 在院患者',
    description: '心血管内科 ICU 当前所有在院患者',
    type: 'dynamic', memberCount: 38,
    riskDistribution: { high: 3, medium: 8, low: 5, normal: 22 },
    lastRefreshedAt: '2026-05-18T08:00:00Z',
    ownerName: '张药师', visibility: 'department',
    subscriberCount: 12, isSubscribed: true,
  },
  {
    id: 9002, name: 'eGFR<60 + 抗菌药物使用',
    description: '肾功能受损且当前在用抗菌药物的患者',
    type: 'dynamic', memberCount: 12,
    riskDistribution: { high: 3, medium: 5, low: 2, normal: 2 },
    lastRefreshedAt: '2026-05-18T07:00:00Z',
    ownerName: '张药师', visibility: 'department',
    subscriberCount: 8, isSubscribed: true,
  },
  {
    id: 9003, name: '新入院 24h 内首次用药',
    description: '入院 24 小时内有首次医嘱',
    type: 'dynamic', memberCount: 7,
    riskDistribution: { high: 1, medium: 2, low: 1, normal: 3 },
    lastRefreshedAt: '2026-05-18T08:00:00Z',
    ownerName: '李主任', visibility: 'public',
    subscriberCount: 24, isSubscribed: false,
  },
  {
    id: 9004, name: '抗凝药物使用监护',
    description: '在用华法林/利伐沙班/达比加群的患者',
    type: 'dynamic', memberCount: 21,
    riskDistribution: { high: 1, medium: 6, low: 4, normal: 10 },
    lastRefreshedAt: '2026-05-18T06:00:00Z',
    ownerName: '王药师', visibility: 'department',
    subscriberCount: 5, isSubscribed: false,
  },
  {
    id: 9005, name: '5月入院糖尿病专项',
    description: '本月入院的糖尿病患者快照（静态）',
    type: 'static', memberCount: 124,
    riskDistribution: { high: 8, medium: 22, low: 35, normal: 59 },
    lastRefreshedAt: '2026-05-01T00:00:00Z',
    ownerName: '张药师', visibility: 'private',
  },
];
