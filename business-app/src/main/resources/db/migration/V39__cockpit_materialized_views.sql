-- V39 驾驶舱物化视图（合同 §2.10.5 + ADR D17）
-- 三视图：mv_cockpit_director / mv_cockpit_hospital / mv_cockpit_operations
-- 应用层每小时 REFRESH MATERIALIZED VIEW CONCURRENTLY，凌晨 2 点全量。Redis 缓存 60s。

-- ────────────────────────────────────────────────────────────────────
-- 1. Director 主任视图（药剂科）
-- ────────────────────────────────────────────────────────────────────
DROP MATERIALIZED VIEW IF EXISTS mv_cockpit_director;
CREATE MATERIALIZED VIEW mv_cockpit_director AS
WITH today AS (SELECT current_date AS d),
month AS (SELECT date_trunc('month', current_date)::date AS first_day,
                  (date_trunc('month', current_date) + interval '1 month - 1 day')::date AS last_day)
SELECT
  1::bigint AS org_id,
  current_date AS as_of,
  NOW() AS generated_at,

  -- 今日实时
  (SELECT count(*) FROM prescription_review WHERE created_at::date = current_date AND deleted_at IS NULL) AS today_review,
  (SELECT count(*) FROM prescription_review WHERE created_at::date = current_date AND review_status IN ('amendment_requested','rejected') AND deleted_at IS NULL) AS today_intercepted,
  (SELECT count(*) FROM agent_execution WHERE started_at::date = current_date) AS today_agent_calls,

  -- 月度累计
  (SELECT count(*) FROM prescription_review WHERE created_at::date >= (SELECT first_day FROM month) AND deleted_at IS NULL) AS month_review,
  (SELECT count(*) FROM prescription_review WHERE created_at::date >= (SELECT first_day FROM month) AND review_status = 'approved' AND deleted_at IS NULL) AS month_approved,
  (SELECT count(*) FROM adr_report WHERE created_at::date >= (SELECT first_day FROM month) AND deleted_at IS NULL) AS month_adr,

  -- 拦截节省（业务规则配置，默认 85 元/次）
  (SELECT count(*) FROM prescription_review WHERE created_at::date >= (SELECT first_day FROM month) AND review_status IN ('amendment_requested','rejected') AND deleted_at IS NULL) * 85 AS saved_cost_yuan,

  -- 风险分布
  (SELECT count(*) FROM cdr_patient_ext WHERE risk_level = 'high') AS high_risk_patients,
  (SELECT count(*) FROM cdr_patient_ext WHERE risk_level = 'medium') AS medium_risk_patients
;
CREATE UNIQUE INDEX IF NOT EXISTS uk_mv_cockpit_director_org ON mv_cockpit_director(org_id);

-- ────────────────────────────────────────────────────────────────────
-- 2. Hospital 院领导视图
-- ────────────────────────────────────────────────────────────────────
DROP MATERIALIZED VIEW IF EXISTS mv_cockpit_hospital;
CREATE MATERIALIZED VIEW mv_cockpit_hospital AS
WITH month AS (SELECT date_trunc('month', current_date)::date AS first_day)
SELECT
  1::bigint AS org_id,
  current_date AS as_of,
  NOW() AS generated_at,

  -- 当日运营（业务库）
  (SELECT count(*) FROM cdr_encounter WHERE status = 'in_progress' AND deleted_at IS NULL) AS in_patients,
  (SELECT count(*) FROM cdr_encounter WHERE admitted_at::date = current_date) AS admission_today,
  (SELECT count(*) FROM cdr_encounter WHERE discharged_at::date = current_date) AS discharge_today,

  -- 床位（外部接入）
  (SELECT coalesce(sum(total_beds), 0) FROM cdr_ward_status_daily WHERE date = current_date) AS total_beds,
  (SELECT coalesce(sum(occupied_beds), 0) FROM cdr_ward_status_daily WHERE date = current_date) AS occupied_beds,
  (SELECT coalesce(avg(occupancy_pct), 0)::numeric(5,4) FROM cdr_ward_status_daily WHERE date = current_date) AS bed_occupancy_pct,
  (SELECT coalesce(avg(avg_los_day), 0)::numeric(5,2) FROM cdr_ward_status_daily WHERE date = current_date) AS avg_los_day,
  (SELECT coalesce(sum(icu_patients), 0) FROM cdr_ward_status_daily WHERE date = current_date) AS icu_patients,

  -- 药品安全
  (SELECT count(*) FROM adr_report WHERE created_at::date = current_date AND deleted_at IS NULL) AS today_adr,

  -- AI 价值
  (SELECT coalesce(sum(invocations), 0) FROM agent_daily_stat WHERE stat_date >= (SELECT first_day FROM month)) AS month_ai_calls,
  (SELECT coalesce(sum(accepted), 0) FROM agent_daily_stat WHERE stat_date >= (SELECT first_day FROM month)) AS month_ai_accepted,

  -- 财务（外部）
  (SELECT coalesce(sum(revenue_cents), 0) FROM cdr_finance_drug_revenue WHERE date >= (SELECT first_day FROM month)) AS month_drug_revenue_cents,
  (SELECT coalesce(avg(drug_ratio_pct), 0)::numeric(5,4) FROM cdr_finance_drug_ratio WHERE date >= (SELECT first_day FROM month)) AS drug_ratio_pct,

  -- 业务量（外部）
  (SELECT coalesce(sum(count_value), 0) FROM cdr_business_volume_daily WHERE date = current_date AND source = 'his_surgery') AS surgery_today,
  (SELECT coalesce(sum(count_value), 0) FROM cdr_business_volume_daily WHERE date = current_date AND source = 'his_er') AS er_today,
  (SELECT coalesce(sum(count_value), 0) FROM cdr_business_volume_daily WHERE date = current_date AND source = 'his_clinic') AS clinic_today
;
CREATE UNIQUE INDEX IF NOT EXISTS uk_mv_cockpit_hospital_org ON mv_cockpit_hospital(org_id);

-- ────────────────────────────────────────────────────────────────────
-- 3. Operations 运营视图
-- ────────────────────────────────────────────────────────────────────
DROP MATERIALIZED VIEW IF EXISTS mv_cockpit_operations;
CREATE MATERIALIZED VIEW mv_cockpit_operations AS
WITH days30 AS (SELECT current_date - interval '30 days' AS d),
month AS (SELECT date_trunc('month', current_date)::date AS first_day)
SELECT
  1::bigint AS org_id,
  current_date AS as_of,
  NOW() AS generated_at,

  (SELECT coalesce(sum(invocations), 0) FROM agent_daily_stat WHERE stat_date >= (SELECT d::date FROM days30)) AS total_calls_30d,
  (SELECT count(*) FROM agent WHERE status = 'active' AND deleted_at IS NULL) AS active_agents,
  (SELECT coalesce(sum(tokens_in_total), 0) FROM agent_daily_stat WHERE stat_date >= (SELECT first_day FROM month)) AS month_tokens_in,
  (SELECT coalesce(sum(tokens_out_total), 0) FROM agent_daily_stat WHERE stat_date >= (SELECT first_day FROM month)) AS month_tokens_out,
  (SELECT coalesce(sum(cost_cents), 0) FROM agent_daily_stat WHERE stat_date >= (SELECT first_day FROM month)) AS month_cost_cents,
  (SELECT count(*) FROM sys_alert WHERE status = 'active' AND level = 'critical') AS active_p0_alerts,
  (SELECT count(*) FROM sys_alert WHERE status = 'active' AND level = 'warning') AS active_p1_alerts
;
CREATE UNIQUE INDEX IF NOT EXISTS uk_mv_cockpit_operations_org ON mv_cockpit_operations(org_id);

COMMENT ON MATERIALIZED VIEW mv_cockpit_director   IS '驾驶舱 · 主任视图（B7，1h refresh）';
COMMENT ON MATERIALIZED VIEW mv_cockpit_hospital   IS '驾驶舱 · 院领导视图（B7，1h refresh）';
COMMENT ON MATERIALIZED VIEW mv_cockpit_operations IS '驾驶舱 · 运营视图（B7，1h refresh）';
