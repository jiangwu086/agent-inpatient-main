-- V66 · 给所有 5 测患铺 IO + 微生物，让"出入量 / 微生物"两个 tab 不再空

-- ─── 1. 出入量：每个测患 7 天 ───
INSERT INTO cdr_intake_output (id, patient_id, encounter_id, date,
                                intake_total_ml, output_total_ml,
                                output_urine_ml, balance_ml, intake_iv_ml, intake_oral_ml)
SELECT (8300000 + (p.rn * 100) + i)::bigint,
       p.id,
       (SELECT id FROM cdr_encounter WHERE patient_id = p.id AND deleted_at IS NULL LIMIT 1),
       (CURRENT_DATE - INTERVAL '1 day' * i)::date,
       1800 + (i + p.rn)*30, 1500 + (i + p.rn)*25, 1200 + i*15,
       (1800 + (i + p.rn)*30) - (1500 + (i + p.rn)*25),
       1200 + i*20, 600 + i*5
  FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rn
          FROM cdr_patient WHERE source_system = 'mock-his-dev' AND deleted_at IS NULL) p
  CROSS JOIN generate_series(1, 7) AS i
 WHERE NOT EXISTS (
   SELECT 1 FROM cdr_intake_output o
    WHERE o.patient_id = p.id
      AND o.date = (CURRENT_DATE - INTERVAL '1 day' * i)::date
 );

-- ─── 2. 微生物报告：1001/1003/1005 各 1-2 条 ───
INSERT INTO cdr_microbiology (id, patient_id, encounter_id, specimen_type,
                               collected_at, reported_at, organism,
                               sensitivity_json, source_id, source_system)
SELECT (8400000 + i)::bigint,
       (SELECT id FROM cdr_patient WHERE mrn = pmrn),
       (SELECT id FROM cdr_encounter WHERE patient_id = (SELECT id FROM cdr_patient WHERE mrn = pmrn) AND deleted_at IS NULL LIMIT 1),
       sp, NOW() - INTERVAL '1 day' * i, NOW() - INTERVAL '1 day' * i + INTERVAL '2 days',
       org, sens::jsonb, 'mock-his-dev:micro-' || i, 'mock-his-dev'
  FROM (VALUES
    (1, 'mock-his-dev:1001', '痰',     '肺炎克雷伯菌',
     '[{"drug":"美罗培南","result":"S"},{"drug":"亚胺培南","result":"S"},{"drug":"头孢曲松","result":"R"}]'),
    (2, 'mock-his-dev:1003', '血',     '金黄色葡萄球菌 (MRSA)',
     '[{"drug":"万古霉素","result":"S"},{"drug":"利奈唑胺","result":"S"},{"drug":"克林霉素","result":"R"}]'),
    (3, 'mock-his-dev:1003', '尿',     '大肠埃希菌 (产 ESBL)',
     '[{"drug":"哌拉西林他唑巴坦","result":"S"},{"drug":"美罗培南","result":"S"},{"drug":"环丙沙星","result":"R"}]'),
    (4, 'mock-his-dev:1005', '痰',     '肺炎克雷伯菌',
     '[{"drug":"头孢哌酮舒巴坦","result":"S"},{"drug":"美罗培南","result":"S"},{"drug":"氨苄西林","result":"R"}]')
  ) AS t(i, pmrn, sp, org, sens)
 WHERE NOT EXISTS (SELECT 1 FROM cdr_microbiology WHERE id = (8400000 + i)::bigint);
