-- V69 · 加 2 个"群组执行报告" + 给现有 cohort_run 关联报告
-- 用户问"群组执行报告" — 之前 5 条 rpt_report 全是 patient 关联，cohort 关联 0

-- 给抗菌药使用群组的执行加一条"批次汇总报告"
INSERT INTO rpt_report (id, report_no, title, type, version, status,
                        agent_id, agent_name, cohort_id, cohort_name, view_count, download_count,
                        created_at)
SELECT 6000006::bigint,
       'RPT-202605-G001',
       '抗菌药使用群组 5 月份批量审方汇总',
       'antibiotic_review', 'v1.0', 'published',
       (SELECT id FROM agent WHERE name LIKE '%审方%' LIMIT 1),
       '抗菌药审方智能体',
       (SELECT id FROM cohort WHERE name LIKE '%抗菌药%' LIMIT 1),
       '抗菌药使用患者群', 24, 7,
       NOW() - INTERVAL '2 days'
 WHERE NOT EXISTS (SELECT 1 FROM rpt_report WHERE id = 6000006);

INSERT INTO rpt_report (id, report_no, title, type, version, status,
                        agent_id, agent_name, cohort_id, cohort_name, view_count, download_count,
                        created_at)
SELECT 6000007::bigint,
       'RPT-202605-G002',
       'CAP 治疗组合（cohort × agent_group）执行汇总',
       'consultation', 'v1.0', 'reviewing',
       (SELECT id FROM agent WHERE name LIKE '%审方%' LIMIT 1),
       'CAP 综合治疗组合',
       (SELECT id FROM cohort WHERE name LIKE '%抗菌药%' LIMIT 1),
       '抗菌药使用患者群', 11, 2,
       NOW() - INTERVAL '4 hours'
 WHERE NOT EXISTS (SELECT 1 FROM rpt_report WHERE id = 6000007);

-- 给 wb_execution_batch 加 2 条带 cohort 派生的批次（如果已有 1 条则补 2 条不同状态）
INSERT INTO wb_execution_batch (id, batch_name, total_count, done_count, accepted_count, failed_count,
                                 status, progress, last_activity_at, cohort_id, cohort_name, agent_id, agent_name,
                                 creator_id, creator_name, started_at, completed_at)
SELECT 7100001::bigint, '抗菌药群组 5 月份巡查 #1',
       5, 5, 4, 1, 'completed', 1.0000, NOW() - INTERVAL '2 days',
       (SELECT id FROM cohort WHERE name LIKE '%抗菌药%' LIMIT 1),
       '抗菌药使用患者群',
       (SELECT id FROM agent WHERE name LIKE '%审方%' LIMIT 1),
       '抗菌药审方智能体',
       1, '测系统', NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days' + INTERVAL '12 minutes'
 WHERE NOT EXISTS (SELECT 1 FROM wb_execution_batch WHERE id = 7100001);

INSERT INTO wb_execution_batch (id, batch_name, total_count, done_count, accepted_count, failed_count,
                                 status, progress, last_activity_at, cohort_id, cohort_name, agent_id, agent_name,
                                 creator_id, creator_name, started_at, completed_at)
SELECT 7100002::bigint, 'CAP 综合治疗组合执行 #2',
       5, 3, 2, 0, 'running', 0.6000, NOW() - INTERVAL '4 hours',
       (SELECT id FROM cohort WHERE name LIKE '%抗菌药%' LIMIT 1),
       '抗菌药使用患者群',
       (SELECT id FROM agent WHERE name LIKE '%审方%' LIMIT 1),
       'CAP 综合治疗组合',
       1, '测系统', NOW() - INTERVAL '4 hours', NULL
 WHERE NOT EXISTS (SELECT 1 FROM wb_execution_batch WHERE id = 7100002);
