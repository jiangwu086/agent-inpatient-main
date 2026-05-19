// 完整病案 mock —— 基于真实 PCP 重症肺炎案例改编（去标识化）
// 用于工作台右栏审方单的完整数据展示
import type { Patient } from '@/types';

export const detailedPatient: Patient = {
  // ─── 病案首页 / 人口学 ───
  id: 9001,
  mrn: '0190687',
  hzNo: 'HZ2025-038472',
  name: '王某某',
  gender: 'male',
  age: 56,
  ageUnit: 'year',
  birthDate: '1969-08-12',
  phone: '138****6731',
  emergencyContact: { name: '王某', relation: '配偶', phone: '139****2104' },
  insuranceType: '职工医保',
  admissionRoute: '急诊',

  // ─── 入院信息 ───
  bedNo: '02-15',
  deptName: '呼吸与危重症医学科 RICU',
  attendingPhysician: '刘大夫',
  resident: '陈大夫',
  admittedAt: '2026-05-16T22:10:00Z',
  lengthOfStayDays: 3,

  // ─── 入院体征 ───
  vitals: {
    heightCm: 172,
    weightKg: 66,
    bmi: 22.3,
    t: 38.4,
    p: 90,
    r: 20,
    bpSys: 146,
    bpDia: 78,
    spo2: 83,
  },

  // ─── 病史 ───
  chiefComplaint: '气喘伴发热 10 余天',
  presentIllness:
    '患者 10 余天前渐感气喘伴间歇性发热，最高体温约 38℃，自诉双下肢水肿，' +
    '手无意识震颤，自服「小柴胡颗粒、藿香正气液」效果不佳。' +
    '现气急较前明显加重，急诊查血常规、血气、胸部 CT 示两肺弥漫性病变，' +
    '考虑肺孢子菌肺炎（PCP）可能；予经鼻高流量无创呼吸机辅助通气后 SpO2 仍 80%-83%，' +
    '请麻醉科急诊会诊后行经鼻气管插管，门诊拟「重症肺炎」收住 RICU。',
  pastHistory: [
    '同种异体肾移植术后 12 年（现移植肾失功）',
    '慢性肾功能不全 CKD 4 期',
    '高血压病 7 年（血压控制可）',
    '否认糖尿病 / 冠心病',
  ],
  surgicalHistory: ['2013-09 同种异体肾移植术（外院）'],
  bloodTransfusion: '有（围手术期）',
  familyHistory: '否认两系三代家族性遗传病史',
  socialHistory: {
    smoking: '已戒烟 12 年（戒烟前 20 支/日 × 30 年）',
    drinking: '否认',
    occupation: '退休职员',
    birthPlace: '原籍江苏',
  },
  marriageHistory: '已婚，育有 1 子，配偶及子女体健',

  // ─── 过敏 ───
  allergyDetails: [
    { substance: '青霉素', reaction: '皮疹', severity: 'moderate' },
    { substance: '磺胺类（疑似）', reaction: '皮疹（既往不确切）', severity: 'mild' },
  ],
  allergies: ['青霉素（皮疹）', '磺胺类'],

  // ─── 诊断 ───
  admissionDiagnoses: [
    { code: 'J18.901', name: '重症肺炎（PCP 可能）',         primary: true },
    { code: 'N18.401', name: '慢性肾功能不全 CKD 4 期' },
    { code: 'Z94.001', name: '肾移植术后' },
    { code: 'I10.x00', name: '高血压病 1 级（中危）' },
    { code: 'E88.000', name: '低蛋白血症' },
  ],
  currentDiagnoses: [
    { code: 'J18.901', name: '重症肺炎（PCP）',              primary: true },
    { code: 'J96.001', name: 'I 型呼吸衰竭' },
    { code: 'N18.501', name: '肾功能衰竭 / 肾移植失功' },
    { code: 'I10.x00', name: '高血压病 1 级' },
    { code: 'E88.000', name: '低蛋白血症' },
  ],
  primaryDiagnosis: '重症肺炎（PCP）',

  // ─── 用药 ───
  medications: [
    {
      drug: '万古霉素', spec: '0.5g/瓶', dose: '1g', freq: 'q12h', route: 'iv gtt',
      startedAt: '2026-05-19T09:32:00Z', type: 'long_term', prescriber: '刘大夫',
      purpose: '广覆盖经验性抗感染', isAntibiotic: true, isHighRisk: true,
      aiFlag: 'high', aiNote: 'eGFR 28 mL/min，按 Matzke 公式应降至 1g q24h',
    },
    {
      drug: '复方磺胺甲噁唑片', spec: '0.48g', dose: '0.96g', freq: 'q12h', route: '胃管注入',
      startedAt: '2026-05-17T08:00:00Z', type: 'long_term', prescriber: '刘大夫',
      purpose: 'PCP 一线治疗', isAntibiotic: true, isHighRisk: true,
    },
    {
      drug: '注射用更昔洛韦', spec: '0.25g/瓶', dose: '165mg', freq: 'qd', route: 'iv gtt',
      startedAt: '2026-05-17T08:00:00Z', type: 'long_term', prescriber: '刘大夫',
      purpose: 'CMV 治疗（已按肾功能调整剂量）', isAntibiotic: true,
    },
    {
      drug: '卡泊芬净', spec: '50mg/瓶', dose: '50mg', freq: 'qd', route: 'iv gtt',
      startedAt: '2026-05-18T10:00:00Z', type: 'long_term', prescriber: '刘大夫',
      purpose: '抗真菌（G 试验阳性，首剂 70mg）', isAntibiotic: true,
    },
    {
      drug: '注射用艾司奥美拉唑钠', spec: '40mg/瓶', dose: '40mg', freq: 'qd', route: 'iv',
      startedAt: '2026-05-17T08:00:00Z', type: 'long_term', prescriber: '刘大夫',
      purpose: '应激性溃疡预防',
    },
    {
      drug: '注射用托拉塞米', spec: '20mg/瓶', dose: '20mg', freq: 'qd', route: 'iv',
      startedAt: '2026-05-16T22:30:00Z', type: 'long_term', prescriber: '刘大夫',
      purpose: '利尿减容',
    },
    {
      drug: '硝苯地平控释片', spec: '30mg', dose: '30mg', freq: 'bid', route: 'po',
      startedAt: '2026-05-17T08:00:00Z', type: 'long_term', prescriber: '刘大夫',
      purpose: '降压（院前用药延续）',
    },
    {
      drug: '人血白蛋白', spec: '10g/瓶', dose: '20g', freq: 'qd', route: 'iv gtt',
      startedAt: '2026-05-17T08:00:00Z', stoppedAt: '2026-05-18T08:00:00Z',
      type: 'temp', prescriber: '刘大夫', purpose: '低蛋白血症（白蛋白 26.5g/L）',
    },
  ],

  // ─── 实验室（多面板多时点）───
  labResults: [
    {
      panel: '血常规', measuredAt: '2026-05-19T06:30:00Z', sampleType: '静脉血',
      items: [
        { name: '白细胞计数',      shortName: 'WBC',  value: 4.2,   unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, flag: 'normal' },
        { name: '中性粒细胞百分比', shortName: 'NE%',  value: 85.8,  unit: '%',      refLow: 40, refHigh: 75,  flag: 'high' },
        { name: '血红蛋白',        shortName: 'Hb',   value: 96,    unit: 'g/L',    refLow: 130, refHigh: 175, flag: 'low' },
        { name: '血小板',          shortName: 'PLT',  value: 101,   unit: '×10⁹/L', refLow: 125, refHigh: 350, flag: 'low' },
      ],
    },
    {
      panel: '肾功能', measuredAt: '2026-05-19T06:30:00Z', sampleType: '静脉血',
      items: [
        { name: '尿素氮',     shortName: 'BUN',  value: 16.6, unit: 'mmol/L',  refLow: 3.1, refHigh: 8.0,  flag: 'high' },
        { name: '肌酐',       shortName: 'CR',   value: 302,  unit: 'μmol/L',  refLow: 57,  refHigh: 111,  flag: 'critical' },
        { name: '尿酸',       shortName: 'UA',   value: 132,  unit: 'μmol/L',  refLow: 208, refHigh: 428,  flag: 'low' },
        { name: '肾小球滤过率', shortName: 'eGFR', value: 28,   unit: 'mL/min/1.73m²', refLow: 90, flag: 'critical' },
      ],
    },
    {
      panel: '肝功能', measuredAt: '2026-05-19T06:30:00Z',
      items: [
        { name: '丙氨酸氨基转移酶', shortName: 'ALT',    value: 42,   unit: 'U/L',  refLow: 7,  refHigh: 40,  flag: 'high' },
        { name: '天门冬氨酸氨基转移酶', shortName: 'AST', value: 24,   unit: 'U/L',  refLow: 13, refHigh: 35,  flag: 'normal' },
        { name: '白蛋白',          shortName: 'ALB',    value: 29.7, unit: 'g/L',   refLow: 40, refHigh: 55,  flag: 'low' },
        { name: '总蛋白',          shortName: 'TP',     value: 46.5, unit: 'g/L',   refLow: 65, refHigh: 85,  flag: 'low' },
      ],
    },
    {
      panel: '电解质', measuredAt: '2026-05-19T06:30:00Z',
      items: [
        { name: '血钾',  shortName: 'K+',   value: 4.2,  unit: 'mmol/L', refLow: 3.5,  refHigh: 5.5, flag: 'normal' },
        { name: '血钠',  shortName: 'Na+',  value: 138,  unit: 'mmol/L', refLow: 136,  refHigh: 145, flag: 'normal' },
        { name: '血氯',  shortName: 'Cl-',  value: 102,  unit: 'mmol/L', refLow: 96,   refHigh: 108, flag: 'normal' },
        { name: '血钙',  shortName: 'Ca²⁺', value: 2.05, unit: 'mmol/L', refLow: 2.15, refHigh: 2.55, flag: 'low' },
      ],
    },
    {
      panel: '炎症指标', measuredAt: '2026-05-19T06:30:00Z',
      items: [
        { name: 'C 反应蛋白', shortName: 'CRP', value: 80,   unit: 'mg/L',  refHigh: 8,   flag: 'high' },
        { name: '降钙素原',   shortName: 'PCT', value: 1.55, unit: 'ng/mL', refHigh: 0.5, flag: 'high' },
        { name: '血沉',       shortName: 'ESR', value: 70,   unit: 'mm/h',  refHigh: 15,  flag: 'high' },
      ],
    },
    {
      panel: '血气分析', measuredAt: '2026-05-19T05:00:00Z', sampleType: '动脉血',
      items: [
        { name: 'pH',       value: 7.45, unit: '',       refLow: 7.35, refHigh: 7.45, flag: 'normal' },
        { name: 'PaO₂',     value: 109,  unit: 'mmHg',   refLow: 80,   refHigh: 100,  flag: 'high' },
        { name: 'PaCO₂',    value: 39,   unit: 'mmHg',   refLow: 35,   refHigh: 45,   flag: 'normal' },
        { name: 'HCO₃⁻',    value: 27.1, unit: 'mmol/L', refLow: 22,   refHigh: 27,   flag: 'high' },
        { name: 'Lac',      value: 0.6,  unit: 'mmol/L', refLow: 0.5,  refHigh: 1.7,  flag: 'normal' },
      ],
    },
    {
      panel: '凝血功能', measuredAt: '2026-05-19T06:30:00Z',
      items: [
        { name: '凝血酶原时间',   shortName: 'PT',     value: 12.6, unit: 's',     refLow: 11,  refHigh: 13.5, flag: 'normal' },
        { name: '部分凝血活酶时间', shortName: 'APTT', value: 32.5, unit: 's',     refLow: 24,  refHigh: 36,   flag: 'normal' },
        { name: 'D-二聚体',       shortName: 'DD',    value: 1.64, unit: 'μg/mL', refHigh: 0.5,                flag: 'high' },
      ],
    },
    {
      panel: '免疫抑制剂血药浓度', measuredAt: '2026-05-19T06:30:00Z',
      items: [
        { name: '他克莫司谷浓度', shortName: 'FK506', value: 7.7, unit: 'ng/mL', refLow: 5, refHigh: 10, flag: 'normal' },
      ],
    },
  ],

  // ─── 微生物 ───
  microbiology: [
    {
      sample: '肺泡灌洗液 BALF', collectedAt: '2026-05-18T15:00:00Z',
      method: 'mNGS',
      result: '检出：肺炎克雷伯菌（序列数 677）、肺孢子菌（序列数 27）、巨细胞病毒（序列数 288）',
      sensitivity: [
        { drug: '美罗培南', result: 'S' },
        { drug: '亚胺培南', result: 'S' },
        { drug: '头孢吡肟', result: 'S' },
        { drug: '哌拉西林他唑巴坦', result: 'I' },
        { drug: '氨曲南', result: 'R' },
      ],
    },
    {
      sample: '血培养（双侧需氧 + 厌氧）', collectedAt: '2026-05-17T03:00:00Z',
      method: '培养',
      result: '阴性（培养 5 天）',
    },
    {
      sample: 'G 试验', collectedAt: '2026-05-17T03:00:00Z',
      method: '血清学',
      result: '阳性 > 600 pg/mL（参考 < 100）',
    },
    {
      sample: 'TORCH 抗体筛查', collectedAt: '2026-05-17T03:00:00Z',
      method: '血清学',
      result: '巨细胞病毒抗体 IgG > 1000 AU/mL（强阳性）；风疹病毒 IgG 351.6 IU/mL；单纯疱疹病毒 IgG 120.83 AU/mL',
    },
  ],

  // ─── 影像 ───
  imagings: [
    {
      type: '胸部 CT 平扫', site: '胸部',
      examinedAt: '2026-05-19T08:30:00Z',
      finding: '两肺弥漫性渗出性病变较 2026-05-17 稍有吸收。两肺多发小结节，左下肺小钙化灶，' +
               '两肺散在纤维化病灶，纵隔淋巴结无肿大，胸腔无积液。',
      conclusion: '1. 两肺弥漫性病变较前略好转，考虑感染性病变（PCP 可能）；2. 两肺多发小结节，' +
                  '建议随访；3. 左下肺小钙化灶。',
    },
    {
      type: '胸部 CT 平扫', site: '胸部',
      examinedAt: '2026-05-16T21:30:00Z',
      finding: '两肺弥漫性磨玻璃影伴部分实变，以胸膜下区为主。',
      conclusion: '1. 两肺弥漫性病变，考虑肺孢子菌肺炎（PCP）可能；2. 左肾萎缩（继发性？）。',
    },
    {
      type: '心电图 ECG', site: '12 导联',
      examinedAt: '2026-05-17T10:00:00Z',
      finding: '窦性心律，心率 90 bpm，PR 0.16s，QRS 0.08s，QT 0.36s，电轴正常。',
      conclusion: '窦性心律，正常心电图。',
    },
  ],

  // ─── 病程记录 ───
  progressNotes: [
    {
      date: '2026-05-19', type: '上级查房',
      note: '王主任查房：患者气管插管 + 呼吸机辅助通气中，气急较入院明显改善，最高体温 38.6℃。' +
            'mNGS 提示肺炎克雷伯菌 + PCP + CMV 三重感染，结合 G 试验（+）、TORCH CMV IgG 强阳性，' +
            '诊断明确。当前 SMZ + 更昔洛韦 + 莫西沙星 + 卡泊芬净四联抗感染。建议：①停莫西沙星，' +
            '加用美罗培南覆盖肺炎克雷伯菌（mNGS 序列数最高，最可能病原体）；②继续维持肾功能保护，' +
            '注意药物相互作用；③复查胸 CT 评估治疗反应。',
      by: '王主任医师',
    },
    {
      date: '2026-05-18', type: '会诊记录',
      note: '感染科会诊（钱主任）：考虑实体器官移植受体重症肺炎，PCP + CMV 双重感染常见。' +
            '当前 SMZ 0.96g q12h 胃管注入 + 更昔洛韦肾功能调整剂量后用药合理。' +
            'mNGS 报告后建议补充抗 G- 杆菌覆盖（美罗培南为佳）。',
      by: '钱主任医师 / 感染科',
    },
    {
      date: '2026-05-17', type: '首次病程',
      note: '入院 24h 内首次病程：患者老年男性，肾移植 12 年（移植肾失功），长期免疫抑制（他克莫司 +' +
            ' 吗替麦考酚酯），现重症肺炎（PCP 可能），低氧血症明显，机械通气中。CRRT 治疗中。' +
            '已停免疫抑制剂；初始抗感染：复方磺胺甲噁唑 + 更昔洛韦 + 莫西沙星。',
      by: '陈大夫 / 住院医师',
    },
  ],

  // ─── 出入量 ───
  intakeOutput: [
    { date: '2026-05-18', intake: 2947, output: 3040, urine: 1250, crrt: 1200 },
    { date: '2026-05-17', intake: 2701, output: 2205, urine: 1100, crrt: 900 },
    { date: '2026-05-16', intake: 1854, output: 2030, urine: 950, crrt: 0 },
  ],

  // AI 评估
  riskLevel: 'high',
  aiAlerts: 3,
  tags: ['重症', '免疫抑制', 'CKD 4 期', '机械通气', '多重感染'],
};
