// 37 个药学智能体清单（按四阶段 + Excel 10 大类组织）
// 数据来源：协和药学部《药学智能体建设需求征询表》
export const agents = [
    // ============================================================================
    // 一、临床药学核心工作（9 个）
    // ============================================================================
    {
        id: 1, code: 'pharmacy_round', name: '药学查房',
        category: '临床药学核心', stages: ['inpatient'],
        description: '药师查房助手：总结患者病情，审查患者过去 24h 的所有医疗数据，审核住院患者用药方案，筛查不合理用药',
        currentVersion: 3.2, status: 'active', triggerTypes: ['cron', 'manual'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 5,
        invocations7d: 247, acceptanceRate: 0.89, avgDurationMs: 12500, priority: 'P0',
    },
    {
        id: 2, code: 'pharmacy_monitor', name: '药学监护',
        category: '临床药学核心', stages: ['inpatient'],
        description: '对重点患者（重症、老年、肝肾异常、多药联用）用药评估，监测疗效、不良反应、用药依从性',
        currentVersion: 2.4, status: 'active', triggerTypes: ['event', 'cohort'],
        triggerEvent: 'observation_critical_value',
        model: 'Qwen2.5-32B-Instruct', toolCount: 4,
        invocations7d: 612, acceptanceRate: 0.92, avgDurationMs: 4200, priority: 'P0',
    },
    {
        id: 3, code: 'pharmacy_consultation', name: '药学会诊',
        category: '临床药学核心', stages: ['inpatient'],
        description: '患者病情评估，分析复杂用药方案，分析药物相互作用、剂量适配，给出用药方案，出具书面药学会诊报告',
        currentVersion: 1.5, status: 'active', triggerTypes: ['manual'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 6,
        invocations7d: 38, acceptanceRate: 0.95, avgDurationMs: 18000, priority: 'P1',
    },
    {
        id: 4, code: 'mdt_consultation', name: 'MDT 多学科会诊',
        category: '临床药学核心', stages: ['inpatient'],
        description: '全面总结患者病情，从药学角度优化治疗方案，同时把控用药安全与经济性',
        currentVersion: 1.0, status: 'testing', triggerTypes: ['manual'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 5,
        invocations7d: 7, avgDurationMs: 22000, priority: 'P1',
    },
    {
        id: 5, code: 'order_review_realtime', name: '医嘱审核 & 实时干预',
        category: '临床药学核心', stages: ['inpatient'],
        description: '实时审核长期/临时医嘱，筛查超剂量、重复用药、禁忌配伍、溶媒不当等，及时提醒药师，人工审核后完成',
        currentVersion: 4.1, status: 'active', triggerTypes: ['event'],
        triggerEvent: 'medication_order_created',
        model: 'Qwen2.5-32B-Instruct', toolCount: 8,
        invocations7d: 8762, acceptanceRate: 0.87, avgDurationMs: 2400, priority: 'P0',
    },
    {
        id: 6, code: 'individualized_dosing', name: '个体化给药方案制定',
        category: '临床药学核心', stages: ['inpatient'],
        description: '结合年龄、体重、肝肾功能、基因检测、血药浓度等患者个体化信息，调整给药剂量、频次、疗程',
        currentVersion: 2.0, status: 'active', triggerTypes: ['manual', 'event'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 6,
        invocations7d: 156, acceptanceRate: 0.94, avgDurationMs: 5800, priority: 'P0',
    },
    {
        id: 7, code: 'medication_therapy_mgmt', name: '药物治疗管理（MTM）',
        category: '临床药学核心', stages: ['inpatient', 'post_discharge'],
        description: '梳理患者全部用药，排查重复用药、无效用药、用药误区，制定个人用药计划并随访',
        currentVersion: 1.3, status: 'active', triggerTypes: ['manual', 'cohort'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 5,
        invocations7d: 89, acceptanceRate: 0.91, avgDurationMs: 8800, priority: 'P0',
    },
    {
        id: 8, code: 'medication_reconciliation', name: '用药重整',
        category: '临床药学核心', stages: ['admission', 'discharge'],
        description: '入院 / 转科 / 出院医嘱重整与用药梳理',
        currentVersion: 2.1, status: 'active', triggerTypes: ['event'],
        triggerEvent: 'encounter_created',
        model: 'Qwen2.5-32B-Instruct', toolCount: 4,
        invocations7d: 412, acceptanceRate: 0.93, avgDurationMs: 4500, priority: 'P0',
    },
    {
        id: 9, code: 'perioperative_med', name: '围术期用药指导',
        category: '临床药学核心', stages: ['admission', 'inpatient'],
        description: '术前、术后用药指导与监护',
        currentVersion: 1.0, status: 'canary', canaryPct: 50, triggerTypes: ['event'],
        triggerEvent: 'surgery_scheduled',
        model: 'Qwen2.5-32B-Instruct', toolCount: 4,
        invocations7d: 28, avgDurationMs: 6200, priority: 'P1',
    },
    // ============================================================================
    // 二、处方 & 医嘱点评（7 个）
    // ============================================================================
    {
        id: 10, code: 'prescription_review', name: '处方点评（门/急/专项）',
        category: '处方医嘱点评', stages: ['cross_stage'],
        description: '门诊、急诊、专项处方点评，点评适应证、用法用量、疗程、相互作用合理性，统计不合格率，给出点评报告',
        currentVersion: 1.8, status: 'active', triggerTypes: ['cron'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 3,
        invocations7d: 4, acceptanceRate: 0.98, avgDurationMs: 180000, priority: 'P1',
    },
    {
        id: 11, code: 'order_review_batch', name: '医嘱点评',
        category: '处方医嘱点评', stages: ['cross_stage'],
        description: '点评抗菌药、辅助药、质子泵抑制剂、血液制品、营养等用药合理性，汇总问题给出点评报告',
        currentVersion: 1.5, status: 'active', triggerTypes: ['cron'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 3,
        invocations7d: 4, avgDurationMs: 240000, priority: 'P0',
    },
    {
        id: 12, code: 'pre_audit_rules', name: '处方前置审核维护',
        category: '处方医嘱点评', stages: ['cross_stage'],
        description: '维护审方规则库，设置禁忌、配伍、剂量、年龄拦截规则，定期优化规则、降低拦截误判率',
        currentVersion: 1.2, status: 'active', triggerTypes: ['manual'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 2,
        invocations7d: 12, priority: 'P1',
    },
    {
        id: 13, code: 'long_prescription_review', name: '长期处方 & 大处方点评',
        category: '处方医嘱点评', stages: ['cross_stage'],
        description: '点评长期处方是否合理，是否有超长疗程、超大金额、无指征用药，重点管控慢病、辅助用药超常开具',
        currentVersion: 1.0, status: 'active', triggerTypes: ['cron'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 3,
        invocations7d: 1, priority: 'P1',
    },
    {
        id: 14, code: 'special_review', name: '用药医嘱专项点评',
        category: '处方医嘱点评', stages: ['cross_stage'],
        description: '按季度/月度开展专项督查，聚焦重点药品、重点科室进行点评，形成点评报表及质控评分',
        currentVersion: 1.0, status: 'active', triggerTypes: ['cron'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 3,
        invocations7d: 1, priority: 'P1',
    },
    {
        id: 15, code: 'perioperative_antibiotic_review', name: '围手术期抗菌药点评',
        category: '处方医嘱点评', stages: ['inpatient'],
        description: '点评术前预防用药时机、疗程、选药、剂量，纠正延长预防用药、选药不当等问题',
        currentVersion: 1.6, status: 'active', triggerTypes: ['event'],
        triggerEvent: 'surgery_completed',
        model: 'Qwen2.5-32B-Instruct', toolCount: 4,
        invocations7d: 87, acceptanceRate: 0.91, avgDurationMs: 5400, priority: 'P0',
    },
    {
        id: 16, code: 'restricted_antibiotic_review', name: '特殊使用级抗菌药点评',
        category: '处方医嘱点评', stages: ['inpatient'],
        description: '点评特殊使用级抗菌药，评估感染指征、病原学依据，审批是否同意使用及疗程',
        currentVersion: 1.4, status: 'active', triggerTypes: ['event', 'manual'],
        triggerEvent: 'restricted_antibiotic_ordered',
        model: 'Qwen2.5-32B-Instruct', toolCount: 5,
        invocations7d: 42, acceptanceRate: 0.96, avgDurationMs: 7200, priority: 'P0',
    },
    // ============================================================================
    // 三、药品评价 & 遴选类（5 个）
    // ============================================================================
    {
        id: 17, code: 'drug_comprehensive_eval', name: '药品临床综合评价',
        category: '药品评价遴选', stages: ['cross_stage'],
        description: '从安全性、有效性、经济性、适宜性、可及性多维度评价，形成药品综合评价报告',
        currentVersion: 1.0, status: 'active', triggerTypes: ['manual', 'cron'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 4,
        invocations7d: 2, avgDurationMs: 360000, priority: 'P0',
    },
    {
        id: 18, code: 'new_drug_eval', name: '新药引进评估',
        category: '药品评价遴选', stages: ['cross_stage'],
        description: '审核新药适应症、循证证据、价格、替代品种，对比院内现有药品，给出准入/暂缓建议',
        currentVersion: 1.0, status: 'active', triggerTypes: ['manual'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 4,
        invocations7d: 1, priority: 'P1',
    },
    {
        id: 19, code: 'drug_phaseout_eval', name: '药品淘汰清退评价',
        category: '药品评价遴选', stages: ['cross_stage'],
        description: '规范同一通用名品规数量，精简重复剂型、规格，评估长期低效、不良反应多、性价比低、可替代药品',
        currentVersion: 0.5, status: 'testing', triggerTypes: ['cron'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 3,
        invocations7d: 0, priority: 'P2',
    },
    {
        id: 20, code: 'centralized_procurement', name: '集采药品管理',
        category: '药品评价遴选', stages: ['cross_stage'],
        description: '根据科室用药情况分配集采任务量，统计每月各科室集采药品完成情况',
        currentVersion: 1.1, status: 'active', triggerTypes: ['cron'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 2,
        invocations7d: 1, priority: 'P1',
    },
    {
        id: 21, code: 'essential_drug_eval', name: '基药 & 医保药品使用评价',
        category: '药品评价遴选', stages: ['cross_stage'],
        description: '统计基药配备率、使用率，监测医保药品合规使用，管控医保违规用药',
        currentVersion: 1.0, status: 'active', triggerTypes: ['cron'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 2,
        invocations7d: 1, priority: 'P1',
    },
    // ============================================================================
    // 四、药品不良反应 & 用药安全（2 个）
    // ============================================================================
    {
        id: 22, code: 'adr_monitor', name: 'ADR 监测上报与评价',
        category: '用药安全ADR', stages: ['inpatient', 'admission'],
        description: '主动识别药品不良反应，总结发生过程，进行关联性评价',
        currentVersion: 1.7, status: 'active', triggerTypes: ['event'],
        triggerEvent: 'observation_critical_value',
        model: 'Qwen2.5-32B-Instruct', toolCount: 5,
        invocations7d: 124, acceptanceRate: 0.88, avgDurationMs: 5600, priority: 'P0',
    },
    {
        id: 23, code: 'adr_signal_mining', name: '药品不良反应风险信号挖掘',
        category: '用药安全ADR', stages: ['cross_stage'],
        description: '从全院 ADR 数据中挖掘群体性风险信号',
        currentVersion: 0.8, status: 'testing', triggerTypes: ['cron'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 3,
        invocations7d: 4, priority: 'P2',
    },
    // ============================================================================
    // 五、用药教育 & 科普宣教（5 个）
    // ============================================================================
    {
        id: 24, code: 'outpatient_consultation', name: '门诊用药咨询',
        category: '用药教育', stages: ['post_discharge'],
        description: '给出咨询药品的用法用量、服药时间、忌口、不良反应处理、药物相互作用，药品贮存等用药注意事项',
        currentVersion: 1.5, status: 'active', triggerTypes: ['manual'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 3,
        invocations7d: 218, acceptanceRate: 0.94, avgDurationMs: 4200, priority: 'P1',
    },
    {
        id: 25, code: 'discharge_education', name: '患者用药教育',
        category: '用药教育', stages: ['discharge'],
        description: '出院带药交代用法用量、疗程、复诊时间、漏服处理、不良反应处理、生活方式注意事项',
        currentVersion: 2.0, status: 'canary', canaryPct: 50, triggerTypes: ['event'],
        triggerEvent: 'encounter_discharge_planned',
        model: 'Qwen2.5-32B-Instruct', toolCount: 2,
        invocations7d: 89, avgDurationMs: 8500, priority: 'P0',
    },
    {
        id: 26, code: 'chronic_disease_mgmt', name: '慢病用药管理',
        category: '用药教育', stages: ['post_discharge'],
        description: '随访：高血压、糖尿病、冠心病、脑梗、抗凝患者长期用药指导，随访用药依从性，形成分析报告',
        currentVersion: 1.2, status: 'active', triggerTypes: ['cron', 'cohort'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 4,
        invocations7d: 156, acceptanceRate: 0.89, avgDurationMs: 6800, priority: 'P1',
    },
    {
        id: 27, code: 'pregnancy_lactation_med', name: '孕哺期 / 儿童用药指导',
        category: '用药教育', stages: ['discharge'],
        description: '分析评估用药安全性，规避致畸、哺乳期分泌药物，给出用法用量、疗程、复诊时间、漏服处理',
        currentVersion: 1.0, status: 'active', triggerTypes: ['event'],
        triggerEvent: 'pregnant_patient_admitted',
        model: 'Qwen2.5-32B-Instruct', toolCount: 4,
        invocations7d: 8, acceptanceRate: 0.95, avgDurationMs: 7400, priority: 'P1',
    },
    {
        id: 28, code: 'pediatric_med', name: '儿童用药指导',
        category: '用药教育', stages: ['discharge'],
        description: '分析评估用药安全性，根据儿童体重核查用药剂量。给出精准的用法用量、疗程、复诊时间、漏服处理',
        currentVersion: 1.0, status: 'active', triggerTypes: ['event'],
        triggerEvent: 'pediatric_patient_admitted',
        model: 'Qwen2.5-32B-Instruct', toolCount: 4,
        invocations7d: 5, acceptanceRate: 0.97, avgDurationMs: 6500, priority: 'P1',
    },
    // ============================================================================
    // 六、药学门诊专科服务（1 个）
    // ============================================================================
    {
        id: 29, code: 'specialty_pharmacy_clinic', name: '慢病/抗凝/肿瘤/老年药学门诊',
        category: '药学门诊', stages: ['post_discharge'],
        description: '根据不同专科建立不同的专科智能体分析门诊患者用药，优化多重用药方案，抗凝药剂量调整、慢病用药随访',
        currentVersion: 0.5, status: 'testing', triggerTypes: ['manual'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 5,
        invocations7d: 3, priority: 'P2',
    },
    // ============================================================================
    // 七、PIVAS & 营养制剂（2 个）
    // ============================================================================
    {
        id: 30, code: 'pivas_review', name: '静配用药医嘱审核',
        category: 'PIVAS营养', stages: ['inpatient'],
        description: '审核输液溶媒、配伍、浓度、输注时间，拦截禁忌配伍、不合理输液',
        currentVersion: 2.2, status: 'active', triggerTypes: ['event'],
        triggerEvent: 'pivas_order_created',
        model: 'Qwen2.5-32B-Instruct', toolCount: 4,
        invocations7d: 1856, acceptanceRate: 0.93, avgDurationMs: 1800, priority: 'P0',
    },
    {
        id: 31, code: 'nutrition_monitor', name: '肠内肠外营养药学监护',
        category: 'PIVAS营养', stages: ['inpatient'],
        description: '审核营养配方热量、蛋白、电解质、配伍稳定性，监测营养相关并发症',
        currentVersion: 1.0, status: 'canary', canaryPct: 30, triggerTypes: ['event'],
        triggerEvent: 'nutrition_order_created',
        model: 'Qwen2.5-32B-Instruct', toolCount: 4,
        invocations7d: 32, avgDurationMs: 4200, priority: 'P1',
    },
    // ============================================================================
    // 八、中药临床药学（3 个）
    // ============================================================================
    {
        id: 32, code: 'tcm_prescription_review', name: '中药处方 / 中成药点评',
        category: '中药临床', stages: ['inpatient', 'cross_stage'],
        description: '点评辨证论治、配伍禁忌、超剂量、疗程、中西药联用合理性，给出点评报告',
        currentVersion: 1.0, status: 'active', triggerTypes: ['cron', 'event'],
        triggerEvent: 'tcm_order_created',
        model: 'Qwen2.5-32B-Instruct', toolCount: 4,
        invocations7d: 67, acceptanceRate: 0.86, avgDurationMs: 5600, priority: 'P2',
    },
    {
        id: 33, code: 'tcm_round', name: '中医临床药学查房',
        category: '中药临床', stages: ['inpatient'],
        description: '参与中医科查房，评估中药饮片、中成药使用，规避中西药相互作用',
        currentVersion: 0.5, status: 'testing', triggerTypes: ['cron'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 3,
        invocations7d: 5, priority: 'P2',
    },
    {
        id: 34, code: 'tcm_comprehensive_eval', name: '中药临床综合评价',
        category: '中药临床', stages: ['cross_stage'],
        description: '评价中药、中成药安全性、疗效、价格、临床适配性，提出合理使用建议',
        currentVersion: 0.5, status: 'draft', triggerTypes: ['manual'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 3,
        invocations7d: 0, priority: 'P2',
    },
    // ============================================================================
    // 九、药事管控工作（3 个）
    // ============================================================================
    {
        id: 35, code: 'drug_inventory_mgmt', name: '药品管理',
        category: '药事管控', stages: ['cross_stage'],
        description: '监控药品有效期、异常增长药品动态监管',
        currentVersion: 1.5, status: 'active', triggerTypes: ['cron'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 2,
        invocations7d: 7, priority: 'P1',
    },
    {
        id: 36, code: 'centralized_procurement_monitor', name: '集采药品使用监管',
        category: '药事管控', stages: ['cross_stage'],
        description: '督导集采中选药品替代使用，监测不良反应、临床适配性，完成集采任务指标',
        currentVersion: 1.0, status: 'active', triggerTypes: ['cron'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 3,
        invocations7d: 1, priority: 'P1',
    },
    {
        id: 37, code: 'drg_dip_control', name: 'DRG/DIP 医保用药管控',
        category: '药事管控', stages: ['cross_stage'],
        description: '优化诊疗组用药结构，控制药占比、不合理耗材及药品费用，兼顾疗效与医保合规',
        currentVersion: 0.8, status: 'testing', triggerTypes: ['cron'],
        model: 'Qwen2.5-32B-Instruct', toolCount: 3,
        invocations7d: 4, priority: 'P1',
    },
];
// 按阶段分组的辅助函数
export function agentsByStage(stage) {
    return agents.filter((a) => a.stages.includes(stage));
}
// 按业务大类分组
export const businessCategories = [
    '临床药学核心', '处方医嘱点评', '药品评价遴选', '用药安全ADR',
    '用药教育', '药学门诊', 'PIVAS营养', '中药临床', '药事管控',
];
// 阶段信息（用于 UI）— 无 emoji，用 short code 表示
export const stageInfo = {
    admission: { label: '入院', color: '#0369a1', code: 'A' },
    inpatient: { label: '院中', color: '#2563eb', code: 'I' },
    discharge: { label: '出院', color: '#b45309', code: 'D' },
    post_discharge: { label: '院外', color: '#7c3aed', code: 'P' },
    cross_stage: { label: '跨阶段', color: '#64748b', code: 'X' },
};
