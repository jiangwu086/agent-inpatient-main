-- V73 · 群组定时执行任务
-- 一个群组可配多个定时任务，每个定时任务可指定多个智能体（如：每天 04:00 跑 A+B+C）。
-- 后端 CohortRefreshScheduler 扩展为同时扫 cohort_schedule，到时间逐个智能体触发 runAgent。

CREATE TABLE IF NOT EXISTS cohort_schedule (
  id              bigserial PRIMARY KEY,
  cohort_id       bigint      NOT NULL REFERENCES cohort(id) ON DELETE CASCADE,
  name            varchar(128) NOT NULL,
  cron            varchar(64)  NOT NULL,
  agent_ids       bigint[]     NOT NULL,
  enabled         boolean      NOT NULL DEFAULT true,
  last_run_at     timestamptz,
  next_run_at     timestamptz,
  created_at      timestamptz  NOT NULL DEFAULT now(),
  created_by      bigint,
  updated_at      timestamptz  NOT NULL DEFAULT now(),
  updated_by      bigint,
  deleted_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_cohort_schedule_cohort ON cohort_schedule (cohort_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_cohort_schedule_due    ON cohort_schedule (next_run_at)
  WHERE enabled = true AND deleted_at IS NULL;
