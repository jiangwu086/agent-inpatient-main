-- 本土合理用药知识库（最小可用版）。
-- 因 CDR 的 atc_code 普遍为空，规则按【中文药名关键词子串】匹配，便于首批落地。
-- 用途：住院诊查 step2(单药禁忌)/step3(相互作用·配伍·重复) 走确定性查库，
--       与 LLM 推理分工：库命中 source=知识库；库未覆盖才由 LLM 标 source=LLM推断。

CREATE TABLE kb_drug_interaction (
    id         BIGINT      PRIMARY KEY,
    drug_a_kw  VARCHAR(64) NOT NULL,                         -- 药名关键词（子串）
    drug_b_kw  VARCHAR(64) NOT NULL,
    kind       VARCHAR(24) NOT NULL DEFAULT 'interaction'    -- interaction|incompatibility|sequence
               CHECK (kind IN ('interaction','incompatibility','sequence')),
    severity   VARCHAR(8)  NOT NULL DEFAULT 'medium'
               CHECK (severity IN ('high','medium','low')),
    mechanism  TEXT,
    management TEXT,
    source     VARCHAR(64) NOT NULL DEFAULT '本土合理用药知识库',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE kb_contraindication (
    id           BIGINT      PRIMARY KEY,
    drug_kw      VARCHAR(64) NOT NULL,
    trigger_type VARCHAR(16) NOT NULL                        -- allergy|condition
                 CHECK (trigger_type IN ('allergy','condition')),
    trigger_kw   VARCHAR(64) NOT NULL,                       -- 过敏物/诊断关键词（子串）
    severity     VARCHAR(8)  NOT NULL DEFAULT 'high'
                 CHECK (severity IN ('high','medium','low')),
    note         TEXT,
    source       VARCHAR(64) NOT NULL DEFAULT '本土合理用药知识库',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE kb_drug_interaction IS '相互作用/注射剂配伍禁忌/给药顺序（按药名关键词匹配）';
COMMENT ON TABLE kb_contraindication IS '药物-过敏/诊断 禁忌（按药名+触发关键词匹配）';

-- ===== seed：相互作用 / 配伍 / 顺序 =====
INSERT INTO kb_drug_interaction (id, drug_a_kw, drug_b_kw, kind, severity, mechanism, management) VALUES
 (319200000000000001, '泮托拉唑', '昂丹司琼', 'incompatibility', 'high',
  '注射用泮托拉唑钠与昂丹司琼 Y 型同管配伍可致浑浊/沉淀、药效降低', '分管输注或两药之间生理盐水冲管'),
 (319200000000000002, '紫杉醇', '卡铂', 'sequence', 'medium',
  '紫杉醇与铂类给药顺序影响骨髓毒性与疗效', '先输紫杉醇后输卡铂'),
 (319200000000000003, '头孢哌酮', '乙醇', 'interaction', 'high',
  '头孢哌酮抑制乙醛脱氢酶，与含乙醇制剂/饮酒可致双硫仑样反应', '用药期间及停药后 5 日内禁酒及含乙醇制剂'),
 (319200000000000004, '华法林', '阿司匹林', 'interaction', 'high',
  '抗凝与抗血小板叠加，出血风险升高', '评估获益风险，监测 INR 与出血征象'),
 (319200000000000005, '克拉霉素', '辛伐他汀', 'interaction', 'high',
  'CYP3A4 抑制致他汀血药浓度升高，横纹肌溶解风险', '暂停他汀或换不经 CYP3A4 代谢者');

-- ===== seed：禁忌（过敏/诊断触发）=====
INSERT INTO kb_contraindication (id, drug_kw, trigger_type, trigger_kw, severity, note) VALUES
 (319200000000000011, '头孢', 'allergy', '青霉素', 'high',
  '头孢菌素与青霉素存在交叉过敏风险，青霉素过敏（尤其速发/严重）者慎用，必要时皮试并备抢救'),
 (319200000000000012, '紫杉醇', 'allergy', '聚氧乙烯蓖麻油', 'high',
  '紫杉醇注射液含聚氧乙烯蓖麻油，对其严重过敏者禁用，需预处理（糖皮质激素+抗组胺）'),
 (319200000000000013, '硝苯地平', 'condition', '心源性休克', 'high',
  '硝苯地平在心源性休克时禁用，可加重低血压'),
 (319200000000000014, '头孢哌酮', 'condition', '出血', 'medium',
  '头孢哌酮可致低凝血酶原血症，出血倾向/凝血异常者监测凝血并酌情补充维生素 K');

-- ===== 产物回流：六步报告关联已有工作台表 =====
ALTER TABLE discharge_education ADD COLUMN IF NOT EXISTS review_report_id BIGINT;
ALTER TABLE monitoring_task     ADD COLUMN IF NOT EXISTS review_report_id BIGINT;
CREATE INDEX IF NOT EXISTS idx_de_review ON discharge_education(review_report_id);
CREATE INDEX IF NOT EXISTS idx_mt_review ON monitoring_task(review_report_id);
