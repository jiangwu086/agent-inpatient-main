-- ─────────────────────────────────────────────────────────────────────
-- Mock HIS schema — 轻量级 HIS，模拟"住院"业务流
-- 所有时间用 timestamptz，时区 Asia/Shanghai
-- 所有 id 都用 bigint（不模仿 Oracle 的 NUMBER(18,0) 但等价）
-- 一切数据都是合成的，禁止填真实患者 / 真实医师 / 真实病例
-- ─────────────────────────────────────────────────────────────────────

SET timezone = 'Asia/Shanghai';

CREATE SCHEMA IF NOT EXISTS mock_his;
SET search_path TO mock_his, public;

-- ─── 1. patient（患者主索引）──────────────────────────────────────────
CREATE TABLE patient (
  id              bigint PRIMARY KEY,
  patient_no      varchar(32) NOT NULL UNIQUE,    -- 院内患者编号（脱敏）
  name            varchar(64) NOT NULL,           -- 测患001 / 测患002 ...
  gender          varchar(8)  NOT NULL,           -- 男 / 女
  birth_date      date        NOT NULL,
  id_card         varchar(32),                    -- 必须是脱敏号（中间 8 位 0）
  phone           varchar(32),                    -- 必须是工信部预留 138-0000-xxxx
  address         varchar(256),
  marital_status  varchar(16),                    -- 未婚 / 已婚 / 离异 / 丧偶
  blood_type      varchar(8),                     -- A / B / AB / O
  ethnicity       varchar(16) DEFAULT '汉',
  allergy_history text,                           -- 过敏史
  created_at      timestamptz NOT NULL DEFAULT now(),
  is_synthetic    boolean     NOT NULL DEFAULT true CHECK (is_synthetic = true)
);

-- ─── 2. admission（住院记录，一患者可多次入院）─────────────────────────
CREATE TABLE admission (
  id                bigint PRIMARY KEY,
  patient_id        bigint NOT NULL REFERENCES patient(id),
  inpatient_no      varchar(32) NOT NULL UNIQUE,   -- MOCK-2025-A001
  admit_date        timestamptz NOT NULL,
  discharge_date    timestamptz,                   -- NULL=在院
  ward              varchar(64) NOT NULL,          -- 肿瘤内科一病区
  bed_no            varchar(16) NOT NULL,          -- 1301
  dept_name         varchar(64) NOT NULL,          -- 肿瘤内科
  attending_doctor  varchar(64) NOT NULL,          -- 测医师A
  attending_title   varchar(32),                   -- 主治医师 / 副主任 / 主任
  admit_route       varchar(32),                   -- 门诊 / 急诊 / 转科
  admit_diagnosis   text,                          -- 入院诊断（自由文本）
  chief_complaint   text NOT NULL,                 -- 主诉
  present_illness   text NOT NULL,                 -- 现病史
  past_history      text,                          -- 既往史
  family_history    text,                          -- 家族史
  physical_exam     text,                          -- 入院查体
  risk_assessment   varchar(32),                   -- 高危 / 中危 / 低危
  status            varchar(16) NOT NULL DEFAULT 'in_hospital'
                    CHECK (status IN ('in_hospital','discharged','transferred','deceased')),
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_admission_patient ON admission(patient_id);
CREATE INDEX idx_admission_admit   ON admission(admit_date DESC);

-- ─── 3. diagnosis（诊断条目，一次住院可多条）─────────────────────────
CREATE TABLE diagnosis (
  id            bigint PRIMARY KEY,
  admission_id  bigint NOT NULL REFERENCES admission(id) ON DELETE CASCADE,
  diag_code     varchar(32),                       -- ICD-10
  diag_name     varchar(256) NOT NULL,
  diag_type     varchar(16) NOT NULL               -- 主要 / 次要 / 入院 / 出院
                CHECK (diag_type IN ('primary','secondary','admit','discharge','complication')),
  diag_date     date NOT NULL
);
CREATE INDEX idx_diagnosis_adm ON diagnosis(admission_id);

-- ─── 4. order_long（长期医嘱）──────────────────────────────────────
CREATE TABLE order_long (
  id              bigint PRIMARY KEY,
  admission_id    bigint NOT NULL REFERENCES admission(id) ON DELETE CASCADE,
  patient_id      bigint NOT NULL REFERENCES patient(id),
  start_at        timestamptz NOT NULL,
  stop_at         timestamptz,                     -- NULL=进行中
  category        varchar(32) NOT NULL,            -- 药品 / 治疗 / 护理 / 饮食 / 检查
  item_name       varchar(256) NOT NULL,           -- 注射用头孢曲松 / I 级护理
  spec            varchar(64),                     -- 2g
  dose            varchar(64),                     -- 2g
  unit            varchar(16),                     -- g / mg / 片
  route           varchar(32),                     -- 静脉滴注 / 口服 / 肌注
  frequency       varchar(32),                     -- qd / bid / q8h / tid
  ordered_by      varchar(64) NOT NULL,            -- 医师姓名
  signed_at       timestamptz NOT NULL,
  status          varchar(16) NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active','stopped','cancelled')),
  -- ─ 证据链链接：当此医嘱由 AI rec 派生时，回填以下两个字段（无回路依赖 business-app）─
  source_recommendation_id  bigint,                -- = business-app.ai_recommendation.id
  source_adoption_id        bigint,                -- = business-app.doctor_adoption.id
  remark          text
);
CREATE INDEX idx_orderlong_adm  ON order_long(admission_id);
CREATE INDEX idx_orderlong_pat  ON order_long(patient_id);
CREATE INDEX idx_orderlong_time ON order_long(start_at DESC);

-- ─── 5. order_temp（临时医嘱）──────────────────────────────────────
CREATE TABLE order_temp (
  id              bigint PRIMARY KEY,
  admission_id    bigint NOT NULL REFERENCES admission(id) ON DELETE CASCADE,
  patient_id      bigint NOT NULL REFERENCES patient(id),
  exec_at         timestamptz NOT NULL,
  category        varchar(32) NOT NULL,
  item_name       varchar(256) NOT NULL,
  spec            varchar(64),
  dose            varchar(64),
  unit            varchar(16),
  route           varchar(32),
  ordered_by      varchar(64) NOT NULL,
  signed_at       timestamptz NOT NULL,
  status          varchar(16) NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','executed','cancelled')),
  source_recommendation_id  bigint,
  source_adoption_id        bigint,
  remark          text
);
CREATE INDEX idx_ordertemp_adm  ON order_temp(admission_id);
CREATE INDEX idx_ordertemp_time ON order_temp(exec_at DESC);

-- ─── 6. order_exec（医嘱执行记录）─────────────────────────────────
CREATE TABLE order_exec (
  id              bigint PRIMARY KEY,
  long_order_id   bigint REFERENCES order_long(id) ON DELETE CASCADE,
  temp_order_id   bigint REFERENCES order_temp(id) ON DELETE CASCADE,
  executed_at     timestamptz NOT NULL,
  executor        varchar(64) NOT NULL,
  result          varchar(16) NOT NULL              -- done / refused / delayed
                  CHECK (result IN ('done','refused','delayed')),
  remark          text,
  CHECK ((long_order_id IS NOT NULL) <> (temp_order_id IS NOT NULL))
);
CREATE INDEX idx_orderexec_long ON order_exec(long_order_id);
CREATE INDEX idx_orderexec_temp ON order_exec(temp_order_id);

-- ─── 7. lab_report（检验报告头）────────────────────────────────────
CREATE TABLE lab_report (
  id              bigint PRIMARY KEY,
  admission_id    bigint NOT NULL REFERENCES admission(id) ON DELETE CASCADE,
  patient_id      bigint NOT NULL REFERENCES patient(id),
  report_no       varchar(32) NOT NULL UNIQUE,
  category        varchar(32) NOT NULL,            -- 血常规 / 生化 / 凝血 / 尿常规 / 微生物 / 病理
  specimen        varchar(32),                     -- 静脉血 / 尿 / 痰
  ordered_at      timestamptz NOT NULL,
  collected_at    timestamptz,
  reported_at     timestamptz NOT NULL,
  ordered_by      varchar(64) NOT NULL,
  reported_by     varchar(64) NOT NULL,            -- 报告医师
  reviewed_by     varchar(64),                     -- 审核医师
  conclusion      text,                            -- 报告结论 / 总评
  is_critical     boolean NOT NULL DEFAULT false   -- 危急值
);
CREATE INDEX idx_labreport_adm  ON lab_report(admission_id);
CREATE INDEX idx_labreport_time ON lab_report(reported_at DESC);

-- ─── 8. lab_item（检验明细）────────────────────────────────────────
CREATE TABLE lab_item (
  id              bigint PRIMARY KEY,
  report_id       bigint NOT NULL REFERENCES lab_report(id) ON DELETE CASCADE,
  item_code       varchar(32) NOT NULL,            -- WBC / HGB / NEUT% ...
  item_name       varchar(128) NOT NULL,           -- 白细胞计数
  value_num       numeric(12,3),
  value_text      varchar(128),                    -- 阳性 / 阴性 / 镜检异常 等定性结果
  unit            varchar(32),                     -- 10^9/L / g/L / mmol/L
  ref_low         numeric(12,3),
  ref_high        numeric(12,3),
  ref_text        varchar(64),                     -- 定性参考："阴性"
  abnormal_flag   varchar(4),                      -- H / L / HH / LL / NULL
  remark          varchar(256)
);
CREATE INDEX idx_labitem_report ON lab_item(report_id);

-- ─── 9. exam_report（检查报告：影像 / 心电 / 内镜）─────────────────
CREATE TABLE exam_report (
  id              bigint PRIMARY KEY,
  admission_id    bigint NOT NULL REFERENCES admission(id) ON DELETE CASCADE,
  patient_id      bigint NOT NULL REFERENCES patient(id),
  report_no       varchar(32) NOT NULL UNIQUE,
  modality        varchar(16) NOT NULL,            -- CT / MR / DR / US / ECG / 内镜
  body_part       varchar(64),                     -- 胸部 / 头部 / 腹部
  exam_name       varchar(128) NOT NULL,           -- "胸部 CT 平扫 + 增强"
  ordered_at      timestamptz NOT NULL,
  examined_at     timestamptz,
  reported_at     timestamptz NOT NULL,
  ordered_by      varchar(64) NOT NULL,
  examined_by     varchar(64),
  reported_by     varchar(64) NOT NULL,
  reviewed_by     varchar(64),
  findings        text NOT NULL,                   -- 描述
  impression      text NOT NULL,                   -- 印象 / 结论
  is_critical     boolean NOT NULL DEFAULT false
);
CREATE INDEX idx_examreport_adm  ON exam_report(admission_id);
CREATE INDEX idx_examreport_time ON exam_report(reported_at DESC);

-- ─── 10. progress_note（病程记录）──────────────────────────────────
CREATE TABLE progress_note (
  id              bigint PRIMARY KEY,
  admission_id    bigint NOT NULL REFERENCES admission(id) ON DELETE CASCADE,
  patient_id      bigint NOT NULL REFERENCES patient(id),
  note_type       varchar(32) NOT NULL,            -- 首次病程 / 日常 / 上级查房 / 抢救 / 阶段小结
  recorded_at     timestamptz NOT NULL,
  recorded_by     varchar(64) NOT NULL,
  content         text NOT NULL                    -- 自由文本（合成）
);
CREATE INDEX idx_progress_adm   ON progress_note(admission_id);
CREATE INDEX idx_progress_time  ON progress_note(recorded_at DESC);

-- ─── 11. consultation（会诊）────────────────────────────────────────
CREATE TABLE consultation (
  id              bigint PRIMARY KEY,
  admission_id    bigint NOT NULL REFERENCES admission(id) ON DELETE CASCADE,
  patient_id      bigint NOT NULL REFERENCES patient(id),
  consult_no      varchar(32) NOT NULL UNIQUE,
  requested_at    timestamptz NOT NULL,
  responded_at    timestamptz,
  requesting_dept varchar(64) NOT NULL,
  responding_dept varchar(64) NOT NULL,
  reason          text NOT NULL,                   -- 会诊目的
  opinion         text,                            -- 会诊意见
  consultant      varchar(64),                     -- 会诊医师
  urgency         varchar(16) NOT NULL DEFAULT 'normal'
                  CHECK (urgency IN ('emergency','urgent','normal'))
);
CREATE INDEX idx_consult_adm  ON consultation(admission_id);
CREATE INDEX idx_consult_time ON consultation(requested_at DESC);

-- ─── 12. vital_sign（体征）──────────────────────────────────────────
CREATE TABLE vital_sign (
  id              bigint PRIMARY KEY,
  admission_id    bigint NOT NULL REFERENCES admission(id) ON DELETE CASCADE,
  patient_id      bigint NOT NULL REFERENCES patient(id),
  measured_at     timestamptz NOT NULL,
  temperature     numeric(4,1),                    -- 体温 °C
  pulse           int,                             -- 脉搏 bpm
  respiratory     int,                             -- 呼吸 /min
  bp_systolic     int,                             -- 收缩压 mmHg
  bp_diastolic    int,                             -- 舒张压 mmHg
  spo2            int,                             -- 血氧 %
  pain_score      int,                             -- 疼痛 0-10
  recorded_by     varchar(64) NOT NULL
);
CREATE INDEX idx_vital_adm  ON vital_sign(admission_id);
CREATE INDEX idx_vital_time ON vital_sign(measured_at DESC);

-- ─── 13a. drug_dict（药品字典）──────────────────────────────────────
CREATE TABLE drug_dict (
  id              bigint PRIMARY KEY,
  drug_code       varchar(32) NOT NULL UNIQUE,    -- 院内药品码
  drug_name       varchar(128) NOT NULL,          -- 通用名
  trade_name      varchar(128),                   -- 商品名
  spec            varchar(64) NOT NULL,           -- 规格："0.5g x 12 片"
  dosage_form     varchar(32),                    -- 剂型：片剂 / 注射剂 / 胶囊
  manufacturer    varchar(128),                   -- 厂家
  atc_code        varchar(16),                    -- ATC 分类
  ddd_value       numeric(10,3),                  -- DDD 值
  unit_price      numeric(12,2),                  -- 参考单价
  restriction_level varchar(16),                  -- 非限制 / 限制 / 特殊（抗菌药分级）
  is_antibiotic   boolean NOT NULL DEFAULT false, -- 是否抗菌药
  is_chemo        boolean NOT NULL DEFAULT false, -- 是否抗肿瘤药
  is_narcotic     boolean NOT NULL DEFAULT false, -- 是否麻醉/精神药
  is_high_alert   boolean NOT NULL DEFAULT false, -- 是否高警示药
  pinyin          varchar(32),                    -- 拼音首字母（检索用）
  status          varchar(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active','discontinued'))
);
CREATE INDEX idx_drug_pinyin ON drug_dict(pinyin);
CREATE INDEX idx_drug_atc    ON drug_dict(atc_code);

-- ─── 13b. prescription（处方头）──────────────────────────────────────
CREATE TABLE prescription (
  id              bigint PRIMARY KEY,
  admission_id    bigint NOT NULL REFERENCES admission(id) ON DELETE CASCADE,
  patient_id      bigint NOT NULL REFERENCES patient(id),
  rx_no           varchar(32) NOT NULL UNIQUE,    -- 处方编号
  rx_type         varchar(32) NOT NULL            -- 住院/出院带药/门诊/化疗/抗菌药
                  CHECK (rx_type IN ('inpatient','discharge','outpatient','chemo','antibiotic','tpn','narcotic')),
  prescribed_at   timestamptz NOT NULL,
  prescribed_by   varchar(64) NOT NULL,           -- 开方医师
  prescribed_dept varchar(64),
  -- 审方
  reviewed_at     timestamptz,
  reviewed_by     varchar(64),                    -- 审方药师
  review_result   varchar(16)                     -- 通过 / 退回 / 修改通过
                  CHECK (review_result IS NULL OR review_result IN ('approved','rejected','modified')),
  review_comment  text,
  -- 调配 / 发药
  dispensed_at    timestamptz,
  dispensed_by    varchar(64),
  -- 状态
  status          varchar(16) NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','reviewing','approved','rejected','dispensed','cancelled')),
  total_amount    numeric(14,2),                  -- 处方总金额（明细汇总）
  remark          text,
  -- 证据链
  source_recommendation_id  bigint,               -- AI 建议来源
  source_adoption_id        bigint                -- 医生采纳记录
);
CREATE INDEX idx_rx_adm   ON prescription(admission_id);
CREATE INDEX idx_rx_pat   ON prescription(patient_id);
CREATE INDEX idx_rx_time  ON prescription(prescribed_at DESC);
CREATE INDEX idx_rx_type  ON prescription(rx_type);

-- ─── 13c. prescription_item（处方明细：每条药品一行）─────────────────
CREATE TABLE prescription_item (
  id              bigint PRIMARY KEY,
  prescription_id bigint NOT NULL REFERENCES prescription(id) ON DELETE CASCADE,
  drug_id         bigint REFERENCES drug_dict(id),
  drug_name       varchar(128) NOT NULL,          -- 冗余（即使 drug_dict 删除也保留）
  spec            varchar(64),                    -- "2g x 1 瓶"
  dose            numeric(10,3),                  -- 单次剂量
  dose_unit       varchar(16),                    -- g / mg / 片 / ml
  route           varchar(32),                    -- 静脉滴注 / 口服 / 肌注 / 皮下
  frequency       varchar(32),                    -- qd / bid / q8h / qod
  duration_days   int,                            -- 天数
  total_quantity  numeric(10,3),                  -- 总开药量
  qty_unit        varchar(16),                    -- 总量单位
  unit_price      numeric(12,2),
  amount          numeric(14,2),                  -- 行小计
  usage_remark    text,                           -- "餐后服用"等
  -- 与医嘱挂钩（一条处方明细往往对应一条长期/临时医嘱）
  long_order_id   bigint REFERENCES order_long(id),
  temp_order_id   bigint REFERENCES order_temp(id)
);
CREATE INDEX idx_rxitem_rx   ON prescription_item(prescription_id);
CREATE INDEX idx_rxitem_drug ON prescription_item(drug_id);

-- ─── 14. charge_item（收费明细）─────────────────────────────────────
CREATE TABLE charge_item (
  id              bigint PRIMARY KEY,
  admission_id    bigint NOT NULL REFERENCES admission(id) ON DELETE CASCADE,
  patient_id      bigint NOT NULL REFERENCES patient(id),
  charged_at      timestamptz NOT NULL,
  category        varchar(32) NOT NULL,            -- 药品 / 检查 / 检验 / 治疗 / 床位 / 护理 / 手术
  item_name       varchar(256) NOT NULL,
  unit            varchar(16),
  quantity        numeric(10,2) NOT NULL,
  unit_price      numeric(12,2) NOT NULL,
  total_amount    numeric(14,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  payer           varchar(32),                     -- 医保 / 自费 / 商保 / 单位
  bill_no         varchar(32)
);
CREATE INDEX idx_charge_adm  ON charge_item(admission_id);
CREATE INDEX idx_charge_time ON charge_item(charged_at DESC);

-- ─── 元数据：表注释 ────────────────────────────────────────────────
COMMENT ON SCHEMA mock_his IS 'Mock HIS — synthetic data only, DEV use';
COMMENT ON TABLE patient        IS '患者主索引';
COMMENT ON TABLE admission      IS '住院记录';
COMMENT ON TABLE diagnosis      IS '诊断条目';
COMMENT ON TABLE order_long     IS '长期医嘱';
COMMENT ON TABLE order_temp     IS '临时医嘱';
COMMENT ON TABLE order_exec     IS '医嘱执行记录';
COMMENT ON TABLE lab_report     IS '检验报告头';
COMMENT ON TABLE lab_item       IS '检验明细';
COMMENT ON TABLE exam_report    IS '检查报告（影像/心电/内镜）';
COMMENT ON TABLE progress_note  IS '病程记录';
COMMENT ON TABLE consultation   IS '会诊';
COMMENT ON TABLE vital_sign     IS '体征';
COMMENT ON TABLE drug_dict      IS '药品字典';
COMMENT ON TABLE prescription   IS '处方头';
COMMENT ON TABLE prescription_item IS '处方明细';
COMMENT ON TABLE charge_item    IS '收费明细';

-- ─── PostgREST 用户 ────────────────────────────────────────────────
-- PostgREST 用 anon role 访问；只读
CREATE ROLE mock_anon NOLOGIN;
GRANT USAGE ON SCHEMA mock_his TO mock_anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA mock_his TO mock_anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA mock_his GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO mock_anon;

-- 写入用 role：mock_writer（PostgREST 调专用端点时切到这个 role）
CREATE ROLE mock_writer NOLOGIN;
GRANT USAGE ON SCHEMA mock_his TO mock_writer;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA mock_his TO mock_writer;
ALTER DEFAULT PRIVILEGES IN SCHEMA mock_his GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO mock_writer;

-- 让 mockhis 用户能切到这两个 role
GRANT mock_anon, mock_writer TO mockhis;
