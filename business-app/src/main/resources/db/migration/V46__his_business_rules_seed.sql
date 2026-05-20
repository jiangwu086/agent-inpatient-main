-- ============================================================================
-- V46 · HIS 集成业务规则 seed + 权限点
-- 详见 docs/data-model.md §0.5 / §A10
-- ============================================================================

-- 1. HIS 集成业务规则
INSERT INTO sys_config (section, config_key, value_json, description) VALUES
  ('his_integration', 'sso_signoff_ticket_retention_days', '30', 'SSO 票据明文保留 30 天，之后清除'),
  ('his_integration', 'push_retry_max', '5', '回写最多重试 5 次进入死信'),
  ('his_integration', 'push_retry_intervals_sec', '"60,300,1800,7200,43200"', '指数退避: 1min/5min/30min/2h/12h'),
  ('his_integration', 'evidence_retention_years', '5', '医保抽查证据保留 5 年'),
  ('his_integration', 'pharmacist_decision_timeout_hours', '4', '药师 4 小时未签字超时'),
  ('his_integration', 'physician_reply_timeout_hours', '24', '医生 24 小时未回复超时'),
  ('his_integration', 'his_writeback_endpoint_base', '"http://his.hospital.local/api/v2"', 'HIS 回写 base url'),
  ('his_integration', 'nmpa_submit_endpoint', '"https://nmpa-adr.example.cn/api/v1/submit"', 'NMPA ADR 上报地址')
ON CONFLICT (section, config_key, org_id) DO NOTHING;

-- 2. HIS 集成权限点（注意 iam_permission.id 是 BIGINT PRIMARY KEY，需要显式给值）
INSERT INTO iam_permission (id, code, name, module, group_name, category, risk, description) VALUES
  (900, 'signoff:pharmacist', '药师签字',           'his', 'HIS 集成', 'data',  'medium', '药师对 AI 标红决策签字'),
  (901, 'billing:view',        '查看 15 元加收',     'his', 'HIS 集成', 'data',  'medium', '查看加收记录 / 月度报表'),
  (902, 'billing:retry',       '加收重试',            'his', 'HIS 集成', 'admin', 'high',   '管理员手动重试加收 HIS 推送'),
  (903, 'his:push_manage',     'HIS 推送管理',        'his', 'HIS 集成', 'admin', 'high',   '查看 push log / 死信处理'),
  (904, 'adr:submit_nmpa',     'ADR 上报国家系统',     'his', 'HIS 集成', 'data',  'high',   '触发 NMPA 上报'),
  (905, 'evidence:export',     '证据包导出',          'his', 'HIS 集成', 'admin', 'high',   '医保抽查证据包导出')
ON CONFLICT (id) DO NOTHING;

-- 3. super_admin / admin / chief_pharmacist / pharmacist 绑权限
--    id 计算：900000 + role_id * 1000 + (permission_id - 900) 保证唯一
INSERT INTO iam_role_permission (id, role_id, permission_id)
  SELECT 900000 + r.id * 1000 + (p.id - 900), r.id, p.id
    FROM iam_role r
    CROSS JOIN iam_permission p
   WHERE p.id BETWEEN 900 AND 905
     AND (
       (r.code = 'super_admin')
       OR (r.code = 'admin')
       OR (r.code IN ('chief_pharmacist','pharmacist') AND p.code IN ('signoff:pharmacist','billing:view'))
     )
     AND NOT EXISTS (
       SELECT 1 FROM iam_role_permission rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
     );
