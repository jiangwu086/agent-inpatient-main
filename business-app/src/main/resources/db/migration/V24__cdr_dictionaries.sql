-- ============================================================================
-- V24 · CDR P1 字典对齐：观察值 code 字典 / ATC 药物分类字典
-- ICD-10 全套字典留 B5；本批次仅核心 seed
-- ============================================================================

-- 1. 体征 / 化验 code 字典
CREATE TABLE IF NOT EXISTS sys_observation_code_dict (
    code              VARCHAR(64)  PRIMARY KEY,
    name_zh           VARCHAR(128) NOT NULL,
    name_en           VARCHAR(128),
    loinc             VARCHAR(32),
    category          VARCHAR(16)  NOT NULL,
    default_unit      VARCHAR(32),
    ref_low           NUMERIC(12,4),
    ref_high          NUMERIC(12,4),
    critical_low      NUMERIC(12,4),
    critical_high     NUMERIC(12,4),
    note              TEXT,
    created_at        TIMESTAMPTZ  DEFAULT NOW(),
    org_id            BIGINT       NOT NULL DEFAULT 1,
    CONSTRAINT ck_socd_category CHECK (category IN ('vital','lab','score','calc'))
);

INSERT INTO sys_observation_code_dict
    (code, name_zh, name_en, loinc, category, default_unit, ref_low, ref_high, critical_low, critical_high)
VALUES
    ('egfr',   'eGFR',         'estimated GFR',         '62238-1', 'calc',  'mL/min/1.73m²', 90,   NULL, 15,   NULL),
    ('cr',     '肌酐',         'Creatinine',            '2160-0',  'lab',   'umol/L',         44,  133,  NULL, 800),
    ('alt',    'ALT',          'Alanine Transaminase',  '1742-6',  'lab',   'U/L',            0,    40,  NULL, 1000),
    ('ast',    'AST',          'Aspartate Trans',       '1920-8',  'lab',   'U/L',            0,    40,  NULL, 1000),
    ('k',      '血钾',         'Potassium',             '2823-3',  'lab',   'mmol/L',         3.5,  5.5, 2.5,  6.5),
    ('na',     '血钠',         'Sodium',                '2951-2',  'lab',   'mmol/L',         135,  145, 120,  160),
    ('wbc',    '白细胞计数',   'WBC count',             '6690-2',  'lab',   '10^9/L',         3.5,  10,  1.0,  30),
    ('hb',     '血红蛋白',     'Hemoglobin',            '718-7',   'lab',   'g/L',            110,  160, 50,   200),
    ('plt',    '血小板',       'Platelet',              '777-3',   'lab',   '10^9/L',         100,  350, 20,   1000),
    ('crp',    'CRP',          'C-reactive protein',    '1988-5',  'lab',   'mg/L',           0,    10,  NULL, NULL),
    ('pct',    'PCT',          'Procalcitonin',         '33959-8', 'lab',   'ng/mL',          0,    0.5, NULL, 10),
    ('inr',    'INR',          'INR',                   '6301-6',  'lab',   '',               0.8,  1.2, NULL, 6),
    ('bp_sys', '收缩压',       'Systolic BP',           '8480-6',  'vital', 'mmHg',           90,   140, 70,   220),
    ('bp_dia', '舒张压',       'Diastolic BP',          '8462-4',  'vital', 'mmHg',           60,   90,  40,   130),
    ('hr',     '心率',         'Heart rate',            '8867-4',  'vital', 'bpm',            60,   100, 40,   180),
    ('temp',   '体温',         'Body temperature',      '8310-5',  'vital', '°C',             36,   37.5, 35,  41),
    ('spo2',   'SpO2',         'Oxygen saturation',     '2708-6',  'vital', '%',              95,   100, 85,   100),
    ('resp',   '呼吸',         'Respiratory rate',      '9279-1',  'vital', '/min',           12,   20,  8,    40),
    ('weight', '体重',         'Weight',                '29463-7', 'vital', 'kg',             NULL, NULL, NULL, NULL),
    ('height', '身高',         'Height',                '8302-2',  'vital', 'cm',             NULL, NULL, NULL, NULL)
ON CONFLICT (code) DO NOTHING;

COMMENT ON TABLE sys_observation_code_dict IS '字典 · 体征/化验 code（LOINC + 参考/危急范围）';

-- 2. ATC 药物分类字典（顶层 + 关键 4 级，全套留实施期导入）
CREATE TABLE IF NOT EXISTS sys_atc_dict (
    atc_code          VARCHAR(16)  PRIMARY KEY,
    name_zh           VARCHAR(128) NOT NULL,
    name_en           VARCHAR(128),
    parent_code       VARCHAR(16),
    level             INT          NOT NULL,
    is_antibiotic     BOOLEAN      DEFAULT false,
    is_high_alert     BOOLEAN      DEFAULT false,
    note              TEXT,
    created_at        TIMESTAMPTZ  DEFAULT NOW(),
    CONSTRAINT ck_atc_level CHECK (level BETWEEN 1 AND 5)
);

INSERT INTO sys_atc_dict (atc_code, name_zh, name_en, parent_code, level, is_antibiotic, is_high_alert) VALUES
    ('A',     '消化道及代谢',     'ALIMENTARY TRACT AND METABOLISM',          NULL,    1, false, false),
    ('B',     '血液和造血系统',   'BLOOD AND BLOOD FORMING ORGANS',           NULL,    1, false, false),
    ('B01',   '抗血栓药',         'ANTITHROMBOTIC AGENTS',                    'B',     2, false, true),
    ('B01AA', '维生素 K 拮抗剂',  'Vitamin K antagonists',                    'B01',   4, false, true),
    ('B01AC', '抗血小板药',       'Platelet aggregation inhibitors',          'B01',   4, false, true),
    ('C',     '心血管系统',       'CARDIOVASCULAR SYSTEM',                    NULL,    1, false, false),
    ('J',     '全身用抗感染',     'ANTIINFECTIVES FOR SYSTEMIC USE',          NULL,    1, true,  false),
    ('J01',   '全身用抗细菌药',   'ANTIBACTERIALS FOR SYSTEMIC USE',          'J',     2, true,  false),
    ('J01CA', '青霉素类',         'Penicillins with extended spectrum',       'J01',   4, true,  false),
    ('J01CR', '青霉素+酶抑制剂',  'Combinations of penicillins',              'J01',   4, true,  false),
    ('J01DD', '三代头孢',         'Third-generation cephalosporins',          'J01',   4, true,  false),
    ('J01DH', '碳青霉烯类',       'Carbapenems',                              'J01',   4, true,  false),
    ('J01XA', '糖肽类抗生素',     'Glycopeptide antibacterials',              'J01',   4, true,  true),
    ('J02',   '全身用抗真菌',     'ANTIMYCOTICS FOR SYSTEMIC USE',            'J',     2, true,  false),
    ('L01',   '抗肿瘤药',         'ANTINEOPLASTIC AGENTS',                    'L',     2, false, true),
    ('L04',   '免疫抑制剂',       'IMMUNOSUPPRESSANTS',                       'L',     2, false, true),
    ('N02A',  '阿片类镇痛',       'Opioids',                                  'N02',   3, false, true),
    ('N05CD', '苯二氮卓类',       'Benzodiazepine derivatives',               'N05C',  4, false, true)
ON CONFLICT (atc_code) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_atc_parent       ON sys_atc_dict(parent_code);
CREATE INDEX IF NOT EXISTS idx_atc_antibiotic   ON sys_atc_dict(is_antibiotic) WHERE is_antibiotic = true;
CREATE INDEX IF NOT EXISTS idx_atc_high_alert   ON sys_atc_dict(is_high_alert) WHERE is_high_alert = true;

COMMENT ON TABLE sys_atc_dict IS '字典 · ATC 药物分类（核心 seed，全套留实施期导入）';
