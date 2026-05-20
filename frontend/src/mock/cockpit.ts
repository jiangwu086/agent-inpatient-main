// 领导驾驶舱 mock 数据 · 协和医院 · 药学场景
import type {
  CockpitDirectorData,
  CockpitHospitalData,
  CockpitOperationsData,
} from '@/types';

export const cockpitDirector: CockpitDirectorData = {
  hospital: '北京协和医院',
  department: '药剂科',
  asOf: '2026-05-20 09:42',
  workload: {
    todayReview: 412,  monthReview: 8473,
    todayRound: 38,    monthRound: 712,
    todayConsult: 17,  monthConsult: 286,
    todayEducation: 24, monthEducation: 421,
  },
  intervention: {
    monthCount: 1248,
    acceptRate: 0.892,
    highRiskBlocked: 73,
    savedCostYuan: 184600,
  },
  antibiotics: {
    monthDddTotal: 28453,
    intensity: 38.6,
    restrictedRatio: 0.247,
    trend7d: [37.8, 38.1, 39.4, 38.7, 38.9, 37.5, 38.6],
  },
  agents: {
    monthCalls: 24376,
    overallAcceptRate: 0.874,
    top5: [
      { name: '抗菌药审方智能体',     calls: 5842, acceptRate: 0.91 },
      { name: '万古霉素 TDM 解读',    calls: 3217, acceptRate: 0.88 },
      { name: '华法林 INR 监测',      calls: 2184, acceptRate: 0.93 },
      { name: 'eGFR 剂量调整',        calls: 1976, acceptRate: 0.85 },
      { name: '高警示药品复核',        calls: 1648, acceptRate: 0.90 },
    ],
  },
  pharmacists: [
    { name: '张明华', dept: '心内', monthWorkload: 1284, acceptRate: 0.91 },
    { name: '李婉清', dept: 'ICU',  monthWorkload: 1156, acceptRate: 0.94 },
    { name: '王志刚', dept: '感染', monthWorkload: 1098, acceptRate: 0.89 },
    { name: '陈思源', dept: '消化', monthWorkload: 984,  acceptRate: 0.88 },
    { name: '林雨桐', dept: '呼吸', monthWorkload: 872,  acceptRate: 0.90 },
    { name: '赵宇轩', dept: '肿瘤', monthWorkload: 756,  acceptRate: 0.87 },
    { name: '刘雪琴', dept: '门诊', monthWorkload: 614,  acceptRate: 0.92 },
    { name: '吴佳蕊', dept: '儿科', monthWorkload: 487,  acceptRate: 0.93 },
  ],
  quality: {
    irrationalRx: 47,
    adrReports: 19,
    criticalValueAvgMin: 8.4,
  },
};

export const cockpitHospital: CockpitHospitalData = {
  hospital: '北京协和医院',
  asOf: '2026-05-20 09:42',
  ops: {
    inHouse: 2148,
    todayDischarge: 137,
    todayAdmission: 142,
    bedUseRate: 0.934,
    avgLosDays: 7.8,
    criticalCount: 86,
  },
  drugSafety: {
    todayCriticalValue: 13,
    todayAdr: 4,
    highAlertUses: 218,
    antibioticsDdd: 947,
  },
  aiValue: {
    monthSavedYuan: 1284600,
    monthSavedHours: 1842,
    monthAgentCalls: 24376,
    systemSla: 0.9987,
  },
  departments: [
    { name: '内科',   value: 28 },
    { name: '外科',   value: 22 },
    { name: 'ICU',    value: 18 },
    { name: '急诊',   value: 14 },
    { name: '儿科',   value: 10 },
    { name: '肿瘤',   value: 8 },
  ],
  health: {
    connectors: [
      { code: 'HIS-HZB',  name: 'HIS · 惠众博',     status: 'active', rate: 4820 },
      { code: 'LIS-HW',   name: 'LIS · 海泰',        status: 'active', rate: 1276 },
      { code: 'PACS-DR',  name: 'PACS · 东软',       status: 'active', rate: 384 },
      { code: 'EMR-DH',   name: 'EMR · 东华',        status: 'active', rate: 2148 },
      { code: 'PIV-WS',   name: 'PIVAS · 卫生信息',   status: 'paused', rate: 0 },
      { code: 'CIS-LM',   name: 'CIS · 蓝怡',        status: 'active', rate: 612 },
    ],
    ingestRatePerHour: 9240,
    sla7d: [0.999, 0.998, 0.999, 0.997, 0.999, 0.999, 0.9987],
  },
  compliance: {
    insurance: { label: '医保合规',     value: '98.6%', tone: 'ok' },
    pricing:   { label: '物价合规',     value: '99.2%', tone: 'ok' },
    grade3:    { label: '等保三级',     value: '已通过', tone: 'ok' },
    rxReview:  { label: '处方点评覆盖', value: '87.4%', tone: 'warn' },
  },
};

// 30 天日期
function genDates(n: number): string[] {
  const out: string[] = [];
  const base = new Date('2026-05-20');
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(base.getTime() - i * 86400000);
    out.push(`${d.getMonth() + 1}-${d.getDate()}`);
  }
  return out;
}

function genSeries(seed: number, n: number, base: number, jitter: number): number[] {
  const out: number[] = [];
  let s = seed;
  for (let i = 0; i < n; i++) {
    s = (s * 9301 + 49297) % 233280;
    const r = s / 233280;
    out.push(Math.max(0, Math.round(base + (r - 0.5) * jitter)));
  }
  return out;
}

export const cockpitOperations: CockpitOperationsData = {
  hospital: '北京协和医院',
  asOf: '2026-05-20 09:42',
  callTrend30d: {
    dates: genDates(30),
    series: [
      { agent: '抗菌药审方',    values: genSeries(11, 30, 180, 80) },
      { agent: '万古 TDM',      values: genSeries(23, 30, 110, 50) },
      { agent: '华法林 INR',    values: genSeries(37, 30,  72, 30) },
      { agent: 'eGFR 调整',     values: genSeries(53, 30,  64, 28) },
      { agent: '高警示复核',    values: genSeries(71, 30,  58, 24) },
      { agent: '出院教育',      values: genSeries(89, 30,  42, 20) },
    ],
  },
  agentAccept: [
    { name: '华法林 INR 监测',     acceptRate: 0.94, calls: 2184 },
    { name: '万古霉素 TDM',        acceptRate: 0.92, calls: 3217 },
    { name: '抗菌药审方',          acceptRate: 0.91, calls: 5842 },
    { name: '高警示药品复核',       acceptRate: 0.90, calls: 1648 },
    { name: '出院用药教育',         acceptRate: 0.89, calls: 1276 },
    { name: '相互作用检测',         acceptRate: 0.88, calls: 1942 },
    { name: '过敏史复核',          acceptRate: 0.87, calls: 1428 },
    { name: 'eGFR 剂量调整',       acceptRate: 0.85, calls: 1976 },
    { name: '会诊摘要生成',         acceptRate: 0.84, calls: 762 },
    { name: '查房提醒',            acceptRate: 0.82, calls: 1184 },
    { name: '药学知识问答',         acceptRate: 0.62, calls: 348 },
    { name: '镇痛阶梯建议',         acceptRate: 0.58, calls: 217 },
    { name: '草本药相互作用',       acceptRate: 0.54, calls: 124 },
    { name: '中药煎服指导',         acceptRate: 0.49, calls: 86 },
    { name: '罕见病用药',          acceptRate: 0.42, calls: 38 },
  ],
  skillTop: [
    { name: 'drug_interaction_check',     calls: 8472, errorRate: 0.004 },
    { name: 'egfr_calculator',           calls: 6218, errorRate: 0.002 },
    { name: 'tdm_pharmacokinetics',      calls: 4173, errorRate: 0.008 },
    { name: 'allergy_match',             calls: 3842, errorRate: 0.001 },
    { name: 'antibiotic_ddd_calc',       calls: 3247, errorRate: 0.003 },
    { name: 'fhir_patient_fetch',        calls: 2986, errorRate: 0.012 },
    { name: 'inr_dose_advisor',          calls: 2184, errorRate: 0.005 },
    { name: 'lab_critical_value_match',  calls: 1972, errorRate: 0.002 },
    { name: 'prescription_validator',    calls: 1648, errorRate: 0.007 },
    { name: 'cyp450_substrate_check',    calls: 1284, errorRate: 0.018 },
  ],
  token: {
    monthInput: 184_300_000,
    monthOutput: 47_800_000,
    dailyAvg: 7_736_000,
    trend7d: [7_120_000, 7_480_000, 7_840_000, 8_120_000, 7_640_000, 7_320_000, 7_736_000],
  },
  modelDist: [
    { model: 'Qwen2.5-72B (vLLM)',  pct: 0.62, calls: 15113 },
    { model: 'Qwen2.5-32B (vLLM)',  pct: 0.21, calls: 5119 },
    { model: 'DeepSeek-V3',         pct: 0.11, calls: 2681 },
    { model: 'Claude Sonnet 4.5',   pct: 0.04, calls: 975 },
    { model: 'Other',               pct: 0.02, calls: 488 },
  ],
  connectors: [
    { code: 'HIS-HZB', name: 'HIS · 惠众博',     ratePerHour: 4820, series: genSeries(101, 7, 4800, 600) },
    { code: 'LIS-HW',  name: 'LIS · 海泰',        ratePerHour: 1276, series: genSeries(102, 7, 1280, 300) },
    { code: 'PACS-DR', name: 'PACS · 东软',       ratePerHour:  384, series: genSeries(103, 7,  380, 80)  },
    { code: 'EMR-DH',  name: 'EMR · 东华',        ratePerHour: 2148, series: genSeries(104, 7, 2150, 400) },
    { code: 'PIV-WS',  name: 'PIVAS · 卫生信息',   ratePerHour:    0, series: genSeries(105, 7,   60, 30)  },
    { code: 'CIS-LM',  name: 'CIS · 蓝怡',        ratePerHour:  612, series: genSeries(106, 7,  610, 140) },
  ],
  alerts: { p0: 1, p1: 7, p2: 24 },
};
