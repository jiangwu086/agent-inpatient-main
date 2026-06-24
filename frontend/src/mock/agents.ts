import type { AgentItem, AgentDailyStat } from '@/types';

// 37 个药学智能体清单（按四阶段 + Excel 10 大类组织）
// 数据来源：协和药学部《药学智能体建设需求征询表》

// ─── 工具：生成 14 天 daily stats ─────────────────────────────
function makeDailyStats(seed: number, baseInvocations: number, baseAcceptance = 0.9): AgentDailyStat[] {
  const out: AgentDailyStat[] = [];
  const now = new Date('2026-05-19');
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const dow = d.getDay();
    const weekendMul = dow === 0 || dow === 6 ? 0.55 : 1;
    const noise = ((seed * 31 + i * 17) % 27) / 100 - 0.135;
    const invocations = Math.max(0, Math.round(baseInvocations * weekendMul * (1 + noise)));
    const acceptanceRate = Math.min(0.99, Math.max(0.6, baseAcceptance + ((seed + i) % 9) / 100 - 0.04));
    const accepted = Math.round(invocations * acceptanceRate);
    out.push({
      date: d.toISOString().slice(0, 10),
      invocations,
      accepted,
      rejected: invocations - accepted,
      avgDurationMs: Math.round(2200 + (seed * 13 + i * 41) % 9000),
      tokenCost: Math.round(invocations * (900 + (seed * 7 + i * 23) % 1500)),
    });
  }
  return out;
}

const tinyStats = (seed: number, base: number) => makeDailyStats(seed, base, 0.88);

// ============================================================================
// 前 5 个智能体（id 1-5）：完整字段
// ============================================================================

export const agents: AgentItem[] = [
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
    ownerName: '张药师',
    createdAt: '2025-09-12T10:30:00Z',
    lastModifiedAt: '2026-05-15T16:20:00Z',
    temperature: 0.3, maxTokens: 4096,
    systemPrompt: `你是南充市中心医院心内 ICU 的资深临床药师，主攻心血管、抗凝、抗菌药物治疗。
你的任务是协助管床药师在每日上午查房前，对在院重点患者完成结构化的药学评估。

# 角色要求
1. 严谨：所有建议必须基于患者真实化验/医嘱/诊断数据，不臆测
2. 可追溯：每条建议必须给出证据（指南名称 / 出处 / 患者数据点）
3. 优先级：高危用药问题排在前面（剂量、配伍禁忌、肝肾不良）
4. 简洁：每条 finding 不超过 80 字，suggestion 不超过 60 字
5. 中文输出，专业术语保留英文缩写（如 eGFR、ALT、INR）

# 输出约束
严格按 outputSchema 输出 JSON，不要包含任何 markdown 标记或解释文字。`,
    promptTemplate: `请根据以下患者数据完成药学查房评估：

## 患者基本信息
姓名：{{patientName}}
年龄：{{patientAge}}
性别：{{patientGender}}
床号：{{bedNo}}
主治医师：{{attendingPhysician}}

## 临床信息
主要诊断：{{primaryDiagnosis}}
合并诊断：{{comorbidities}}
过敏史：{{allergies}}

## 关键化验（过去 72h）
eGFR：{{eGFR}} mL/min/1.73m²
ALT/AST：{{alt}}/{{ast}}
血肌酐：{{scr}}
血钾：{{potassium}}
INR：{{inr}}

## 当前医嘱
{{currentMedications}}

## 过去 24h 用药变更
{{medicationChanges}}

请重点评估：
1. 剂量是否需要按 eGFR/肝功能调整
2. 是否存在重复用药或配伍禁忌
3. 是否需要 TDM 监测
4. 抗凝/抗血小板是否需要根据 INR 调整`,
    inputSchema: JSON.stringify({
      type: 'object',
      required: ['patientName', 'patientAge', 'currentMedications'],
      properties: {
        patientName: { type: 'string' },
        patientAge: { type: 'integer' },
        patientGender: { type: 'string', enum: ['male', 'female'] },
        bedNo: { type: 'string' },
        primaryDiagnosis: { type: 'string' },
        eGFR: { type: 'number' },
        currentMedications: { type: 'array', items: { type: 'object' } },
      },
    }, null, 2),
    outputSchema: JSON.stringify({
      type: 'object',
      required: ['risk_level', 'findings', 'suggestion'],
      properties: {
        risk_level: { type: 'string', enum: ['high', 'medium', 'low', 'normal'] },
        findings: {
          type: 'array',
          items: {
            type: 'object',
            required: ['title', 'detail', 'priority'],
            properties: {
              title: { type: 'string' },
              detail: { type: 'string' },
              priority: { type: 'string', enum: ['P0', 'P1', 'P2'] },
              evidence: {
                type: 'object',
                properties: {
                  source: { type: 'string' },
                  quote: { type: 'string' },
                  page: { type: 'integer' },
                },
              },
            },
          },
        },
        suggestion: { type: 'string' },
        require_pharmacist_review: { type: 'boolean' },
      },
    }, null, 2),
    versionHistory: [
      { version: 3.2, status: 'active', createdAt: '2026-05-15T16:20:00Z', createdBy: '张药师', changelog: '加入剂量公式（Cockcroft-Gault），覆盖肌酐清除率与 eGFR 双重判定；补全胺碘酮 TDM 触发规则。' },
      { version: 3.1, status: 'archived', createdAt: '2026-04-22T11:08:00Z', createdBy: '王主任', changelog: '增加 LOINC 字典引用，所有化验项统一走 CDR 标准编码；调整 prompt 中"过去 N 小时"为可配置。' },
      { version: 3.0, status: 'archived', createdAt: '2026-03-10T09:00:00Z', createdBy: '张药师', changelog: '完整重写：引入 RAG（药学指南库 + 院内规范），将 prompt 从 600 字精简到 320 字。' },
      { version: 2.4, status: 'archived', createdAt: '2026-01-30T14:25:00Z', createdBy: '王主任', changelog: '小幅调整：扩展过敏史结构化字段，加入"既往严重不良反应"占位。' },
      { version: 2.0, status: 'archived', createdAt: '2025-12-05T10:00:00Z', createdBy: '张药师', changelog: '首次 GA：基于 Qwen2.5-32B 改造，上线心血管内科试点 4 周。' },
    ],
    skills: [
      { id: 101, name: '药物相互作用查询', type: 'function_call', description: '调用 Lexicomp/Micromedex 接口实时检索 DDI，返回严重度与机制' },
      { id: 102, name: '指南库 RAG 检索', type: 'rag', description: '协和药学指南库 + 卫健委合理用药规范，向量召回 Top 5' },
      { id: 103, name: '肾功能剂量计算器', type: 'function_call', description: '根据 eGFR / 肌酐清除率自动调整给药方案' },
      { id: 104, name: 'CDR 患者档案查询', type: 'function_call', description: '获取患者 7 天内全息数据切片（医嘱/化验/护理记录）' },
      { id: 105, name: '药品字典查询', type: 'function_call', description: 'ATC 编码 + 通用名 / 商品名互查' },
    ],
    triggers: [
      { id: 't101', type: 'cron', description: '每日 06:00 自动跑当日查房列表', detail: '0 0 6 * * ?', enabled: true },
      { id: 't102', type: 'cohort', description: '心内 ICU 在院患者群组', detail: 'cohort:cardio_icu_inpatient', enabled: true },
      { id: 't103', type: 'manual', description: '药师手动触发（针对个别患者）', enabled: true },
    ],
    dailyStats: makeDailyStats(1, 35, 0.89),
  },
  {
    id: 2, code: 'pharmacy_monitor', name: '药学监护',
    category: '临床药学核心', stages: ['inpatient'],
    description: '对重点患者（重症、老年、肝肾异常、多药联用）用药评估，监测疗效、不良反应、用药依从性',
    currentVersion: 2.4, status: 'active', triggerTypes: ['event', 'cohort'],
    triggerEvent: 'observation_critical_value',
    model: 'Qwen2.5-32B-Instruct', toolCount: 4,
    invocations7d: 612, acceptanceRate: 0.92, avgDurationMs: 4200, priority: 'P0',
    ownerName: '李主任药师',
    createdAt: '2025-08-20T09:15:00Z',
    lastModifiedAt: '2026-05-10T11:30:00Z',
    temperature: 0.25, maxTokens: 3072,
    systemPrompt: `你是 ICU 临床药师 AI 助手，负责对重症患者进行持续药学监护。
当患者出现化验危急值、用药变更、临床事件时，你需要立即评估用药相关风险。

# 决策原则
1. 优先识别"立即危及生命"的用药问题（剂量过量、配伍禁忌、QT 延长）
2. 关注剂量-反应关系：当患者状态变化时重新评估剂量
3. 多药联用风险：>5 种药物时主动检索 DDI 网络
4. 必要时建议 TDM 监测或停药

# 输出
所有意见以 JSON 输出，符合 outputSchema。`,
    promptTemplate: `## 触发事件
{{eventType}} · {{eventDescription}}
触发时间：{{eventTime}}

## 患者
{{patientName}} · {{patientAge}}岁{{patientGender}} · 床号 {{bedNo}}
诊断：{{primaryDiagnosis}}
eGFR：{{eGFR}} · ALT：{{alt}} · 血钾：{{potassium}}

## 当前用药（{{medCount}} 种）
{{currentMedications}}

## 监护重点
{{monitorFocus}}

请评估本次触发事件下的用药风险，并给出处理建议。`,
    inputSchema: JSON.stringify({
      type: 'object',
      required: ['eventType', 'patientName', 'currentMedications'],
      properties: {
        eventType: { type: 'string' },
        eventDescription: { type: 'string' },
        patientName: { type: 'string' },
        eGFR: { type: 'number' },
        currentMedications: { type: 'array' },
      },
    }, null, 2),
    outputSchema: JSON.stringify({
      type: 'object',
      required: ['risk_level', 'action_required', 'findings'],
      properties: {
        risk_level: { type: 'string', enum: ['high', 'medium', 'low', 'normal'] },
        action_required: { type: 'string', enum: ['immediate', 'today', 'monitor', 'none'] },
        findings: { type: 'array' },
        recommended_actions: { type: 'array' },
      },
    }, null, 2),
    versionHistory: [
      { version: 2.4, status: 'active', createdAt: '2026-05-10T11:30:00Z', createdBy: '李主任药师', changelog: '加入血钾、镁、磷电解质监护模块；危急值触发时强制 RAG 召回 KDIGO/CHEST 指南。' },
      { version: 2.3, status: 'archived', createdAt: '2026-04-01T15:00:00Z', createdBy: '李主任药师', changelog: '增加多药联用 (>5 种) 自动调用 DDI 网络分析的逻辑。' },
      { version: 2.2, status: 'archived', createdAt: '2026-02-28T10:00:00Z', createdBy: '张药师', changelog: '修复事件触发延迟问题：改为 watcher 异步监听 PG NOTIFY。' },
      { version: 2.0, status: 'archived', createdAt: '2025-12-15T09:00:00Z', createdBy: '李主任药师', changelog: '重构：从同步轮询改为事件驱动；接入 CDR Observation 流。' },
    ],
    skills: [
      { id: 201, name: '药物相互作用查询', type: 'function_call', description: 'DDI 网络分析，识别二阶相互作用' },
      { id: 202, name: '危急值规则库', type: 'rag', description: '内置 200+ 条危急值-药物对应规则' },
      { id: 203, name: 'TDM 浓度模拟器', type: 'function_call', description: '基于 PopPK 模型预测稳态浓度' },
      { id: 204, name: 'CDR 患者档案查询', type: 'function_call', description: '实时拉取患者最新 24h 数据切片' },
    ],
    triggers: [
      { id: 't201', type: 'event', description: '化验危急值触发', detail: 'observation_critical_value', enabled: true },
      { id: 't202', type: 'event', description: '医嘱新增/变更触发', detail: 'medication_order_changed', enabled: true },
      { id: 't203', type: 'cohort', description: 'ICU 重点监护群组', detail: 'cohort:icu_high_risk', enabled: true },
    ],
    dailyStats: makeDailyStats(2, 87, 0.92),
  },
  {
    id: 3, code: 'pharmacy_consultation', name: '药学会诊',
    category: '临床药学核心', stages: ['inpatient'],
    description: '患者病情评估，分析复杂用药方案，分析药物相互作用、剂量适配，给出用药方案，出具书面药学会诊报告',
    currentVersion: 1.5, status: 'active', triggerTypes: ['manual'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 6,
    invocations7d: 38, acceptanceRate: 0.95, avgDurationMs: 18000, priority: 'P1',
    ownerName: '王主任药师',
    createdAt: '2025-10-08T14:00:00Z',
    lastModifiedAt: '2026-04-28T17:45:00Z',
    temperature: 0.4, maxTokens: 4096,
    systemPrompt: `你是医院主任级临床药师，负责处理临床科室提交的疑难药学会诊请求。
你输出的会诊报告将作为正式病历的一部分归档。

# 输出要求
1. 必须使用规范的会诊报告结构：会诊原因 / 病情分析 / 用药评估 / 建议方案 / 监测要点
2. 每一条建议必须给出 1-2 条循证依据（指南章节、文献 PMID、说明书条款）
3. 措辞专业但避免歧义，必要时给出"次选方案"
4. 报告末尾给出复诊建议时间窗`,
    promptTemplate: `## 会诊申请
申请科室：{{requestingDept}}
申请医师：{{requestingPhysician}}
申请时间：{{requestTime}}
会诊原因：{{consultationReason}}

## 患者情况
{{patientName}} · {{patientAge}}岁{{patientGender}}
诊断：{{primaryDiagnosis}}
病程摘要：{{clinicalSummary}}

## 当前治疗方案
{{currentRegimen}}

## 关键问题
{{specificQuestions}}

请按照"药学会诊报告"格式输出。`,
    inputSchema: JSON.stringify({
      type: 'object',
      required: ['consultationReason', 'patientName', 'currentRegimen'],
      properties: {
        consultationReason: { type: 'string' },
        patientName: { type: 'string' },
        currentRegimen: { type: 'array' },
        specificQuestions: { type: 'array', items: { type: 'string' } },
      },
    }, null, 2),
    outputSchema: JSON.stringify({
      type: 'object',
      required: ['report_id', 'sections', 'recommendation'],
      properties: {
        report_id: { type: 'string' },
        sections: {
          type: 'object',
          properties: {
            consultation_reason: { type: 'string' },
            clinical_analysis: { type: 'string' },
            medication_assessment: { type: 'string' },
            recommended_regimen: { type: 'string' },
            monitoring_plan: { type: 'string' },
          },
        },
        recommendation: { type: 'string' },
        follow_up_window: { type: 'string' },
      },
    }, null, 2),
    versionHistory: [
      { version: 1.5, status: 'active', createdAt: '2026-04-28T17:45:00Z', createdBy: '王主任药师', changelog: '加入"次选方案"输出字段，应对一线药物不可及/过敏场景。' },
      { version: 1.4, status: 'archived', createdAt: '2026-03-15T10:30:00Z', createdBy: '王主任药师', changelog: '调整会诊报告结构，增加"监测要点"段落。' },
      { version: 1.3, status: 'archived', createdAt: '2026-02-01T11:00:00Z', createdBy: '张药师', changelog: 'RAG 检索深度从 Top 3 提升到 Top 8。' },
      { version: 1.0, status: 'archived', createdAt: '2025-12-20T09:00:00Z', createdBy: '王主任药师', changelog: '首版上线。' },
    ],
    skills: [
      { id: 301, name: '药物相互作用查询', type: 'function_call', description: 'Lexicomp + 院内补充规则' },
      { id: 302, name: '指南库 RAG 检索', type: 'rag', description: '专科指南/共识深度检索' },
      { id: 303, name: '文献检索', type: 'external_api', description: 'PubMed 关键词检索 Top 10' },
      { id: 304, name: 'CDR 患者档案查询', type: 'function_call', description: '完整病程档案' },
      { id: 305, name: '药品字典查询', type: 'function_call', description: '说明书全文检索' },
      { id: 306, name: 'TDM 浓度模拟器', type: 'function_call', description: 'PopPK 仿真' },
    ],
    triggers: [
      { id: 't301', type: 'manual', description: '临床科室提交会诊申请', enabled: true },
    ],
    dailyStats: makeDailyStats(3, 5, 0.95),
  },
  {
    id: 4, code: 'mdt_consultation', name: 'MDT 多学科会诊',
    category: '临床药学核心', stages: ['inpatient'],
    description: '全面总结患者病情，从药学角度优化治疗方案，同时把控用药安全与经济性',
    currentVersion: 1.0, status: 'testing', triggerTypes: ['manual'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 5,
    invocations7d: 7, avgDurationMs: 22000, priority: 'P1',
    ownerName: '王主任药师',
    createdAt: '2026-02-14T16:00:00Z',
    lastModifiedAt: '2026-05-12T14:00:00Z',
    temperature: 0.5, maxTokens: 4096,
    systemPrompt: `你是 MDT 多学科会诊中的临床药学专家。
在肿瘤、复杂感染、罕见病等场景下，与主管医师、影像、病理、营养等多学科共同制定治疗方案。

# 你的关注点
1. 优化用药方案的疗效/安全/经济性平衡
2. 识别跨学科治疗中潜在的用药冲突（化疗+抗凝、靶向+免疫等）
3. 给出疗程、剂量、监测、停药指征建议
4. 关注医保合规性与药物可及性`,
    promptTemplate: `## MDT 会诊
日期：{{mdtDate}}
牵头科室：{{leadDept}}
参与学科：{{participatingDepts}}

## 患者
{{patientName}} · {{patientAge}}岁
肿瘤分期：{{cancerStage}}
基因检测：{{genomics}}
既往治疗：{{priorTreatment}}

## 拟定方案
{{proposedRegimen}}

请从药学角度评估并提出优化建议。`,
    inputSchema: JSON.stringify({
      type: 'object',
      properties: {
        mdtDate: { type: 'string' },
        patientName: { type: 'string' },
        proposedRegimen: { type: 'string' },
        priorTreatment: { type: 'array' },
      },
    }, null, 2),
    outputSchema: JSON.stringify({
      type: 'object',
      properties: {
        pharmacy_recommendation: { type: 'string' },
        safety_concerns: { type: 'array' },
        cost_analysis: { type: 'object' },
        monitoring_plan: { type: 'string' },
      },
    }, null, 2),
    versionHistory: [
      { version: 1.0, status: 'testing', createdAt: '2026-05-12T14:00:00Z', createdBy: '王主任药师', changelog: '首版 testing：肿瘤科试点。' },
      { version: 0.8, status: 'archived', createdAt: '2026-03-20T10:00:00Z', createdBy: '王主任药师', changelog: '内部 PoC 版本。' },
    ],
    skills: [
      { id: 401, name: '药物相互作用查询', type: 'function_call', description: '化疗-靶向药 DDI 专项' },
      { id: 402, name: '医保目录查询', type: 'function_call', description: '查询医保乙类自付比例 / DRG 分组' },
      { id: 403, name: 'NCCN 指南检索', type: 'rag', description: 'NCCN/CSCO 肿瘤诊疗指南' },
      { id: 404, name: 'CDR 患者档案查询', type: 'function_call', description: '完整病程' },
      { id: 405, name: '药物经济性计算', type: 'function_call', description: 'ICER / QALY 估算' },
    ],
    triggers: [
      { id: 't401', type: 'manual', description: 'MDT 会诊前 1 天人工触发', enabled: true },
    ],
    dailyStats: makeDailyStats(4, 1, 0.86),
  },
  {
    id: 5, code: 'order_review_realtime', name: '医嘱审核 & 实时干预',
    category: '临床药学核心', stages: ['inpatient'],
    description: '实时审核长期/临时医嘱，筛查超剂量、重复用药、禁忌配伍、溶媒不当等，及时提醒药师，人工审核后完成',
    currentVersion: 4.1, status: 'active', triggerTypes: ['event'],
    triggerEvent: 'medication_order_created',
    model: 'Qwen2.5-32B-Instruct', toolCount: 8,
    invocations7d: 8762, acceptanceRate: 0.87, avgDurationMs: 2400, priority: 'P0',
    ownerName: '张药师',
    createdAt: '2025-06-01T08:00:00Z',
    lastModifiedAt: '2026-05-17T10:15:00Z',
    canaryPct: undefined,
    temperature: 0.2, maxTokens: 2048,
    systemPrompt: `你是医嘱前置审核引擎，对每条新开/变更的医嘱进行毫秒级合理性审核。
对接 HIS：医嘱在医生提交后、护士执行前，必须通过你的审核。

# 审核维度（按优先级）
1. 配伍禁忌（绝对禁忌 → 拦截）
2. 超剂量（>说明书最大量 → 拦截）
3. 肝肾功能不匹配（eGFR < 阈值 → 提醒调整）
4. 重复用药 / 同类联用
5. 溶媒选择不当
6. 给药途径错误

# 输出
拦截/提醒/通过三态；附 1-2 句关键证据。`,
    promptTemplate: `## 待审医嘱
医嘱号：{{orderId}}
药品：{{drugName}} ({{atcCode}})
剂量：{{dosage}} {{unit}}
频次：{{frequency}}
给药途径：{{route}}
溶媒：{{diluent}}
医师：{{doctor}}
开立时间：{{orderTime}}

## 患者上下文
{{patientName}} · {{patientAge}}岁
eGFR：{{eGFR}} · ALT：{{alt}}
体重：{{weight}}kg
当前在用药品：{{currentMedications}}
过敏史：{{allergies}}

## 审核
请快速判断本条医嘱是否需要拦截/提醒。`,
    inputSchema: JSON.stringify({
      type: 'object',
      required: ['orderId', 'drugName', 'dosage', 'patientName'],
      properties: {
        orderId: { type: 'string' },
        drugName: { type: 'string' },
        dosage: { type: 'string' },
        eGFR: { type: 'number' },
        weight: { type: 'number' },
        currentMedications: { type: 'array' },
      },
    }, null, 2),
    outputSchema: JSON.stringify({
      type: 'object',
      required: ['decision', 'reasons'],
      properties: {
        decision: { type: 'string', enum: ['block', 'warn', 'pass'] },
        reasons: { type: 'array', items: { type: 'object' } },
        suggested_dosage: { type: 'string' },
        require_pharmacist_review: { type: 'boolean' },
      },
    }, null, 2),
    versionHistory: [
      { version: 4.1, status: 'active', createdAt: '2026-05-17T10:15:00Z', createdBy: '张药师', changelog: '降低误拦截率：将"超 1.1 倍说明书剂量"从拦截改为警告；新增 25 条 ICU 特殊场景白名单。' },
      { version: 4.0, status: 'archived', createdAt: '2026-04-01T09:00:00Z', createdBy: '张药师', changelog: '4.0 重大版本：引入规则+LLM 双轨审核，规则命中直接拦截，灰区交 LLM。' },
      { version: 3.5, status: 'archived', createdAt: '2026-02-10T14:30:00Z', createdBy: '王主任药师', changelog: '加入溶媒-药物配伍专项规则（300+ 条）。' },
      { version: 3.0, status: 'archived', createdAt: '2025-11-20T10:00:00Z', createdBy: '张药师', changelog: '3.0 GA：覆盖全院所有西药医嘱。' },
      { version: 2.0, status: 'archived', createdAt: '2025-08-15T09:00:00Z', createdBy: '张药师', changelog: '试运行：心内、ICU、呼吸三个科室。' },
    ],
    skills: [
      { id: 501, name: '审方规则库查询', type: 'function_call', description: '5000+ 条配伍/剂量/禁忌规则毫秒级匹配' },
      { id: 502, name: '药物相互作用查询', type: 'function_call', description: 'DDI 二元/三元检查' },
      { id: 503, name: '说明书检索', type: 'rag', description: '说明书最大剂量 / 适应症' },
      { id: 504, name: '肾功能剂量计算器', type: 'function_call', description: 'eGFR/CrCl 自动调整' },
      { id: 505, name: 'CDR 患者档案查询', type: 'function_call', description: '当前医嘱列表 / 化验' },
      { id: 506, name: '药品字典查询', type: 'function_call', description: 'ATC / 通用名' },
      { id: 507, name: '溶媒配伍表', type: 'function_call', description: '300+ 条溶媒规则' },
      { id: 508, name: '体重剂量计算器', type: 'function_call', description: 'mg/kg 按体重换算' },
    ],
    triggers: [
      { id: 't501', type: 'event', description: '医嘱创建事件', detail: 'medication_order_created', enabled: true },
      { id: 't502', type: 'event', description: '医嘱变更事件', detail: 'medication_order_modified', enabled: true },
    ],
    dailyStats: makeDailyStats(5, 1250, 0.87),
  },

  // ============================================================================
  // 以下为 id 6-37：只补 ownerName / createdAt / lastModifiedAt / 简短 promptTemplate
  // ============================================================================
  {
    id: 6, code: 'individualized_dosing', name: '个体化给药方案制定',
    category: '临床药学核心', stages: ['inpatient'],
    description: '结合年龄、体重、肝肾功能、基因检测、血药浓度等患者个体化信息，调整给药剂量、频次、疗程',
    currentVersion: 2.0, status: 'active', triggerTypes: ['manual', 'event'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 6,
    invocations7d: 156, acceptanceRate: 0.94, avgDurationMs: 5800, priority: 'P0',
    ownerName: '李主任药师', createdAt: '2025-10-01T10:00:00Z', lastModifiedAt: '2026-04-15T16:00:00Z',
    promptTemplate: '根据 {{patientName}} 的 eGFR={{eGFR}}、体重={{weight}}kg、基因型={{genotype}}，为 {{drugName}} 制定个体化方案。',
    dailyStats: tinyStats(6, 22),
  },
  {
    id: 7, code: 'medication_therapy_mgmt', name: '药物治疗管理（MTM）',
    category: '临床药学核心', stages: ['inpatient', 'post_discharge'],
    description: '梳理患者全部用药，排查重复用药、无效用药、用药误区，制定个人用药计划并随访',
    currentVersion: 1.3, status: 'active', triggerTypes: ['manual', 'cohort'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 5,
    invocations7d: 89, acceptanceRate: 0.91, avgDurationMs: 8800, priority: 'P0',
    ownerName: '李主任药师', createdAt: '2025-11-12T09:00:00Z', lastModifiedAt: '2026-03-20T11:00:00Z',
    promptTemplate: '为 {{patientName}} 梳理 {{medCount}} 种用药，识别重复/无效/相互作用，制定 30 天用药计划。',
    dailyStats: tinyStats(7, 13),
  },
  {
    id: 8, code: 'medication_reconciliation', name: '用药重整',
    category: '临床药学核心', stages: ['admission', 'discharge'],
    description: '入院 / 转科 / 出院医嘱重整与用药梳理',
    currentVersion: 2.1, status: 'active', triggerTypes: ['event'],
    triggerEvent: 'encounter_created',
    model: 'Qwen2.5-32B-Instruct', toolCount: 4,
    invocations7d: 412, acceptanceRate: 0.93, avgDurationMs: 4500, priority: 'P0',
    ownerName: '张药师', createdAt: '2025-08-01T10:00:00Z', lastModifiedAt: '2026-04-05T15:30:00Z',
    promptTemplate: '比对 {{patientName}} 入院前用药与新医嘱，识别遗漏/重复/冲突项，输出重整清单。',
    dailyStats: tinyStats(8, 59),
  },
  {
    id: 9, code: 'perioperative_med', name: '围术期用药指导',
    category: '临床药学核心', stages: ['admission', 'inpatient'],
    description: '术前、术后用药指导与监护',
    currentVersion: 1.0, status: 'canary', canaryPct: 50, triggerTypes: ['event'],
    triggerEvent: 'surgery_scheduled',
    model: 'Qwen2.5-32B-Instruct', toolCount: 4,
    invocations7d: 28, avgDurationMs: 6200, priority: 'P1',
    ownerName: '王主任药师', createdAt: '2026-02-20T14:00:00Z', lastModifiedAt: '2026-05-08T10:00:00Z',
    promptTemplate: '为 {{patientName}} 的 {{surgeryType}} 手术给出术前停药/术后恢复用药方案。',
    dailyStats: tinyStats(9, 4),
  },
  {
    id: 10, code: 'prescription_review', name: '处方点评（门/急/专项）',
    category: '处方医嘱点评', stages: ['cross_stage'],
    description: '门诊、急诊、专项处方点评，点评适应证、用法用量、疗程、相互作用合理性，统计不合格率，给出点评报告',
    currentVersion: 1.8, status: 'active', triggerTypes: ['cron'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 3,
    invocations7d: 4, acceptanceRate: 0.98, avgDurationMs: 180000, priority: 'P1',
    ownerName: '王主任药师', createdAt: '2025-09-01T09:00:00Z', lastModifiedAt: '2026-03-10T11:00:00Z',
    promptTemplate: '抽样 {{sampleSize}} 张处方进行合理性点评，输出不合格清单 + 整改建议。',
    dailyStats: tinyStats(10, 1),
  },
  {
    id: 11, code: 'order_review_batch', name: '医嘱点评',
    category: '处方医嘱点评', stages: ['cross_stage'],
    description: '点评抗菌药、辅助药、质子泵抑制剂、血液制品、营养等用药合理性，汇总问题给出点评报告',
    currentVersion: 1.5, status: 'active', triggerTypes: ['cron'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 3,
    invocations7d: 4, avgDurationMs: 240000, priority: 'P0',
    ownerName: '王主任药师', createdAt: '2025-09-05T09:00:00Z', lastModifiedAt: '2026-04-02T10:00:00Z',
    promptTemplate: '按月度抽取 {{drugCategory}} 类医嘱进行合理性点评。',
    dailyStats: tinyStats(11, 1),
  },
  {
    id: 12, code: 'pre_audit_rules', name: '处方前置审核维护',
    category: '处方医嘱点评', stages: ['cross_stage'],
    description: '维护审方规则库，设置禁忌、配伍、剂量、年龄拦截规则，定期优化规则、降低拦截误判率',
    currentVersion: 1.2, status: 'active', triggerTypes: ['manual'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 2,
    invocations7d: 12, priority: 'P1',
    ownerName: '张药师', createdAt: '2025-10-15T09:00:00Z', lastModifiedAt: '2026-04-20T14:00:00Z',
    promptTemplate: '分析近 30 天审方拦截记录，识别误判规则并建议调整。',
    dailyStats: tinyStats(12, 2),
  },
  {
    id: 13, code: 'long_prescription_review', name: '长期处方 & 大处方点评',
    category: '处方医嘱点评', stages: ['cross_stage'],
    description: '点评长期处方是否合理，是否有超长疗程、超大金额、无指征用药，重点管控慢病、辅助用药超常开具',
    currentVersion: 1.0, status: 'active', triggerTypes: ['cron'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 3,
    invocations7d: 1, priority: 'P1',
    ownerName: '王主任药师', createdAt: '2025-12-01T09:00:00Z', lastModifiedAt: '2026-03-25T10:00:00Z',
    promptTemplate: '筛查超过 {{daysThreshold}} 天或金额超 {{amountThreshold}} 元的处方进行点评。',
    dailyStats: tinyStats(13, 0),
  },
  {
    id: 14, code: 'special_review', name: '用药医嘱专项点评',
    category: '处方医嘱点评', stages: ['cross_stage'],
    description: '按季度/月度开展专项督查，聚焦重点药品、重点科室进行点评，形成点评报表及质控评分',
    currentVersion: 1.0, status: 'active', triggerTypes: ['cron'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 3,
    invocations7d: 1, priority: 'P1',
    ownerName: '王主任药师', createdAt: '2025-12-10T09:00:00Z', lastModifiedAt: '2026-04-01T11:00:00Z',
    promptTemplate: '对 {{targetDrug}} 在 {{targetDept}} 的使用进行专项点评。',
    dailyStats: tinyStats(14, 0),
  },
  {
    id: 15, code: 'perioperative_antibiotic_review', name: '围手术期抗菌药点评',
    category: '处方医嘱点评', stages: ['inpatient'],
    description: '点评术前预防用药时机、疗程、选药、剂量，纠正延长预防用药、选药不当等问题',
    currentVersion: 1.6, status: 'active', triggerTypes: ['event'],
    triggerEvent: 'surgery_completed',
    model: 'Qwen2.5-32B-Instruct', toolCount: 4,
    invocations7d: 87, acceptanceRate: 0.91, avgDurationMs: 5400, priority: 'P0',
    ownerName: '李主任药师', createdAt: '2025-08-20T09:00:00Z', lastModifiedAt: '2026-04-12T14:00:00Z',
    promptTemplate: '点评 {{patientName}} 的 {{surgeryType}} 围术期预防性抗菌药使用是否符合卫健委 38 号文。',
    dailyStats: tinyStats(15, 12),
  },
  {
    id: 16, code: 'restricted_antibiotic_review', name: '特殊使用级抗菌药点评',
    category: '处方医嘱点评', stages: ['inpatient'],
    description: '点评特殊使用级抗菌药，评估感染指征、病原学依据，审批是否同意使用及疗程',
    currentVersion: 1.4, status: 'active', triggerTypes: ['event', 'manual'],
    triggerEvent: 'restricted_antibiotic_ordered',
    model: 'Qwen2.5-32B-Instruct', toolCount: 5,
    invocations7d: 42, acceptanceRate: 0.96, avgDurationMs: 7200, priority: 'P0',
    ownerName: '李主任药师', createdAt: '2025-09-15T09:00:00Z', lastModifiedAt: '2026-05-01T15:00:00Z',
    promptTemplate: '审批 {{drugName}}（特殊使用级）：核查 {{patientName}} 的感染指征、病原学、感染部位。',
    dailyStats: tinyStats(16, 6),
  },
  {
    id: 17, code: 'drug_comprehensive_eval', name: '药品临床综合评价',
    category: '药品评价遴选', stages: ['cross_stage'],
    description: '从安全性、有效性、经济性、适宜性、可及性多维度评价，形成药品综合评价报告',
    currentVersion: 1.0, status: 'active', triggerTypes: ['manual', 'cron'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 4,
    invocations7d: 2, avgDurationMs: 360000, priority: 'P0',
    ownerName: '王主任药师', createdAt: '2025-11-01T09:00:00Z', lastModifiedAt: '2026-04-18T10:00:00Z',
    promptTemplate: '对 {{drugName}} 从安全性/有效性/经济性/适宜性/可及性 5 维度综合评价，输出报告。',
    dailyStats: tinyStats(17, 0),
  },
  {
    id: 18, code: 'new_drug_eval', name: '新药引进评估',
    category: '药品评价遴选', stages: ['cross_stage'],
    description: '审核新药适应症、循证证据、价格、替代品种，对比院内现有药品，给出准入/暂缓建议',
    currentVersion: 1.0, status: 'active', triggerTypes: ['manual'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 4,
    invocations7d: 1, priority: 'P1',
    ownerName: '王主任药师', createdAt: '2025-11-10T09:00:00Z', lastModifiedAt: '2026-04-25T11:00:00Z',
    promptTemplate: '评估 {{newDrugName}} 是否引进：对比院内 {{existingAlternatives}}。',
    dailyStats: tinyStats(18, 0),
  },
  {
    id: 19, code: 'drug_phaseout_eval', name: '药品淘汰清退评价',
    category: '药品评价遴选', stages: ['cross_stage'],
    description: '规范同一通用名品规数量，精简重复剂型、规格，评估长期低效、不良反应多、性价比低、可替代药品',
    currentVersion: 0.5, status: 'testing', triggerTypes: ['cron'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 3,
    invocations7d: 0, priority: 'P2',
    ownerName: '张药师', createdAt: '2026-01-08T09:00:00Z', lastModifiedAt: '2026-05-05T10:00:00Z',
    promptTemplate: '筛选 12 个月使用量低于 {{threshold}} 且有可替代品种的药品，建议清退。',
    dailyStats: tinyStats(19, 0),
  },
  {
    id: 20, code: 'centralized_procurement', name: '集采药品管理',
    category: '药品评价遴选', stages: ['cross_stage'],
    description: '根据科室用药情况分配集采任务量，统计每月各科室集采药品完成情况',
    currentVersion: 1.1, status: 'active', triggerTypes: ['cron'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 2,
    invocations7d: 1, priority: 'P1',
    ownerName: '张药师', createdAt: '2025-12-15T09:00:00Z', lastModifiedAt: '2026-04-10T11:00:00Z',
    promptTemplate: '按月统计各科室集采任务完成率，识别未达标科室。',
    dailyStats: tinyStats(20, 0),
  },
  {
    id: 21, code: 'essential_drug_eval', name: '基药 & 医保药品使用评价',
    category: '药品评价遴选', stages: ['cross_stage'],
    description: '统计基药配备率、使用率，监测医保药品合规使用，管控医保违规用药',
    currentVersion: 1.0, status: 'active', triggerTypes: ['cron'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 2,
    invocations7d: 1, priority: 'P1',
    ownerName: '张药师', createdAt: '2025-12-20T09:00:00Z', lastModifiedAt: '2026-04-15T11:00:00Z',
    promptTemplate: '统计本月基药使用率，识别低于目标的科室。',
    dailyStats: tinyStats(21, 0),
  },
  {
    id: 22, code: 'adr_monitor', name: 'ADR 监测上报与评价',
    category: '用药安全ADR', stages: ['inpatient', 'admission'],
    description: '主动识别药品不良反应，总结发生过程，进行关联性评价',
    currentVersion: 1.7, status: 'active', triggerTypes: ['event'],
    triggerEvent: 'observation_critical_value',
    model: 'Qwen2.5-32B-Instruct', toolCount: 5,
    invocations7d: 124, acceptanceRate: 0.88, avgDurationMs: 5600, priority: 'P0',
    ownerName: '李主任药师', createdAt: '2025-08-10T09:00:00Z', lastModifiedAt: '2026-04-22T15:00:00Z',
    promptTemplate: '识别 {{patientName}} 出现的 {{symptom}} 是否为 ADR，关联性评价（5 级）。',
    dailyStats: tinyStats(22, 18),
  },
  {
    id: 23, code: 'adr_signal_mining', name: '药品不良反应风险信号挖掘',
    category: '用药安全ADR', stages: ['cross_stage'],
    description: '从全院 ADR 数据中挖掘群体性风险信号',
    currentVersion: 0.8, status: 'testing', triggerTypes: ['cron'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 3,
    invocations7d: 4, priority: 'P2',
    ownerName: '王主任药师', createdAt: '2026-01-20T09:00:00Z', lastModifiedAt: '2026-05-02T10:00:00Z',
    promptTemplate: '挖掘过去 90 天 ADR 数据中的群体性信号（按 PRR / ROR）。',
    dailyStats: tinyStats(23, 1),
  },
  {
    id: 24, code: 'outpatient_consultation', name: '门诊用药咨询',
    category: '用药教育', stages: ['post_discharge'],
    description: '给出咨询药品的用法用量、服药时间、忌口、不良反应处理、药物相互作用，药品贮存等用药注意事项',
    currentVersion: 1.5, status: 'active', triggerTypes: ['manual'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 3,
    invocations7d: 218, acceptanceRate: 0.94, avgDurationMs: 4200, priority: 'P1',
    ownerName: '张药师', createdAt: '2025-09-25T09:00:00Z', lastModifiedAt: '2026-04-08T14:00:00Z',
    promptTemplate: '为患者咨询的 {{drugName}} 给出通俗易懂的用药说明。',
    dailyStats: tinyStats(24, 31),
  },
  {
    id: 25, code: 'discharge_education', name: '患者用药教育',
    category: '用药教育', stages: ['discharge'],
    description: '出院带药交代用法用量、疗程、复诊时间、漏服处理、不良反应处理、生活方式注意事项',
    currentVersion: 2.0, status: 'canary', canaryPct: 50, triggerTypes: ['event'],
    triggerEvent: 'encounter_discharge_planned',
    model: 'Qwen2.5-32B-Instruct', toolCount: 2,
    invocations7d: 89, avgDurationMs: 8500, priority: 'P0',
    ownerName: '张药师', createdAt: '2025-10-20T09:00:00Z', lastModifiedAt: '2026-05-14T11:00:00Z',
    promptTemplate: '为 {{patientName}} 出院带药 {{medCount}} 种生成个性化用药指导单。',
    dailyStats: tinyStats(25, 13),
  },
  {
    id: 26, code: 'chronic_disease_mgmt', name: '慢病用药管理',
    category: '用药教育', stages: ['post_discharge'],
    description: '随访：高血压、糖尿病、冠心病、脑梗、抗凝患者长期用药指导，随访用药依从性，形成分析报告',
    currentVersion: 1.2, status: 'active', triggerTypes: ['cron', 'cohort'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 4,
    invocations7d: 156, acceptanceRate: 0.89, avgDurationMs: 6800, priority: 'P1',
    ownerName: '李主任药师', createdAt: '2025-11-05T09:00:00Z', lastModifiedAt: '2026-04-30T15:00:00Z',
    promptTemplate: '对 {{diseaseType}} 患者群组进行月度随访，评估用药依从性。',
    dailyStats: tinyStats(26, 22),
  },
  {
    id: 27, code: 'pregnancy_lactation_med', name: '孕哺期 / 儿童用药指导',
    category: '用药教育', stages: ['discharge'],
    description: '分析评估用药安全性，规避致畸、哺乳期分泌药物，给出用法用量、疗程、复诊时间、漏服处理',
    currentVersion: 1.0, status: 'active', triggerTypes: ['event'],
    triggerEvent: 'pregnant_patient_admitted',
    model: 'Qwen2.5-32B-Instruct', toolCount: 4,
    invocations7d: 8, acceptanceRate: 0.95, avgDurationMs: 7400, priority: 'P1',
    ownerName: '李主任药师', createdAt: '2025-12-01T09:00:00Z', lastModifiedAt: '2026-04-15T11:00:00Z',
    promptTemplate: '为孕周 {{gestationalWeek}} 的 {{patientName}} 给出 {{drugName}} 用药安全性评估。',
    dailyStats: tinyStats(27, 1),
  },
  {
    id: 28, code: 'pediatric_med', name: '儿童用药指导',
    category: '用药教育', stages: ['discharge'],
    description: '分析评估用药安全性，根据儿童体重核查用药剂量。给出精准的用法用量、疗程、复诊时间、漏服处理',
    currentVersion: 1.0, status: 'active', triggerTypes: ['event'],
    triggerEvent: 'pediatric_patient_admitted',
    model: 'Qwen2.5-32B-Instruct', toolCount: 4,
    invocations7d: 5, acceptanceRate: 0.97, avgDurationMs: 6500, priority: 'P1',
    ownerName: '李主任药师', createdAt: '2025-12-05T09:00:00Z', lastModifiedAt: '2026-04-18T11:00:00Z',
    promptTemplate: '为 {{patientAge}} 岁 {{weight}}kg 儿童核查 {{drugName}} 剂量并给出用药指导。',
    dailyStats: tinyStats(28, 1),
  },
  {
    id: 29, code: 'specialty_pharmacy_clinic', name: '慢病/抗凝/肿瘤/老年药学门诊',
    category: '药学门诊', stages: ['post_discharge'],
    description: '根据不同专科建立不同的专科智能体分析门诊患者用药，优化多重用药方案，抗凝药剂量调整、慢病用药随访',
    currentVersion: 0.5, status: 'testing', triggerTypes: ['manual'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 5,
    invocations7d: 3, priority: 'P2',
    ownerName: '王主任药师', createdAt: '2026-02-10T09:00:00Z', lastModifiedAt: '2026-05-08T10:00:00Z',
    promptTemplate: '为 {{specialtyType}} 药学门诊患者 {{patientName}} 优化多重用药方案。',
    dailyStats: tinyStats(29, 0),
  },
  {
    id: 30, code: 'pivas_review', name: '静配用药医嘱审核',
    category: 'PIVAS营养', stages: ['inpatient'],
    description: '审核输液溶媒、配伍、浓度、输注时间，拦截禁忌配伍、不合理输液',
    currentVersion: 2.2, status: 'active', triggerTypes: ['event'],
    triggerEvent: 'pivas_order_created',
    model: 'Qwen2.5-32B-Instruct', toolCount: 4,
    invocations7d: 1856, acceptanceRate: 0.93, avgDurationMs: 1800, priority: 'P0',
    ownerName: '张药师', createdAt: '2025-07-01T09:00:00Z', lastModifiedAt: '2026-04-25T14:00:00Z',
    promptTemplate: '审核静配医嘱 {{orderId}}：{{drugName}} + {{diluent}} 配伍稳定性。',
    dailyStats: tinyStats(30, 265),
  },
  {
    id: 31, code: 'nutrition_monitor', name: '肠内肠外营养药学监护',
    category: 'PIVAS营养', stages: ['inpatient'],
    description: '审核营养配方热量、蛋白、电解质、配伍稳定性，监测营养相关并发症',
    currentVersion: 1.0, status: 'canary', canaryPct: 30, triggerTypes: ['event'],
    triggerEvent: 'nutrition_order_created',
    model: 'Qwen2.5-32B-Instruct', toolCount: 4,
    invocations7d: 32, avgDurationMs: 4200, priority: 'P1',
    ownerName: '李主任药师', createdAt: '2026-01-15T09:00:00Z', lastModifiedAt: '2026-05-10T15:00:00Z',
    promptTemplate: '审核 {{patientName}} 的肠外营养配方热量/蛋白/电解质平衡。',
    dailyStats: tinyStats(31, 5),
  },
  {
    id: 32, code: 'tcm_prescription_review', name: '中药处方 / 中成药点评',
    category: '中药临床', stages: ['inpatient', 'cross_stage'],
    description: '点评辨证论治、配伍禁忌、超剂量、疗程、中西药联用合理性，给出点评报告',
    currentVersion: 1.0, status: 'active', triggerTypes: ['cron', 'event'],
    triggerEvent: 'tcm_order_created',
    model: 'Qwen2.5-32B-Instruct', toolCount: 4,
    invocations7d: 67, acceptanceRate: 0.86, avgDurationMs: 5600, priority: 'P2',
    ownerName: '王主任药师', createdAt: '2025-12-15T09:00:00Z', lastModifiedAt: '2026-04-12T14:00:00Z',
    promptTemplate: '点评中药处方 {{prescriptionId}} 的辨证、配伍、剂量合理性。',
    dailyStats: tinyStats(32, 10),
  },
  {
    id: 33, code: 'tcm_round', name: '中医临床药学查房',
    category: '中药临床', stages: ['inpatient'],
    description: '参与中医科查房，评估中药饮片、中成药使用，规避中西药相互作用',
    currentVersion: 0.5, status: 'testing', triggerTypes: ['cron'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 3,
    invocations7d: 5, priority: 'P2',
    ownerName: '王主任药师', createdAt: '2026-02-05T09:00:00Z', lastModifiedAt: '2026-05-01T11:00:00Z',
    promptTemplate: '中医查房助手：评估 {{patientName}} 当前中药饮片处方与西药联用风险。',
    dailyStats: tinyStats(33, 1),
  },
  {
    id: 34, code: 'tcm_comprehensive_eval', name: '中药临床综合评价',
    category: '中药临床', stages: ['cross_stage'],
    description: '评价中药、中成药安全性、疗效、价格、临床适配性，提出合理使用建议',
    currentVersion: 0.5, status: 'draft', triggerTypes: ['manual'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 3,
    invocations7d: 0, priority: 'P2',
    ownerName: '王主任药师', createdAt: '2026-03-01T09:00:00Z', lastModifiedAt: '2026-05-15T10:00:00Z',
    promptTemplate: '对中成药 {{drugName}} 进行综合评价。',
    dailyStats: tinyStats(34, 0),
  },
  {
    id: 35, code: 'drug_inventory_mgmt', name: '药品管理',
    category: '药事管控', stages: ['cross_stage'],
    description: '监控药品有效期、异常增长药品动态监管',
    currentVersion: 1.5, status: 'active', triggerTypes: ['cron'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 2,
    invocations7d: 7, priority: 'P1',
    ownerName: '张药师', createdAt: '2025-09-10T09:00:00Z', lastModifiedAt: '2026-04-05T11:00:00Z',
    promptTemplate: '扫描库存识别 3 个月内过期药品 + 异常增长品种。',
    dailyStats: tinyStats(35, 1),
  },
  {
    id: 36, code: 'centralized_procurement_monitor', name: '集采药品使用监管',
    category: '药事管控', stages: ['cross_stage'],
    description: '督导集采中选药品替代使用，监测不良反应、临床适配性，完成集采任务指标',
    currentVersion: 1.0, status: 'active', triggerTypes: ['cron'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 3,
    invocations7d: 1, priority: 'P1',
    ownerName: '张药师', createdAt: '2025-12-25T09:00:00Z', lastModifiedAt: '2026-04-08T11:00:00Z',
    promptTemplate: '监测集采药品 {{drugName}} 的使用情况与 ADR。',
    dailyStats: tinyStats(36, 0),
  },
  {
    id: 37, code: 'drg_dip_control', name: 'DRG/DIP 医保用药管控',
    category: '药事管控', stages: ['cross_stage'],
    description: '优化诊疗组用药结构，控制药占比、不合理耗材及药品费用，兼顾疗效与医保合规',
    currentVersion: 0.8, status: 'testing', triggerTypes: ['cron'],
    model: 'Qwen2.5-32B-Instruct', toolCount: 3,
    invocations7d: 4, priority: 'P1',
    ownerName: '王主任药师', createdAt: '2026-01-25T09:00:00Z', lastModifiedAt: '2026-05-12T14:00:00Z',
    promptTemplate: '分析 DRG 组 {{drgCode}} 用药结构，识别超均费、辅助药占比异常。',
    dailyStats: tinyStats(37, 1),
  },
];

// 按阶段分组的辅助函数
export function agentsByStage(stage: AgentItem['stages'][number]): AgentItem[] {
  return agents.filter((a) => a.stages.includes(stage));
}

// 按业务大类分组
export const businessCategories = [
  '临床药学核心', '处方医嘱点评', '药品评价遴选', '用药安全ADR',
  '用药教育', '药学门诊', 'PIVAS营养', '中药临床', '药事管控',
];

// 阶段信息（用于 UI）— 无 emoji，用 short code 表示
export const stageInfo = {
  admission:      { label: '入院',   color: '#0369a1', code: 'A' },
  inpatient:      { label: '院中',   color: '#2563eb', code: 'I' },
  discharge:      { label: '出院',   color: '#b45309', code: 'D' },
  post_discharge: { label: '院外',   color: '#7c3aed', code: 'P' },
  cross_stage:    { label: '跨阶段', color: '#64748b', code: 'X' },
};
