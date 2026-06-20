-- V61 · cdr_patient_ext.marriage_history — 5 个 mock 测患的婚育史
-- 仪表盘"婚育史"显示 — bug

UPDATE cdr_patient_ext SET marriage_history = '已婚已育，配偶健康，子女 1 人健康'
 WHERE marriage_history IS NULL AND patient_id IN (
   SELECT id FROM cdr_patient WHERE source_system = 'mock-his-dev'
 );
