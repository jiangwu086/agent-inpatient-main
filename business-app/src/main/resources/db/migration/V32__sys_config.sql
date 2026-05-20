-- V32 系统配置 / LLM Endpoint / SSO / SMS 模板 / 备份 / 集群 / License
-- 详见 docs/data-model.md §2.10 + §A10

-- 1. 通用 k-v 配置
CREATE TABLE sys_config (
  id              BIGSERIAL PRIMARY KEY,
  section         VARCHAR(32) NOT NULL,
  config_key      VARCHAR(64) NOT NULL,
  value_json      JSONB NOT NULL,
  encrypted       BOOLEAN DEFAULT false,
  version_num     INT DEFAULT 0,
  description     TEXT,
  updated_by      BIGINT,
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  org_id          BIGINT NOT NULL DEFAULT 1,
  UNIQUE(section, config_key, org_id)
);
CREATE INDEX idx_sc_section ON sys_config(section);

INSERT INTO sys_config (section, config_key, value_json, description) VALUES
  ('business_rule', 'pharmacy_service_fee_yuan', '15', '15 元/床日临床药学服务费'),
  ('business_rule', 'pharmacy_service_fee_cap_30d', '90', '住院 30 天内累计封顶'),
  ('business_rule', 'pharmacy_service_fee_cap_total', '150', '超 30 天累计封顶'),
  ('business_rule', 'average_intercept_save_yuan', '85', '每次拦截节省单价（驾驶舱 savedCostYuan 用）'),
  ('password', 'min_length', '8', NULL),
  ('password', 'require_special_char', 'true', NULL),
  ('password', 'expire_days', '90', NULL),
  ('password', 'max_fail_attempts', '5', NULL),
  ('security', 'audit_retention_days', '1825', '5 年'),
  ('security', 'session_timeout_minutes', '480', '8 小时'),
  ('backup', 'auto_backup_cron', '"0 2 * * *"', '凌晨 2 点'),
  ('backup', 'retention_days', '30', NULL),
  ('system', 'product_name', '"院内 AI 药师工作平台"', NULL),
  ('system', 'product_code', '"agent-inpatient"', NULL),
  ('system', 'version', '"1.0.0"', NULL),
  ('system', 'deploy_mode', '"on-premise"', NULL),
  ('system', 'chip_platform', '"x86_64"', NULL)
ON CONFLICT DO NOTHING;

-- 2. LLM Endpoint
CREATE TABLE sys_llm_endpoint (
  id                          BIGSERIAL PRIMARY KEY,
  code                        VARCHAR(64) NOT NULL UNIQUE,
  name                        VARCHAR(128) NOT NULL,
  provider                    VARCHAR(32) NOT NULL,
  endpoint                    VARCHAR(256) NOT NULL,
  api_key_encrypted           VARCHAR(512),
  model                       VARCHAR(64) NOT NULL,
  context_length              INT,
  gpu_count                   INT,
  gpu_type                    VARCHAR(32),
  is_default                  BOOLEAN DEFAULT false,
  is_embedding                BOOLEAN DEFAULT false,
  unit_price_cents_per_1k_in  INT DEFAULT 0,
  unit_price_cents_per_1k_out INT DEFAULT 0,
  rate_limit_qpm              INT,
  timeout_seconds             INT DEFAULT 60,
  status                      VARCHAR(16) DEFAULT 'active'
    CHECK (status IN ('active','standby','inactive')),
  last_health_at              TIMESTAMPTZ,
  last_health_status          VARCHAR(16)
    CHECK (last_health_status IS NULL OR last_health_status IN ('healthy','degraded','down')),
  last_health_message         TEXT,
  created_at                  TIMESTAMPTZ DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ DEFAULT NOW(),
  deleted_at                  TIMESTAMPTZ,
  org_id                      BIGINT NOT NULL DEFAULT 1
);

INSERT INTO sys_llm_endpoint (code, name, provider, endpoint, model, context_length, gpu_count, gpu_type, is_default, status)
VALUES
  ('qwen-72b', 'Qwen2.5-72B-AWQ', 'vllm', 'http://vllm:8000/v1', 'qwen2.5-72b-instruct-awq', 32768, 4, 'A800-80G', true, 'active'),
  ('qwen-32b', 'Qwen2.5-32B', 'vllm', 'http://vllm:8000/v1', 'qwen2.5-32b-instruct', 32768, 2, 'A800-80G', false, 'standby'),
  ('bge-m3', 'BGE-M3', 'vllm', 'http://embed:8000/v1', 'bge-m3', 8192, 1, 'A10', true, 'active')
ON CONFLICT (code) DO NOTHING;

UPDATE sys_llm_endpoint SET is_embedding = true WHERE code = 'bge-m3';

-- 3. SSO Provider
CREATE TABLE sys_sso_provider (
  id              BIGSERIAL PRIMARY KEY,
  code            VARCHAR(32) NOT NULL UNIQUE,
  name            VARCHAR(64) NOT NULL,
  provider_type   VARCHAR(16) NOT NULL CHECK (provider_type IN ('cas','oauth2','oidc','ldap','dingtalk','wecom','sso')),
  enabled         BOOLEAN DEFAULT false,
  domain          VARCHAR(256),
  config_json     JSONB NOT NULL DEFAULT '{}',
  bound_users     INT DEFAULT 0,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ,
  org_id          BIGINT NOT NULL DEFAULT 1
);

-- 4. SMS Template
CREATE TABLE sys_sms_template (
  id              BIGSERIAL PRIMARY KEY,
  code            VARCHAR(32) NOT NULL UNIQUE,
  name            VARCHAR(64) NOT NULL,
  channel         VARCHAR(16) NOT NULL CHECK (channel IN ('sms','dingtalk','wecom','email','webhook')),
  target          VARCHAR(64),
  body            TEXT NOT NULL,
  enabled         BOOLEAN DEFAULT true,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  org_id          BIGINT NOT NULL DEFAULT 1
);

-- 5. Backup History
CREATE TABLE sys_backup_history (
  id              BIGSERIAL PRIMARY KEY,
  started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at    TIMESTAMPTZ,
  size_mb         BIGINT,
  duration_sec    INT,
  status          VARCHAR(16) DEFAULT 'pending'
    CHECK (status IN ('pending','running','succeeded','failed')),
  backup_target   VARCHAR(256),
  error_message   TEXT,
  triggered_by    VARCHAR(16) DEFAULT 'cron' CHECK (triggered_by IN ('cron','manual')),
  created_by      BIGINT,
  org_id          BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX idx_sbh_started ON sys_backup_history(started_at DESC);

-- 6. Cluster Node
CREATE TABLE sys_cluster_node (
  id                  BIGSERIAL PRIMARY KEY,
  host                VARCHAR(128) NOT NULL,
  ip                  VARCHAR(45),
  role                VARCHAR(32),
  status              VARCHAR(16) DEFAULT 'healthy'
    CHECK (status IN ('healthy','degraded','down','unknown')),
  uptime_started_at   TIMESTAMPTZ,
  last_heartbeat_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  app_version         VARCHAR(32),
  metadata_json       JSONB,
  org_id              BIGINT NOT NULL DEFAULT 1,
  UNIQUE(host, role)
);
CREATE INDEX idx_scn_status ON sys_cluster_node(status, last_heartbeat_at DESC);

-- 新增权限点（B6）
INSERT INTO iam_permission (id, code, name, module, description) VALUES
  (810, 'system:settings_manage', '系统设置管理',   'system', '设置 LLM/SSO/SMTP/SMS/Backup'),
  (811, 'system:monitor_view',    '查看监控告警',   'system', '监控快照 + 告警列表/处置')
ON CONFLICT (id) DO NOTHING;

-- super_admin 自动获得（id=1）
INSERT INTO iam_role_permission (id, role_id, permission_id)
  SELECT p.id, 1, p.id FROM iam_permission p
  WHERE p.code IN ('system:settings_manage','system:monitor_view')
    AND NOT EXISTS (
      SELECT 1 FROM iam_role_permission rp WHERE rp.role_id = 1 AND rp.permission_id = p.id
    );
INSERT INTO iam_role_permission (id, role_id, permission_id)
  SELECT p.id + 1000, 2, p.id FROM iam_permission p
  WHERE p.code IN ('system:monitor_view')
    AND NOT EXISTS (
      SELECT 1 FROM iam_role_permission rp WHERE rp.role_id = 2 AND rp.permission_id = p.id
    );

-- 7. License
CREATE TABLE sys_license (
  id                  BIGSERIAL PRIMARY KEY,
  license_key_hash    VARCHAR(128) NOT NULL,
  organization        VARCHAR(128) NOT NULL,
  issued_to           VARCHAR(128),
  bed_count           INT,
  module_codes_json   JSONB,
  issued_at           DATE,
  expires_at          DATE,
  status              VARCHAR(16) DEFAULT 'active'
    CHECK (status IN ('active','expired','revoked')),
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  org_id              BIGINT NOT NULL DEFAULT 1
);
