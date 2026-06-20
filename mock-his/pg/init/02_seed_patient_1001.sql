-- ──────────────────────────────────────────────────────────────────
-- 测患001（30 天住院 · 肿瘤内科 · 肺恶性肿瘤化疗）
-- 所有日期相对 CURRENT_DATE 锚定，确保种子每次跑数据都"新鲜"
-- ──────────────────────────────────────────────────────────────────
SET search_path TO mock_his, public;

-- 用 DO 块包，方便重跑（事务）
BEGIN;

-- 清理：保证幂等
DELETE FROM charge_item   WHERE patient_id = 1001;
DELETE FROM vital_sign    WHERE patient_id = 1001;
DELETE FROM consultation  WHERE patient_id = 1001;
DELETE FROM progress_note WHERE patient_id = 1001;
DELETE FROM exam_report   WHERE patient_id = 1001;
DELETE FROM lab_item      WHERE report_id IN (SELECT id FROM lab_report WHERE patient_id = 1001);
DELETE FROM lab_report    WHERE patient_id = 1001;
DELETE FROM order_exec    WHERE long_order_id IN (SELECT id FROM order_long WHERE patient_id = 1001)
                             OR temp_order_id IN (SELECT id FROM order_temp WHERE patient_id = 1001);
DELETE FROM order_temp    WHERE patient_id = 1001;
DELETE FROM order_long    WHERE patient_id = 1001;
DELETE FROM diagnosis     WHERE admission_id IN (SELECT id FROM admission WHERE patient_id = 1001);
DELETE FROM admission     WHERE patient_id = 1001;
DELETE FROM patient       WHERE id = 1001;

-- ─── 患者 ──────────────────────────────────────────────────────────
INSERT INTO patient (id, patient_no, name, gender, birth_date, id_card, phone,
                     address, marital_status, blood_type, ethnicity, allergy_history)
VALUES (1001, 'P-MOCK-001', '测患001', '男', DATE '1958-03-15',
        '110000195803150004', '13800001001',
        '北京市朝阳区测试街道 1 号', '已婚', 'A', '汉',
        '青霉素过敏（皮试 +）');

-- ─── 入院记录 (30 天前入院) ─────────────────────────────────────────
INSERT INTO admission (id, patient_id, inpatient_no, admit_date, discharge_date,
                       ward, bed_no, dept_name, attending_doctor, attending_title,
                       admit_route, admit_diagnosis,
                       chief_complaint, present_illness, past_history, family_history,
                       physical_exam, risk_assessment, status)
VALUES (10010001, 1001, 'MOCK-HZ-2025-A001',
        (CURRENT_DATE - INTERVAL '30 days')::timestamptz + TIME '09:30',
        NULL,
        '肿瘤内科一病区', '1301', '肿瘤内科',
        '测医师A', '主治医师',
        '门诊', '肺恶性肿瘤（IIIB 期），拟行 TC 方案化疗',
        '咳嗽 3 月，加重伴胸痛 2 周',
        '患者 3 月前无明显诱因出现咳嗽，少量白色黏痰，未予重视。2 周前症状加重，伴右胸隐痛，活动后气促。门诊胸部 CT 示右肺上叶占位（合成数据，非真实病例）。完善 PET-CT 提示局部分期 cT3N2M0（IIIB 期）。今为行系统化疗收入院。患者自发病以来精神尚可，食欲下降，睡眠欠佳，二便正常，体重下降约 4kg。',
        '高血压 10 年，平素口服硝苯地平缓释片 30mg qd，血压控制在 130/85 左右。否认糖尿病、冠心病史。否认肝炎、结核等传染病史。否认手术、输血史。青霉素过敏（皮试 +），表现为皮疹。',
        '父母已故，死因不详。兄妹 3 人，1 兄 5 年前因"肝癌"病故。子女体健。',
        'T 36.7℃，P 82 次/分，R 18 次/分，BP 132/86 mmHg。神清，发育正常，营养一般。皮肤巩膜无黄染，全身浅表淋巴结未及肿大。胸廓对称无畸形，右肺呼吸音稍低，可闻及少量湿啰音，左肺呼吸音清。心律齐，各瓣膜区未及病理性杂音。腹平软，无压痛、反跳痛，肝脾肋下未及。双下肢无水肿。',
        '中危',
        'in_hospital');

-- ─── 诊断 ──────────────────────────────────────────────────────────
INSERT INTO diagnosis (id, admission_id, diag_code, diag_name, diag_type, diag_date) VALUES
  (1001001, 10010001, 'C34.900', '右肺上叶恶性肿瘤（IIIB 期）',       'primary',   CURRENT_DATE - 30),
  (1001002, 10010001, 'C34.900', 'cT3N2M0（合成数据）',                'admit',     CURRENT_DATE - 30),
  (1001003, 10010001, 'I10.x00', '原发性高血压（2 级，中危）',          'secondary', CURRENT_DATE - 30),
  (1001004, 10010001, 'Z88.000', '青霉素过敏史',                       'secondary', CURRENT_DATE - 30),
  (1001005, 10010001, 'D70.000', '化疗后骨髓抑制（中度，第 3 周期）',   'complication', CURRENT_DATE - 10);

-- ─── 长期医嘱（化疗 + 支持 + 护理 + 饮食）─────────────────────────
INSERT INTO order_long (id, admission_id, patient_id, start_at, stop_at,
                        category, item_name, spec, dose, unit, route, frequency,
                        ordered_by, signed_at, status, remark) VALUES
  (10101, 10010001, 1001, (CURRENT_DATE - 30)::timestamptz + TIME '10:00', NULL,
   '护理','I 级护理',NULL,NULL,NULL,NULL,NULL,'测医师A',(CURRENT_DATE - 30)::timestamptz + TIME '10:00','active',NULL),
  (10102, 10010001, 1001, (CURRENT_DATE - 30)::timestamptz + TIME '10:00', NULL,
   '饮食','普食 + 低盐低脂',NULL,NULL,NULL,NULL,NULL,'测医师A',(CURRENT_DATE - 30)::timestamptz + TIME '10:00','active',NULL),
  (10103, 10010001, 1001, (CURRENT_DATE - 30)::timestamptz + TIME '10:00', NULL,
   '护理','测量生命体征 q6h',NULL,NULL,NULL,NULL,'q6h','测医师A',(CURRENT_DATE - 30)::timestamptz + TIME '10:00','active',NULL),
  (10104, 10010001, 1001, (CURRENT_DATE - 29)::timestamptz + TIME '08:00', NULL,
   '药品','硝苯地平控释片','30mg','30','mg','口服','qd',
   '测医师A',(CURRENT_DATE - 29)::timestamptz + TIME '08:00','active','原有降压方案延续'),
  (10105, 10010001, 1001, (CURRENT_DATE - 28)::timestamptz + TIME '09:00', (CURRENT_DATE - 28)::timestamptz + TIME '15:00',
   '药品','注射用紫杉醇','30mg','175','mg/m²','静脉滴注','q3w',
   '测医师A',(CURRENT_DATE - 28)::timestamptz + TIME '08:30','stopped','TC 方案 C1D1，已完成输注'),
  (10106, 10010001, 1001, (CURRENT_DATE - 28)::timestamptz + TIME '09:00', (CURRENT_DATE - 28)::timestamptz + TIME '15:00',
   '药品','注射用卡铂','150mg','AUC=5','mg','静脉滴注','q3w',
   '测医师A',(CURRENT_DATE - 28)::timestamptz + TIME '08:30','stopped','TC 方案 C1D1'),
  (10107, 10010001, 1001, (CURRENT_DATE - 28)::timestamptz + TIME '08:00', (CURRENT_DATE - 25)::timestamptz + TIME '22:00',
   '药品','注射用昂丹司琼','8mg','8','mg','静脉推注','q8h',
   '测医师A',(CURRENT_DATE - 28)::timestamptz + TIME '08:00','stopped','化疗止吐'),
  (10108, 10010001, 1001, (CURRENT_DATE - 28)::timestamptz + TIME '08:00', NULL,
   '药品','注射用泮托拉唑钠','40mg','40','mg','静脉滴注','qd',
   '测医师A',(CURRENT_DATE - 28)::timestamptz + TIME '08:00','active','化疗期间护胃'),
  (10109, 10010001, 1001, (CURRENT_DATE - 10)::timestamptz + TIME '09:00', NULL,
   '药品','注射用重组人粒细胞集落刺激因子','150μg','150','μg','皮下注射','qd',
   '测医师A',(CURRENT_DATE - 10)::timestamptz + TIME '09:00','active','化疗后中性粒细胞减少'),
  (10110, 10010001, 1001, (CURRENT_DATE - 7)::timestamptz + TIME '14:00', NULL,
   '药品','注射用头孢哌酮舒巴坦钠','3g','3','g','静脉滴注','q12h',
   '测医师A',(CURRENT_DATE - 7)::timestamptz + TIME '14:00','active','合并下呼吸道感染（粒缺发热经验性治疗，避青霉素）');

-- ─── 临时医嘱 ──────────────────────────────────────────────────────
INSERT INTO order_temp (id, admission_id, patient_id, exec_at,
                        category, item_name, spec, dose, unit, route,
                        ordered_by, signed_at, status, remark) VALUES
  -- 入院当天检查
  (20101, 10010001, 1001, (CURRENT_DATE - 30)::timestamptz + TIME '10:30', '检验','血常规',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 30)::timestamptz + TIME '10:30','executed','入院常规'),
  (20102, 10010001, 1001, (CURRENT_DATE - 30)::timestamptz + TIME '10:30', '检验','肝肾功 + 电解质 + 心肌酶',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 30)::timestamptz + TIME '10:30','executed','化疗前评估'),
  (20103, 10010001, 1001, (CURRENT_DATE - 30)::timestamptz + TIME '10:30', '检验','凝血四项',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 30)::timestamptz + TIME '10:30','executed',NULL),
  (20104, 10010001, 1001, (CURRENT_DATE - 30)::timestamptz + TIME '10:30', '检验','尿常规',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 30)::timestamptz + TIME '10:30','executed',NULL),
  (20105, 10010001, 1001, (CURRENT_DATE - 29)::timestamptz + TIME '11:00', '检查','胸部 CT 平扫 + 增强',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 29)::timestamptz + TIME '10:00','executed','化疗基线评估'),
  (20106, 10010001, 1001, (CURRENT_DATE - 29)::timestamptz + TIME '14:00', '检查','心电图（12 导联）',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 29)::timestamptz + TIME '13:30','executed','化疗前心功能评估'),
  (20107, 10010001, 1001, (CURRENT_DATE - 28)::timestamptz + TIME '08:00', '药品','地塞米松','5mg','20','mg','静脉推注',
   '测医师A',(CURRENT_DATE - 28)::timestamptz + TIME '07:30','executed','紫杉醇预处理'),
  (20108, 10010001, 1001, (CURRENT_DATE - 28)::timestamptz + TIME '08:00', '药品','苯海拉明','20mg','20','mg','肌内注射',
   '测医师A',(CURRENT_DATE - 28)::timestamptz + TIME '07:30','executed','紫杉醇预处理（H1）'),
  (20109, 10010001, 1001, (CURRENT_DATE - 28)::timestamptz + TIME '08:00', '药品','西咪替丁','300mg','300','mg','静脉推注',
   '测医师A',(CURRENT_DATE - 28)::timestamptz + TIME '07:30','executed','紫杉醇预处理（H2）'),
  -- 化疗后复查
  (20110, 10010001, 1001, (CURRENT_DATE - 21)::timestamptz + TIME '07:00', '检验','血常规',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 21)::timestamptz + TIME '07:00','executed','化疗后第 7 天复查'),
  (20111, 10010001, 1001, (CURRENT_DATE - 14)::timestamptz + TIME '07:00', '检验','血常规',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 14)::timestamptz + TIME '07:00','executed','化疗后第 14 天复查'),
  (20112, 10010001, 1001, (CURRENT_DATE - 10)::timestamptz + TIME '07:00', '检验','血常规 + CRP + PCT',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 10)::timestamptz + TIME '07:00','executed','粒缺发热评估'),
  (20113, 10010001, 1001, (CURRENT_DATE - 9)::timestamptz + TIME '08:00', '检验','痰培养 + 药敏',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 9)::timestamptz + TIME '07:30','executed','粒缺发热病原学'),
  (20114, 10010001, 1001, (CURRENT_DATE - 9)::timestamptz + TIME '08:00', '检验','血培养（2 套）',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 9)::timestamptz + TIME '07:30','executed','发热寒战时留取'),
  (20115, 10010001, 1001, (CURRENT_DATE - 8)::timestamptz + TIME '10:00', '检查','胸部 CT 平扫',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 8)::timestamptz + TIME '09:30','executed','排查肺部感染'),
  (20116, 10010001, 1001, (CURRENT_DATE - 7)::timestamptz + TIME '14:00', '药品','对乙酰氨基酚','0.5g','0.5','g','口服',
   '测医师A',(CURRENT_DATE - 7)::timestamptz + TIME '13:30','executed','体温 38.7℃ 物理降温后给药'),
  (20117, 10010001, 1001, (CURRENT_DATE - 5)::timestamptz + TIME '07:00', '检验','血常规',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 5)::timestamptz + TIME '07:00','executed','感染控制评估'),
  (20118, 10010001, 1001, (CURRENT_DATE - 3)::timestamptz + TIME '07:00', '检验','血常规 + 肝肾功',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 3)::timestamptz + TIME '07:00','executed','C2 化疗前评估'),
  (20119, 10010001, 1001, (CURRENT_DATE - 2)::timestamptz + TIME '15:00', '检查','心电图',NULL,NULL,NULL,NULL,
   '测医师A',(CURRENT_DATE - 2)::timestamptz + TIME '14:30','executed','C2 前心功能复查'),
  (20120, 10010001, 1001, (CURRENT_DATE - 1)::timestamptz + TIME '08:00', '药品','右佐匹克隆','3mg','3','mg','口服',
   '测医师A',(CURRENT_DATE - 1)::timestamptz + TIME '21:30','executed','失眠对症');

-- ─── 检验报告（6 份）─────────────────────────────────────────────
-- 1) 入院血常规（轻度贫血）
INSERT INTO lab_report (id, admission_id, patient_id, report_no, category, specimen,
                        ordered_at, collected_at, reported_at, ordered_by, reported_by, reviewed_by, conclusion, is_critical) VALUES
  (30101, 10010001, 1001, 'L-1001-001', '血常规', '静脉血',
   (CURRENT_DATE - 30)::timestamptz + TIME '10:30',
   (CURRENT_DATE - 30)::timestamptz + TIME '11:00',
   (CURRENT_DATE - 30)::timestamptz + TIME '13:00',
   '测医师A','测检验员甲','测检验员乙','轻度贫血，余指标基本正常', false);
INSERT INTO lab_item (id, report_id, item_code, item_name, value_num, unit, ref_low, ref_high, abnormal_flag) VALUES
  (40101, 30101, 'WBC',    '白细胞计数',  6.8,   '10^9/L',  4.0,   10.0,  NULL),
  (40102, 30101, 'NEUT%',  '中性粒细胞百分比', 65.2, '%',    50.0,  70.0,  NULL),
  (40103, 30101, 'LYM%',   '淋巴细胞百分比',  25.4, '%',    20.0,  40.0,  NULL),
  (40104, 30101, 'RBC',    '红细胞计数',  3.92,  '10^12/L', 4.30,  5.80,  'L'),
  (40105, 30101, 'HGB',    '血红蛋白',    108,   'g/L',     130,   175,   'L'),
  (40106, 30101, 'HCT',    '红细胞压积',  33.2,  '%',       40.0,  50.0,  'L'),
  (40107, 30101, 'PLT',    '血小板',      215,   '10^9/L',  100,   300,   NULL),
  (40108, 30101, 'MCV',    '平均红细胞体积', 84.6, 'fL',    82.0,  100.0, NULL);

-- 2) 入院生化
INSERT INTO lab_report (id, admission_id, patient_id, report_no, category, specimen,
                        ordered_at, collected_at, reported_at, ordered_by, reported_by, reviewed_by, conclusion, is_critical) VALUES
  (30102, 10010001, 1001, 'L-1001-002', '生化', '静脉血',
   (CURRENT_DATE - 30)::timestamptz + TIME '10:30',
   (CURRENT_DATE - 30)::timestamptz + TIME '11:00',
   (CURRENT_DATE - 30)::timestamptz + TIME '14:30',
   '测医师A','测检验员甲','测检验员乙','肝肾功能基本正常', false);
INSERT INTO lab_item (id, report_id, item_code, item_name, value_num, unit, ref_low, ref_high, abnormal_flag) VALUES
  (40201, 30102, 'ALT',    '丙氨酸氨基转移酶', 32,   'U/L',     7,    40,    NULL),
  (40202, 30102, 'AST',    '门冬氨酸氨基转移酶', 28, 'U/L',     13,   35,    NULL),
  (40203, 30102, 'TBIL',   '总胆红素',         16.5,'μmol/L',  3.4,  20.5,  NULL),
  (40204, 30102, 'ALB',    '白蛋白',           36.2,'g/L',     40.0, 55.0,  'L'),
  (40205, 30102, 'BUN',    '尿素氮',           5.2, 'mmol/L',  3.2,  7.1,   NULL),
  (40206, 30102, 'CR',     '肌酐',             78,  'μmol/L',  44,   115,   NULL),
  (40207, 30102, 'eGFR',   '估算 GFR',         92,  'mL/min/1.73m²', 90, 200, NULL),
  (40208, 30102, 'K',      '钾',               3.85,'mmol/L',  3.5,  5.5,   NULL),
  (40209, 30102, 'Na',     '钠',               142, 'mmol/L',  135,  147,   NULL),
  (40210, 30102, 'Cl',     '氯',               104, 'mmol/L',  98,   107,   NULL),
  (40211, 30102, 'GLU',    '空腹血糖',         5.42,'mmol/L',  3.9,  6.1,   NULL),
  (40212, 30102, 'LDH',    '乳酸脱氢酶',       312, 'U/L',     109,  245,   'H'),
  (40213, 30102, 'CKMB',   '肌酸激酶同工酶',   18,  'U/L',     0,    25,    NULL);

-- 3) 化疗后骨髓抑制 (C+10d)
INSERT INTO lab_report (id, admission_id, patient_id, report_no, category, specimen,
                        ordered_at, collected_at, reported_at, ordered_by, reported_by, reviewed_by, conclusion, is_critical) VALUES
  (30103, 10010001, 1001, 'L-1001-003', '血常规', '静脉血',
   (CURRENT_DATE - 21)::timestamptz + TIME '07:00',
   (CURRENT_DATE - 21)::timestamptz + TIME '07:20',
   (CURRENT_DATE - 21)::timestamptz + TIME '09:00',
   '测医师A','测检验员甲','测检验员乙','化疗后 III 度中性粒细胞减少，提示骨髓抑制', true);
INSERT INTO lab_item (id, report_id, item_code, item_name, value_num, unit, ref_low, ref_high, abnormal_flag) VALUES
  (40301, 30103, 'WBC',    '白细胞计数',  1.8,   '10^9/L',  4.0,   10.0,  'L'),
  (40302, 30103, 'NEUT#',  '中性粒细胞绝对值', 0.6, '10^9/L',  2.0, 7.0, 'LL'),
  (40303, 30103, 'HGB',    '血红蛋白',    96,    'g/L',     130,   175,   'L'),
  (40304, 30103, 'PLT',    '血小板',      78,    '10^9/L',  100,   300,   'L');

-- 4) 粒缺发热 (C+20d, 危急值)
INSERT INTO lab_report (id, admission_id, patient_id, report_no, category, specimen,
                        ordered_at, collected_at, reported_at, ordered_by, reported_by, reviewed_by, conclusion, is_critical) VALUES
  (30104, 10010001, 1001, 'L-1001-004', '血常规+感染', '静脉血',
   (CURRENT_DATE - 10)::timestamptz + TIME '07:00',
   (CURRENT_DATE - 10)::timestamptz + TIME '07:30',
   (CURRENT_DATE - 10)::timestamptz + TIME '09:30',
   '测医师A','测检验员甲','测检验员乙','IV 度中性粒细胞减少 + CRP 显著升高，提示粒缺发热', true);
INSERT INTO lab_item (id, report_id, item_code, item_name, value_num, unit, ref_low, ref_high, abnormal_flag) VALUES
  (40401, 30104, 'WBC',    '白细胞计数',   0.9,  '10^9/L',  4.0,  10.0,  'LL'),
  (40402, 30104, 'NEUT#',  '中性粒细胞绝对值', 0.32, '10^9/L', 2.0, 7.0, 'LL'),
  (40403, 30104, 'HGB',    '血红蛋白',     85,   'g/L',     130,  175,   'L'),
  (40404, 30104, 'PLT',    '血小板',       54,   '10^9/L',  100,  300,   'L'),
  (40405, 30104, 'CRP',    'C 反应蛋白',   142,  'mg/L',    0,    10,    'HH'),
  (40406, 30104, 'PCT',    '降钙素原',     1.85, 'ng/mL',   0,    0.5,   'HH');

-- 5) 痰培养
INSERT INTO lab_report (id, admission_id, patient_id, report_no, category, specimen,
                        ordered_at, collected_at, reported_at, ordered_by, reported_by, reviewed_by, conclusion, is_critical) VALUES
  (30105, 10010001, 1001, 'L-1001-005', '微生物', '痰',
   (CURRENT_DATE - 9)::timestamptz + TIME '08:00',
   (CURRENT_DATE - 9)::timestamptz + TIME '08:15',
   (CURRENT_DATE - 5)::timestamptz + TIME '14:00',
   '测医师A','测微生物员','测微生物员审核',
   '痰培养：肺炎克雷伯菌（中度生长），药敏：头孢哌酮舒巴坦 S / 哌拉西林他唑巴坦 S / 头孢曲松 R / 美罗培南 S', false);
INSERT INTO lab_item (id, report_id, item_code, item_name, value_text, ref_text, abnormal_flag) VALUES
  (40501, 30105, 'CULT',   '细菌培养',     '肺炎克雷伯菌（中度）', '无致病菌', 'H'),
  (40502, 30105, 'AST-CSL', '头孢哌酮舒巴坦', 'S',                   '-',        NULL),
  (40503, 30105, 'AST-CRO', '头孢曲松',     'R',                    '-',        'H'),
  (40504, 30105, 'AST-MEM', '美罗培南',     'S',                    '-',        NULL),
  (40505, 30105, 'AST-PTZ', '哌拉西林他唑巴坦', 'S',                  '-',        NULL);

-- 6) 抗感染后复查（恢复）
INSERT INTO lab_report (id, admission_id, patient_id, report_no, category, specimen,
                        ordered_at, collected_at, reported_at, ordered_by, reported_by, reviewed_by, conclusion, is_critical) VALUES
  (30106, 10010001, 1001, 'L-1001-006', '血常规', '静脉血',
   (CURRENT_DATE - 3)::timestamptz + TIME '07:00',
   (CURRENT_DATE - 3)::timestamptz + TIME '07:20',
   (CURRENT_DATE - 3)::timestamptz + TIME '09:00',
   '测医师A','测检验员甲','测检验员乙','骨髓抑制基本恢复，可考虑 C2 化疗', false);
INSERT INTO lab_item (id, report_id, item_code, item_name, value_num, unit, ref_low, ref_high, abnormal_flag) VALUES
  (40601, 30106, 'WBC',    '白细胞计数',  4.6,  '10^9/L',  4.0,   10.0, NULL),
  (40602, 30106, 'NEUT#',  '中性粒细胞绝对值', 2.8, '10^9/L', 2.0, 7.0, NULL),
  (40603, 30106, 'HGB',    '血红蛋白',   104,  'g/L',      130,   175,  'L'),
  (40604, 30106, 'PLT',    '血小板',     162,  '10^9/L',   100,   300,  NULL),
  (40605, 30106, 'CRP',    'C 反应蛋白', 14,   'mg/L',     0,     10,   'H');

-- ─── 检查（影像 / 心电）─────────────────────────────────────────
INSERT INTO exam_report (id, admission_id, patient_id, report_no, modality, body_part, exam_name,
                          ordered_at, examined_at, reported_at, ordered_by, examined_by, reported_by, reviewed_by,
                          findings, impression, is_critical) VALUES
  (50101, 10010001, 1001, 'E-1001-001', 'CT', '胸部', '胸部 CT 平扫+增强',
   (CURRENT_DATE - 29)::timestamptz + TIME '10:00',
   (CURRENT_DATE - 29)::timestamptz + TIME '11:00',
   (CURRENT_DATE - 28)::timestamptz + TIME '16:00',
   '测医师A','测技师甲','测影像医师乙','测影像审核丙',
   '右肺上叶后段可见软组织密度肿块，大小约 4.8×3.6cm，边缘见分叶，远端见阻塞性肺炎。纵隔 4R、7 组淋巴结增大，最大短径约 1.8cm。增强扫描肿块呈不均匀强化。心包未见积液，胸腔少量积液。（合成报告，非真实病例）',
   '右肺上叶占位（肿块），考虑恶性可能性大，伴纵隔淋巴结转移；右侧胸腔少量积液。', false),
  (50102, 10010001, 1001, 'E-1001-002', 'ECG', '心脏', '12 导联心电图',
   (CURRENT_DATE - 29)::timestamptz + TIME '13:30',
   (CURRENT_DATE - 29)::timestamptz + TIME '14:00',
   (CURRENT_DATE - 29)::timestamptz + TIME '15:00',
   '测医师A','测技师乙','测心电医师','—',
   '窦性心律，HR 78 bpm，电轴不偏。各导联 ST 段未见显著偏移，T 波正常。',
   '正常心电图。', false),
  (50103, 10010001, 1001, 'E-1001-003', 'CT', '胸部', '胸部 CT 平扫',
   (CURRENT_DATE - 8)::timestamptz + TIME '09:30',
   (CURRENT_DATE - 8)::timestamptz + TIME '10:30',
   (CURRENT_DATE - 8)::timestamptz + TIME '14:00',
   '测医师A','测技师甲','测影像医师乙','测影像审核丙',
   '右肺上叶原发肿块较前略缩小（4.5×3.4cm）。新见右下肺叶斑片状渗出影，邻近胸膜局部增厚。纵隔淋巴结同前。胸腔积液较前增多。（合成报告）',
   '原发灶治疗后变化；右下肺新见感染性病变。', false);

-- ─── 病程记录（12 条）──────────────────────────────────────────
INSERT INTO progress_note (id, admission_id, patient_id, note_type, recorded_at, recorded_by, content) VALUES
  (60101, 10010001, 1001, '首次病程', (CURRENT_DATE - 30)::timestamptz + TIME '11:30', '测医师A',
   '患者，男，67 岁，因"咳嗽 3 月，加重伴胸痛 2 周"入院。胸部 CT 示右肺上叶占位，PET-CT 提示 IIIB 期非小细胞肺癌（合成）。结合患者一般情况，拟行 TC 方案化疗。诊疗计划：（1）完善血常规、生化、凝血等基线评估；（2）C1D1 用药；（3）密切监测血象。'),
  (60102, 10010001, 1001, '日常',     (CURRENT_DATE - 28)::timestamptz + TIME '09:30', '测医师A',
   'TC 方案 C1D1 化疗输注顺利。预处理后无急性输注反应。生命体征平稳。继续观察。'),
  (60103, 10010001, 1001, '上级查房', (CURRENT_DATE - 27)::timestamptz + TIME '10:00', '测医师·主任B',
   '主任查房：患者一线 TC 方案启动顺利，无急性毒性。需重点关注血象变化，建议 C+7d 起每 3 日复查血常规。注意预防感染。'),
  (60104, 10010001, 1001, '日常',     (CURRENT_DATE - 24)::timestamptz + TIME '09:00', '测医师A',
   '患者一般情况尚可，无明显恶心呕吐，纳食可。生命体征平稳。'),
  (60105, 10010001, 1001, '日常',     (CURRENT_DATE - 21)::timestamptz + TIME '10:00', '测医师A',
   'C+7d 血常规：WBC 1.8，NEUT 0.6，HGB 96，PLT 78，提示 III 度中性粒细胞减少。已加用 rhG-CSF 150μg sc qd。嘱保护性隔离。'),
  (60106, 10010001, 1001, '日常',     (CURRENT_DATE - 17)::timestamptz + TIME '09:30', '测医师A',
   '骨髓抑制改善中，无发热，无感染征象。继续 rhG-CSF。'),
  (60107, 10010001, 1001, '抢救',     (CURRENT_DATE - 10)::timestamptz + TIME '15:00', '测医师A',
   '患者诉发热 1 天，最高 39.2℃，伴寒战。查血 WBC 0.9，NEUT 0.32（IV 度粒缺），CRP 142，PCT 1.85，考虑粒缺发热。立即留取血培养、痰培养，已避开青霉素类（既往过敏），经验性给予注射用头孢哌酮舒巴坦 3g q12h ivgtt。请上级查房及临床药师会诊。'),
  (60108, 10010001, 1001, '上级查房', (CURRENT_DATE - 9)::timestamptz + TIME '08:30', '测医师·主任B',
   '主任查房：粒缺发热处理及时，抗菌选择合理。建议继续目前方案，48-72h 评估反应；如热不退，需升级抗菌覆盖或加用抗真菌经验治疗。'),
  (60109, 10010001, 1001, '日常',     (CURRENT_DATE - 7)::timestamptz + TIME '14:30', '测医师A',
   '体温最高降至 37.8℃，痰培养结果：肺炎克雷伯菌（中度），头孢哌酮舒巴坦敏感，目前方案合适，继续治疗。'),
  (60110, 10010001, 1001, '阶段小结', (CURRENT_DATE - 5)::timestamptz + TIME '10:00', '测医师A',
   '化疗后骨髓抑制 + 粒缺发热（CAP）经治疗后基本恢复：体温正常 48h，WBC 4.6，NEUT 2.8，CRP 14。计划继续头孢哌酮舒巴坦 + 1 周，并启动 C2 评估。'),
  (60111, 10010001, 1001, '日常',     (CURRENT_DATE - 3)::timestamptz + TIME '09:00', '测医师A',
   'C2 前评估：血象恢复，肝肾功正常，无残余感染征象。择期启动 C2D1。'),
  (60112, 10010001, 1001, '日常',     (CURRENT_DATE - 1)::timestamptz + TIME '09:30', '测医师A',
   '患者诉睡眠差，加用右佐匹克隆 3mg qn po。明日 C2D1。');

-- ─── 会诊（2 次）──────────────────────────────────────────────
INSERT INTO consultation (id, admission_id, patient_id, consult_no, requested_at, responded_at,
                          requesting_dept, responding_dept, reason, opinion, consultant, urgency) VALUES
  (70101, 10010001, 1001, 'C-1001-001',
   (CURRENT_DATE - 10)::timestamptz + TIME '15:30',
   (CURRENT_DATE - 10)::timestamptz + TIME '17:00',
   '肿瘤内科', '临床药学科',
   '化疗后粒缺发热，既往青霉素过敏（皮试+），请会诊指导经验性抗菌方案。',
   '建议避开青霉素及其衍生物。考虑革兰阴性菌为主，可选用头孢哌酮舒巴坦 3g q12h ivgtt 经验性治疗，48-72h 评估反应。注意 PT/INR 监测（可能影响 VK 依赖凝血因子）。',
   '测药师A（主管药师）', 'urgent'),
  (70102, 10010001, 1001, 'C-1001-002',
   (CURRENT_DATE - 8)::timestamptz + TIME '10:00',
   (CURRENT_DATE - 8)::timestamptz + TIME '11:30',
   '肿瘤内科', '呼吸与危重症医学科',
   '化疗后并发肺部感染，CT 见右下肺新发渗出，请会诊指导后续治疗。',
   '同意目前抗菌方案，建议加强排痰、雾化（沐舒坦+乙酰半胱氨酸），密切监测氧合及影像变化。',
   '测呼吸医师A', 'normal');

-- ─── 体征（30 条，每天测一次简化）─────────────────────────────
INSERT INTO vital_sign (id, admission_id, patient_id, measured_at,
                        temperature, pulse, respiratory, bp_systolic, bp_diastolic, spo2, pain_score, recorded_by)
SELECT 80100 + n, 10010001, 1001,
       (CURRENT_DATE - (30 - n))::timestamptz + TIME '08:00',
       CASE WHEN n BETWEEN 19 AND 24 THEN 38.0 + (n % 3) * 0.4   -- 粒缺发热期
            ELSE 36.5 + (n % 4) * 0.1 END,
       72 + (n % 8),
       18 + (n % 3),
       128 + (n % 7),
       82 + (n % 5),
       97 - (CASE WHEN n BETWEEN 21 AND 23 THEN 3 ELSE 0 END),
       (n % 3),
       '测护师A'
FROM generate_series(0, 29) AS n;

-- ─── 收费明细（80 条简化）────────────────────────────────────
INSERT INTO charge_item (id, admission_id, patient_id, charged_at,
                         category, item_name, unit, quantity, unit_price, payer, bill_no)
SELECT 90100 + n, 10010001, 1001,
       (CURRENT_DATE - (30 - (n % 30)))::timestamptz + TIME '23:00',
       (ARRAY['药品','检查','检验','治疗','床位','护理'])[(n % 6) + 1],
       (ARRAY[
          '注射用紫杉醇 30mg','注射用卡铂 150mg','注射用昂丹司琼 8mg',
          '注射用泮托拉唑 40mg','注射用头孢哌酮舒巴坦 3g','rhG-CSF 150μg',
          '胸部 CT 平扫+增强','心电图','血常规','肝肾功',
          '凝血四项','尿常规','一级护理（日）','床位费（日）',
          '雾化吸入治疗','静脉输液',
          '硝苯地平控释片 30mg','右佐匹克隆 3mg','地塞米松 5mg','苯海拉明 20mg'
        ])[(n % 20) + 1],
       (ARRAY['支','盒','次','日','瓶','袋'])[(n % 6) + 1],
       1 + (n % 4),
       ROUND((50 + (n * 13.7) + (n % 7) * 12)::numeric, 2),
       CASE WHEN (n % 5) = 0 THEN '自费' ELSE '医保' END,
       'B-1001-' || lpad(((n / 10) + 1)::text, 3, '0')
FROM generate_series(0, 79) AS n;

COMMIT;
