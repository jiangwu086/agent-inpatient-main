-- 05_add_resident_blood_transfusion.sql
-- patient.blood_transfusion + admission.resident_doctor — UI 上"输血史" "住院医师" 都需要

ALTER TABLE patient
  ADD COLUMN IF NOT EXISTS blood_transfusion text;

UPDATE patient SET blood_transfusion = '否认输血史' WHERE id IN (1001, 1003);
UPDATE patient SET blood_transfusion = '2024 年因贫血输红细胞 2u，无不良反应' WHERE id = 1002;
UPDATE patient SET blood_transfusion = '术中输红细胞悬液 4u，无不良反应' WHERE id = 1004;
UPDATE patient SET blood_transfusion = '否认' WHERE id = 1005;

ALTER TABLE admission
  ADD COLUMN IF NOT EXISTS resident_doctor varchar(64);

-- 每个测患的每次入院都派一个住院医师
UPDATE admission SET resident_doctor = '测住院医师·张' WHERE patient_id = 1001;
UPDATE admission SET resident_doctor = '测住院医师·李' WHERE patient_id = 1002;
UPDATE admission SET resident_doctor = '测住院医师·王' WHERE patient_id = 1003;
UPDATE admission SET resident_doctor = '测住院医师·赵' WHERE patient_id = 1004;
UPDATE admission SET resident_doctor = '测住院医师·孙' WHERE patient_id = 1005;
