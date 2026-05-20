-- V36 CDR 外部镜像表（HIS 床位、床日、业务量）
-- 由外部 Connector 推数据落入；驾驶舱聚合所用。

-- 1. 床日 / 病区状态
CREATE TABLE IF NOT EXISTS cdr_ward_status_daily (
  id                  BIGSERIAL PRIMARY KEY,
  dept_id             BIGINT NOT NULL,
  dept_name           VARCHAR(64),
  ward_code           VARCHAR(32),
  date                DATE NOT NULL,
  total_beds          INT,
  occupied_beds       INT,
  occupancy_pct       NUMERIC(5,4),
  admissions          INT DEFAULT 0,
  discharges          INT DEFAULT 0,
  icu_patients        INT DEFAULT 0,
  critical_patients   INT DEFAULT 0,
  avg_los_day         NUMERIC(5,2),
  source_system       VARCHAR(64),
  source_id           VARCHAR(128),
  synced_at           TIMESTAMPTZ,
  org_id              BIGINT NOT NULL DEFAULT 1,
  UNIQUE(dept_id, date)
);
CREATE INDEX IF NOT EXISTS idx_cwsd_date ON cdr_ward_status_daily(date DESC);
COMMENT ON TABLE cdr_ward_status_daily IS '病区床日 / 床位状态镜像（HIS connector）';

-- 2. 床日统计（DDD/100 床日）
CREATE TABLE IF NOT EXISTS cdr_bed_day_stat (
  id                  BIGSERIAL PRIMARY KEY,
  dept_id             BIGINT NOT NULL,
  date                DATE NOT NULL,
  bed_days            INT NOT NULL DEFAULT 0,
  source_system       VARCHAR(64),
  synced_at           TIMESTAMPTZ,
  org_id              BIGINT NOT NULL DEFAULT 1,
  UNIQUE(dept_id, date)
);
CREATE INDEX IF NOT EXISTS idx_cbds_date ON cdr_bed_day_stat(date DESC);
COMMENT ON TABLE cdr_bed_day_stat IS '床日统计（用于 DDD/100 床日 计算）';

-- 3. 业务量
CREATE TABLE IF NOT EXISTS cdr_business_volume_daily (
  id                  BIGSERIAL PRIMARY KEY,
  date                DATE NOT NULL,
  source              VARCHAR(32) NOT NULL,  -- his_surgery / his_er / his_clinic / lis / pacs
  count_value         INT NOT NULL DEFAULT 0,
  amount_cents        BIGINT DEFAULT 0,
  extension_json      JSONB DEFAULT '{}'::jsonb,
  source_system       VARCHAR(64),
  synced_at           TIMESTAMPTZ,
  org_id              BIGINT NOT NULL DEFAULT 1,
  UNIQUE(date, source)
);
CREATE INDEX IF NOT EXISTS idx_cbvd_date ON cdr_business_volume_daily(date DESC);
COMMENT ON TABLE cdr_business_volume_daily IS '业务量镜像（手术 / 急诊 / 门诊 / LIS / PACS）';
