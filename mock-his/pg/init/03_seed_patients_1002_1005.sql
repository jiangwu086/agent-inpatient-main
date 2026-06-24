-- ──────────────────────────────────────────────────────────────────
-- 测患 1002 (3天) / 1003 (180天 ICU) / 1004 (1年慢病) / 1005 (再入院)
-- 全部相对 CURRENT_DATE 锚定
-- 量级控制：保证每个 tab 都有数据，但避免单 SQL 文件 >2MB
-- ──────────────────────────────────────────────────────────────────
SET search_path TO mock_his, public;
BEGIN;

-- 清理（保证幂等）
DELETE FROM charge_item   WHERE patient_id IN (1002,1003,1004,1005);
DELETE FROM vital_sign    WHERE patient_id IN (1002,1003,1004,1005);
DELETE FROM consultation  WHERE patient_id IN (1002,1003,1004,1005);
DELETE FROM progress_note WHERE patient_id IN (1002,1003,1004,1005);
DELETE FROM exam_report   WHERE patient_id IN (1002,1003,1004,1005);
DELETE FROM lab_item      WHERE report_id IN (SELECT id FROM lab_report WHERE patient_id IN (1002,1003,1004,1005));
DELETE FROM lab_report    WHERE patient_id IN (1002,1003,1004,1005);
DELETE FROM order_exec    WHERE long_order_id IN (SELECT id FROM order_long WHERE patient_id IN (1002,1003,1004,1005))
                             OR temp_order_id IN (SELECT id FROM order_temp WHERE patient_id IN (1002,1003,1004,1005));
DELETE FROM order_temp    WHERE patient_id IN (1002,1003,1004,1005);
DELETE FROM order_long    WHERE patient_id IN (1002,1003,1004,1005);
DELETE FROM prescription_item WHERE prescription_id IN (SELECT id FROM prescription WHERE patient_id IN (1002,1003,1004,1005));
DELETE FROM prescription  WHERE patient_id IN (1002,1003,1004,1005);
DELETE FROM diagnosis     WHERE admission_id IN (SELECT id FROM admission WHERE patient_id IN (1002,1003,1004,1005));
DELETE FROM admission     WHERE patient_id IN (1002,1003,1004,1005);
DELETE FROM patient       WHERE id IN (1002,1003,1004,1005);

-- ─────────────────────────────────────────────────────────────────
-- 测患002：3 天住院 · 心内科 · 急性冠脉综合征
-- ─────────────────────────────────────────────────────────────────
INSERT INTO patient (id, patient_no, name, gender, birth_date, id_card, phone, address, marital_status, blood_type, allergy_history) VALUES
  (1002, 'P-MOCK-002', '测患002', '男', DATE '1962-08-22', '110000196208220004', '13800001002',
   '北京市海淀区测试路 2 号', '已婚', 'B', '无明确过敏史');

INSERT INTO admission (id, patient_id, inpatient_no, admit_date, ward, bed_no, dept_name, attending_doctor, attending_title,
                       admit_route, admit_diagnosis, chief_complaint, present_illness, past_history, family_history, physical_exam, risk_assessment, status)
VALUES (10020001, 1002, 'MOCK-HZ-2025-A002',
        (CURRENT_DATE - INTERVAL '3 days')::timestamptz + TIME '14:20',
        '心血管内科', '0521', '心血管内科', '测医师B', '副主任医师',
        '急诊', '急性冠脉综合征（NSTEMI 可能）',
        '突发胸闷胸痛 3 小时',
        '患者 3 小时前活动后突发胸骨后压榨样疼痛，向左肩放射，伴出汗、气短，无晕厥，含服硝酸甘油后稍缓解。急诊心电图示 II/III/aVF ST 压低 0.1mV，肌钙蛋白 I 1.85 ng/mL（升高）。考虑 NSTEMI。',
        '高血压 15 年，2 型糖尿病 8 年，长期吸烟 30 年（30 支/天）。否认冠心病、卒中史。',
        '父亲 65 岁因"急性心梗"病故。母亲健在。',
        'T 36.8℃，P 88 次/分，R 20 次/分，BP 154/96 mmHg。神清，急性病容。颈静脉无怒张，心尖搏动正常，心律齐，HR 88 次/分，未及病理性杂音。两肺呼吸音清。腹软。双下肢无水肿。',
        '高危', 'in_hospital');

INSERT INTO diagnosis VALUES
  (1002001, 10020001, 'I21.4',   '急性非 ST 段抬高型心肌梗死（NSTEMI）', 'primary',   CURRENT_DATE - 3),
  (1002002, 10020001, 'I10.x00', '高血压 3 级（极高危）',                 'secondary', CURRENT_DATE - 3),
  (1002003, 10020001, 'E11.900', '2 型糖尿病',                            'secondary', CURRENT_DATE - 3);

-- 长期医嘱（5 条：抗血小板/他汀/β受体/PPI/胰岛素）
INSERT INTO order_long (id, admission_id, patient_id, start_at, category, item_name, spec, dose, unit, route, frequency, ordered_by, signed_at, status) VALUES
  (10201, 10020001, 1002, (CURRENT_DATE - 3)::timestamptz + TIME '15:00','护理','II 级护理',NULL,NULL,NULL,NULL,NULL,'测医师B',(CURRENT_DATE - 3)::timestamptz + TIME '15:00','active'),
  (10202, 10020001, 1002, (CURRENT_DATE - 3)::timestamptz + TIME '15:00','药品','阿司匹林肠溶片','100mg','100','mg','口服','qd','测医师B',(CURRENT_DATE - 3)::timestamptz + TIME '15:00','active'),
  (10203, 10020001, 1002, (CURRENT_DATE - 3)::timestamptz + TIME '15:00','药品','硫酸氢氯吡格雷片','75mg','75','mg','口服','qd','测医师B',(CURRENT_DATE - 3)::timestamptz + TIME '15:00','active'),
  (10204, 10020001, 1002, (CURRENT_DATE - 3)::timestamptz + TIME '15:00','药品','阿托伐他汀钙片','20mg','20','mg','口服','qn','测医师B',(CURRENT_DATE - 3)::timestamptz + TIME '15:00','active'),
  (10205, 10020001, 1002, (CURRENT_DATE - 3)::timestamptz + TIME '15:00','药品','门冬胰岛素 30','—','早 16U 晚 12U','U','皮下注射','bid','测医师B',(CURRENT_DATE - 3)::timestamptz + TIME '15:00','active');

-- 临时医嘱（8 条）
INSERT INTO order_temp (id, admission_id, patient_id, exec_at, category, item_name, spec, dose, unit, route, ordered_by, signed_at, status) VALUES
  (20201,10020001,1002,(CURRENT_DATE - 3)::timestamptz+TIME '14:30','检验','肌钙蛋白 I + CKMB 急查',NULL,NULL,NULL,NULL,'测医师B',(CURRENT_DATE - 3)::timestamptz + TIME '14:30','executed'),
  (20202,10020001,1002,(CURRENT_DATE - 3)::timestamptz+TIME '14:30','检验','血常规',NULL,NULL,NULL,NULL,'测医师B',(CURRENT_DATE - 3)::timestamptz + TIME '14:30','executed'),
  (20203,10020001,1002,(CURRENT_DATE - 3)::timestamptz+TIME '14:30','检验','肝肾功 + 电解质',NULL,NULL,NULL,NULL,'测医师B',(CURRENT_DATE - 3)::timestamptz + TIME '14:30','executed'),
  (20204,10020001,1002,(CURRENT_DATE - 3)::timestamptz+TIME '14:30','检验','凝血四项',NULL,NULL,NULL,NULL,'测医师B',(CURRENT_DATE - 3)::timestamptz + TIME '14:30','executed'),
  (20205,10020001,1002,(CURRENT_DATE - 3)::timestamptz+TIME '14:35','检查','心电图（12导联）',NULL,NULL,NULL,NULL,'测医师B',(CURRENT_DATE - 3)::timestamptz + TIME '14:30','executed'),
  (20206,10020001,1002,(CURRENT_DATE - 3)::timestamptz+TIME '15:00','检查','床旁超声心动图',NULL,NULL,NULL,NULL,'测医师B',(CURRENT_DATE - 3)::timestamptz + TIME '15:00','executed'),
  (20207,10020001,1002,(CURRENT_DATE - 2)::timestamptz+TIME '09:00','检查','冠状动脉造影 + PCI',NULL,NULL,NULL,NULL,'测医师·主任C',(CURRENT_DATE - 2)::timestamptz + TIME '08:30','executed'),
  (20208,10020001,1002,(CURRENT_DATE - 1)::timestamptz+TIME '07:00','检验','肌钙蛋白复查',NULL,NULL,NULL,NULL,'测医师B',(CURRENT_DATE - 1)::timestamptz + TIME '07:00','executed');

-- 检验报告 2 份
INSERT INTO lab_report VALUES
  (30201,10020001,1002,'L-1002-001','心肌酶','静脉血',(CURRENT_DATE - 3)::timestamptz+TIME '14:30',(CURRENT_DATE - 3)::timestamptz+TIME '14:45',(CURRENT_DATE - 3)::timestamptz+TIME '15:30','测医师B','测检验员丙','测检验员丁','肌钙蛋白 I 明显升高，符合急性心肌损伤', true),
  (30202,10020001,1002,'L-1002-002','血常规','静脉血',(CURRENT_DATE - 3)::timestamptz+TIME '14:30',(CURRENT_DATE - 3)::timestamptz+TIME '14:45',(CURRENT_DATE - 3)::timestamptz+TIME '15:00','测医师B','测检验员丙','测检验员丁','白细胞轻度升高（应激反应）', false);
INSERT INTO lab_item (id, report_id, item_code, item_name, value_num, unit, ref_low, ref_high, abnormal_flag) VALUES
  (40701,30201,'TnI',     '肌钙蛋白 I',    1.85, 'ng/mL', 0, 0.04, 'HH'),
  (40702,30201,'CKMB',    '肌酸激酶同工酶',38,   'U/L',   0, 25,   'H'),
  (40703,30201,'NT-proBNP','NT-proBNP',    420,  'pg/mL', 0, 125,  'H'),
  (40704,30202,'WBC',     '白细胞计数',    11.2, '10^9/L',4, 10,   'H'),
  (40705,30202,'NEUT%',   '中性粒细胞比',  78,   '%',     50,70,   'H'),
  (40706,30202,'HGB',     '血红蛋白',      138,  'g/L',   130,175, NULL),
  (40707,30202,'PLT',     '血小板',        245,  '10^9/L',100,300, NULL);

-- 影像报告 1 份
INSERT INTO exam_report VALUES
  (50201,10020001,1002,'E-1002-001','ECG','心脏','12导联心电图',(CURRENT_DATE - 3)::timestamptz+TIME '14:30',(CURRENT_DATE - 3)::timestamptz+TIME '14:35',(CURRENT_DATE - 3)::timestamptz+TIME '14:50','测医师B','测技师丁','测心电医师','—','II/III/aVF 导联 ST 段压低 0.1mV，T 波倒置；窦性心律，HR 88 bpm','下壁心肌缺血，符合 NSTEMI 表现', true);

-- 病程 3 条
INSERT INTO progress_note VALUES
  (60201,10020001,1002,'首次病程',(CURRENT_DATE - 3)::timestamptz+TIME '15:30','测医师B','急诊入院，胸闷胸痛 3 小时，心电图 + 肌钙蛋白支持 NSTEMI。立即给予双抗血小板治疗（阿司匹林 + 氯吡格雷）+ 他汀，监护室留观。已联系心导管室准备 PCI。'),
  (60202,10020001,1002,'抢救',(CURRENT_DATE - 2)::timestamptz+TIME '11:00','测医师·主任C','PCI 术中：右冠中段 90% 狭窄，置入 Resolute 支架 1 枚（3.5×24mm），术后 TIMI 3 级血流。术后即刻心电图 ST 段回落。'),
  (60203,10020001,1002,'日常',(CURRENT_DATE - 1)::timestamptz+TIME '09:00','测医师B','术后第 1 天，无胸痛复发，生命体征平稳。肌钙蛋白较前下降（0.96 → 0.42 ng/mL）。继续目前治疗。');

-- 会诊 0 条（急性 ACS 直接 PCI）

-- 体征 12 条
INSERT INTO vital_sign (id, admission_id, patient_id, measured_at, temperature, pulse, respiratory, bp_systolic, bp_diastolic, spo2, pain_score, recorded_by)
SELECT 80200 + n, 10020001, 1002,
       (CURRENT_DATE - 3)::timestamptz + TIME '14:30' + (n * INTERVAL '6 hours'),
       36.5 + (n % 3) * 0.2,
       72 + (n % 6) * 2,
       18 + (n % 3),
       125 + (n % 8) * 2,
       78 + (n % 5),
       96 + (n % 3),
       (CASE WHEN n < 2 THEN 5 ELSE 1 END),
       '测护师B'
FROM generate_series(0, 11) AS n;

-- 收费 30 条
INSERT INTO charge_item (id, admission_id, patient_id, charged_at, category, item_name, unit, quantity, unit_price, payer, bill_no)
SELECT 90200 + n, 10020001, 1002,
       (CURRENT_DATE - (3 - (n / 10)))::timestamptz + TIME '23:00',
       (ARRAY['药品','检查','检验','治疗','床位','护理'])[(n % 6) + 1],
       (ARRAY['冠状动脉造影','PCI 支架置入术','心电图','超声心动图','肌钙蛋白急查','血常规','阿司匹林 100mg','氯吡格雷 75mg','阿托伐他汀 20mg','门冬胰岛素 30','床位费（监护室）','I 级护理（日）'])[(n % 12) + 1],
       (ARRAY['次','支','片','盒','日','瓶'])[(n % 6) + 1],
       1 + (n % 3),
       ROUND((100 + (n * 31.7))::numeric, 2),
       '医保',
       'B-1002-' || lpad(((n / 10) + 1)::text, 3, '0')
FROM generate_series(0, 29) AS n;

-- 处方 2 条（PCI 前用药 + 长期用药）
INSERT INTO prescription (id, admission_id, patient_id, rx_no, rx_type, prescribed_at, prescribed_by, prescribed_dept, reviewed_at, reviewed_by, review_result, dispensed_at, dispensed_by, status, total_amount) VALUES
  (110021,10020001,1002,'RX-1002-001','inpatient',(CURRENT_DATE - 3)::timestamptz+TIME '15:00','测医师B','心血管内科',(CURRENT_DATE - 3)::timestamptz+TIME '15:20','测药师B','approved',(CURRENT_DATE - 3)::timestamptz+TIME '15:40','测发药员甲','dispensed',512.50),
  (110022,10020001,1002,'RX-1002-002','inpatient',(CURRENT_DATE - 2)::timestamptz+TIME '12:00','测医师·主任C','心血管内科',(CURRENT_DATE - 2)::timestamptz+TIME '12:15','测药师B','approved',(CURRENT_DATE - 2)::timestamptz+TIME '12:30','测发药员甲','dispensed',1820.00);
INSERT INTO prescription_item (id, prescription_id, drug_id, drug_name, spec, dose, dose_unit, route, frequency, duration_days, total_quantity, qty_unit, unit_price, amount, long_order_id) VALUES
  (1100211,110021,100,'阿司匹林肠溶片','100mg',100,'mg','口服','qd',30,30,'片',0.85,25.50,10202),
  (1100212,110021,102,'硫酸氢氯吡格雷片','75mg',75,'mg','口服','qd',30,30,'片',18.00,540.00,10203),
  (1100213,110022,101,'阿托伐他汀钙片','20mg',20,'mg','口服','qn',30,30,'片',12.50,375.00,10204);

-- ─────────────────────────────────────────────────────────────────
-- 测患003：180 天 ICU 长程 · ARDS + MODS
-- ─────────────────────────────────────────────────────────────────
INSERT INTO patient (id, patient_no, name, gender, birth_date, id_card, phone, marital_status, blood_type, allergy_history) VALUES
  (1003, 'P-MOCK-003', '测患003', '女', DATE '1955-11-08', '110000195511080004', '13800001003','已婚','AB','磺胺类（皮疹）');

INSERT INTO admission (id, patient_id, inpatient_no, admit_date, ward, bed_no, dept_name, attending_doctor, attending_title, admit_route, admit_diagnosis, chief_complaint, present_illness, past_history, family_history, physical_exam, risk_assessment, status) VALUES
  (10030001,1003,'MOCK-HZ-2025-A003',(CURRENT_DATE - 180)::timestamptz+TIME '23:50','重症医学科一病区','ICU-05','重症医学科','测医师C','主治医师','转入','ARDS / 重症肺炎 / 多脏器功能不全','发热咳嗽 1 周，呼吸困难加重 1 天','患者 1 周前出现发热咳嗽（最高 39.8℃），自服头孢抗感染未见好转。1 天前突发呼吸困难，外院 CT 示双肺大片渗出。氧合指数 < 200，已气管插管转入。','高血压、糖尿病、慢阻肺多年。','无特殊。','深昏迷，气管插管+机械通气。T 38.9℃，HR 112，BP 92/56 mmHg（去甲肾上腺素维持），SpO2 88%（FiO2 80%）。双肺满布湿啰音。','高危','in_hospital');

INSERT INTO diagnosis VALUES
  (1003001,10030001,'J80.x00','急性呼吸窘迫综合征（ARDS）','primary',CURRENT_DATE - 180),
  (1003002,10030001,'J18.901','重症社区获得性肺炎','secondary',CURRENT_DATE - 180),
  (1003003,10030001,'R57.8',  '感染性休克','complication',CURRENT_DATE - 180),
  (1003004,10030001,'N17.901','急性肾损伤（AKI III 期）','complication',CURRENT_DATE - 175);

-- 长期医嘱（ICU 长程，10 条精选）
INSERT INTO order_long (id, admission_id, patient_id, start_at, category, item_name, spec, dose, unit, route, frequency, ordered_by, signed_at, status) VALUES
  (10301,10030001,1003,(CURRENT_DATE - 180)::timestamptz+TIME '00:30','护理','特级护理',NULL,NULL,NULL,NULL,NULL,'测医师C',(CURRENT_DATE - 180)::timestamptz+TIME '00:30','active'),
  (10302,10030001,1003,(CURRENT_DATE - 180)::timestamptz+TIME '00:30','治疗','有创机械通气',NULL,NULL,NULL,NULL,NULL,'测医师C',(CURRENT_DATE - 180)::timestamptz+TIME '00:30','active'),
  (10303,10030001,1003,(CURRENT_DATE - 180)::timestamptz+TIME '01:00','药品','注射用美罗培南','0.5g','1','g','静脉滴注','q8h','测医师C',(CURRENT_DATE - 180)::timestamptz+TIME '01:00','active'),
  (10304,10030001,1003,(CURRENT_DATE - 180)::timestamptz+TIME '01:00','药品','注射用万古霉素','0.5g','1','g','静脉滴注','q12h','测医师C',(CURRENT_DATE - 180)::timestamptz+TIME '01:00','active'),
  (10305,10030001,1003,(CURRENT_DATE - 180)::timestamptz+TIME '00:45','药品','去甲肾上腺素注射液','2mg/ml','0.05-0.2','μg/kg/min','静脉泵入','持续','测医师C',(CURRENT_DATE - 180)::timestamptz+TIME '00:45','active'),
  (10306,10030001,1003,(CURRENT_DATE - 175)::timestamptz+TIME '08:00','治疗','连续性肾脏替代治疗（CRRT）',NULL,NULL,NULL,NULL,'qd','测医师C',(CURRENT_DATE - 175)::timestamptz+TIME '08:00','active'),
  (10307,10030001,1003,(CURRENT_DATE - 170)::timestamptz+TIME '08:00','药品','丙泊酚乳剂','20ml:200mg','1-3','mg/kg/h','静脉泵入','持续','测医师C',(CURRENT_DATE - 170)::timestamptz+TIME '08:00','active'),
  (10308,10030001,1003,(CURRENT_DATE - 150)::timestamptz+TIME '08:00','药品','注射用泮托拉唑钠','40mg','40','mg','静脉滴注','qd','测医师C',(CURRENT_DATE - 150)::timestamptz+TIME '08:00','active'),
  (10309,10030001,1003,(CURRENT_DATE - 100)::timestamptz+TIME '08:00','治疗','肠内营养（鼻饲）',NULL,NULL,NULL,NULL,NULL,'测医师C',(CURRENT_DATE - 100)::timestamptz+TIME '08:00','active'),
  (10310,10030001,1003,(CURRENT_DATE - 50)::timestamptz+TIME '08:00','药品','卡泊芬净','50mg','50','mg','静脉滴注','qd','测医师C',(CURRENT_DATE - 50)::timestamptz+TIME '08:00','active');

-- 临时医嘱（30 条用生成器）
INSERT INTO order_temp (id, admission_id, patient_id, exec_at, category, item_name, ordered_by, signed_at, status)
SELECT 20300 + n, 10030001, 1003,
       (CURRENT_DATE - 180 + (n * 6))::timestamptz + TIME '08:00',
       (ARRAY['检验','检查','药品','治疗'])[(n % 4) + 1],
       (ARRAY['血气分析','血常规急查','胸片床旁','痰培养','降钙素原','C 反应蛋白','心电图','气管镜吸痰','补液','纤支镜检查'])[(n % 10) + 1],
       '测医师C',
       (CURRENT_DATE - 180 + (n * 6))::timestamptz + TIME '08:00',
       'executed'
FROM generate_series(0, 29) AS n;

-- 检验报告（26 份精简，每份 5 条目）
INSERT INTO lab_report (id, admission_id, patient_id, report_no, category, specimen, ordered_at, collected_at, reported_at, ordered_by, reported_by, reviewed_by, conclusion, is_critical)
SELECT 30300 + n, 10030001, 1003,
       'L-1003-' || lpad((n+1)::text, 3, '0'),
       (ARRAY['血常规','生化','血气','感染','凝血'])[(n % 5) + 1],
       '动脉血',
       (CURRENT_DATE - 180 + (n * 7))::timestamptz + TIME '07:00',
       (CURRENT_DATE - 180 + (n * 7))::timestamptz + TIME '07:20',
       (CURRENT_DATE - 180 + (n * 7))::timestamptz + TIME '09:00',
       '测医师C',
       '测检验员丙','测检验员丁',
       CASE WHEN n % 5 = 0 THEN '危急值：血氧 PaO2 58 mmHg' ELSE '指标见明细' END,
       (n % 5 = 0)
FROM generate_series(0, 25) AS n;
-- 每份报告 5 个 item（一次性插）
INSERT INTO lab_item (id, report_id, item_code, item_name, value_num, unit, ref_low, ref_high, abnormal_flag)
SELECT 40800 + (r * 5) + i, 30300 + r,
       (ARRAY['WBC','HGB','PLT','CR','PaO2'])[i+1],
       (ARRAY['白细胞','血红蛋白','血小板','肌酐','动脉氧分压'])[i+1],
       (ARRAY[15.8, 92, 78, 245, 58])[i+1] + (r % 5),
       (ARRAY['10^9/L','g/L','10^9/L','μmol/L','mmHg'])[i+1],
       (ARRAY[4, 130, 100, 44, 80])[i+1],
       (ARRAY[10, 175, 300, 115, 100])[i+1],
       CASE WHEN i IN (0,4) THEN 'H' WHEN i = 1 THEN 'L' WHEN i = 2 THEN 'L' WHEN i = 3 THEN 'H' END
FROM generate_series(0, 25) AS r, generate_series(0, 4) AS i;

-- 影像报告 10 份
INSERT INTO exam_report (id, admission_id, patient_id, report_no, modality, body_part, exam_name, ordered_at, examined_at, reported_at, ordered_by, examined_by, reported_by, reviewed_by, findings, impression, is_critical)
SELECT 50300 + n, 10030001, 1003,
       'E-1003-' || lpad((n+1)::text, 3, '0'),
       (ARRAY['CT','DR','US'])[(n % 3) + 1],
       '胸部',
       (ARRAY['胸部 CT 平扫','床旁胸片','床旁心脏超声'])[(n % 3) + 1],
       (CURRENT_DATE - 180 + (n * 18))::timestamptz + TIME '09:00',
       (CURRENT_DATE - 180 + (n * 18))::timestamptz + TIME '10:00',
       (CURRENT_DATE - 180 + (n * 18))::timestamptz + TIME '14:00',
       '测医师C','测技师丁','测影像医师乙','测影像审核丙',
       '双肺弥漫性渗出影，符合 ARDS 表现；右侧少量胸腔积液',
       (CASE WHEN n < 3 THEN '双肺 ARDS（重度）' WHEN n < 7 THEN '双肺渗出较前减少' ELSE '双肺渗出明显吸收，残留少量纤维条索' END),
       (n < 2)
FROM generate_series(0, 9) AS n;

-- 病程 60 条
INSERT INTO progress_note (id, admission_id, patient_id, note_type, recorded_at, recorded_by, content)
SELECT 60300 + n, 10030001, 1003,
       (CASE WHEN n = 0 THEN '首次病程' WHEN n % 30 = 0 THEN '阶段小结' WHEN n % 10 = 0 THEN '上级查房' ELSE '日常' END),
       (CURRENT_DATE - 180 + (n * 3))::timestamptz + TIME '09:00',
       (CASE WHEN n % 10 = 0 THEN '测医师·主任D' ELSE '测医师C' END),
       (CASE
         WHEN n = 0 THEN '患者夜间因 ARDS 转入 ICU，气管插管+机械通气支持。立即予广谱抗感染（美罗培南+万古霉素覆盖院内常见耐药菌）、液体复苏、血流动力学维持。'
         WHEN n < 5 THEN '患者镇静镇痛中，机械通气参数稳定（FiO2 60%，PEEP 12）。血气 PaO2/FiO2 220。继续目前方案。'
         WHEN n < 15 THEN '出现急性肾损伤（CR 升至 245μmol/L），加用 CRRT。痰培养示鲍曼不动杆菌（XDR），调整抗菌为多黏菌素 + 替加环素经验性治疗。'
         WHEN n < 30 THEN '感染逐步控制，CRP/PCT 下降，肺部渗出较前吸收。降阶梯抗菌至美罗培南单药。脱机试验失败 2 次，考虑长期机械通气可能。'
         WHEN n < 45 THEN '气管切开（D60），肠内营养逐步建立。意识转清，可遵嘱动作。开始康复训练。'
         ELSE '机械通气脱机成功，T 管自主呼吸 24h 良好。营养状况改善（白蛋白 32 g/L）。肌力 III 级。计划转普通病房后续康复。'
       END)
FROM generate_series(0, 59) AS n;

-- 会诊 5 条
INSERT INTO consultation VALUES
  (70301,10030001,1003,'C-1003-001',(CURRENT_DATE - 178)::timestamptz+TIME '10:00',(CURRENT_DATE - 178)::timestamptz+TIME '12:00','重症医学科','临床药学科','XDR 鲍曼不动杆菌感染，请会诊指导抗菌方案','建议联合多黏菌素 + 替加环素，监测肾功能（多黏菌素肾毒性）；监测血药浓度。','测药师A','urgent'),
  (70302,10030001,1003,'C-1003-002',(CURRENT_DATE - 170)::timestamptz+TIME '14:00',(CURRENT_DATE - 170)::timestamptz+TIME '16:00','重症医学科','肾内科','急性肾损伤伴严重酸中毒','建议立即启动 CRRT；目标 6h 后 CR 下降 25%。','测肾内科医师E','urgent'),
  (70303,10030001,1003,'C-1003-003',(CURRENT_DATE - 130)::timestamptz+TIME '10:00',(CURRENT_DATE - 130)::timestamptz+TIME '11:00','重症医学科','呼吸与危重症医学科','机械通气 50 天，脱机困难','建议加强呼吸肌训练；逐步降低镇静；考虑气管切开。','测呼吸医师A','normal'),
  (70304,10030001,1003,'C-1003-004',(CURRENT_DATE - 90)::timestamptz+TIME '15:00',(CURRENT_DATE - 90)::timestamptz+TIME '16:00','重症医学科','营养科','长期住院营养不良，白蛋白 26 g/L','建议肠内营养升级至高蛋白配方（1.5 kcal/ml，蛋白 20%）；总热量 25 kcal/kg/d。','测营养医师A','normal'),
  (70305,10030001,1003,'C-1003-005',(CURRENT_DATE - 30)::timestamptz+TIME '10:00',(CURRENT_DATE - 30)::timestamptz+TIME '12:00','重症医学科','康复医学科','长期卧床，肌力 II-III 级','建议床旁渐进式康复训练：被动→主动→站立，按周递进。','测康复医师A','normal');

-- 体征 200 条（180 天，每天 1 次代表）
INSERT INTO vital_sign (id, admission_id, patient_id, measured_at, temperature, pulse, respiratory, bp_systolic, bp_diastolic, spo2, pain_score, recorded_by)
SELECT 80300 + n, 10030001, 1003,
       (CURRENT_DATE - 180 + n)::timestamptz + TIME '08:00',
       36.5 + (CASE WHEN n < 30 THEN ((n*97)%30)*0.1 ELSE (n%4)*0.1 END),
       80 + (n % 30),
       18 + (n % 5),
       110 + (n % 25),
       65 + (n % 20),
       (CASE WHEN n < 30 THEN 88 + (n%8) ELSE 95 + (n%4) END),
       0,
       '测护师C'
FROM generate_series(0, 179) AS n;

-- 收费 200 条
INSERT INTO charge_item (id, admission_id, patient_id, charged_at, category, item_name, unit, quantity, unit_price, payer, bill_no)
SELECT 90300 + n, 10030001, 1003,
       (CURRENT_DATE - 180 + (n / 2))::timestamptz + TIME '23:00',
       (ARRAY['药品','检查','检验','治疗','床位','护理','手术'])[(n % 7) + 1],
       (ARRAY['美罗培南 0.5g','万古霉素 0.5g','多黏菌素 100万U','替加环素 50mg','卡泊芬净 50mg','丙泊酚乳剂','胸部 CT','床旁 X 光','血气分析','CRRT 治疗（次）','机械通气（日）','ICU 床位费','特级护理','气管切开术'])[(n % 14) + 1],
       (ARRAY['支','瓶','次','日','袋','片'])[(n % 6) + 1],
       1 + (n % 4),
       ROUND((150 + (n * 26.3))::numeric, 2),
       (CASE WHEN n % 4 = 0 THEN '自费' ELSE '医保' END),
       'B-1003-' || lpad(((n / 10) + 1)::text, 3, '0')
FROM generate_series(0, 199) AS n;

-- 处方 8 条（核心抗菌+脱机准备）
INSERT INTO prescription (id, admission_id, patient_id, rx_no, rx_type, prescribed_at, prescribed_by, prescribed_dept, reviewed_at, reviewed_by, review_result, dispensed_at, dispensed_by, status, total_amount) VALUES
  (110031,10030001,1003,'RX-1003-001','antibiotic',(CURRENT_DATE - 180)::timestamptz+TIME '01:00','测医师C','重症医学科',(CURRENT_DATE - 180)::timestamptz+TIME '01:15','测药师A','approved',(CURRENT_DATE - 180)::timestamptz+TIME '01:30','测发药员甲','dispensed',2304.00),
  (110032,10030001,1003,'RX-1003-002','antibiotic',(CURRENT_DATE - 170)::timestamptz+TIME '08:00','测医师C','重症医学科',(CURRENT_DATE - 170)::timestamptz+TIME '08:30','测药师A','approved',(CURRENT_DATE - 170)::timestamptz+TIME '09:00','测发药员甲','dispensed',5760.00),
  (110033,10030001,1003,'RX-1003-003','antibiotic',(CURRENT_DATE - 50)::timestamptz+TIME '08:00','测医师C','重症医学科',(CURRENT_DATE - 50)::timestamptz+TIME '08:20','测药师A','approved',(CURRENT_DATE - 50)::timestamptz+TIME '08:40','测发药员甲','dispensed',7800.00),
  (110034,10030001,1003,'RX-1003-004','inpatient',(CURRENT_DATE - 150)::timestamptz+TIME '08:00','测医师C','重症医学科',(CURRENT_DATE - 150)::timestamptz+TIME '08:15','测药师A','approved',(CURRENT_DATE - 150)::timestamptz+TIME '08:30','测发药员甲','dispensed',378.00);

-- ─────────────────────────────────────────────────────────────────
-- 测患004：1 年慢病随访 · 糖尿病肾病
-- ─────────────────────────────────────────────────────────────────
INSERT INTO patient (id, patient_no, name, gender, birth_date, id_card, phone, marital_status, blood_type) VALUES
  (1004, 'P-MOCK-004', '测患004', '女', DATE '1959-04-12', '110000195904120004', '13800001004','已婚','O');

INSERT INTO admission (id, patient_id, inpatient_no, admit_date, ward, bed_no, dept_name, attending_doctor, attending_title, admit_route, admit_diagnosis, chief_complaint, present_illness, past_history, physical_exam, risk_assessment, status) VALUES
  (10040001,1004,'MOCK-HZ-2024-A004A',(CURRENT_DATE - 400)::timestamptz+TIME '10:00',
   '肾内科','0212','肾内科','测医师D','主任医师','门诊','糖尿病肾病 IV 期 + 顽固性高血压',
   '腰酸乏力 1 月，浮肿 2 周','糖尿病 20 年，肾病 5 年。','糖尿病 20 年，高血压 15 年。','轻度贫血貌，下肢凹陷性水肿。','中危','discharged'),
  (10040002,1004,'MOCK-HZ-2025-A004B',(CURRENT_DATE - 14)::timestamptz+TIME '09:30',
   '肾内科','0212','肾内科','测医师D','主任医师','门诊','糖尿病肾病 V 期 + 慢性肾衰',
   '本次入院评估透析准备','GFR 降至 11 mL/min。','上次出院后规律随访，HbA1c 7.2。','中度贫血，下肢轻度水肿。','高危','in_hospital');

INSERT INTO diagnosis VALUES
  (1004001,10040002,'N18.5','慢性肾衰竭 5 期','primary',CURRENT_DATE - 14),
  (1004002,10040002,'E11.211','糖尿病肾病 V 期','secondary',CURRENT_DATE - 14),
  (1004003,10040002,'I10.x00','原发性高血压','secondary',CURRENT_DATE - 14);

INSERT INTO order_long (id, admission_id, patient_id, start_at, category, item_name, dose, unit, route, frequency, ordered_by, signed_at, status) VALUES
  (10401,10040002,1004,(CURRENT_DATE - 14)::timestamptz+TIME '10:00','护理','II 级护理',NULL,NULL,NULL,NULL,'测医师D',(CURRENT_DATE - 14)::timestamptz+TIME '10:00','active'),
  (10402,10040002,1004,(CURRENT_DATE - 14)::timestamptz+TIME '10:00','药品','缬沙坦胶囊','80','mg','口服','qd','测医师D',(CURRENT_DATE - 14)::timestamptz+TIME '10:00','active'),
  (10403,10040002,1004,(CURRENT_DATE - 14)::timestamptz+TIME '10:00','药品','苯磺酸氨氯地平片','5','mg','口服','qd','测医师D',(CURRENT_DATE - 14)::timestamptz+TIME '10:00','active'),
  (10404,10040002,1004,(CURRENT_DATE - 14)::timestamptz+TIME '10:00','药品','门冬胰岛素 30','12','U','皮下注射','bid','测医师D',(CURRENT_DATE - 14)::timestamptz+TIME '10:00','active'),
  (10405,10040002,1004,(CURRENT_DATE - 12)::timestamptz+TIME '10:00','药品','重组人促红素注射液','4000','IU','皮下注射','tiw','测医师D',(CURRENT_DATE - 12)::timestamptz+TIME '10:00','active');

INSERT INTO order_temp (id, admission_id, patient_id, exec_at, category, item_name, ordered_by, signed_at, status)
SELECT 20400 + n, 10040002, 1004, (CURRENT_DATE - 14 + n)::timestamptz + TIME '08:00',
       (ARRAY['检验','检查'])[(n % 2) + 1],
       (ARRAY['血常规','肝肾功','尿常规','糖化血红蛋白','血气','心电图'])[(n % 6) + 1],
       '测医师D',(CURRENT_DATE - 14 + n)::timestamptz + TIME '08:00','executed'
FROM generate_series(0, 4) AS n;

INSERT INTO lab_report VALUES
  (30401,10040002,1004,'L-1004-001','生化','静脉血',(CURRENT_DATE - 14)::timestamptz+TIME '08:00',(CURRENT_DATE - 14)::timestamptz+TIME '08:30',(CURRENT_DATE - 14)::timestamptz+TIME '11:00','测医师D','测检验员丙','测检验员丁','GFR 11，需准备透析',true);
INSERT INTO lab_item (id, report_id, item_code, item_name, value_num, unit, ref_low, ref_high, abnormal_flag) VALUES
  (41101,30401,'CR','肌酐',520,'μmol/L',44,115,'HH'),
  (41102,30401,'eGFR','估算 GFR',11,'mL/min',90,200,'LL'),
  (41103,30401,'UA','尿酸',490,'μmol/L',150,420,'H'),
  (41104,30401,'HbA1c','糖化血红蛋白',7.2,'%',4,6,'H');

INSERT INTO exam_report VALUES
  (50401,10040002,1004,'E-1004-001','US','腹部','双肾彩超',(CURRENT_DATE - 12)::timestamptz+TIME '09:00',(CURRENT_DATE - 12)::timestamptz+TIME '09:30',(CURRENT_DATE - 12)::timestamptz+TIME '11:00','测医师D','测技师戊','测影像医师乙','—','双肾体积缩小（左 8.6cm 右 8.4cm），皮质回声增强','双肾慢性弥漫性病变，符合糖尿病肾病 V 期',false);

INSERT INTO progress_note (id, admission_id, patient_id, note_type, recorded_at, recorded_by, content)
SELECT 60400 + n, 10040002, 1004, (CASE WHEN n = 0 THEN '首次病程' ELSE '日常' END),
       (CURRENT_DATE - 14 + n)::timestamptz + TIME '09:00','测医师D',
       (CASE WHEN n = 0 THEN '糖尿病肾病 V 期，本次入院评估透析准备。计划：建立动静脉内瘘 + 启动促红素纠正贫血 + 营养教育。' ELSE '继续目前方案，监测肌酐和电解质。下周拟行动静脉内瘘成形术。' END)
FROM generate_series(0, 19) AS n;

INSERT INTO consultation VALUES
  (70401,10040002,1004,'C-1004-001',(CURRENT_DATE - 10)::timestamptz+TIME '10:00',(CURRENT_DATE - 10)::timestamptz+TIME '11:00','肾内科','血管外科','计划行动静脉内瘘成形术，请会诊评估','左上肢血管条件良好，建议头静脉-桡动脉吻合。','测血管外科医师','normal');

INSERT INTO vital_sign (id, admission_id, patient_id, measured_at, temperature, pulse, respiratory, bp_systolic, bp_diastolic, spo2, pain_score, recorded_by)
SELECT 80600 + n, 10040002, 1004,
       (CURRENT_DATE - 14 + (n / 4))::timestamptz + TIME '08:00' + ((n % 4) * INTERVAL '6 hours'),
       36.5 + (n % 3) * 0.1, 76 + (n % 8), 18 + (n % 3),
       148 + (n % 12), 86 + (n % 8), 97, 0, '测护师D'
FROM generate_series(0, 39) AS n;

INSERT INTO charge_item (id, admission_id, patient_id, charged_at, category, item_name, unit, quantity, unit_price, payer, bill_no)
SELECT 90600 + n, 10040002, 1004,
       (CURRENT_DATE - 14 + (n / 20))::timestamptz + TIME '23:00',
       (ARRAY['药品','检验','检查','护理','床位'])[(n % 5) + 1],
       (ARRAY['缬沙坦 80mg','氨氯地平 5mg','门冬胰岛素 30','重组人促红素','血常规','肝肾功','糖化血红蛋白','双肾彩超','II 级护理','床位费'])[(n % 10) + 1],
       (ARRAY['粒','片','支','瓶','次','日'])[(n % 6) + 1],
       1 + (n % 3),
       ROUND((20 + (n * 14.7))::numeric, 2),
       '医保',
       'B-1004-' || lpad(((n / 10) + 1)::text, 3, '0')
FROM generate_series(0, 299) AS n;

INSERT INTO prescription (id, admission_id, patient_id, rx_no, rx_type, prescribed_at, prescribed_by, prescribed_dept, reviewed_at, reviewed_by, review_result, dispensed_at, dispensed_by, status, total_amount) VALUES
  (110041,10040002,1004,'RX-1004-001','inpatient',(CURRENT_DATE - 14)::timestamptz+TIME '10:00','测医师D','肾内科',(CURRENT_DATE - 14)::timestamptz+TIME '10:30','测药师A','approved',(CURRENT_DATE - 14)::timestamptz+TIME '11:00','测发药员甲','dispensed',1024.00);
INSERT INTO prescription_item (id, prescription_id, drug_id, drug_name, spec, dose, dose_unit, route, frequency, duration_days, total_quantity, qty_unit, unit_price, amount, long_order_id) VALUES
  (1100411,110041,52,'缬沙坦胶囊','80mg',80,'mg','口服','qd',30,30,'粒',10.50,315.00,10402),
  (1100412,110041,51,'苯磺酸氨氯地平片','5mg',5,'mg','口服','qd',30,30,'片',6.50,195.00,10403);

-- ─────────────────────────────────────────────────────────────────
-- 测患005：再入院 · 抗菌药使用（CAP）· 重点演示 AI 审方场景
-- ─────────────────────────────────────────────────────────────────
INSERT INTO patient (id, patient_no, name, gender, birth_date, id_card, phone, marital_status, blood_type, allergy_history) VALUES
  (1005, 'P-MOCK-005', '测患005', '男', DATE '1969-12-03', '110000196912030004', '13800001005','已婚','A','无');

INSERT INTO admission (id, patient_id, inpatient_no, admit_date, discharge_date, ward, bed_no, dept_name, attending_doctor, attending_title, admit_route, admit_diagnosis, chief_complaint, present_illness, past_history, family_history, physical_exam, risk_assessment, status) VALUES
  (10050001,1005,'MOCK-HZ-2025-A001-1',(CURRENT_DATE - 14)::timestamptz+TIME '09:00',(CURRENT_DATE - 9)::timestamptz+TIME '15:00',
   '呼吸与危重症医学科','0901','呼吸与危重症医学科','测医师E','主治医师','门诊','社区获得性肺炎（CAP）',
   '咳嗽咳痰发热 5 天','发热 5 天，最高 38.6℃。','无特殊。','无。','两肺呼吸音粗，右下肺湿啰音。','低危','discharged'),
  (10050002,1005,'MOCK-HZ-2025-A001-2',(CURRENT_DATE - 2)::timestamptz+TIME '10:00',NULL,
   '呼吸与危重症医学科','0901','呼吸与危重症医学科','测医师E','主治医师','急诊','再次出现 CAP，怀疑停药后反弹',
   '出院后 7 天再次发热咳嗽','上次 CAP 治愈出院 7 天，今晨突发高热（39.2℃）伴脓痰。',
   '上次住院 CAP，使用阿莫西林克拉维酸钾治疗 7 天，治愈出院。','无特殊。','右下肺湿啰音较前明显，T 39.2℃。','中危','in_hospital');

INSERT INTO diagnosis VALUES
  (1005001,10050001,'J18.901','社区获得性肺炎','primary',CURRENT_DATE - 14),
  (1005002,10050001,'J18.901','社区获得性肺炎（治愈）','discharge',CURRENT_DATE - 9),
  (1005003,10050002,'J18.901','社区获得性肺炎（再次）','primary',CURRENT_DATE - 2);

INSERT INTO order_long (id, admission_id, patient_id, start_at, category, item_name, dose, unit, route, frequency, ordered_by, signed_at, status) VALUES
  (10501,10050002,1005,(CURRENT_DATE - 2)::timestamptz+TIME '10:30','护理','II 级护理',NULL,NULL,NULL,NULL,'测医师E',(CURRENT_DATE - 2)::timestamptz+TIME '10:30','active'),
  (10502,10050002,1005,(CURRENT_DATE - 2)::timestamptz+TIME '11:00','药品','盐酸莫西沙星注射液','0.4','g','静脉滴注','qd','测医师E',(CURRENT_DATE - 2)::timestamptz+TIME '11:00','active'),
  (10503,10050001,1005,(CURRENT_DATE - 14)::timestamptz+TIME '10:00','药品','阿莫西林克拉维酸钾分散片','0.625','g','口服','tid','测医师E',(CURRENT_DATE - 14)::timestamptz+TIME '10:00','stopped'),
  (10504,10050002,1005,(CURRENT_DATE - 2)::timestamptz+TIME '11:00','药品','盐酸氨溴索注射液','30','mg','静脉滴注','bid','测医师E',(CURRENT_DATE - 2)::timestamptz+TIME '11:00','active'),
  (10505,10050001,1005,(CURRENT_DATE - 14)::timestamptz+TIME '10:00','药品','盐酸氨溴索注射液','30','mg','静脉滴注','bid','测医师E',(CURRENT_DATE - 14)::timestamptz+TIME '10:00','stopped');

INSERT INTO order_temp (id, admission_id, patient_id, exec_at, category, item_name, ordered_by, signed_at, status)
SELECT 20500 + n, (CASE WHEN n < 8 THEN 10050001 ELSE 10050002 END), 1005,
       (CURRENT_DATE - (CASE WHEN n < 8 THEN 14 ELSE 2 END) + (n % 8))::timestamptz + TIME '08:00',
       (ARRAY['检验','检查'])[(n % 2) + 1],
       (ARRAY['血常规','痰培养','CRP','PCT','胸片','心电图','流感病毒抗原'])[(n % 7) + 1],
       '测医师E',(CURRENT_DATE - (CASE WHEN n < 8 THEN 14 ELSE 2 END) + (n % 8))::timestamptz + TIME '08:00','executed'
FROM generate_series(0, 24) AS n;

INSERT INTO lab_report VALUES
  (30501,10050001,1005,'L-1005-001','血常规','静脉血',(CURRENT_DATE - 14)::timestamptz+TIME '09:30',(CURRENT_DATE - 14)::timestamptz+TIME '09:50',(CURRENT_DATE - 14)::timestamptz+TIME '11:30','测医师E','测检验员丙','测检验员丁','感染指标明显升高',false),
  (30502,10050002,1005,'L-1005-002','感染','静脉血',(CURRENT_DATE - 2)::timestamptz+TIME '10:30',(CURRENT_DATE - 2)::timestamptz+TIME '10:45',(CURRENT_DATE - 2)::timestamptz+TIME '12:30','测医师E','测检验员丙','测检验员丁','再次提示细菌感染，需考虑非典型病原',true),
  (30503,10050002,1005,'L-1005-003','微生物','痰',(CURRENT_DATE - 2)::timestamptz+TIME '11:00',(CURRENT_DATE - 2)::timestamptz+TIME '11:15',(CURRENT_DATE - 1)::timestamptz+TIME '14:00','测医师E','测微生物员','测微生物员审核','痰培养：肺炎链球菌（中度），药敏：莫西沙星 S / 头孢曲松 S',false),
  (30504,10050002,1005,'L-1005-004','感染','血',(CURRENT_DATE - 2)::timestamptz+TIME '11:00',(CURRENT_DATE - 2)::timestamptz+TIME '11:15',(CURRENT_DATE - 1)::timestamptz+TIME '08:00','测医师E','测微生物员','测微生物员审核','血培养阴性',false),
  (30505,10050002,1005,'L-1005-005','血常规','静脉血',(CURRENT_DATE - 1)::timestamptz+TIME '07:00',(CURRENT_DATE - 1)::timestamptz+TIME '07:20',(CURRENT_DATE - 1)::timestamptz+TIME '09:00','测医师E','测检验员丙','测检验员丁','白细胞较前下降',false);
INSERT INTO lab_item (id, report_id, item_code, item_name, value_num, unit, ref_low, ref_high, abnormal_flag) VALUES
  (41001,30501,'WBC','白细胞计数',13.5,'10^9/L',4,10,'H'),
  (41002,30501,'NEUT%','中性粒细胞比',82,'%',50,70,'H'),
  (41003,30502,'CRP','C 反应蛋白',96,'mg/L',0,10,'HH'),
  (41004,30502,'PCT','降钙素原',1.2,'ng/mL',0,0.5,'H'),
  (41005,30505,'WBC','白细胞计数',8.6,'10^9/L',4,10,NULL),
  (41006,30505,'CRP','C 反应蛋白',32,'mg/L',0,10,'H');

INSERT INTO exam_report VALUES
  (50501,10050001,1005,'E-1005-001','DR','胸部','胸部 X 光（PA+LAT）',(CURRENT_DATE - 14)::timestamptz+TIME '10:00',(CURRENT_DATE - 14)::timestamptz+TIME '10:30',(CURRENT_DATE - 14)::timestamptz+TIME '12:00','测医师E','测技师戊','测影像医师乙','—','右下肺片状渗出影','右下肺炎',false),
  (50502,10050002,1005,'E-1005-002','CT','胸部','胸部 CT 平扫',(CURRENT_DATE - 2)::timestamptz+TIME '11:00',(CURRENT_DATE - 2)::timestamptz+TIME '11:30',(CURRENT_DATE - 2)::timestamptz+TIME '15:00','测医师E','测技师戊','测影像医师乙','测影像审核丙','右下肺新见斑片状渗出，较 2 周前胸片范围扩大','右下肺再发炎症',false);

INSERT INTO progress_note (id, admission_id, patient_id, note_type, recorded_at, recorded_by, content) VALUES
  (60501,10050001,1005,'首次病程',(CURRENT_DATE - 14)::timestamptz+TIME '11:00','测医师E','典型 CAP 表现，给予阿莫西林克拉维酸钾经验性治疗。'),
  (60502,10050001,1005,'阶段小结',(CURRENT_DATE - 9)::timestamptz+TIME '14:30','测医师E','治疗 5 天后症状缓解，体温正常 48h，准予出院，带药 3 天。'),
  (60503,10050002,1005,'首次病程',(CURRENT_DATE - 2)::timestamptz+TIME '11:00','测医师E','出院 7 天后再发 CAP，怀疑：1）治疗时长不足复发；2）继发耐药菌；3）非典型病原。改用莫西沙星（覆盖广谱+非典型）。'),
  (60504,10050002,1005,'上级查房',(CURRENT_DATE - 1)::timestamptz+TIME '08:30','测医师·主任F','建议明确病原后定向治疗，48h 内评估反应。临床药师介入审方。'),
  (60505,10050002,1005,'日常',(CURRENT_DATE - 1)::timestamptz+TIME '15:00','测医师E','痰培养肺炎链球菌（莫西沙星敏感），结合上次治疗反应，目前方案合理，继续治疗。'),
  (60506,10050002,1005,'日常',CURRENT_DATE::timestamptz+TIME '09:00','测医师E','体温下降至 37.8℃，CRP 96→32，临床好转中。');

INSERT INTO consultation VALUES
  (70501,10050002,1005,'C-1005-001',(CURRENT_DATE - 2)::timestamptz+TIME '14:00',(CURRENT_DATE - 2)::timestamptz+TIME '15:30','呼吸与危重症医学科','临床药学科','CAP 治疗 1 周后短期内再发，请会诊评估抗菌方案与依从性','建议：1）核查上次治疗剂量与疗程；2）选用莫西沙星覆盖耐药肺炎链球菌+非典型病原；3）建议改善依从性（一次顿服）；4）48h 评估反应。','测药师A','urgent');

INSERT INTO vital_sign (id, admission_id, patient_id, measured_at, temperature, pulse, respiratory, bp_systolic, bp_diastolic, spo2, pain_score, recorded_by)
SELECT 80700 + n, (CASE WHEN n < 5 THEN 10050001 ELSE 10050002 END), 1005,
       (CURRENT_DATE - (CASE WHEN n < 5 THEN 14 ELSE 2 END) + (n % 5))::timestamptz + TIME '08:00',
       36.5 + (CASE WHEN n < 4 THEN 1.5 ELSE 0.5 END) * (n % 3) * 0.5,
       80 + (n % 10), 18 + (n % 3), 124 + (n % 8), 78 + (n % 5), 97, 0, '测护师E'
FROM generate_series(0, 7) AS n;

INSERT INTO charge_item (id, admission_id, patient_id, charged_at, category, item_name, unit, quantity, unit_price, payer, bill_no)
SELECT 91000 + n, (CASE WHEN n < 25 THEN 10050001 ELSE 10050002 END), 1005,
       (CURRENT_DATE - (CASE WHEN n < 25 THEN 14 ELSE 2 END) + (n % 5))::timestamptz + TIME '23:00',
       (ARRAY['药品','检查','检验','治疗','床位'])[(n % 5) + 1],
       (ARRAY['莫西沙星 0.4g','阿莫西林克拉维酸 0.625g','氨溴索 30mg','胸部 CT','胸片','血常规','痰培养','PCT','床位费','静脉输液'])[(n % 10) + 1],
       (ARRAY['支','片','次','日'])[(n % 4) + 1],
       1 + (n % 3),
       ROUND((30 + (n * 13.4))::numeric, 2),
       '医保',
       'B-1005-' || lpad(((n / 10) + 1)::text, 3, '0')
FROM generate_series(0, 49) AS n;

INSERT INTO prescription (id, admission_id, patient_id, rx_no, rx_type, prescribed_at, prescribed_by, prescribed_dept, reviewed_at, reviewed_by, review_result, review_comment, dispensed_at, dispensed_by, status, total_amount) VALUES
  (110051,10050001,1005,'RX-1005-001','antibiotic',(CURRENT_DATE - 14)::timestamptz+TIME '10:00','测医师E','呼吸与危重症医学科',(CURRENT_DATE - 14)::timestamptz+TIME '10:30','测药师A','approved','典型 CAP，阿莫西林克拉维酸钾覆盖足够。',(CURRENT_DATE - 14)::timestamptz+TIME '11:00','测发药员甲','dispensed',136.50),
  (110052,10050002,1005,'RX-1005-002','antibiotic',(CURRENT_DATE - 2)::timestamptz+TIME '11:00','测医师E','呼吸与危重症医学科',(CURRENT_DATE - 2)::timestamptz+TIME '11:30','测药师A','approved','CAP 再发，改莫西沙星扩大覆盖。',(CURRENT_DATE - 2)::timestamptz+TIME '11:50','测发药员甲','dispensed',1736.00);
INSERT INTO prescription_item (id, prescription_id, drug_id, drug_name, spec, dose, dose_unit, route, frequency, duration_days, total_quantity, qty_unit, unit_price, amount, long_order_id) VALUES
  (1100511,110051,16,'阿莫西林克拉维酸钾分散片','0.625g',0.625,'g','口服','tid',7,21,'片',6.50,136.50,10503),
  (1100521,110052,15,'盐酸莫西沙星注射液','0.4g/250ml',0.4,'g','静脉滴注','qd',7,7,'瓶',248.00,1736.00,10502);

COMMIT;

-- 验收
SELECT '患者' AS what, count(*) FROM patient
UNION ALL SELECT '住院记录', count(*) FROM admission
UNION ALL SELECT '诊断', count(*) FROM diagnosis
UNION ALL SELECT '长期医嘱', count(*) FROM order_long
UNION ALL SELECT '临时医嘱', count(*) FROM order_temp
UNION ALL SELECT '处方', count(*) FROM prescription
UNION ALL SELECT '处方明细', count(*) FROM prescription_item
UNION ALL SELECT '检验报告', count(*) FROM lab_report
UNION ALL SELECT '检验项', count(*) FROM lab_item
UNION ALL SELECT '影像报告', count(*) FROM exam_report
UNION ALL SELECT '病程', count(*) FROM progress_note
UNION ALL SELECT '会诊', count(*) FROM consultation
UNION ALL SELECT '体征', count(*) FROM vital_sign
UNION ALL SELECT '收费', count(*) FROM charge_item;
