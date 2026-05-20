-- V37 财务 / 药占比 / 库存周转镜像（财务系统 connector）

CREATE TABLE IF NOT EXISTS cdr_finance_drug_revenue (
  id                  BIGSERIAL PRIMARY KEY,
  date                DATE NOT NULL,
  dept_id             BIGINT,
  drug_id             BIGINT,
  drug_name           VARCHAR(256),
  atc_code            VARCHAR(16),
  is_centralized      BOOLEAN DEFAULT false,
  revenue_cents       BIGINT NOT NULL DEFAULT 0,
  quantity            NUMERIC(12,2),
  source_system       VARCHAR(64),
  synced_at           TIMESTAMPTZ,
  org_id              BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_cfdr_date ON cdr_finance_drug_revenue(date DESC);
CREATE INDEX IF NOT EXISTS idx_cfdr_dept_date ON cdr_finance_drug_revenue(dept_id, date DESC);
COMMENT ON TABLE cdr_finance_drug_revenue IS '药品收入镜像（财务）';

CREATE TABLE IF NOT EXISTS cdr_finance_drug_ratio (
  id                  BIGSERIAL PRIMARY KEY,
  date                DATE NOT NULL,
  dept_id             BIGINT,
  drug_revenue_cents  BIGINT,
  total_revenue_cents BIGINT,
  consumables_cents   BIGINT,
  drug_ratio_pct      NUMERIC(5,4),
  drug_consumables_ratio_pct NUMERIC(5,4),
  source_system       VARCHAR(64),
  synced_at           TIMESTAMPTZ,
  org_id              BIGINT NOT NULL DEFAULT 1,
  UNIQUE(date, dept_id)
);
CREATE INDEX IF NOT EXISTS idx_cfdrr_date ON cdr_finance_drug_ratio(date DESC);
COMMENT ON TABLE cdr_finance_drug_ratio IS '药占比 / 药耗占比镜像';

CREATE TABLE IF NOT EXISTS cdr_inventory_turnover (
  id                      BIGSERIAL PRIMARY KEY,
  date                    DATE NOT NULL,
  drug_id                 BIGINT,
  drug_name               VARCHAR(256),
  stock_value_cents       BIGINT,
  sales_period_cents      BIGINT,
  period_days             INT,
  turnover_days           NUMERIC(8,2),
  near_expiry_value_cents BIGINT DEFAULT 0,
  source_system           VARCHAR(64),
  synced_at               TIMESTAMPTZ,
  org_id                  BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_cit_date ON cdr_inventory_turnover(date DESC);
COMMENT ON TABLE cdr_inventory_turnover IS '药品库存周转镜像';
