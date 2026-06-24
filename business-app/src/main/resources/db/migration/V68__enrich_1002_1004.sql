-- V68 · 1002（心内科）+ 1004（肾内科透析评估）数据补齐
-- 用户随机切换患者，1002 / 1004 之前只 3-4 条病程显得稀疏

-- ─── 测患1002（PID 1779532691902555）：心内科 房颤 + 高血压，4 天住院 ───
INSERT INTO cdr_progress_note (id, patient_id, encounter_id, recorded_at, category, title, content, author_name, source_id, source_system)
SELECT id, 1779532691902555,
       (SELECT id FROM cdr_encounter WHERE patient_id=1779532691902555 ORDER BY admitted_at DESC LIMIT 1),
       rec, cat, title, content, author, src, 'mock-his-dev'
  FROM (VALUES
    ((8710001)::bigint, '2026-05-21T03:00:00Z'::timestamptz, 'first_record', '入院病程',
     '患者持续胸闷 1 周，心率 122 次/分 不规则，心电图示房颤伴快室率。BNP 850↑ 提示心衰。给予胺碘酮控制心率 + 利尿。', '测医师B', 'mock-his-dev:8710001'),
    ((8710002)::bigint, '2026-05-21T07:30:00Z'::timestamptz, 'superior_round', '上级查房',
     '主任查房：CHA2DS2-VASc 评分 4 分（高危），建议启动抗凝（华法林或利伐沙班）。HAS-BLED 评分 2 分（低危）。', '测医师·主任H', 'mock-his-dev:8710002'),
    ((8710003)::bigint, '2026-05-22T01:30:00Z'::timestamptz, 'daily', '日常病程',
     '心率 88 次/分（胺碘酮有效），仍房颤律。开始利伐沙班 20mg qd。监测肌酐（CrCl > 50）。', '测医师B', 'mock-his-dev:8710003'),
    ((8710004)::bigint, '2026-05-22T23:00:00Z'::timestamptz, 'daily', '日常病程',
     '胸闷明显缓解，无水肿。BP 132/78 稳定。继续目前方案。', '测医师B', 'mock-his-dev:8710004'),
    ((8710005)::bigint, '2026-05-23T02:00:00Z'::timestamptz, 'consultation', '心内科会诊',
     '会诊意见：复律时机暂不成熟（左房 45mm 偏大）。建议出院后继续利伐沙班 + 胺碘酮，3 个月复查 TEE 后评估射频消融。', '测医师·心内I', 'mock-his-dev:8710005'),
    ((8710006)::bigint, '2026-05-23T07:30:00Z'::timestamptz, 'daily', '查房',
     '复查 BNP 320↓ 改善。心率 76 次/分。准备明日出院。出院教育已下达。', '测医师B', 'mock-his-dev:8710006')
  ) AS t(id, rec, cat, title, content, author, src)
 ON CONFLICT (id) DO NOTHING;

-- 1002 体征 D1-D3 各 4 次 × 6 项
INSERT INTO cdr_observation (id, patient_id, encounter_id, code, label, category,
                              value_quantity, value_unit, observed_at, source_id, source_system)
SELECT (8810000 + (d * 100) + (h * 10) + idx)::bigint,
       1779532691902555,
       (SELECT id FROM cdr_encounter WHERE patient_id=1779532691902555 ORDER BY admitted_at DESC LIMIT 1),
       code, label, 'vital_sign', val::numeric, unit,
       ('2026-05-2' || (d::text) || 'T' || LPAD((h*6)::text, 2, '0') || ':00:00Z')::timestamptz,
       'mock-his-dev:vital-1002-' || d || '-' || h || '-' || idx, 'mock-his-dev'
  FROM generate_series(1, 3) AS d
  CROSS JOIN generate_series(1, 4) AS h
  CROSS JOIN (VALUES
    (1, '8310-5',  '体温',   round((36.5 + (random()*0.8))::numeric, 1)::text, '°C'),
    (2, '8867-4',  '脉搏',   round(70 + (random()*40))::text, '次/分'),
    (3, '9279-1',  '呼吸',   round(16 + (random()*6))::text, '次/分'),
    (4, '8480-6',  '收缩压', round(120 + (random()*30))::text, 'mmHg'),
    (5, '8462-4',  '舒张压', round(70 + (random()*15))::text, 'mmHg'),
    (6, '59408-5', '血氧',   round(94 + (random()*5))::text, '%')
  ) AS m(idx, code, label, val, unit)
 ON CONFLICT (id) DO NOTHING;

-- 1002 多 2 个 lab_report + items
INSERT INTO cdr_lab_report (id, patient_id, panel_name, panel_code,
                             ordered_at, reported_at, specimen_type,
                             status, source_id, source_system, encounter_id)
SELECT * FROM (VALUES
  (8910001::bigint, 1779532691902555::bigint, 'BNP', 'BNP-D1',
   '2026-05-21T04:00:00Z'::timestamptz, '2026-05-21T05:30:00Z'::timestamptz, '静脉血',
   'final', 'mock-his-dev:lr-1002-d1', 'mock-his-dev',
   (SELECT id FROM cdr_encounter WHERE patient_id=1779532691902555 ORDER BY admitted_at DESC LIMIT 1)),
  (8910002::bigint, 1779532691902555::bigint, 'BNP + 肝肾功', 'BNP-LFT-D3',
   '2026-05-23T04:00:00Z'::timestamptz, '2026-05-23T05:30:00Z'::timestamptz, '静脉血',
   'final', 'mock-his-dev:lr-1002-d3', 'mock-his-dev',
   (SELECT id FROM cdr_encounter WHERE patient_id=1779532691902555 ORDER BY admitted_at DESC LIMIT 1))
) AS t(id, patient_id, panel_name, panel_code, ordered_at, reported_at, specimen_type, status, source_id, source_system, encounter_id)
ON CONFLICT (id) DO NOTHING;

INSERT INTO cdr_observation (id, patient_id, code, label, category,
                              value_quantity, value_unit, reference_range_low, reference_range_high,
                              abnormal_flag, observed_at, source_id, source_system, lab_report_id)
VALUES
  (8910101, 1779532691902555, 'bnp', 'BNP', 'lab', 850, 'pg/mL', 0, 100, 'high',
   '2026-05-21T05:30:00Z', 'mock-his-dev:lab-1002-d1-bnp', 'mock-his-dev', 8910001),
  (8910201, 1779532691902555, 'bnp', 'BNP', 'lab', 320, 'pg/mL', 0, 100, 'high',
   '2026-05-23T05:30:00Z', 'mock-his-dev:lab-1002-d3-bnp', 'mock-his-dev', 8910002),
  (8910202, 1779532691902555, 'cr', 'Cr', 'lab', 88, 'umol/L', 60, 110, 'normal',
   '2026-05-23T05:30:00Z', 'mock-his-dev:lab-1002-d3-cr', 'mock-his-dev', 8910002),
  (8910203, 1779532691902555, 'alt', 'ALT', 'lab', 32, 'U/L', 0, 40, 'normal',
   '2026-05-23T05:30:00Z', 'mock-his-dev:lab-1002-d3-alt', 'mock-his-dev', 8910002)
ON CONFLICT (id) DO NOTHING;

-- 1002 多 3 个医嘱
INSERT INTO cdr_medication_request (id, patient_id, encounter_id, drug_name, drug_code, atc_code,
                                     dosage, dosage_unit, frequency, route,
                                     start_at, status, prescriber_name, source_id, source_system, note)
VALUES
  (8950101, 1779532691902555,
   (SELECT id FROM cdr_encounter WHERE patient_id=1779532691902555 ORDER BY admitted_at DESC LIMIT 1),
   '盐酸胺碘酮注射液', 'D-AMIO', 'C01BD01', '150', 'mg', 'qd', 'iv',
   '2026-05-21T04:30:00Z', 'active', '测医师B',
   'mock-his-dev:rx-1002-amio', 'mock-his-dev', '抗心律失常 · 控制房颤心率'),
  (8950102, 1779532691902555,
   (SELECT id FROM cdr_encounter WHERE patient_id=1779532691902555 ORDER BY admitted_at DESC LIMIT 1),
   '利伐沙班片', 'D-RIVA', 'B01AF01', '20', 'mg', 'qd', 'po',
   '2026-05-22T08:00:00Z', 'active', '测医师B',
   'mock-his-dev:rx-1002-riva', 'mock-his-dev', '抗凝 · CHA2DS2-VASc 4 分'),
  (8950103, 1779532691902555,
   (SELECT id FROM cdr_encounter WHERE patient_id=1779532691902555 ORDER BY admitted_at DESC LIMIT 1),
   '呋塞米注射液', 'D-FUR', 'C03CA01', '20', 'mg', 'qd', 'iv',
   '2026-05-21T04:30:00Z', 'active', '测医师B',
   'mock-his-dev:rx-1002-fur', 'mock-his-dev', '利尿 · 心衰对症')
ON CONFLICT (id) DO NOTHING;

-- ─── 测患1004（PID 1779532691903154）：肾内科 透析评估 ───
INSERT INTO cdr_progress_note (id, patient_id, encounter_id, recorded_at, category, title, content, author_name, source_id, source_system)
SELECT id, 1779532691903154,
       (SELECT id FROM cdr_encounter WHERE patient_id=1779532691903154 ORDER BY admitted_at DESC LIMIT 1),
       rec, cat, title, content, author, src, 'mock-his-dev'
  FROM (VALUES
    ((8720001)::bigint, '2026-05-09T03:00:00Z'::timestamptz, 'first_record', '入院病程',
     'CKD V 期，eGFR 8 ml/min。腰酸浮肿加重，拟评估血液透析或腹膜透析。建立动静脉内瘘评估。', '测医师D', 'mock-his-dev:8720001'),
    ((8720002)::bigint, '2026-05-12T03:00:00Z'::timestamptz, 'superior_round', '主任查房',
     '建议过渡为腹膜透析（家居便利+保留残余肾功）。完善 PD 导管置入前评估：腹部超声 / 心功 / 营养。', '测医师·主任J', 'mock-his-dev:8720002'),
    ((8720003)::bigint, '2026-05-18T03:00:00Z'::timestamptz, 'consultation', '营养会诊',
     '营养师会诊：BMI 18.3 偏低，建议口服营养补充 + EPO 治疗肾性贫血。Hb 78 g/L。', '测医师·营养K', 'mock-his-dev:8720003'),
    ((8720004)::bigint, '2026-05-22T03:00:00Z'::timestamptz, 'daily', '查房',
     '腹膜透析导管置入术后第 3 天，伤口愈合良好。今日开始 PD 培训：手动换液 4 次/天。', '测医师D', 'mock-his-dev:8720004')
  ) AS t(id, rec, cat, title, content, author, src)
 ON CONFLICT (id) DO NOTHING;

-- 1004 体征 D1-D3 各 3 次 × 6
INSERT INTO cdr_observation (id, patient_id, encounter_id, code, label, category,
                              value_quantity, value_unit, observed_at, source_id, source_system)
SELECT (8820000 + (d * 100) + (h * 10) + idx)::bigint,
       1779532691903154,
       (SELECT id FROM cdr_encounter WHERE patient_id=1779532691903154 ORDER BY admitted_at DESC LIMIT 1),
       code, label, 'vital_sign', val::numeric, unit,
       ('2026-05-2' || (d::text) || 'T' || LPAD((h*8)::text, 2, '0') || ':00:00Z')::timestamptz,
       'mock-his-dev:vital-1004-' || d || '-' || h || '-' || idx, 'mock-his-dev'
  FROM generate_series(1, 3) AS d
  CROSS JOIN generate_series(1, 3) AS h
  CROSS JOIN (VALUES
    (1, '8310-5', '体温', round((36.4 + (random()*0.5))::numeric, 1)::text, '°C'),
    (2, '8867-4', '脉搏', round(75 + (random()*15))::text, '次/分'),
    (3, '9279-1', '呼吸', round(16 + (random()*4))::text, '次/分'),
    (4, '8480-6', '收缩压', round(135 + (random()*20))::text, 'mmHg'),
    (5, '8462-4', '舒张压', round(78 + (random()*10))::text, 'mmHg'),
    (6, '59408-5', '血氧', round(95 + (random()*4))::text, '%')
  ) AS m(idx, code, label, val, unit)
 ON CONFLICT (id) DO NOTHING;

-- 1004 多 3 个医嘱（EPO/降压/钙）
INSERT INTO cdr_medication_request (id, patient_id, encounter_id, drug_name, drug_code, atc_code,
                                     dosage, dosage_unit, frequency, route,
                                     start_at, status, prescriber_name, source_id, source_system, note)
VALUES
  (8950201, 1779532691903154,
   (SELECT id FROM cdr_encounter WHERE patient_id=1779532691903154 ORDER BY admitted_at DESC LIMIT 1),
   '重组人促红素注射液 (EPO)', 'D-EPO', 'B03XA01', '6000', 'IU', '3 次/周', 'sc',
   '2026-05-09T08:00:00Z', 'active', '测医师D',
   'mock-his-dev:rx-1004-epo', 'mock-his-dev', '肾性贫血 · 目标 Hb 100-110'),
  (8950202, 1779532691903154,
   (SELECT id FROM cdr_encounter WHERE patient_id=1779532691903154 ORDER BY admitted_at DESC LIMIT 1),
   '苯磺酸氨氯地平片', 'D-AMLO', 'C08CA01', '5', 'mg', 'qd', 'po',
   '2026-05-09T08:00:00Z', 'active', '测医师D',
   'mock-his-dev:rx-1004-amlo', 'mock-his-dev', '降压 · CKD 高血压管理'),
  (8950203, 1779532691903154,
   (SELECT id FROM cdr_encounter WHERE patient_id=1779532691903154 ORDER BY admitted_at DESC LIMIT 1),
   '碳酸钙片', 'D-CALCI', 'A12AA04', '500', 'mg', 'tid', 'po',
   '2026-05-09T08:00:00Z', 'active', '测医师D',
   'mock-his-dev:rx-1004-calci', 'mock-his-dev', '磷结合剂 · CKD 高磷血症')
ON CONFLICT (id) DO NOTHING;
