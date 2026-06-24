-- 04_extend_patient_ext_fields.sql
-- 给 mock_his.patient 加患者档案上 UI 必显示的字段（医保 / 紧急联系 / 职业），
-- 否则患者详情页"医保 / 紧急联系" 永远是 —。
--
-- present_illness / past_history / family_history 已经在 admission 上（per 入院）。

ALTER TABLE patient
  ADD COLUMN IF NOT EXISTS occupation                  varchar(64),
  ADD COLUMN IF NOT EXISTS insurance_type              varchar(32),
  ADD COLUMN IF NOT EXISTS emergency_contact_name      varchar(64),
  ADD COLUMN IF NOT EXISTS emergency_contact_relation  varchar(32),
  ADD COLUMN IF NOT EXISTS emergency_contact_phone     varchar(32);

UPDATE patient SET
  occupation                 = '退休',
  insurance_type             = '职工医保',
  emergency_contact_name     = '测家属·儿子',
  emergency_contact_relation = '子女',
  emergency_contact_phone    = '13800002001',
  address                    = COALESCE(NULLIF(address, ''), '北京市朝阳区测试街道 1 号')
 WHERE id = 1001;

UPDATE patient SET
  occupation                 = '退休',
  insurance_type             = '职工医保',
  emergency_contact_name     = '测家属·配偶',
  emergency_contact_relation = '配偶',
  emergency_contact_phone    = '13800002002',
  address                    = COALESCE(NULLIF(address, ''), '北京市海淀区测试路 2 号')
 WHERE id = 1002;

UPDATE patient SET
  occupation                 = '退休',
  insurance_type             = '居民医保',
  emergency_contact_name     = '测家属·儿子',
  emergency_contact_relation = '子女',
  emergency_contact_phone    = '13800002003',
  address                    = COALESCE(NULLIF(address, ''), '北京市西城区测试路 3 号')
 WHERE id = 1003;

UPDATE patient SET
  occupation                 = '退休',
  insurance_type             = '职工医保 + 大病补充',
  emergency_contact_name     = '测家属·女儿',
  emergency_contact_relation = '子女',
  emergency_contact_phone    = '13800002004',
  address                    = COALESCE(NULLIF(address, ''), '北京市丰台区测试路 4 号')
 WHERE id = 1004;

UPDATE patient SET
  occupation                 = '工程师',
  insurance_type             = '职工医保',
  emergency_contact_name     = '测家属·配偶',
  emergency_contact_relation = '配偶',
  emergency_contact_phone    = '13800002005',
  address                    = COALESCE(NULLIF(address, ''), '北京市东城区测试路 5 号')
 WHERE id = 1005;
