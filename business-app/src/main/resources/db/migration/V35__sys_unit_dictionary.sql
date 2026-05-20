-- V35 单位字典（合同 §2.10 / B7）
-- 单位标准化 + cdr_observation 关联 unit_code（无 FK，避免阻塞历史脏值）

CREATE TABLE IF NOT EXISTS sys_unit_dictionary (
  code              VARCHAR(32) PRIMARY KEY,
  name_zh           VARCHAR(64) NOT NULL,
  name_en           VARCHAR(64),
  category          VARCHAR(16) CHECK (category IN ('length','weight','volume','concentration','pressure','temperature','time','count','rate','percentage','currency','other')),
  conversion_to_si  NUMERIC(20,10),
  si_unit_code      VARCHAR(32),
  display_format    VARCHAR(32),
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO sys_unit_dictionary (code, name_zh, name_en, category) VALUES
  ('mmHg','毫米汞柱','Millimeter of mercury','pressure'),
  ('bpm','次/分','Beats per minute','rate'),
  ('mL/min/1.73m2','毫升每分钟每标准体表面积','mL/min/1.73m²','rate'),
  ('mmol/L','毫摩尔每升','mmol/L','concentration'),
  ('umol/L','微摩尔每升','µmol/L','concentration'),
  ('mg/L','毫克每升','mg/L','concentration'),
  ('g/L','克每升','g/L','concentration'),
  ('U/L','单位/升','U/L','concentration'),
  ('10^9/L','10⁹个/升','10⁹/L','count'),
  ('ng/mL','纳克每毫升','ng/mL','concentration'),
  ('mL','毫升','mL','volume'),
  ('g','克','g','weight'),
  ('mg','毫克','mg','weight'),
  ('kg','千克','kg','weight'),
  ('cm','厘米','cm','length'),
  ('℃','摄氏度','Celsius','temperature'),
  ('%','百分比','Percent','percentage'),
  ('','无单位','dimensionless','other')
ON CONFLICT (code) DO NOTHING;

ALTER TABLE cdr_observation ADD COLUMN IF NOT EXISTS unit_code VARCHAR(32);
-- 不加 FK 约束（避免历史数据脏值阻塞），通过应用层引用

COMMENT ON TABLE sys_unit_dictionary IS '单位字典（B7 引入，应用层引用）';
