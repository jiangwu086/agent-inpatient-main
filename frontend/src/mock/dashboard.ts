import type { DashboardSummary } from '@/types';

export const dashboardSummary: DashboardSummary = {
  pendingReviewCount: 12,
  pendingMonitoringCount: 38,
  pendingDoubleCheckCount: 5,
  todayCompletedCount: 47,
  weeklyChart: [
    { date: '5-12', reviewed: 42, flagged: 6 },
    { date: '5-13', reviewed: 38, flagged: 4 },
    { date: '5-14', reviewed: 51, flagged: 8 },
    { date: '5-15', reviewed: 47, flagged: 7 },
    { date: '5-16', reviewed: 45, flagged: 5 },
    { date: '5-17', reviewed: 50, flagged: 9 },
    { date: '5-18', reviewed: 47, flagged: 10 },
  ],
};

export const highPriorityTodos = [
  { id: 1, patientName: '王某', bedNo: '02-15', drugName: '万古霉素',
    reason: 'eGFR 28，AI 建议剂量调整', submittedAgo: '15 分钟前', riskLevel: 'high' as const },
  { id: 2, patientName: '李某', bedNo: '03-08', drugName: '阿司匹林',
    reason: '与现有华法林相互作用', submittedAgo: '32 分钟前', riskLevel: 'high' as const },
  { id: 3, patientName: '赵某', bedNo: '01-22', drugName: '头孢曲松',
    reason: '过敏史提示，需替代方案', submittedAgo: '1 小时前', riskLevel: 'high' as const },
];
