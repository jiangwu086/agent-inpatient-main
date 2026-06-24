-- 住院诊查「配置驱动」种子：1 父 agent + 6 子 agent（含 prompt 版本）+ 1 group + 6 节点 + 5 边。
-- 父 agent：Cohort 触发入口（category='inpatient_review'）。
-- group code='inpatient_review' 与父 agent category 同名 —— AgentRunner 据此解析 group。
-- 六步 prompt 遵守「查库 vs AI 推理」分工 + 防幻觉（标 source、拿不准弃权）。

-- ===== 父 agent =====
INSERT INTO agent (id, code, name, category, description, status)
VALUES (319100000000000001, 'inpatient_review', '住院诊查', 'inpatient_review',
        '对重点住院患者做事后全病程六步整体用药分析，输出给医生/患者两份建议', 'active')
ON CONFLICT (id) DO NOTHING;

-- ===== 6 个子 agent =====
INSERT INTO agent (id, code, name, category, description, status) VALUES
 (319100000000000011, 'ir_timeline',         'IR-1 信息梳理',   'inpatient_review_step', '把诊断/病程/用药/检验对齐成时间线（确定性取数，非 LLM）', 'active'),
 (319100000000000012, 'ir_drug_rationality', 'IR-2 单药合理性', 'inpatient_review_step', '逐药评估适应症/超说明书/剂量/禁忌', 'active'),
 (319100000000000013, 'ir_interaction',      'IR-3 联合用药',   'inpatient_review_step', '相互作用/配伍/重复用药 + 药物重整', 'active'),
 (319100000000000014, 'ir_effectiveness',    'IR-4 有效性评估', 'inpatient_review_step', '结合用药区间与指标变化判断疗效（命门）', 'active'),
 (319100000000000015, 'ir_adverse',          'IR-5 不良反应',   'inpatient_review_step', '异常指标反查疑似药源性问题', 'active'),
 (319100000000000016, 'ir_advice',           'IR-6 汇总建议',   'inpatient_review_step', '综合前五步输出医生/患者两份建议', 'active')
ON CONFLICT (id) DO NOTHING;

-- ===== 6 个 agent_version（prompt + 输出 schema 约束）=====
INSERT INTO agent_version (id, agent_id, version, prompt_inline, output_schema_json, model, max_tokens) VALUES
 (319100000000000021, 319100000000000011, 1,
  $p$你是临床药师助手，只做数据整理不做判断。把给定患者数据整理为时间线与用药区间。$p$,
  '{}'::jsonb, 'Qwen2.5-32B-Instruct', 1500),

 (319100000000000022, 319100000000000012, 1,
  $p$你是临床药师。逐个评估每个在用/既往药物是否对症、是否超说明书、剂量是否合理、有无禁忌。
有明确依据才下结论；拿不准必须标 verdict=uncertain 并说明原因，禁止编造。
仅输出 JSON：{"findings":[{"drug":"","issue":"适应症|超说明书|剂量|禁忌|其它","severity":"high|medium|low","verdict":"problem|ok|uncertain","evidence":"","source":"说明书|指南|LLM推断"}]}$p$,
  '{}'::jsonb, 'Qwen2.5-32B-Instruct', 2000),

 (319100000000000023, 319100000000000013, 1,
  $p$你是临床药师。检查药物相互作用、注射剂配伍禁忌、重复用药，并给出药物重整建议。
相互作用/配伍属客观事实，没有把握请标 needs_kb_check=true，不要臆断。
仅输出 JSON：{"interactions":[{"drugA":"","drugB":"","mechanism":"","severity":"high|medium|low","needs_kb_check":false,"source":""}],"duplicates":[{"drugs":[""],"reason":""}],"reconciliation":[{"action":"继续|停药|换药|调整","drug":"","reason":""}]}$p$,
  '{}'::jsonb, 'Qwen2.5-32B-Instruct', 2000),

 (319100000000000024, 319100000000000014, 1,
  $p$你是临床药师，评估既往用药的有效性。结合每个药的用药区间与该区间内相关症状/检验指标的变化趋势判断疗效（参考 TDM 思路：指标↔疗效）。
verdict 仅限 effective | ineffective | uncertain | insufficient_data。
证据不足时必须给 insufficient_data，严禁在数据不足时硬下 effective/ineffective。
仅输出 JSON：{"assessments":[{"drug":"","indication":"","verdict":"effective|ineffective|uncertain|insufficient_data","evidence":"引用具体指标/症状的时间变化","confidence":"high|medium|low"}]}$p$,
  '{}'::jsonb, 'Qwen2.5-32B-Instruct', 2200),

 (319100000000000025, 319100000000000015, 1,
  $p$你是临床药师。根据异常检验指标反查可能的药源性不良反应。只给疑似 + 待药师判断，不下定论。
仅输出 JSON：{"signals":[{"drug":"","suspected_reaction":"","abnormal_finding":"","likelihood":"possible|probable|unlikely","source":""}]}$p$,
  '{}'::jsonb, 'Qwen2.5-32B-Instruct', 1800),

 (319100000000000026, 319100000000000016, 1,
  $p$你是临床药师。综合前五步分析，输出两份建议：给医生（可执行的停药/换药/监测）与给患者（用药教育注意事项）。每条建议标明依据来自哪一步。
仅输出 JSON：{"for_doctor":[{"action":"停药|换药|监测|继续","drug":"","reason":"","source":"step2|step3|step4|step5"}],"for_patient":[{"drug":"","note":""}]}$p$,
  '{}'::jsonb, 'Qwen2.5-32B-Instruct', 2200)
ON CONFLICT (id) DO NOTHING;

-- ===== agent_group + 6 节点 + 5 边（线性 DAG）=====
INSERT INTO agent_group (id, code, name, description, status)
VALUES (319100000000000031, 'inpatient_review', '住院诊查工作流',
        'step1 信息梳理 → step2 单药 → step3 联合 → step4 有效性 → step5 不良反应 → step6 建议', 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO agent_group_node (id, group_id, node_key, node_id, node_type, agent_id, agent_name, position_x, position_y, org_id) VALUES
 (319100000000000041, 319100000000000031, 'ir_timeline',         'ir_timeline',         'agent', 319100000000000011, 'IR-1 信息梳理',   0,   0, 1),
 (319100000000000042, 319100000000000031, 'ir_drug_rationality', 'ir_drug_rationality', 'agent', 319100000000000012, 'IR-2 单药合理性', 200, 0, 1),
 (319100000000000043, 319100000000000031, 'ir_interaction',      'ir_interaction',      'agent', 319100000000000013, 'IR-3 联合用药',   400, 0, 1),
 (319100000000000044, 319100000000000031, 'ir_effectiveness',    'ir_effectiveness',    'agent', 319100000000000014, 'IR-4 有效性评估', 600, 0, 1),
 (319100000000000045, 319100000000000031, 'ir_adverse',          'ir_adverse',          'agent', 319100000000000015, 'IR-5 不良反应',   800, 0, 1),
 (319100000000000046, 319100000000000031, 'ir_advice',           'ir_advice',           'agent', 319100000000000016, 'IR-6 汇总建议',  1000, 0, 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO agent_group_edge (group_id, from_node_id, to_node_id, sort_order, org_id) VALUES
 (319100000000000031, 'ir_timeline',         'ir_drug_rationality', 0, 1),
 (319100000000000031, 'ir_drug_rationality', 'ir_interaction',      1, 1),
 (319100000000000031, 'ir_interaction',      'ir_effectiveness',    2, 1),
 (319100000000000031, 'ir_effectiveness',    'ir_adverse',          3, 1),
 (319100000000000031, 'ir_adverse',          'ir_advice',           4, 1);
