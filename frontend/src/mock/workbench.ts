import type { ExecutionBatch, TodoTask, ReportItem } from '@/types';

// 运行中的智能体批次（参考之前的工作台页面图 2）
export const executionBatches: ExecutionBatch[] = [
  {
    id: 11001, batchName: '心内科抗菌药患者用药审核',
    agentName: '医嘱审核 & 实时干预', agentCategory: '临床药学核心',
    status: 'running', progress: 66, doneCount: 79, totalCount: 120,
    creatorName: '张药师', deptName: '心内科',
    lastActivityAt: '2026-05-19T09:30:00Z',
    cohortName: '心内 ICU 在院',
  },
  {
    id: 11002, batchName: 'ADR 预警筛查',
    agentName: 'ADR 监测上报与评价', agentCategory: '用药安全ADR',
    status: 'running', progress: 38, doneCount: 65, totalCount: 170,
    creatorName: '张药师', deptName: '全院',
    lastActivityAt: '2026-05-19T09:35:00Z',
    cohortName: '检验危急值近 24h',
  },
  {
    id: 11003, batchName: '药物相互作用排查',
    agentName: '药学监护', agentCategory: '临床药学核心',
    status: 'running', progress: 45, doneCount: 18, totalCount: 40,
    creatorName: '王药师', deptName: '药学部',
    lastActivityAt: '2026-05-19T09:20:00Z',
  },
  {
    id: 11004, batchName: '老年患者剂量优化',
    agentName: '个体化给药方案制定', agentCategory: '临床药学核心',
    status: 'paused', progress: 70, doneCount: 48, totalCount: 65,
    creatorName: '李药师', deptName: '老年科',
    lastActivityAt: '2026-05-19T08:00:00Z',
    cohortName: '≥75 岁多药联用',
  },
  {
    id: 11005, batchName: 'ICU 抗生素降阶梯审核',
    agentName: '特殊使用级抗菌药点评', agentCategory: '处方医嘱点评',
    status: 'running', progress: 65, doneCount: 14, totalCount: 35,
    creatorName: '张药师', deptName: 'ICU',
    lastActivityAt: '2026-05-19T09:32:00Z',
  },
  {
    id: 11006, batchName: '肿瘤化疗方案审核',
    agentName: '药学会诊', agentCategory: '临床药学核心',
    status: 'pending', progress: 0, doneCount: 0, totalCount: 18,
    creatorName: '钱药师', deptName: '肿瘤科',
    lastActivityAt: '2026-05-19T07:00:00Z',
  },
  {
    id: 11007, batchName: '呼吸科哮喘合并症评估',
    agentName: '药学监护', agentCategory: '临床药学核心',
    status: 'running', progress: 76, doneCount: 32, totalCount: 42,
    creatorName: '王药师', deptName: '呼吸科',
    lastActivityAt: '2026-05-19T09:25:00Z',
  },
  {
    id: 11008, batchName: '儿科用药剂量复核',
    agentName: '儿童用药指导', agentCategory: '用药教育',
    status: 'completed', progress: 100, doneCount: 56, totalCount: 56,
    creatorName: '孙药师', deptName: '儿科',
    lastActivityAt: '2026-05-19T07:45:00Z',
  },
];

// 待办任务（药师视角）
export const todoTasks: TodoTask[] = [
  {
    id: 12001, type: 'prescription_review',
    title: '万古霉素 1g q12h iv',
    description: 'eGFR 28，AI 建议剂量调整为 1g q24h',
    riskLevel: 'high', patientName: '王某某', bedNo: '02-15',
    patientMrn: '100012345', deptName: '心血管内科 ICU',
    primaryDiagnosis: '急性 NSTEMI', attendingPhysician: '刘大夫',
    createdAt: '2026-05-19T09:32:00Z', slaDueAt: '2026-05-19T11:32:00Z',
    link: '/prescription-review/5001',
    origins: [
      { type: 'ward',           label: '分管 RICU',       detail: '你签约 RICU 病区，王某某住 RICU 02-15' },
      { type: 'drug_specialty', label: '抗菌药特殊级专管', detail: '你是全院抗菌药特殊使用级专管药师，万古霉素属特殊级' },
    ],
  },
  {
    id: 12002, type: 'prescription_review',
    title: '阿司匹林 100mg qd po',
    description: '与现有华法林相互作用，建议沟通医师',
    riskLevel: 'high', patientName: '李某某', bedNo: '03-08',
    patientMrn: '100012346', deptName: '心血管内科',
    primaryDiagnosis: '房颤 + 高血压', attendingPhysician: '王大夫',
    createdAt: '2026-05-19T09:08:00Z', slaDueAt: '2026-05-19T11:08:00Z',
    link: '/prescription-review/5002',
    origins: [
      { type: 'dept',   label: '分管心内科',  detail: '你分管心血管内科' },
      { type: 'cohort', label: '抗凝药警示', detail: '订阅了"在用华法林 + 新增抗血小板药"动态群组' },
    ],
  },
  {
    id: 12003, type: 'monitoring',
    title: '用药监护任务',
    description: 'AI 监测到 3 条潜在风险点（过敏史 + 剂量 + 相互作用）',
    riskLevel: 'high', patientName: '赵某某', bedNo: '01-22',
    patientMrn: '100012347', deptName: '心血管内科 ICU',
    primaryDiagnosis: '急性心衰', attendingPhysician: '陈大夫',
    createdAt: '2026-05-19T08:42:00Z',
    link: '/monitoring',
    origins: [
      { type: 'cohort', label: 'eGFR<60 + 抗菌药',  detail: '订阅了该动态群组，赵某某 eGFR=42、使用美罗培南命中' },
    ],
  },
  {
    id: 12004, type: 'adr_followup',
    title: 'ADR 跟踪',
    description: '皮疹+使用头孢曲松，需 24h 内回访',
    riskLevel: 'medium', patientName: '孙某某', bedNo: '02-09',
    patientMrn: '100012349', deptName: '心血管内科',
    primaryDiagnosis: '不稳定心绞痛', attendingPhysician: '刘大夫',
    createdAt: '2026-05-18T16:20:00Z',
    link: '/adverse-events',
    origins: [
      { type: 'dispatch', label: 'ADR 24h 回访',  detail: '系统定时派单：昨日由你上报的 ADR，24h 后自动回访' },
    ],
  },
  {
    id: 12005, type: 'discharge_education',
    title: '出院教育材料待发送',
    description: 'AI 已生成材料，需药师审核后发送',
    patientName: '钱某某', bedNo: '04-05',
    patientMrn: '100012348', deptName: '心血管内科',
    primaryDiagnosis: '冠心病 PCI 术后', attendingPhysician: '李大夫',
    createdAt: '2026-05-19T08:00:00Z',
    link: '/discharge-education',
    origins: [
      { type: 'dept',     label: '分管心内科', detail: '你分管心血管内科' },
      { type: 'dispatch', label: '出院前 24h', detail: '系统定时派单：HIS 出院申请单生成后 24h 触发' },
    ],
  },
];

// 报告
export const reports: ReportItem[] = [
  {
    id: 13001,
    reportNo: 'RPT-2026-0042',
    version: 1.0,
    title: '王某某 抗菌药物合理性评估报告',
    type: 'pharmacy_consultation', agentName: '药学会诊',
    patientName: '王某某', patientId: 30001,
    creatorName: '张药师',
    reviewerName: '王主任', reviewedAt: '2026-05-18T10:55:00Z',
    publishedBy: '王主任',
    deptName: '心内科',
    status: 'published',
    createdAt: '2026-05-18T10:35:00Z', publishedAt: '2026-05-18T11:00:00Z',
    summary: '患者 eGFR 28，万古霉素剂量调整为 1g q24h，建议第 3 剂前监测谷浓度...',
    sections: [
      {
        title: '会诊缘由',
        paragraphs: [
          { type: 'text', text: '患者王某某，男，68 岁，诊断急性 NSTEMI 合并院内获得性肺炎（HAP），现使用万古霉素 1g q12h iv 抗 MRSA 治疗。入院第 3 日复查肾功能 eGFR 由 52 降至 28 ml/min/1.73m²（CKD-EPI），主治医师申请药学会诊评估抗菌药物方案合理性。' },
          { type: 'text', text: '本次会诊重点关注：万古霉素剂量与肾功能匹配性、TDM 计划、潜在药物相互作用、以及联合用药的总体安全性。' },
        ],
      },
      {
        title: '患者基本情况',
        paragraphs: [
          { type: 'list', items: [
            '主要诊断：急性非 ST 段抬高型心肌梗死（NSTEMI）；院内获得性肺炎（HAP）',
            '既往史：高血压 10 年、2 型糖尿病 8 年、慢性肾病 3 期',
            '过敏史：否认药物及食物过敏史',
            '当前用药：万古霉素 1g q12h iv、阿托伐他汀 40mg qn po、红霉素 0.25g q6h po、阿司匹林 100mg qd po、氯吡格雷 75mg qd po',
            '关键实验室：SCr 285 μmol/L，eGFR 28 ml/min，K 4.2 mmol/L，WBC 13.8×10⁹/L，CRP 86 mg/L',
          ] },
        ],
      },
      {
        title: '评估与分析',
        paragraphs: [
          { type: 'text', text: '依据《抗微生物治疗指南（桑福德 2024）》及《万古霉素治疗药物监测中国专家共识（2020）》，重度肾功能不全（eGFR < 30）患者万古霉素维持剂量推荐为 15-20 mg/kg q24h，并需在第 2 剂前（达稳态前）测定谷浓度，目标 15-20 μg/mL。当前 1g q12h 方案存在显著剂量过高风险，可能引发急性肾损伤（VAN-AKI）加重。' },
          { type: 'text', text: '此外，患者同时口服红霉素与阿托伐他汀。红霉素为强效 CYP3A4 抑制剂，与阿托伐他汀联用可使后者血药浓度升高 4-10 倍，显著增加横纹肌溶解风险（FDA 黑框警示）。' },
        ],
      },
      {
        title: '建议与方案',
        paragraphs: [
          { type: 'list', items: [
            '调整万古霉素剂量为 1g q24h iv，下一剂改为次日同一时间给药',
            '于第 3 剂给药前 30 分钟内测定万古霉素血药谷浓度（目标 15-20 μg/mL）',
            '将红霉素替换为左氧氟沙星 500mg qd iv（覆盖肺炎链球菌及非典型病原）',
            '若必须保留红霉素，则阿托伐他汀临时减量至 10mg qn 或改为瑞舒伐他汀 5mg qn',
            '密切监测 SCr、CK、肝功，每 48h 复查一次；监测 24h 尿量',
          ] },
        ],
      },
      {
        title: '随访与监测',
        paragraphs: [
          { type: 'text', text: '本会诊意见已与床位医生刘大夫沟通并达成一致。临床药师将于次日 09:00 上线查房随访，重点核查谷浓度结果与肾功能恢复情况；72 小时后复评抗菌方案是否需要进一步降阶梯。' },
        ],
      },
    ],
    audit: [
      { action: '创建',     by: '张药师', at: '2026-05-18T10:35:00Z' },
      { action: '提交审核', by: '张药师', at: '2026-05-18T10:48:00Z' },
      { action: '审核通过', by: '王主任', at: '2026-05-18T10:55:00Z', comment: '建议合理，同意发布，建议同步推送至 ICU 药师工作站。' },
      { action: '发布',     by: '王主任', at: '2026-05-18T11:00:00Z' },
    ],
    references: [
      { type: '指南',   name: '《抗微生物治疗指南》',                detail: '桑福德指南 2024 版，p.142' },
      { type: '指南',   name: '《万古霉素治疗药物监测中国专家共识》', detail: '2020 版，中华医学会临床药学分会' },
      { type: '文献',   name: 'Rybak M.J. Therapeutic monitoring of vancomycin in adults', detail: 'AJHP 2020;77(11):835-864' },
      { type: 'AI 模型', name: 'Qwen2.5-Pharm-72B',                  detail: '药学推理模型 · prompt v1.3' },
    ],
    viewCount: 156, downloadCount: 28,
  },
  {
    id: 13002,
    reportNo: 'RPT-2026-0038',
    version: 1.1,
    title: '心内 ICU 抗菌药使用月度专项点评',
    type: 'special_review', agentName: '医嘱点评',
    cohortName: '心内 ICU 抗菌药患者', cohortId: 40005,
    creatorName: '王主任',
    reviewerName: '陈主任', reviewedAt: '2026-05-16T08:30:00Z',
    publishedBy: '陈主任',
    deptName: '心内科',
    status: 'published',
    createdAt: '2026-05-15T14:00:00Z', publishedAt: '2026-05-16T09:00:00Z',
    summary: '本月共审核 138 例，不合格率 5.2%，主要问题为剂量未根据 eGFR 调整...',
    sections: [
      {
        title: '点评范围与方法',
        paragraphs: [
          { type: 'text', text: '本次点评覆盖 2026 年 4 月 1 日至 4 月 30 日心血管内科 ICU 全部出院/转科病例中涉及抗菌药物使用的医嘱，共 138 例，使用 AI 医嘱点评智能体执行初筛，再由 2 名高级药师交叉复核。' },
          { type: 'text', text: '点评维度包含：用药指征、品种选择、给药剂量、给药途径、用药疗程、配伍禁忌、特殊人群剂量调整、TDM 完成度共 8 项。' },
        ],
      },
      {
        title: '总体结果',
        paragraphs: [
          { type: 'list', items: [
            '审核病例总数：138 例',
            '完全合格：131 例，合格率 94.8%',
            '不合格：7 例，不合格率 5.2%（较 3 月下降 1.4 个百分点）',
            '使用强度（DDDs/100 床日）：62.4，控制在目标值 65 以内',
          ] },
        ],
      },
      {
        title: '不合格项分布',
        paragraphs: [
          { type: 'list', items: [
            '剂量未根据 eGFR 调整：4 例（57%），主要涉及万古霉素、美罗培南',
            '抗菌药特殊使用级未取得会诊单：2 例（29%）',
            '术前预防用药超 24 小时：1 例（14%）',
          ] },
        ],
      },
      {
        title: '改进建议',
        paragraphs: [
          { type: 'list', items: [
            '将"eGFR < 30 自动触发药师审方"规则上线到 CPOE，目前已在 UAT',
            '5 月起加强对住培医师"特殊使用级抗菌药申请流程"专项培训',
            '每周五专科药师巡视 ICU，主动核对长程用药患者',
          ] },
        ],
      },
    ],
    audit: [
      { action: '创建',     by: '王主任', at: '2026-05-15T14:00:00Z' },
      { action: '提交审核', by: '王主任', at: '2026-05-15T17:20:00Z' },
      { action: '审核通过', by: '陈主任', at: '2026-05-16T08:30:00Z' },
      { action: '发布',     by: '陈主任', at: '2026-05-16T09:00:00Z' },
    ],
    references: [
      { type: '指南',   name: '《抗菌药物临床应用指导原则》', detail: '国卫办医发〔2015〕43 号' },
      { type: '数据源', name: 'CDR-医嘱事实表',              detail: 'snapshot 2026-05-01' },
      { type: 'AI 模型', name: 'Qwen2.5-Pharm-72B',          detail: '点评 prompt v2.1' },
    ],
    viewCount: 312, downloadCount: 64,
  },
  {
    id: 13003,
    reportNo: 'RPT-2026-0051',
    version: 1.0,
    title: '李某某 慢病用药 MTM 计划',
    type: 'mtm_plan', agentName: '药物治疗管理（MTM）',
    patientName: '李某某', patientId: 30002,
    creatorName: '张药师',
    deptName: '心内科',
    status: 'pending_review',
    createdAt: '2026-05-19T07:30:00Z',
    summary: '患者高血压+房颤长期用药，AI 识别出 2 处可优化点（华法林剂量、CYP2C9 基因型考虑）...',
    sections: [
      {
        title: '患者用药全景',
        paragraphs: [
          { type: 'text', text: '李某某，男，72 岁，主要诊断：持续性房颤、高血压 3 级（极高危）、2 型糖尿病。当前长期用药 7 种：华法林 3mg qd、美托洛尔缓释片 47.5mg qd、缬沙坦 80mg qd、二甲双胍 0.5g tid、阿托伐他汀 20mg qn、奥美拉唑 20mg qd、阿司匹林 100mg qd。' },
        ],
      },
      {
        title: '识别的用药问题',
        paragraphs: [
          { type: 'list', items: [
            '问题 1：华法林 + 阿司匹林联用，CHA₂DS₂-VASc 4 分、HAS-BLED 3 分，出血风险偏高',
            '问题 2：CYP2C9*3 杂合子（基因检测报告 2025-12-15），华法林敏感性增加，目前 INR 波动 2.8-3.6',
            '问题 3：奥美拉唑长期使用未评估必要性，可能影响氯吡格雷代谢（虽未联用）',
          ] },
        ],
      },
      {
        title: 'MTM 干预计划',
        paragraphs: [
          { type: 'list', items: [
            '建议与心内科主诊医师沟通，停用阿司匹林（CHA₂DS₂-VASc 已达标抗凝指征）',
            '华法林剂量根据 CYP2C9*3 基因型下调至 2.5mg qd，复查 INR 间隔 3-5 天',
            '奥美拉唑评估停用或减量为 10mg qd',
            '建立家庭 INR 自测档案，目标 2.0-2.5（年龄 > 70 岁）',
          ] },
        ],
      },
      {
        title: '随访安排',
        paragraphs: [
          { type: 'text', text: '出院后 7、14、30 天电话随访，重点询问出血/血栓事件、INR 数值、用药依从性；3 个月内门诊药师面诊一次。' },
        ],
      },
    ],
    audit: [
      { action: '创建',     by: '张药师', at: '2026-05-19T07:30:00Z' },
      { action: '提交审核', by: '张药师', at: '2026-05-19T08:15:00Z' },
    ],
    references: [
      { type: '指南',   name: '《心房颤动诊断和治疗中国指南 2023》', detail: '中华医学会心血管病学分会' },
      { type: '文献',   name: 'Johnson J.A. CPIC guideline for warfarin', detail: 'Clin Pharmacol Ther 2017;102(3):397-404' },
      { type: 'AI 模型', name: 'Qwen2.5-Pharm-72B',                detail: 'MTM prompt v1.2' },
    ],
    viewCount: 5, downloadCount: 0,
  },
  {
    id: 13004,
    reportNo: 'RPT-2026-0019',
    version: 2.0,
    title: '4 月新药引进评估：替沙诺单抗',
    type: 'drug_evaluation', agentName: '新药引进评估',
    creatorName: '陈主任',
    reviewerName: '李院长', reviewedAt: '2026-05-04T16:00:00Z',
    publishedBy: '李院长',
    deptName: '药学部',
    status: 'published',
    createdAt: '2026-04-28T15:00:00Z', publishedAt: '2026-05-05T10:00:00Z',
    summary: '替沙诺单抗用于晚期非小细胞肺癌二线治疗，AI 综合评估建议准入，给定治疗优先级 B2 等级...',
    sections: [
      {
        title: '药品基本信息',
        paragraphs: [
          { type: 'list', items: [
            '通用名：替沙诺单抗注射液（Tisanozumab）',
            '商品名：泰沙诺',
            '生产企业：A 制药',
            '规格：100mg/10mL',
            '适应症：既往含铂化疗失败的局部晚期或转移性非小细胞肺癌（NSCLC）二线治疗',
            '医保状态：2025 国谈乙类，限二线及以上 NSCLC',
          ] },
        ],
      },
      {
        title: '有效性证据',
        paragraphs: [
          { type: 'text', text: 'III 期临床试验 ATLAS-Lung 2 显示，相较多西他赛，替沙诺单抗组 mOS 提升 4.2 个月（11.8 vs 7.6 月，HR 0.72，p<0.001），mPFS 提升 2.1 个月。亚组分析示 PD-L1 ≥ 50% 患者获益最显著。' },
        ],
      },
      {
        title: '安全性评估',
        paragraphs: [
          { type: 'list', items: [
            '常见 AE：乏力（28%）、皮疹（19%）、甲状腺功能减退（11%）',
            '免疫相关 AE（irAE）≥3 级：6.2%，主要为肺炎、肝炎',
            '需具备 irAE 处置预案及多学科 MDT 协作机制',
          ] },
        ],
      },
      {
        title: '经济性与建议',
        paragraphs: [
          { type: 'text', text: '医保支付价 ¥2,640/100mg，按 3mg/kg q3w 给药，月度自付负担约 ¥6,800（70kg 患者）。预算影响分析显示首年新增院内支出约 ¥186 万。AI 综合评估给定准入优先级 B2（建议引进，限肿瘤科使用）。' },
        ],
      },
      {
        title: '准入决议',
        paragraphs: [
          { type: 'text', text: '经药事管理与药物治疗学委员会 2026 年 5 月 4 日会议表决（赞成 11 票、反对 0 票、弃权 1 票），同意将替沙诺单抗纳入院内目录，限定肿瘤内科及呼吸内科开处，每例需 MDT 会诊单。' },
        ],
      },
    ],
    audit: [
      { action: '创建',     by: '陈主任', at: '2026-04-28T15:00:00Z' },
      { action: '提交审核', by: '陈主任', at: '2026-05-03T10:00:00Z' },
      { action: '审核通过', by: '李院长', at: '2026-05-04T16:00:00Z', comment: '建议提交院药事会表决。' },
      { action: '发布',     by: '李院长', at: '2026-05-05T10:00:00Z' },
    ],
    references: [
      { type: '文献',   name: 'ATLAS-Lung 2 trial: Tisanozumab in 2L NSCLC', detail: 'NEJM 2025;392(8):721-732' },
      { type: '指南',   name: '《CSCO 非小细胞肺癌诊疗指南 2025》',          detail: '中国临床肿瘤学会' },
      { type: '数据源', name: '国家医保谈判药品目录 2025',                   detail: '国家医保局' },
    ],
    viewCount: 487, downloadCount: 92,
  },
  {
    id: 13005,
    reportNo: 'RPT-2026-0025',
    version: 1.0,
    title: 'ADR 风险信号挖掘 - 2026 年 4 月',
    type: 'adr_signal', agentName: '药品不良反应风险信号挖掘',
    cohortName: '4 月全院 ADR 上报', cohortId: 40012,
    creatorName: '系统',
    reviewerName: '王主任', reviewedAt: '2026-05-02T08:20:00Z',
    publishedBy: '王主任',
    deptName: '药学部',
    status: 'published',
    createdAt: '2026-05-02T08:00:00Z', publishedAt: '2026-05-02T08:30:00Z',
    summary: '挖掘出 3 条风险信号：注射用××升压药与胺碘酮联用 QT 延长 (8 例)...',
    sections: [
      {
        title: '数据范围',
        paragraphs: [
          { type: 'text', text: '本期挖掘基于 2026 年 4 月全院 ADR 自发上报数据，共纳入有效报告 142 份，覆盖药品 67 种、患者 138 例。采用比例报告比（PRR）+ 信息成分（IC）双信号检测算法。' },
        ],
      },
      {
        title: '识别的风险信号',
        paragraphs: [
          { type: 'list', items: [
            '信号 1（强）：注射用去甲肾上腺素 + 胺碘酮 → QT 延长，n=8，PRR=4.8，IC=2.1',
            '信号 2（中）：左氧氟沙星 → 跟腱炎，n=5，年龄均 > 65 岁',
            '信号 3（中）：奥美拉唑 + 氯吡格雷 → 缺血事件，n=3（需进一步病例对照）',
          ] },
        ],
      },
      {
        title: '处置建议',
        paragraphs: [
          { type: 'list', items: [
            '信号 1：CPOE 增加该联用提醒，所有联用病例 q4h 监测 QTc',
            '信号 2：在老年科与骨科推送左氧氟沙星老年慎用提示',
            '信号 3：药学部牵头开展为期 3 个月的病例对照研究',
          ] },
        ],
      },
    ],
    audit: [
      { action: '创建',     by: '系统',   at: '2026-05-02T08:00:00Z' },
      { action: '提交审核', by: '系统',   at: '2026-05-02T08:05:00Z' },
      { action: '审核通过', by: '王主任', at: '2026-05-02T08:20:00Z' },
      { action: '发布',     by: '王主任', at: '2026-05-02T08:30:00Z' },
    ],
    references: [
      { type: '数据源', name: 'CDR-ADR 上报事实表', detail: 'snapshot 2026-05-01' },
      { type: '文献',   name: 'Bate A. Quantitative signal detection using spontaneous ADR reports', detail: 'Pharmacoepidemiol Drug Saf 2009;18:427-436' },
      { type: 'AI 模型', name: 'Signal-Mining-v2',  detail: 'PRR+IC 双信号 prompt v1.0' },
    ],
    viewCount: 234, downloadCount: 41,
  },
  {
    id: 13006,
    reportNo: 'RPT-2026-0033',
    version: 1.0,
    title: '慢病随访月度报告 - 抗凝患者',
    type: 'chronic_disease_followup', agentName: '慢病用药管理',
    cohortName: '出院抗凝患者（华法林+利伐沙班）', cohortId: 40020,
    creatorName: '张药师',
    reviewerName: '王主任', reviewedAt: '2026-05-13T08:30:00Z',
    publishedBy: '王主任',
    deptName: '心内科',
    status: 'published',
    createdAt: '2026-05-12T16:00:00Z', publishedAt: '2026-05-13T09:00:00Z',
    summary: '本月随访 86 例，依从性 78%，发现 3 例 INR 超标，2 例已干预...',
    sections: [
      {
        title: '随访总览',
        paragraphs: [
          { type: 'list', items: [
            '随访人群：出院后 30 天内的抗凝患者（华法林 + 利伐沙班）',
            '本月有效随访：86 例（华法林 52 例 / 利伐沙班 34 例）',
            '完成率：91.5%（86/94）',
            '平均依从性：78%（华法林 73%，利伐沙班 84%）',
          ] },
        ],
      },
      {
        title: '关键发现',
        paragraphs: [
          { type: 'list', items: [
            '3 例 INR > 4.0：均为华法林组，2 例已经门诊调整剂量，1 例失访已通过家属联系',
            '1 例利伐沙班出血事件（牙龈出血）：已停药并复查血常规',
            '8 例自述漏服 ≥ 2 次/周：均推送依从性教育短信',
          ] },
        ],
      },
      {
        title: '改进措施',
        paragraphs: [
          { type: 'list', items: [
            '为华法林患者增设家庭 INR 自测仪租赁服务',
            '随访话术新增"出血/血栓信号自查清单"',
            '失访阈值由 14 天前移至 7 天',
          ] },
        ],
      },
    ],
    audit: [
      { action: '创建',     by: '张药师', at: '2026-05-12T16:00:00Z' },
      { action: '提交审核', by: '张药师', at: '2026-05-12T17:30:00Z' },
      { action: '审核通过', by: '王主任', at: '2026-05-13T08:30:00Z' },
      { action: '发布',     by: '王主任', at: '2026-05-13T09:00:00Z' },
    ],
    references: [
      { type: '指南',   name: '《心房颤动诊断和治疗中国指南 2023》', detail: '抗凝管理章节' },
      { type: '数据源', name: 'CDR-随访记录表',                       detail: 'snapshot 2026-05-12' },
    ],
    viewCount: 178, downloadCount: 36,
  },
  {
    id: 13007,
    reportNo: 'RPT-2026-0055',
    version: 1.0,
    title: '5 月医嘱点评（抗菌药专项）',
    type: 'special_review', agentName: '医嘱点评',
    cohortName: '5 月全院抗菌药医嘱', cohortId: 40021,
    creatorName: '王主任',
    deptName: '药学部',
    status: 'draft',
    createdAt: '2026-05-19T09:00:00Z',
    summary: '5 月共审核 2415 条抗菌药医嘱，不合格 124 条 (5.1%)...',
    sections: [
      {
        title: '点评范围',
        paragraphs: [
          { type: 'text', text: '覆盖 2026 年 5 月 1 日至当前（5 月 19 日）全院所有住院抗菌药物医嘱，使用医嘱点评智能体执行 AI 初筛，人工抽样复核 10%。' },
        ],
      },
      {
        title: '初步数据',
        paragraphs: [
          { type: 'list', items: [
            '审核医嘱总数：2,415 条',
            'AI 标记可疑：186 条（7.7%）',
            '人工复核确认不合格：124 条（5.1%）',
            '主要问题分类：剂量不当 58 条、品种选择不当 32 条、疗程不当 21 条、其他 13 条',
          ] },
        ],
      },
      {
        title: '待补充',
        paragraphs: [
          { type: 'text', text: '草稿状态，待月底完成全月数据复盘后补充：科室分布、特殊使用级抗菌药专项、与 4 月对比趋势、具体典型案例。' },
        ],
      },
    ],
    audit: [
      { action: '创建', by: '王主任', at: '2026-05-19T09:00:00Z' },
    ],
    references: [
      { type: '指南',   name: '《抗菌药物临床应用指导原则》', detail: '国卫办医发〔2015〕43 号' },
      { type: '数据源', name: 'CDR-医嘱事实表',              detail: 'live' },
    ],
    viewCount: 2, downloadCount: 0,
  },
];
