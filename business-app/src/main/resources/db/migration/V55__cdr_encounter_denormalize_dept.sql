-- V55 · cdr_encounter 加去归一化的科室名 / 入院途径字段
--
-- HIS 同步过来的科室名往往跟我们内部 iam_dept 不能精确对齐
--（"呼吸与危重症医学科" vs "呼吸内科"等），强 JOIN 会丢数据；
-- 加 dept_name 文本列直接存源端值，patient_card SQL 优先用它，
-- iam_dept.id 关联留给将来做"字典对齐"环节。

ALTER TABLE cdr_encounter
  ADD COLUMN IF NOT EXISTS dept_name    varchar(64),
  ADD COLUMN IF NOT EXISTS admit_route  varchar(32);

CREATE INDEX IF NOT EXISTS idx_cdr_encounter_dept_name ON cdr_encounter(dept_name);
