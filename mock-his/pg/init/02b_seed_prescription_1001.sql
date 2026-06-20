-- ──────────────────────────────────────────────────────────────────
-- 测患001 处方 seed
-- 思路：以"处方批次"为单位，把已有的 order_long/order_temp 中的药品聚合成 prescription
-- 7 张处方：
--   1) 入院首日基础用药
--   2) C1 化疗方案（预处理 + 紫杉醇 + 卡铂）
--   3) C1 期间止吐 / 护胃
--   4) 升白支持
--   5) 粒缺发热抗菌
--   6) C1 期间临时退热 / 镇静
--   7) C2 化疗准备
-- ──────────────────────────────────────────────────────────────────
SET search_path TO mock_his, public;

BEGIN;

DELETE FROM prescription_item WHERE prescription_id IN (SELECT id FROM prescription WHERE patient_id = 1001);
DELETE FROM prescription WHERE patient_id = 1001;

-- ── 处方 1：入院首日基础用药（降压延续）──────────────────────────────
INSERT INTO prescription (id, admission_id, patient_id, rx_no, rx_type, prescribed_at, prescribed_by, prescribed_dept,
                          reviewed_at, reviewed_by, review_result, dispensed_at, dispensed_by, status, total_amount)
VALUES (110011, 10010001, 1001, 'RX-1001-001', 'inpatient',
        (CURRENT_DATE - 29)::timestamptz + TIME '08:00', '测医师A', '肿瘤内科',
        (CURRENT_DATE - 29)::timestamptz + TIME '08:30', '测药师A', 'approved',
        (CURRENT_DATE - 29)::timestamptz + TIME '09:00', '测发药员甲', 'dispensed', 255.00);

INSERT INTO prescription_item (id, prescription_id, drug_id, drug_name, spec, dose, dose_unit, route, frequency,
                                duration_days, total_quantity, qty_unit, unit_price, amount, usage_remark, long_order_id) VALUES
  (1100111, 110011, 50, '硝苯地平控释片', '30mg', 30, 'mg', '口服', 'qd', 30, 30, '片', 8.50, 255.00, '晨起餐前服用', 10104);

-- ── 处方 2：C1 化疗方案（紫杉醇 + 卡铂 + 预处理三件套）──────────────────
INSERT INTO prescription (id, admission_id, patient_id, rx_no, rx_type, prescribed_at, prescribed_by, prescribed_dept,
                          reviewed_at, reviewed_by, review_result, dispensed_at, dispensed_by, status, total_amount, remark)
VALUES (110012, 10010001, 1001, 'RX-1001-002', 'chemo',
        (CURRENT_DATE - 28)::timestamptz + TIME '07:30', '测医师A', '肿瘤内科',
        (CURRENT_DATE - 28)::timestamptz + TIME '07:45', '测药师A', 'approved',
        (CURRENT_DATE - 28)::timestamptz + TIME '08:00', '测发药员甲', 'dispensed', 3672.40,
        'TC 方案 C1D1：紫杉醇 175mg/m² + 卡铂 AUC=5');

INSERT INTO prescription_item (id, prescription_id, drug_id, drug_name, spec, dose, dose_unit, route, frequency,
                                duration_days, total_quantity, qty_unit, unit_price, amount, usage_remark, long_order_id, temp_order_id) VALUES
  (1100121, 110012, 1,   '注射用紫杉醇',     '30mg', 280, 'mg',  '静脉滴注', '单次', 1, 280, 'mg', 22.67, 3194.40, '生理盐水 500ml 稀释，3h 输注，输前 30 分钟预处理',  10105, NULL),
  (1100122, 110012, 2,   '注射用卡铂',       '150mg',450,'mg',  '静脉滴注', '单次', 1, 450, 'mg',  1.06, 477.00,  '5% 葡萄糖 250ml 稀释，1h 输注', 10106, NULL),
  (1100123, 110012, 22,  '注射用地塞米松磷酸钠','5mg',20,'mg',   '静脉推注', '单次', 1, 20,  'mg',  0.64,  12.80, '紫杉醇预处理（化疗前 30min）', NULL, 20107),
  (1100124, 110012, 23,  '盐酸苯海拉明注射液','20mg/ml',20,'mg', '肌内注射', '单次', 1, 20,  'mg',  0.14,   2.80, '紫杉醇 H1 受体阻断', NULL, 20108),
  (1100125, 110012, 31,  '奥美拉唑肠溶胶囊', '20mg', 20, 'mg',  '口服',     '单次', 1,  1,  '粒',  2.30,   2.30, '紫杉醇 H2 替代方案（口服奥美 vs 静脉西咪替丁）', NULL, NULL);

-- ── 处方 3：C1 化疗止吐 + 护胃（长期 3 日 + 持续护胃）─────────────────────
INSERT INTO prescription (id, admission_id, patient_id, rx_no, rx_type, prescribed_at, prescribed_by, prescribed_dept,
                          reviewed_at, reviewed_by, review_result, dispensed_at, dispensed_by, status, total_amount)
VALUES (110013, 10010001, 1001, 'RX-1001-003', 'inpatient',
        (CURRENT_DATE - 28)::timestamptz + TIME '08:00', '测医师A', '肿瘤内科',
        (CURRENT_DATE - 28)::timestamptz + TIME '08:30', '测药师A', 'approved',
        (CURRENT_DATE - 28)::timestamptz + TIME '09:00', '测发药员甲', 'dispensed', 1098.00);

INSERT INTO prescription_item (id, prescription_id, drug_id, drug_name, spec, dose, dose_unit, route, frequency,
                                duration_days, total_quantity, qty_unit, unit_price, amount, usage_remark, long_order_id) VALUES
  (1100131, 110013, 20, '注射用昂丹司琼',  '8mg', 8, 'mg', '静脉推注', 'q8h', 3,  9, '支',  28.00,  252.00, '化疗第 1-3 天，每 8h 1 次', 10107),
  (1100132, 110013, 30, '注射用泮托拉唑钠','40mg',40,'mg', '静脉滴注', 'qd',  21,21, '瓶',  18.00,  378.00, '化疗期间预防应激性溃疡，连用 3 周', 10108);

-- ── 处方 4：升白支持（rhG-CSF）─────────────────────────────────────
INSERT INTO prescription (id, admission_id, patient_id, rx_no, rx_type, prescribed_at, prescribed_by, prescribed_dept,
                          reviewed_at, reviewed_by, review_result, review_comment,
                          dispensed_at, dispensed_by, status, total_amount, remark)
VALUES (110014, 10010001, 1001, 'RX-1001-004', 'inpatient',
        (CURRENT_DATE - 10)::timestamptz + TIME '09:00', '测医师A', '肿瘤内科',
        (CURRENT_DATE - 10)::timestamptz + TIME '09:30', '测药师A', 'approved',
        '审方意见：III 度中性粒减，使用 rhG-CSF 指征明确，剂量与体重符合。',
        (CURRENT_DATE - 10)::timestamptz + TIME '10:00', '测发药员甲', 'dispensed', 3640.00,
        '化疗后骨髓抑制治疗');

INSERT INTO prescription_item (id, prescription_id, drug_id, drug_name, spec, dose, dose_unit, route, frequency,
                                duration_days, total_quantity, qty_unit, unit_price, amount, usage_remark, long_order_id) VALUES
  (1100141, 110014, 40, '注射用重组人粒细胞集落刺激因子', '150μg', 150, 'μg', '皮下注射', 'qd', 7, 7, '支', 520.00, 3640.00,
   '至 NEUT > 5.0 × 10^9/L 后停', 10109);

-- ── 处方 5：粒缺发热抗菌（AI 建议 → 药师审核 → 医师采纳的关键样例）────
INSERT INTO prescription (id, admission_id, patient_id, rx_no, rx_type, prescribed_at, prescribed_by, prescribed_dept,
                          reviewed_at, reviewed_by, review_result, review_comment,
                          dispensed_at, dispensed_by, status, total_amount, remark,
                          source_recommendation_id, source_adoption_id)
VALUES (110015, 10010001, 1001, 'RX-1001-005', 'antibiotic',
        (CURRENT_DATE - 7)::timestamptz + TIME '14:00', '测医师A', '肿瘤内科',
        (CURRENT_DATE - 7)::timestamptz + TIME '14:20', '测药师A', 'approved',
        '审方意见：患者青霉素过敏（皮试+），同意避开 β-内酰胺类（仅头孢类，无交叉过敏风险监测）；选用头孢哌酮舒巴坦覆盖革兰阴性菌，符合粒缺发热经验性治疗指南；剂量 3g q12h 与肾功能匹配。',
        (CURRENT_DATE - 7)::timestamptz + TIME '14:30', '测发药员甲', 'dispensed', 5208.00,
        'AI 推荐 / 药师审核 / 医师采纳 — 证据链典型样例',
        NULL, NULL);  -- ← 真正的 evidence chain id 会在 business-app 建表后由 cron 任务回填

INSERT INTO prescription_item (id, prescription_id, drug_id, drug_name, spec, dose, dose_unit, route, frequency,
                                duration_days, total_quantity, qty_unit, unit_price, amount, usage_remark, long_order_id) VALUES
  (1100151, 110015, 11, '注射用头孢哌酮舒巴坦钠', '3g', 3, 'g', '静脉滴注', 'q12h', 14, 28, '支', 186.00, 5208.00,
   '生理盐水 100ml 稀释，1h 输注；监测 PT/INR', 10110);

-- ── 处方 6：临时退热 / 镇静 ─────────────────────────────────────
INSERT INTO prescription (id, admission_id, patient_id, rx_no, rx_type, prescribed_at, prescribed_by, prescribed_dept,
                          reviewed_at, reviewed_by, review_result, dispensed_at, dispensed_by, status, total_amount)
VALUES (110016, 10010001, 1001, 'RX-1001-006', 'inpatient',
        (CURRENT_DATE - 7)::timestamptz + TIME '13:30', '测医师A', '肿瘤内科',
        (CURRENT_DATE - 7)::timestamptz + TIME '13:35', '测药师A', 'approved',
        (CURRENT_DATE - 7)::timestamptz + TIME '13:50', '测发药员甲', 'dispensed', 13.20);

INSERT INTO prescription_item (id, prescription_id, drug_id, drug_name, spec, dose, dose_unit, route, frequency,
                                duration_days, total_quantity, qty_unit, unit_price, amount, usage_remark, temp_order_id) VALUES
  (1100161, 110016, 70, '对乙酰氨基酚片', '0.5g', 0.5, 'g', '口服', '单次', 1, 1, '片', 1.20,  1.20, '体温 38.7℃ 物理降温后给药', 20116),
  (1100162, 110016, 60, '右佐匹克隆片',   '3mg',  3,   'mg','口服', '单次', 1, 1, '片',12.00, 12.00, '入睡困难时服用', 20120);

-- ── 处方 7：C2 化疗准备（处方暂未发药，状态 = pending）─────────────────
INSERT INTO prescription (id, admission_id, patient_id, rx_no, rx_type, prescribed_at, prescribed_by, prescribed_dept,
                          status, total_amount, remark)
VALUES (110017, 10010001, 1001, 'RX-1001-007', 'chemo',
        (CURRENT_DATE - 1)::timestamptz + TIME '15:00', '测医师A', '肿瘤内科',
        'reviewing', 3672.40, 'TC 方案 C2D1，待药师审核');

INSERT INTO prescription_item (id, prescription_id, drug_id, drug_name, spec, dose, dose_unit, route, frequency,
                                duration_days, total_quantity, qty_unit, unit_price, amount, usage_remark) VALUES
  (1100171, 110017, 1, '注射用紫杉醇', '30mg', 280, 'mg', '静脉滴注', '单次', 1, 280, 'mg', 22.67, 3194.40, '同 C1D1 方案'),
  (1100172, 110017, 2, '注射用卡铂',   '150mg',450, 'mg', '静脉滴注', '单次', 1, 450, 'mg',  1.06,  477.00, '同 C1D1 方案'),
  (1100173, 110017, 22, '注射用地塞米松磷酸钠','5mg',20,'mg', '静脉推注', '单次', 1, 20, 'mg', 0.64, 12.80, '紫杉醇预处理（化疗前 30min）');

-- ── 给 1100151 这条「AI 推荐采纳」样例的医嘱也加上来源标记 ─────────
-- （证据链 ID 将在 business-app cron 任务里回填，这里先空着）
-- 注：source_recommendation_id / source_adoption_id 在 prescription / order_long 上同步留空，等业务侧表建好

COMMIT;
