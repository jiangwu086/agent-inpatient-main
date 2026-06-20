-- V57 · cdr_encounter 加住院医师列
-- 主治医师 attending_physician_name 已有；住院医师是另一角色（resident / 住院总）
-- HIS 一般两个都同步过来，UI 患者档案需要分别展示。

ALTER TABLE cdr_encounter
  ADD COLUMN IF NOT EXISTS resident_physician_name varchar(64);
