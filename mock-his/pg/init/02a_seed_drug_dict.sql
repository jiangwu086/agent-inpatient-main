-- ──────────────────────────────────────────────────────────────────
-- 药品字典 seed（30 余条常用药，覆盖肿瘤/抗菌/降压/护胃/止吐/止痛等）
-- ──────────────────────────────────────────────────────────────────
SET search_path TO mock_his, public;

BEGIN;
DELETE FROM drug_dict WHERE id BETWEEN 1 AND 999;

INSERT INTO drug_dict (id, drug_code, drug_name, trade_name, spec, dosage_form, manufacturer,
                       atc_code, ddd_value, unit_price, restriction_level,
                       is_antibiotic, is_chemo, is_narcotic, is_high_alert, pinyin, status) VALUES
  -- 抗肿瘤药
  (1,   'D-CHEMO-001', '注射用紫杉醇',           '泰素', '30mg', '注射剂', '测制药A', 'L01CD01', 0.3,  680.00, '特殊', false, true, false, true,  'ZSY', 'active'),
  (2,   'D-CHEMO-002', '注射用卡铂',             '波贝', '150mg','注射剂', '测制药B', 'L01XA02', 0.5,  420.00, '特殊', false, true, false, true,  'KB',  'active'),
  (3,   'D-CHEMO-003', '注射用顺铂',             '诺欣', '30mg', '注射剂', '测制药A', 'L01XA01', 0.05, 320.00, '特殊', false, true, false, true,  'SB',  'active'),

  -- 抗菌药
  (10,  'D-ABX-001',   '注射用头孢曲松钠',       '罗氏芬', '2g',  '注射剂', '测制药C', 'J01DD04', 2.0,   58.00, '限制', true, false, false, false, 'TBQS', 'active'),
  (11,  'D-ABX-002',   '注射用头孢哌酮舒巴坦钠', '舒普深', '3g',  '注射剂', '测制药C', 'J01DD62', 4.0,  186.00, '限制', true, false, false, false, 'TBPS', 'active'),
  (12,  'D-ABX-003',   '注射用美罗培南',         '美平',   '0.5g','注射剂', '测制药D', 'J01DH02', 2.0,  256.00, '特殊', true, false, false, false, 'MLPN', 'active'),
  (13,  'D-ABX-004',   '注射用万古霉素',         '稳可信', '0.5g','注射剂', '测制药E', 'J01XA01', 2.0,  198.00, '特殊', true, false, false, true,  'WGMS', 'active'),
  (14,  'D-ABX-005',   '注射用哌拉西林他唑巴坦钠','凯倍宁', '4.5g','注射剂', '测制药C', 'J01CR05', 14.0, 134.00, '限制', true, false, false, false, 'PLXLTZBT', 'active'),
  (15,  'D-ABX-006',   '盐酸莫西沙星注射液',     '拜复乐', '0.4g/250ml','注射剂','测制药F','J01MA14',0.4, 248.00, '限制', true,false,false,false,'MXSX', 'active'),
  (16,  'D-ABX-007',   '阿莫西林克拉维酸钾分散片','安灭菌', '0.625g','片剂','测制药A','J01CR02',1.875, 6.50, '非限制', true,false,false,false,'AMXLKLWS','active'),

  -- 止吐 / 化疗辅助
  (20,  'D-ANT-001',   '注射用昂丹司琼',         '枢复宁', '8mg', '注射剂', '测制药B', 'A04AA01', 16,   28.00, '非限制', false,false,false,false,'AQDSQ', 'active'),
  (21,  'D-ANT-002',   '盐酸帕洛诺司琼注射液',   '欧赛', '0.25mg','注射剂', '测制药G', 'A04AA05', 0.25, 380.00, '限制', false,false,false,false,'PLNSQ','active'),
  (22,  'D-ANT-003',   '注射用地塞米松磷酸钠',   '—',     '5mg', '注射剂', '测制药A', 'H02AB02', 1.5,   3.20, '非限制', false,false,false,false,'DSMS','active'),
  (23,  'D-ANT-004',   '盐酸苯海拉明注射液',     '—',     '20mg/ml','注射剂','测制药B','R06AA02', 50,   2.80, '非限制', false,false,false,false,'BHLM','active'),

  -- 护胃
  (30,  'D-PPI-001',   '注射用泮托拉唑钠',       '潘妥洛克','40mg','注射剂','测制药H', 'A02BC02', 40,    18.00, '非限制', false,false,false,false,'PTLZ','active'),
  (31,  'D-PPI-002',   '奥美拉唑肠溶胶囊',       '洛赛克', '20mg','胶囊',   '测制药A', 'A02BC01', 20,     2.30, '非限制', false,false,false,false,'AMLZ','active'),

  -- 升白
  (40,  'D-CSF-001',   '注射用重组人粒细胞集落刺激因子','吉粒芬','150μg','注射剂','测制药I','L03AA02',150,520.00,'限制', false,false,false,false,'RHGCSF','active'),

  -- 降压
  (50,  'D-AHT-001',   '硝苯地平控释片',         '拜新同', '30mg','片剂',   '测制药F', 'C08CA05', 30,     8.50, '非限制', false,false,false,false,'XBDP','active'),
  (51,  'D-AHT-002',   '苯磺酸氨氯地平片',       '络活喜', '5mg', '片剂',   '测制药F', 'C08CA01', 5,      6.50, '非限制', false,false,false,false,'BHSALDP','active'),
  (52,  'D-AHT-003',   '缬沙坦胶囊',             '代文',   '80mg','胶囊',   '测制药J', 'C09CA03', 80,    10.50, '非限制', false,false,false,false,'XST','active'),

  -- 镇静 / 失眠
  (60,  'D-HYP-001',   '右佐匹克隆片',           '文飞', '3mg', '片剂',   '测制药K', 'N05CF02', 3,     12.00, '非限制', false,false,false,false,'YZPKL','active'),

  -- 止痛
  (70,  'D-ANL-001',   '对乙酰氨基酚片',         '泰诺林','0.5g','片剂',   '测制药L', 'N02BE01', 3,      1.20, '非限制', false,false,false,false,'DYXAJF','active'),
  (71,  'D-ANL-002',   '盐酸吗啡缓释片',         '美施康定','30mg','片剂',  '测制药A', 'N02AA01', 0.1,   28.00, '麻精', false,false,true, true, 'YSMF','active'),
  (72,  'D-ANL-003',   '盐酸羟考酮缓释片',       '奥施康定','10mg','片剂',  '测制药A', 'N02AA05', 0.075, 32.00, '麻精', false,false,true, true, 'QKT','active'),

  -- 化痰 / 雾化
  (80,  'D-RES-001',   '盐酸氨溴索注射液',       '沐舒坦','30mg/4ml','注射剂','测制药M','R05CB06',30, 12.00,'非限制', false,false,false,false,'AXS','active'),
  (81,  'D-RES-002',   '吸入用乙酰半胱氨酸溶液','富露施','3g/15ml','溶液','测制药N','R05CB01',300,42.00,'非限制', false,false,false,false,'YXBGS','active'),

  -- 糖尿病
  (90,  'D-DM-001',    '盐酸二甲双胍片',         '格华止','0.5g','片剂',   '测制药A', 'A10BA02', 2,      0.80, '非限制', false,false,false,false,'EJSG','active'),
  (91,  'D-DM-002',    '阿卡波糖片',             '拜唐苹','50mg','片剂',   '测制药F', 'A10BF01', 300,    2.50, '非限制', false,false,false,false,'AKBT','active'),
  (92,  'D-DM-003',    '门冬胰岛素 30 注射液',   '诺和锐','300U/支','注射剂','测制药N','A10AD05', 40,   80.00, '限制', false,false,false,true, 'MDYDS','active'),

  -- 心血管
  (100, 'D-CV-001',    '阿司匹林肠溶片',         '拜阿司匹灵','100mg','片剂','测制药F','B01AC06',0.1, 0.85,'非限制', false,false,false,false,'ASPL','active'),
  (101, 'D-CV-002',    '阿托伐他汀钙片',         '立普妥', '20mg','片剂',   '测制药O', 'C10AA05', 20,   12.50, '非限制', false,false,false,false,'ATFTD','active'),
  (102, 'D-CV-003',    '硫酸氢氯吡格雷片',       '波立维', '75mg','片剂',   '测制药P', 'B01AC04', 75,   18.00, '非限制', false,false,false,false,'LSQGLBGL','active');

COMMIT;
