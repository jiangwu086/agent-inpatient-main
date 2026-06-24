-- V56 · 放宽 connector_mapping.target_resource 取值，支持 lab_report / progress_note
--
-- 原 V32 check 限制了 8 个枚举，缺 lab_report（化验报告整体）和 progress_note（病程记录）。
-- mock-his 里这两张表数据量很大（40 化验报告 + 101 病程），用户进患者详情对应 tab 会看到"暂无"
-- 没有对应 mapping target 是封堵了配置入口。

ALTER TABLE connector_mapping DROP CONSTRAINT IF EXISTS ck_mapping_target;

ALTER TABLE connector_mapping
  ADD CONSTRAINT ck_mapping_target CHECK (
    target_resource IN (
      'patient',
      'encounter',
      'condition',
      'medication_request',
      'medication_administration',
      'observation',
      'allergy_intolerance',
      'diagnostic_report',
      'lab_report',
      'progress_note'
    )
  );
