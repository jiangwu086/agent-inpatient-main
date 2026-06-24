-- ⚠️ 本脚本已撤销使用，保留仅作存档。
--
-- 教训：往 DB 注入 minimum-required-fields 的稀疏 seed 行，反而导致前端
-- 列表/详情页在访问 mock-shape 字段（tags / deptName / stages / ...）时崩
-- 溃。"DB 空 + 前端 mock fallback" 是更稳的状态：console 里有 404 噪音，
-- 但 UI 100% 不崩。
--
-- 想消除 404 噪音的正确路径：等 connector pipeline 灌入完整结构的真数据
-- （M2 阶段），或者把 mock 数据 schema 完整地灌进 DB（工作量 ≈ 重写一遍 mock）。
--
-- 以下 INSERT 已不被任何脚本调用。
/*

BEGIN;

-- patient ----------------------------------------------------------------
INSERT INTO cdr_patient (id, tenant_id, mrn, name, gender, birth_date)
VALUES
  (1, 1, 'DEMO-0001', '示例患者 A', 'male', '1960-01-01'),
  (1001, 1, 'DEMO-1001', '示例患者 1001', 'male', '1955-03-15')
ON CONFLICT (id) DO NOTHING;

-- agent ------------------------------------------------------------------
INSERT INTO agent (id, code, name)
VALUES
  (1, 'demo_agent_1', 'Demo Agent'),
  (1001, 'demo_agent_1001', 'Demo Agent 1001')
ON CONFLICT (id) DO NOTHING;

-- agent_group ------------------------------------------------------------
INSERT INTO agent_group (id, code, name)
VALUES
  (1001, 'demo_group_1001', 'Demo Group'),
  (30001, 'demo_group_30001', 'Demo Group 30001')
ON CONFLICT (id) DO NOTHING;

-- prompt_template --------------------------------------------------------
INSERT INTO prompt_template (id, code, name)
VALUES
  (1, 'demo_prompt_1', 'Demo Prompt'),
  (1001, 'demo_prompt_1001', 'Demo Prompt 1001')
ON CONFLICT (id) DO NOTHING;

-- skill ------------------------------------------------------------------
INSERT INTO skill (id, code, name)
VALUES
  (1, 'demo_skill_1', 'Demo Skill'),
  (1001, 'demo_skill_1001', 'Demo Skill 1001')
ON CONFLICT (id) DO NOTHING;

-- cohort -----------------------------------------------------------------
INSERT INTO cohort (id, name, filter_json, owner_id)
VALUES
  (1001, 'Demo Cohort 1001', '{}'::jsonb, 1),
  (9001, 'Demo Cohort 9001', '{}'::jsonb, 1)
ON CONFLICT (id) DO NOTHING;

-- 注：prescription_review / prescription_signoff / billing_charge 故意不 seed —
-- 工作台 "审方/用药监护/..." 过滤页用 mock 渲染丰富的任务卡，seed 进 2 条裸数据会
-- 让前端把稀疏 DB 数据覆盖 mock，破坏首页 UX。让这几张表保持空，前端走 mock 兜底。
-- connector_push_log -----------------------------------------------------
INSERT INTO connector_push_log (id, resource_type, resource_id)
VALUES (1001, 'demo', 1001)
ON CONFLICT (id) DO NOTHING;

-- adr_external_submission ------------------------------------------------
INSERT INTO adr_external_submission (id, adr_report_id, target_system, submission_payload)
VALUES (1001, 1001, 'nmpa_national', '{"demo": true}'::jsonb)
ON CONFLICT (id) DO NOTHING;

COMMIT;

-- 校验
SELECT 'patient' AS t, COUNT(*) FROM cdr_patient WHERE id IN (1, 1001)
UNION ALL SELECT 'agent',           COUNT(*) FROM agent WHERE id IN (1, 1001)
UNION ALL SELECT 'agent_group',     COUNT(*) FROM agent_group WHERE id IN (1001, 30001)
UNION ALL SELECT 'prompt_template', COUNT(*) FROM prompt_template WHERE id IN (1, 1001)
UNION ALL SELECT 'skill',           COUNT(*) FROM skill WHERE id IN (1, 1001)
UNION ALL SELECT 'cohort',          COUNT(*) FROM cohort WHERE id IN (1001, 9001)
UNION ALL SELECT 'prescription_review', COUNT(*) FROM prescription_review WHERE id IN (1001, 6000)
UNION ALL SELECT 'prescription_signoff', COUNT(*) FROM prescription_signoff WHERE id = 5001
UNION ALL SELECT 'billing_charge',  COUNT(*) FROM billing_charge WHERE id = 1001
UNION ALL SELECT 'connector_push_log', COUNT(*) FROM connector_push_log WHERE id = 1001
UNION ALL SELECT 'adr',             COUNT(*) FROM adr_external_submission WHERE id = 1001;
*/
