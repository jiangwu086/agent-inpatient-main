-- V64 · 把"列表只有 1 条"的页面全部铺成可读 demo
-- 用户截图反复看到："工作台只有测患001 / 群组 1 个成员 / 智能体只 1 个 / agent group 0 / prompt 0"
-- 全部按现有 5 个测患 + cohort + agent 派生。

-- ─── 1. prescription_review: 7 条全在 1001 → 重分配到 5 个患者 ───
-- 保留 1001 头 3 条（高危紫杉醇/卡铂/胸普舒），剩余 4 条挪到 1002-1005 各 1 条
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rn FROM prescription_review WHERE deleted_at IS NULL
), reassignment AS (
  SELECT r.id,
         CASE r.rn
           WHEN 4 THEN (SELECT id FROM cdr_patient WHERE mrn = 'mock-his-dev:1002')
           WHEN 5 THEN (SELECT id FROM cdr_patient WHERE mrn = 'mock-his-dev:1003')
           WHEN 6 THEN (SELECT id FROM cdr_patient WHERE mrn = 'mock-his-dev:1004')
           WHEN 7 THEN (SELECT id FROM cdr_patient WHERE mrn = 'mock-his-dev:1005')
           ELSE NULL END AS new_pid
    FROM ranked r
)
UPDATE prescription_review pr
   SET patient_id = re.new_pid,
       encounter_id = (SELECT id FROM cdr_encounter WHERE patient_id = re.new_pid AND deleted_at IS NULL
                       ORDER BY admitted_at DESC NULLS LAST LIMIT 1)
  FROM reassignment re
 WHERE pr.id = re.id AND re.new_pid IS NOT NULL;

-- 跟着 1. 后回填 cohort.member_count（用 stored count 字段而非 COUNT()）
-- 放在 cohort_member INSERT 后；UPDATE 在末尾。

-- ─── 2. cohort_member: 抗菌药使用群组只 1 个 → 加另 4 个测患 ───
INSERT INTO cohort_member (id, cohort_id, patient_id, snapshot_at)
SELECT (8000000 + ROW_NUMBER() OVER (ORDER BY p.id))::bigint,
       (SELECT id FROM cohort WHERE name LIKE '%抗菌药%' LIMIT 1),
       p.id, NOW()
  FROM cdr_patient p
 WHERE p.source_system = 'mock-his-dev' AND p.deleted_at IS NULL
   AND NOT EXISTS (
     SELECT 1 FROM cohort_member m
      WHERE m.cohort_id = (SELECT id FROM cohort WHERE name LIKE '%抗菌药%' LIMIT 1)
        AND m.patient_id = p.id);

-- ─── 3. skill: 加 9 个常用 skill（DDI / RAG / 剂量 / TDM / 字典 / etc）───
INSERT INTO skill (id, code, name, invocation_mode, status, description)
VALUES
  (10001, 'ddi_check',        '药物相互作用检查',  'sync', 'active', 'DDI 检查（Lexicomp + 院内规则）'),
  (10002, 'guideline_rag',    '指南库 RAG 检索',   'async','active', '协和药学指南库向量检索'),
  (10003, 'dose_calc',        '肾功能剂量计算器',  'sync', 'active', '按 eGFR/CrCl 自动调整剂量'),
  (10004, 'cdr_patient',      'CDR 患者档案查询',  'sync', 'active', '获取 CDR 患者全息切片'),
  (10005, 'drug_dict',        '药品字典查询',      'sync', 'active', 'ATC / 通用名互查'),
  (10006, 'tdm_sim',          'TDM 浓度模拟器',    'async','active', 'PopPK 仿真预测稳态浓度'),
  (10007, 'rx_rule',          '审方规则库',        'sync', 'active', '5000+ 条配伍/剂量规则'),
  (10008, 'pubmed_search',    'PubMed 文献检索',   'async','active', 'PubMed/E-utils API'),
  (10009, 'insurance_dict',   '医保目录查询',      'sync', 'active', '医保乙类自付/DRG 分组')
ON CONFLICT (id) DO NOTHING;

-- ─── 4. agent: 加 4 个智能体（药学查房 / MTM / 出院教育 / 个体化用药）───
INSERT INTO agent (id, code, name, category, status, business_category, description,
                   trigger_types, stages, priority, high_risk, trigger_event)
VALUES
  (20001, 'agent-ward-round',     '药学查房智能体',    '临床药学核心', 'active', '临床药学核心',
   '每日生成查房问题清单，重点关注高危药 / DDI / 肾功能患者',
   ARRAY['cron','manual']::text[], ARRAY['inpatient']::text[], 'P1', false, 'manual'),
  (20002, 'agent-mtm-plan',       'MTM 药物治疗管理',  '门诊药学',     'active', '门诊药学',
   '为慢病多药患者生成 MTM 计划（依从性 / 副反应 / 剂量优化）',
   ARRAY['manual']::text[], ARRAY['outpatient']::text[], 'P2', false, 'manual'),
  (20003, 'agent-discharge-edu',  '出院教育生成器',    '出院流程',     'active', '出院流程',
   '依出院诊断 + 用药生成结构化出院教育（适配患者教育水平）',
   ARRAY['event','manual']::text[], ARRAY['discharge']::text[], 'P1', false, 'discharge'),
  (20004, 'agent-tdm-interp',     'TDM 结果解读',     '高危药监护',   'active', '高危药监护',
   '万古霉素 / 茶碱 / 地高辛等 TDM 报告自动解读 + 剂量建议',
   ARRAY['event']::text[], ARRAY['inpatient']::text[], 'P0', true, 'tdm_reported'),
  (20005, 'agent-indiv-dose',     '个体化给药方案',    '高危药监护',   'draft',     '高危药监护',
   '基于患者肝肾功 + 体重 + 年龄生成个体化剂量方案',
   ARRAY['manual']::text[], ARRAY['inpatient']::text[], 'P1', true, 'manual')
ON CONFLICT (id) DO NOTHING;

-- ─── 5. agent_skill_ref: 给已有 抗菌药审方 + 新增 4 个 agent 绑定 skill ───
INSERT INTO agent_skill_ref (agent_id, skill_id, required)
SELECT a.id, s.id, true
  FROM (SELECT id FROM agent WHERE name = '抗菌药审方智能体' LIMIT 1) a
  CROSS JOIN (SELECT id FROM skill WHERE id IN (10001, 10003, 10005, 10007)) s
ON CONFLICT DO NOTHING;
INSERT INTO agent_skill_ref (agent_id, skill_id, required) VALUES
  (20001, 10001, true), (20001, 10004, true), (20001, 10007, true),
  (20002, 10003, true), (20002, 10009, true),
  (20003, 10005, true), (20003, 10009, false),
  (20004, 10006, true), (20004, 10003, true), (20004, 10002, false),
  (20005, 10003, true), (20005, 10006, false)
ON CONFLICT DO NOTHING;

-- ─── 6. agent_group: 加 2 个常用编排（CAP 综合治疗 / 出院全流程）───
INSERT INTO agent_group (id, code, name, status, dag_json, description)
VALUES
  (30001, 'group-cap-bundle',  'CAP 综合治疗组合',   'active',
   '{"nodes":[{"id":"n1","agentId":"316543233020948480"},{"id":"n2","agentId":"20001"},{"id":"n3","agentId":"20004"}],"edges":[{"from":"n1","to":"n2"},{"from":"n2","to":"n3"}]}'::jsonb,
   '抗菌药审方 → 药学查房 → TDM 解读 三段编排'),
  (30002, 'group-discharge-bundle', '出院流程编排', 'active',
   '{"nodes":[{"id":"n1","agentId":"20003"},{"id":"n2","agentId":"20002"}],"edges":[{"from":"n1","to":"n2"}]}'::jsonb,
   '出院教育 → MTM 计划 顺序编排'),
  (30003, 'group-icu-monitor', 'ICU 高危药日审', 'draft',
   '{"nodes":[{"id":"n1","agentId":"20001"},{"id":"n2","agentId":"20005"}],"edges":[{"from":"n1","to":"n2"}]}'::jsonb,
   'ICU 每日药学查房 + 个体化给药方案')
ON CONFLICT (id) DO NOTHING;

-- ─── 7. prompt_template + version: 6 个常用模板，每个一版本 ───
INSERT INTO prompt_template (id, code, name, category, description, owner_name)
VALUES
  (40001, 'pt-rx-review',     '审方分析模板',     '审方',    '抗菌药/麻精药/高危药审方的统一分析模板',   '测系统'),
  (40002, 'pt-ward-round',    '药学查房问题清单', '查房',    '生成每日查房需重点关注的问题清单',          '测系统'),
  (40003, 'pt-mtm-plan',      'MTM 计划模板',     'MTM',     '为慢病多药患者生成 MTM 计划',               '测系统'),
  (40004, 'pt-discharge-edu', '出院教育模板',     '出院教育','结构化出院教育（用药 / 注意事项 / 复诊）',  '测系统'),
  (40005, 'pt-tdm-interp',    'TDM 解读模板',     'TDM',     '万古/茶碱/地高辛 TDM 结果解读',            '测系统'),
  (40006, 'pt-adr-eval',      'ADR 因果评估模板', 'ADR',     'WHO-UMC 因果关系评估',                      '测系统')
ON CONFLICT (id) DO NOTHING;

INSERT INTO prompt_template_version (id, template_id, version, content, system_prompt, status, changelog, published_at)
VALUES
  (40101, 40001, 1,
   '患者：{{patient.summary}}\n当前医嘱：{{rx.list}}\n化验：{{lab.recent}}\n请按 JSON Schema 输出风险等级、依据、建议。',
   '你是临床药师。请基于患者档案 + 当前医嘱 + 化验结果对该处方做安全性/适宜性分析。',
   'active', '初版', NOW()),
  (40102, 40002, 1,
   '在院患者列表：{{patients}}\n高危药：{{high_risk_drugs}}\n请输出 5-10 条问题。',
   '你是病区药师。请生成今日需重点查房的问题清单。', 'active', '初版', NOW()),
  (40103, 40003, 1,
   '患者：{{patient}}\n用药史：{{med_history}}\n依从性：{{adherence}}\n请输出 MTM 评估 + 改进建议。',
   '你是 MTM 药师，为慢病多药患者制定 MTM 计划。', 'active', '初版', NOW()),
  (40104, 40004, 1,
   '出院诊断：{{discharge_dx}}\n出院带药：{{discharge_meds}}\n患者教育水平：{{edu_level}}',
   '你是出院药师。请生成结构化出院教育。', 'active', '初版', NOW()),
  (40105, 40005, 1,
   'TDM 报告：{{tdm}}\n患者信息：{{patient}}\n请输出浓度评估 + 剂量调整建议。',
   '你是 TDM 解读药师。', 'active', '初版', NOW()),
  (40106, 40006, 1,
   '可疑药：{{drug}}\n反应：{{reaction}}\n时间关系：{{time}}\n请输出因果级别。',
   '你是 ADR 因果评估专家，使用 WHO-UMC 标准。', 'draft', '初版', NULL)
ON CONFLICT (id) DO NOTHING;

-- 回填 prompt_template.current_version_id 指向 v1
UPDATE prompt_template SET current_version_id = id - 40000 + 40100 WHERE id BETWEEN 40001 AND 40006 AND current_version_id IS NULL;

-- ─── 9. cdr_allergy_intolerance: 5 测患过敏史 ───
INSERT INTO cdr_allergy_intolerance (id, patient_id, substance_label, type,
                                      recorded_at, source_id, source_system)
SELECT (8100000 + ROW_NUMBER() OVER (ORDER BY p.id))::bigint,
       p.id, substance, 'allergy', NOW(),
       'mock-his-dev:allergy-' || p.id, 'mock-his-dev'
  FROM (VALUES
    ('mock-his-dev:1001', '青霉素'),
    ('mock-his-dev:1002', '阿司匹林'),
    ('mock-his-dev:1003', '磺胺类'),
    ('mock-his-dev:1004', '碘造影剂'),
    ('mock-his-dev:1005', '青霉素')
  ) AS t(mrn_ref, substance)
  JOIN cdr_patient p ON p.mrn = t.mrn_ref
 WHERE NOT EXISTS (SELECT 1 FROM cdr_allergy_intolerance a
                    WHERE a.patient_id = p.id AND a.substance_label = t.substance);

-- ─── 10. cdr_intake_output: 给 ICU 患者（1003）添 7 天出入量 ───
INSERT INTO cdr_intake_output (id, patient_id, encounter_id, date,
                                intake_total_ml, output_total_ml,
                                output_urine_ml, balance_ml, intake_iv_ml, intake_oral_ml)
SELECT (8200000 + i)::bigint,
       p.id,
       (SELECT id FROM cdr_encounter WHERE patient_id = p.id AND deleted_at IS NULL LIMIT 1),
       (CURRENT_DATE - INTERVAL '1 day' * i)::date,
       1800 + i*40, 1600 + i*30, 1300 + i*20,
       (1800 + i*40) - (1600 + i*30),
       1200 + i*30, 600 + i*10
  FROM (SELECT id FROM cdr_patient WHERE mrn = 'mock-his-dev:1003') p
  CROSS JOIN generate_series(1, 7) AS i
 WHERE NOT EXISTS (SELECT 1 FROM cdr_intake_output o
                    WHERE o.patient_id = (SELECT id FROM cdr_patient WHERE mrn = 'mock-his-dev:1003')
                      AND o.date = (CURRENT_DATE - INTERVAL '1 day' * i)::date);


-- Footer: 刷新 cohort.member_count（cohort_member 写完后）
UPDATE cohort c SET member_count = (SELECT count(*) FROM cohort_member m WHERE m.cohort_id = c.id)
 WHERE c.deleted_at IS NULL;

