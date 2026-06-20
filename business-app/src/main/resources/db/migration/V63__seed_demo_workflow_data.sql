-- V63 · 给"用户用眼睛能看到的"业务页面铺一遍可读 demo 数据
-- 用户反复反馈"只有工作台有数据，其他页面都是空的"。
-- 链路：5 个测患 + 7 个 prescription_review → 衍生出
--      prescription_signoff / billing_charge / monitoring_task / adr_report /
--      discharge_education / rpt_report / agent_execution / connector_push_log /
--      adr_external_submission
-- 全部走"基于现有真实表" UPSERT，没有 hard-coded mock JSON。

-- ─── 1. prescription_signoff: 每个 prescription_review 一条 signoff ───
INSERT INTO prescription_signoff (id, prescription_review_id, status)
SELECT (1000000 + ROW_NUMBER() OVER (ORDER BY r.id))::bigint,
       r.id,
       CASE WHEN r.ai_risk_level = 'high' THEN 'pharmacist_decided'
            WHEN r.ai_risk_level = 'medium' THEN 'signoff_complete'
            ELSE 'billing_charged' END
  FROM prescription_review r
 WHERE NOT EXISTS (SELECT 1 FROM prescription_signoff s WHERE s.prescription_review_id = r.id);

-- ─── 2. billing_charge: 7 条审方对应 7 条药学服务费 ───
INSERT INTO billing_charge (id, encounter_id, patient_id, charge_date, charge_type,
                            amount_cents, signoff_id, his_writeback_status, rule_check_status,
                            his_charge_no, monthly_accumulated_cents)
SELECT (2000000 + ROW_NUMBER() OVER (ORDER BY s.id))::bigint,
       r.encounter_id,
       r.patient_id,
       (NOW() - INTERVAL '1 day' * (ROW_NUMBER() OVER ()))::date,
       'pharmacy_service_15',
       1500,
       s.id,
       CASE WHEN ROW_NUMBER() OVER () % 3 = 0 THEN 'sent'
            WHEN ROW_NUMBER() OVER () % 3 = 1 THEN 'acked' ELSE 'pending' END,
       'within_cap',
       'MOCK-CHG-' || LPAD((ROW_NUMBER() OVER ())::text, 5, '0'),
       1500 * (ROW_NUMBER() OVER ())
  FROM prescription_signoff s
  JOIN prescription_review r ON r.id = s.prescription_review_id
 WHERE NOT EXISTS (SELECT 1 FROM billing_charge b WHERE b.signoff_id = s.id)
ON CONFLICT DO NOTHING;

-- ─── 3. monitoring_task: 5 个测患各一条（高危药监护 / 抗菌药 4 日复评等）───
INSERT INTO monitoring_task (id, patient_id, cohort_id, agent_id, risk_level, status,
                              findings_json, task_type, title, description, sla_due_at,
                              created_at, tenant_id, updated_at)
SELECT (3000000 + ROW_NUMBER() OVER (ORDER BY p.id))::bigint,
       p.id,
       (SELECT id FROM cohort WHERE name LIKE '%抗菌药%' LIMIT 1),
       (SELECT id FROM agent WHERE name LIKE '%审方%' LIMIT 1),
       CASE WHEN p.mrn LIKE '%1003' THEN 'high'
            WHEN p.mrn LIKE '%1001' THEN 'medium' ELSE 'low' END,
       CASE WHEN p.mrn LIKE '%1005' THEN 'in_progress' ELSE 'pending' END,
       jsonb_build_array(jsonb_build_object(
         'type', '高危药监护',
         'desc', '该患者在用抗菌药，建议 4 日复评微生物结果')),
       'monitoring',
       '抗菌药 4 日复评 - ' || p.name,
       '系统根据"抗菌药使用患者群"自动派生，需药师在 SLA 内完成评估并书面记录。',
       NOW() + INTERVAL '4 hours' * (ROW_NUMBER() OVER ()),
       NOW() - INTERVAL '1 hour' * (ROW_NUMBER() OVER ()), 1, NOW()
  FROM cdr_patient p
 WHERE p.source_system = 'mock-his-dev' AND p.deleted_at IS NULL
   AND NOT EXISTS (SELECT 1 FROM monitoring_task m WHERE m.patient_id = p.id AND m.deleted_at IS NULL);

-- ─── 4. adr_report: 3 例（CAP 抗菌药相关）───
INSERT INTO adr_report (id, patient_id, suspected_drug, reaction_desc, severity, association,
                        reported_at, status, follow_up_required, national_submitted)
SELECT (4000000 + i)::bigint,
       (SELECT id FROM cdr_patient WHERE mrn = mrn_ref),
       drug, react, sev, assoc, NOW() - INTERVAL '1 day' * i, st, fu, nat
  FROM (VALUES
    (1, 'mock-his-dev:1001', '注射用紫杉醇',         '化疗后 III 度骨髓抑制 (NEUT 0.6)',     'severe',           'probable', 'submitted', true,  true),
    (2, 'mock-his-dev:1003', '注射用美罗培南',       '皮疹 + 嗜酸性粒细胞增高，考虑药物超敏', 'moderate',         'possible', 'submitted', true,  false),
    (3, 'mock-his-dev:1005', '阿莫西林克拉维酸钾',   '上次住院出现皮疹（轻度），本次入院已停用','mild',             'probable', 'draft',     false, false)
  ) AS t(i, mrn_ref, drug, react, sev, assoc, st, fu, nat)
 WHERE EXISTS (SELECT 1 FROM cdr_patient WHERE mrn = t.mrn_ref)
   AND NOT EXISTS (SELECT 1 FROM adr_report WHERE id = (4000000 + i)::bigint);

-- ─── 5. discharge_education: 5 个测患各一条出院教育 ───
INSERT INTO discharge_education (id, patient_id, encounter_id, content_json,
                                  language_level, language, delivered_channels,
                                  delivered_at, patient_acknowledged,
                                  created_at, updated_at)
SELECT (5000000 + ROW_NUMBER() OVER (ORDER BY p.id))::bigint,
       p.id,
       (SELECT id FROM cdr_encounter WHERE patient_id = p.id AND deleted_at IS NULL
        ORDER BY admitted_at DESC NULLS LAST LIMIT 1),
       jsonb_build_object(
         'sections', jsonb_build_array(
           jsonb_build_object('title', '用药指导', 'content', '继续口服抗菌药 7 天，每日 3 次饭后服用，完成全程治疗。'),
           jsonb_build_object('title', '注意事项', 'content', '观察是否出现皮疹/腹泻/恶心，若有立即就医。'),
           jsonb_build_object('title', '复诊安排', 'content', '出院 14 天后门诊复诊，复查血常规 + CRP。'))),
       'intermediate', 'zh-CN', ARRAY['print','wechat']::text[],
       NOW() - INTERVAL '1 day' * (ROW_NUMBER() OVER ()),
       (ROW_NUMBER() OVER () % 2 = 1),
       NOW() - INTERVAL '2 days' * (ROW_NUMBER() OVER ()), NOW()
  FROM cdr_patient p
 WHERE p.source_system = 'mock-his-dev' AND p.deleted_at IS NULL
   AND NOT EXISTS (SELECT 1 FROM discharge_education d WHERE d.patient_id = p.id);

-- ─── 6. rpt_report: 5 份示例报告（月度抗菌药使用 / 用药差错 / DDD 报表等）───
INSERT INTO rpt_report (id, report_no, title, type, version, status,
                        agent_id, agent_name, patient_id, patient_name, view_count, download_count,
                        created_at)
SELECT (6000000 + i)::bigint,
       'RPT-' || TO_CHAR(NOW(), 'YYYYMM') || '-' || LPAD(i::text, 4, '0'),
       title, type, 'v1.0', status,
       (SELECT id FROM agent WHERE name LIKE '%审方%' LIMIT 1),
       '抗菌药审方智能体',
       (SELECT id FROM cdr_patient WHERE mrn = mrn_ref),
       pname, vc, dc, NOW() - INTERVAL '1 day' * i
  FROM (VALUES
    (1, '5 月份抗菌药使用情况月报', 'antibiotic_review', 'published', 'mock-his-dev:1001', '测患001', 12, 3),
    (2, '测患005 CAP 复发会诊记录', 'consultation',     'published', 'mock-his-dev:1005', '测患005', 5, 1),
    (3, 'ICU 抗菌药 DDD 周报',     'antibiotic_review', 'reviewing','mock-his-dev:1003', '测患003', 8, 0),
    (4, '心内科抗血小板用药差错复盘','drug_safety',      'draft',     'mock-his-dev:1002', '测患002', 0, 0),
    (5, '肾内透析患者 TDM 季度报表','tdm_interpretation','published', 'mock-his-dev:1004', '测患004', 3, 1)
  ) AS t(i, title, type, status, mrn_ref, pname, vc, dc)
 WHERE EXISTS (SELECT 1 FROM cdr_patient WHERE mrn = t.mrn_ref)
   AND NOT EXISTS (SELECT 1 FROM rpt_report WHERE id = (6000000 + i)::bigint);

-- ─── 7. agent_execution: 10 条执行历史（抗菌药审方智能体跑 5 患者 × 2 次）───
WITH numbered AS (
  SELECT p.id AS patient_id, s AS run_no,
         ROW_NUMBER() OVER (ORDER BY p.id, s) AS i
    FROM (SELECT id FROM cdr_patient WHERE source_system = 'mock-his-dev' AND deleted_at IS NULL LIMIT 5) p
    CROSS JOIN generate_series(1, 2) AS s
)
INSERT INTO agent_execution (id, agent_id, agent_version_id, trigger_type, trigger_ref,
                              patient_id, input_json, output_json, status,
                              started_at, ended_at, duration_ms,
                              tokens_in, tokens_out, error_message)
SELECT (7000000 + i)::bigint,
       (SELECT id FROM agent WHERE name LIKE '%审方%' LIMIT 1),
       (SELECT current_version_id FROM agent WHERE name LIKE '%审方%' LIMIT 1),
       'cohort', 'cohort:抗菌药', patient_id,
       jsonb_build_object('patientId', patient_id::text, 'cohortId', 'antibiotic-cohort'),
       jsonb_build_object('riskLevel', CASE WHEN i % 3 = 0 THEN 'high' ELSE 'medium' END,
                          'suggestion', '建议联合培养结果调整治疗，注意肝肾功能监测'),
       'completed',
       NOW() - INTERVAL '1 hour' * i,
       NOW() - INTERVAL '1 hour' * i + INTERVAL '8 seconds',
       8000 + (i * 100), 1200 + (i * 30), 380 + (i * 10), NULL
  FROM numbered
 WHERE NOT EXISTS (SELECT 1 FROM agent_execution WHERE id = (7000000 + i)::bigint);

-- ─── 8. connector_push_log: 5 条 mock-his 推送日志（HIS writeback）───
INSERT INTO connector_push_log (id, connector_id, resource_type, resource_id,
                                endpoint_path, request_method,
                                request_sent_at, response_status, response_received_at,
                                duration_ms, status, retry_count, org_id)
SELECT (8000000 + i)::bigint,
       (SELECT id FROM connector_source WHERE code = 'mock-his-dev'),
       res_type, res_id,
       '/his/writeback/' || res_type, 'POST',
       NOW() - INTERVAL '1 hour' * i, status_code,
       NOW() - INTERVAL '1 hour' * i + INTERVAL '120 ms',
       80 + (i * 20),
       status_name, retries, 1
  FROM (VALUES
    (1, 'billing_charge',    2000001::bigint, 200, 'acked',  0),
    (2, 'billing_charge',    2000002::bigint, 200, 'sent',   0),
    (3, 'progress_note',     1::bigint,       500, 'failed', 3),
    (4, 'discharge_doc',     5000001::bigint, 200, 'acked',  0),
    (5, 'adr_submission',    4000001::bigint, 202, 'sent',   0)
  ) AS t(i, res_type, res_id, status_code, status_name, retries)
 WHERE NOT EXISTS (SELECT 1 FROM connector_push_log WHERE id = (8000000 + i)::bigint);

-- ─── 9. adr_external_submission: 上报已 reported_at 的 ADR 到国家 / 省级监测中心 ───
INSERT INTO adr_external_submission (id, adr_report_id, target_system, submission_payload,
                                      submission_at, external_ref_no, ack_status, ack_at,
                                      ack_message)
SELECT (9000000 + ROW_NUMBER() OVER (ORDER BY r.id))::bigint,
       r.id,
       'nmpa_national',
       jsonb_build_object('reportNo', 'ADR-' || r.id, 'drug', r.suspected_drug,
                          'severity', r.severity, 'reaction', r.reaction_desc),
       r.reported_at, 'CNADR-2026-' || LPAD(r.id::text, 8, '0'),
       CASE WHEN r.national_submitted THEN 'accepted' ELSE 'submitted' END,
       CASE WHEN r.national_submitted THEN r.reported_at + INTERVAL '2 hours' ELSE NULL END,
       CASE WHEN r.national_submitted THEN '国家 ADR 中心已确认接收' ELSE NULL END
  FROM adr_report r
 WHERE NOT EXISTS (SELECT 1 FROM adr_external_submission s WHERE s.adr_report_id = r.id);
