-- V38 合规事件 + 安全事件镜像

CREATE TABLE IF NOT EXISTS cdr_compliance_event (
  id              BIGSERIAL PRIMARY KEY,
  date            DATE NOT NULL,
  category        VARCHAR(32) NOT NULL,
  event_type      VARCHAR(32),
  passed          BOOLEAN,
  count_value     INT DEFAULT 0,
  detail_json     JSONB,
  source_system   VARCHAR(64),
  synced_at       TIMESTAMPTZ,
  org_id          BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_cce_date_category ON cdr_compliance_event(date DESC, category);
COMMENT ON TABLE cdr_compliance_event IS '合规事件镜像（抗菌合理性、麻精、专项点评等）';

CREATE TABLE IF NOT EXISTS sys_security_event_mirror (
  id              BIGSERIAL PRIMARY KEY,
  occurred_at     TIMESTAMPTZ NOT NULL,
  event_type      VARCHAR(32),
  severity        VARCHAR(16) CHECK (severity IN ('info','warning','critical')),
  source          VARCHAR(64),
  user_id         BIGINT,
  ip              VARCHAR(45),
  description     TEXT,
  detail_json     JSONB,
  source_system   VARCHAR(64),
  synced_at       TIMESTAMPTZ,
  org_id          BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_sse_time_sev ON sys_security_event_mirror(occurred_at DESC, severity);
COMMENT ON TABLE sys_security_event_mirror IS '外部安全事件镜像（SOC/WAF/firewall/HIDS）';

-- 新增权限点：connector 内部推数据
INSERT INTO iam_permission (id, code, name, module, description) VALUES
  (820, 'connector:internal', '内部数据 Connector 推送', 'connector', '只允许 connector 系统账号调用 _internal API')
ON CONFLICT (id) DO NOTHING;

INSERT INTO iam_role_permission (id, role_id, permission_id)
  SELECT p.id, 1, p.id FROM iam_permission p
  WHERE p.code = 'connector:internal'
    AND NOT EXISTS (
      SELECT 1 FROM iam_role_permission rp WHERE rp.role_id = 1 AND rp.permission_id = p.id
    );

INSERT INTO iam_permission (id, code, name, module, description) VALUES
  (821, 'cockpit:view', '驾驶舱查看', 'cockpit', '主任 / 院领导 / 运营驾驶舱')
ON CONFLICT (id) DO NOTHING;

INSERT INTO iam_role_permission (id, role_id, permission_id)
  SELECT p.id, 1, p.id FROM iam_permission p
  WHERE p.code = 'cockpit:view'
    AND NOT EXISTS (
      SELECT 1 FROM iam_role_permission rp WHERE rp.role_id = 1 AND rp.permission_id = p.id
    );
INSERT INTO iam_role_permission (id, role_id, permission_id)
  SELECT p.id + 1000, 2, p.id FROM iam_permission p
  WHERE p.code = 'cockpit:view'
    AND NOT EXISTS (
      SELECT 1 FROM iam_role_permission rp WHERE rp.role_id = 2 AND rp.permission_id = p.id
    );
