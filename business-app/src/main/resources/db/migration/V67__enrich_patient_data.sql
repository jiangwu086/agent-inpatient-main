-- V67 · 补 1002/1004/1005 的数据密度（mock_his 原数据太稀，UI 看着像"档案不全"）
-- 直接往 CDR 写（绕过 mapping 的纯 demo 增强；mock_his 那一侧 02-03_seed 已限定数量）

-- ─── 测患005：D1-D3 病程/体征 ───
-- 病程：D1 入院 + 治疗调整 + 上级查房 + D2 监护 + D3 评估 = 8 条
INSERT INTO cdr_progress_note (id, patient_id, encounter_id, recorded_at, category, title, content, author_name, source_id, source_system)
SELECT id, 1779532691904553,
       (SELECT id FROM cdr_encounter WHERE patient_id=1779532691904553 ORDER BY admitted_at DESC LIMIT 1),
       rec, cat, title, content, author, src, 'mock-his-dev'
  FROM (VALUES
    ((8700001)::bigint, '2026-05-21T03:30:00Z'::timestamptz, 'first_record', '入院病程',
     '患者出院 7 天后再次发热咳嗽，T 39.2℃。胸片示右下肺斑片影。CRP 142↑ PCT 1.85↑ WBC 12.1↑ NEUT 9.8↑。考虑 CAP 复发，因青霉素皮试 + 改用莫西沙星 0.4g iv qd 经验治疗。', '测医师E', 'mock-his-dev:8700001'),
    ((8700002)::bigint, '2026-05-21T07:30:00Z'::timestamptz, 'daily', '上级查房',
     '主任查房：考虑 1) 治疗时长不足复发；2) 继发耐药菌；3) 非典型病原。改用莫西沙星（覆盖广谱+非典型）。48h 内评估反应。临床药师介入审方。', '测医师·主任F', 'mock-his-dev:8700002'),
    ((8700003)::bigint, '2026-05-21T15:00:00Z'::timestamptz, 'daily', '日常病程',
     '夜间体温降至 38.1℃，咳嗽改善。补充复查血常规、降钙素原。痰培养已留取送检。', '测医师E', 'mock-his-dev:8700003'),
    ((8700004)::bigint, '2026-05-22T02:00:00Z'::timestamptz, 'daily', '日常病程',
     'T 37.2℃ P 88 R 18 BP 128/80。咳嗽减轻，痰量减少。继续莫西沙星。', '测医师E', 'mock-his-dev:8700004'),
    ((8700005)::bigint, '2026-05-22T07:00:00Z'::timestamptz, 'consultation', '微生物报告',
     '痰培养：肺炎链球菌（莫西沙星敏感 S，青霉素 R）。结合上次治疗反应，目前方案合理，继续治疗。', '测医师·检验G', 'mock-his-dev:8700005'),
    ((8700006)::bigint, '2026-05-22T23:30:00Z'::timestamptz, 'superior_round', '上级查房',
     '建议明确病原后定向治疗，48h 内评估反应。临床药师介入审方。', '测医师·主任F', 'mock-his-dev:8700006'),
    ((8700007)::bigint, '2026-05-23T03:00:00Z'::timestamptz, 'daily', '日常病程',
     'T 36.8℃ 体温正常。咳嗽明显减轻，痰白色少量。CRP 96↓ PCT 0.6↓ WBC 9.8↓。治疗有效。', '测医师E', 'mock-his-dev:8700007'),
    ((8700008)::bigint, '2026-05-23T11:00:00Z'::timestamptz, 'daily', '查房',
     '病情稳定。继续莫西沙星至 7 天疗程，预计 5-26 出院。出院教育已下达。', '测医师E', 'mock-his-dev:8700008')
  ) AS t(id, rec, cat, title, content, author, src)
 ON CONFLICT (id) DO NOTHING;

-- 体征：D1-D3 各 4 次（早 / 午 / 晚 / 夜）× 6 项 = 72 观察
-- 用 generate_series + cross join 生成
INSERT INTO cdr_observation (id, patient_id, encounter_id, code, label, category,
                              value_quantity, value_unit, observed_at, source_id, source_system)
SELECT (8800000 + (d * 100) + (h * 10) + idx)::bigint,
       1779532691904553,
       (SELECT id FROM cdr_encounter WHERE patient_id=1779532691904553 ORDER BY admitted_at DESC LIMIT 1),
       code, label, 'vital_sign', val::numeric, unit,
       ('2026-05-2' || (d::text) || 'T' || LPAD((h*6)::text, 2, '0') || ':00:00Z')::timestamptz,
       'mock-his-dev:vital-1005-' || d || '-' || h || '-' || idx, 'mock-his-dev'
  FROM generate_series(1, 3) AS d  -- D1=2026-05-21, D2=2026-05-22, D3=2026-05-23
  CROSS JOIN generate_series(1, 4) AS h  -- 一天 4 次（06/12/18/24）
  CROSS JOIN (VALUES
    (1, '8310-5',  '体温',   round((37.0 + (random()*1.5))::numeric, 1)::text, '°C'),
    (2, '8867-4',  '脉搏',   round(80 + (random()*30))::text,                  '次/分'),
    (3, '9279-1',  '呼吸',   round(16 + (random()*8))::text,                   '次/分'),
    (4, '8480-6',  '收缩压', round(110 + (random()*30))::text,                 'mmHg'),
    (5, '8462-4',  '舒张压', round(70 + (random()*15))::text,                  'mmHg'),
    (6, '59408-5', '血氧',   round(94 + (random()*5))::text,                   '%')
  ) AS m(idx, code, label, val, unit)
 ON CONFLICT (id) DO NOTHING;

-- 1005 多 2 个化验报告 + items（D2 / D3 复查血常规 + CRP/PCT）
INSERT INTO cdr_lab_report (id, patient_id, encounter_id, panel_name, panel_code,
                             ordered_at, collected_at, reported_at, specimen_type,
                             status, has_critical, source_id, source_system)
VALUES
  (8900001, 1779532691904553,
   (SELECT id FROM cdr_encounter WHERE patient_id=1779532691904553 ORDER BY admitted_at DESC LIMIT 1),
   '血常规 + CRP + PCT', 'CBC-CRP-PCT-D2',
   '2026-05-22T05:00:00Z', '2026-05-22T05:30:00Z', '2026-05-22T07:00:00Z', '静脉血',
   'final', true, 'mock-his-dev:lr-1005-d2', 'mock-his-dev'),
  (8900002, 1779532691904553,
   (SELECT id FROM cdr_encounter WHERE patient_id=1779532691904553 ORDER BY admitted_at DESC LIMIT 1),
   '血常规 + CRP + PCT', 'CBC-CRP-PCT-D3',
   '2026-05-23T05:00:00Z', '2026-05-23T05:30:00Z', '2026-05-23T07:00:00Z', '静脉血',
   'final', false, 'mock-his-dev:lr-1005-d3', 'mock-his-dev')
ON CONFLICT (id) DO NOTHING;

INSERT INTO cdr_observation (id, patient_id, encounter_id, code, label, category,
                              value_quantity, value_unit, reference_range_low, reference_range_high,
                              abnormal_flag, observed_at, source_id, source_system, lab_report_id)
VALUES
  -- D2 复查
  (8900101, 1779532691904553, NULL, 'wbc',  'WBC', 'lab', 11.2, '10^9/L', 4, 10, 'high',
   '2026-05-22T07:00:00Z', 'mock-his-dev:lab-1005-d2-wbc', 'mock-his-dev', 8900001),
  (8900102, 1779532691904553, NULL, 'neut', 'NEUT', 'lab', 8.5, '10^9/L', 2, 7, 'high',
   '2026-05-22T07:00:00Z', 'mock-his-dev:lab-1005-d2-neut', 'mock-his-dev', 8900001),
  (8900103, 1779532691904553, NULL, 'crp',  'CRP', 'lab', 96, 'mg/L', 0, 10, 'high',
   '2026-05-22T07:00:00Z', 'mock-his-dev:lab-1005-d2-crp', 'mock-his-dev', 8900001),
  (8900104, 1779532691904553, NULL, 'pct',  'PCT', 'lab', 1.2, 'ng/mL', 0, 0.5, 'high',
   '2026-05-22T07:00:00Z', 'mock-his-dev:lab-1005-d2-pct', 'mock-his-dev', 8900001),
  -- D3 复查 — 改善
  (8900201, 1779532691904553, NULL, 'wbc',  'WBC', 'lab', 9.8, '10^9/L', 4, 10, 'normal',
   '2026-05-23T07:00:00Z', 'mock-his-dev:lab-1005-d3-wbc', 'mock-his-dev', 8900002),
  (8900202, 1779532691904553, NULL, 'neut', 'NEUT', 'lab', 6.8, '10^9/L', 2, 7, 'normal',
   '2026-05-23T07:00:00Z', 'mock-his-dev:lab-1005-d3-neut', 'mock-his-dev', 8900002),
  (8900203, 1779532691904553, NULL, 'crp',  'CRP', 'lab', 32, 'mg/L', 0, 10, 'high',
   '2026-05-23T07:00:00Z', 'mock-his-dev:lab-1005-d3-crp', 'mock-his-dev', 8900002),
  (8900204, 1779532691904553, NULL, 'pct',  'PCT', 'lab', 0.6, 'ng/mL', 0, 0.5, 'high',
   '2026-05-23T07:00:00Z', 'mock-his-dev:lab-1005-d3-pct', 'mock-his-dev', 8900002)
ON CONFLICT (id) DO NOTHING;

-- 1005 多 3 个医嘱（莫西沙星 / 氨溴索 / 对乙酰氨基酚）
INSERT INTO cdr_medication_request (id, patient_id, encounter_id, drug_name, drug_code, atc_code,
                                     dosage, dosage_unit, frequency, route,
                                     start_at, end_at, status, prescriber_name, source_id, source_system, note)
VALUES
  (8950001, 1779532691904553,
   (SELECT id FROM cdr_encounter WHERE patient_id=1779532691904553 ORDER BY admitted_at DESC LIMIT 1),
   '莫西沙星氯化钠注射液', 'D-MXFX', 'J01MA14', '0.4', 'g', 'qd', 'iv',
   '2026-05-21T04:00:00Z', NULL, 'active', '测医师E',
   'mock-his-dev:rx-1005-mxfx', 'mock-his-dev', '抗菌药 · 经验性治疗 CAP'),
  (8950002, 1779532691904553,
   (SELECT id FROM cdr_encounter WHERE patient_id=1779532691904553 ORDER BY admitted_at DESC LIMIT 1),
   '盐酸氨溴索注射液', 'D-AMB', 'R05CB06', '30', 'mg', 'bid', 'iv',
   '2026-05-21T04:00:00Z', NULL, 'active', '测医师E',
   'mock-his-dev:rx-1005-amb', 'mock-his-dev', '化痰 · 辅助'),
  (8950003, 1779532691904553,
   (SELECT id FROM cdr_encounter WHERE patient_id=1779532691904553 ORDER BY admitted_at DESC LIMIT 1),
   '对乙酰氨基酚片', 'D-APAP', 'N02BE01', '500', 'mg', 'q6h prn', 'po',
   '2026-05-21T04:00:00Z', NULL, 'active', '测医师E',
   'mock-his-dev:rx-1005-apap', 'mock-his-dev', '解热 · 按需')
ON CONFLICT (id) DO NOTHING;
