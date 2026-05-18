-- ============================================================================
-- V13 · 种子数据：默认角色 + 权限点 + 默认 admin 用户
-- ============================================================================

-- 默认角色
INSERT INTO iam_role (id, code, name, description, is_system, sort_order) VALUES
(1, 'super_admin',      '超级管理员',  '系统级，所有权限',                TRUE, 1),
(2, 'admin',             '管理员',     '医院系统管理员',                  TRUE, 10),
(3, 'implementor',       '实施工程师', '负责数据接入/Mapping 配置',       TRUE, 20),
(4, 'chief_pharmacist',  '主任药师',   '全院药师业务权限',                TRUE, 30),
(5, 'pharmacist',        '药师',       '本科室药师业务权限',              TRUE, 40),
(6, 'physician',         '临床医师',   '只读患者+审方决策反馈',           TRUE, 50);

-- 核心权限点
INSERT INTO iam_permission (id, code, name, module, description) VALUES
-- workbench
(101, 'prescription:view',    '查看审方',     'workbench', NULL),
(102, 'prescription:review',  '审方决策',     'workbench', NULL),
(103, 'monitoring:view',      '查看监护',     'workbench', NULL),
(104, 'monitoring:handle',    '处理监护任务', 'workbench', NULL),
(105, 'adr:create',           '上报 ADR',     'workbench', NULL),
(106, 'education:generate',   '生成出院教育', 'workbench', NULL),
-- cdr
(201, 'patient:view',         '查看患者',     'cdr', NULL),
(202, 'patient:export',       '导出患者数据', 'cdr', NULL),
-- cohort
(301, 'cohort:view',          '查看群组',     'cohort', NULL),
(302, 'cohort:manage',        '管理群组',     'cohort', NULL),
(303, 'cohort:execute',       '执行群组任务', 'cohort', NULL),
-- agent
(401, 'agent:view',           '查看智能体',   'agent', NULL),
(402, 'agent:manage',         '配置智能体',   'agent', NULL),
(403, 'agent:publish',        '发布智能体',   'agent', NULL),
-- connector / admin
(501, 'connector:manage',     '管理 Connector', 'connector', NULL),
(502, 'mapping:manage',       '管理 Mapping',  'connector', NULL),
(503, 'dictionary:manage',    '管理字典',     'connector', NULL),
(504, 'data_quality:view',    '数据质量看板', 'connector', NULL),
-- iam
(601, 'iam:user_manage',      '用户管理',     'iam', NULL),
(602, 'iam:role_manage',      '角色管理',     'iam', NULL),
(603, 'iam:dept_manage',      '科室管理',     'iam', NULL),
-- audit
(701, 'audit:view',           '查看审计日志', 'audit', NULL),
(702, 'audit:export',         '导出审计日志', 'audit', NULL),
-- system
(801, 'system:settings',      '系统设置',     'system', NULL);

-- 角色-权限绑定（增量补全到完整版可在管理后台调整）
-- super_admin: 全部
INSERT INTO iam_role_permission (id, role_id, permission_id)
SELECT id, 1, id FROM iam_permission;

-- admin: 除系统设置外的全部
INSERT INTO iam_role_permission (id, role_id, permission_id)
SELECT id + 1000, 2, id FROM iam_permission WHERE code != 'system:settings';

-- implementor: connector/mapping/dictionary/data_quality + 只读
INSERT INTO iam_role_permission (id, role_id, permission_id) VALUES
(2001, 3, 501), (2002, 3, 502), (2003, 3, 503), (2004, 3, 504),
(2005, 3, 201), (2006, 3, 401), (2007, 3, 701);

-- chief_pharmacist: 全药师业务 + 智能体管理
INSERT INTO iam_role_permission (id, role_id, permission_id) VALUES
(3001, 4, 101), (3002, 4, 102), (3003, 4, 103), (3004, 4, 104),
(3005, 4, 105), (3006, 4, 106),
(3007, 4, 201), (3008, 4, 202),
(3009, 4, 301), (3010, 4, 302), (3011, 4, 303),
(3012, 4, 401), (3013, 4, 402), (3014, 4, 403),
(3015, 4, 701);

-- pharmacist: 药师业务 + 群组查看/执行
INSERT INTO iam_role_permission (id, role_id, permission_id) VALUES
(4001, 5, 101), (4002, 5, 102), (4003, 5, 103), (4004, 5, 104),
(4005, 5, 105), (4006, 5, 106),
(4007, 5, 201),
(4008, 5, 301), (4009, 5, 303),
(4010, 5, 401);

-- physician: 只读患者 + 查看审方
INSERT INTO iam_role_permission (id, role_id, permission_id) VALUES
(5001, 6, 101), (5002, 6, 201);

-- 默认管理员账号 (密码: admin123，BCrypt hash 占位)
INSERT INTO iam_user (id, tenant_id, username, password_hash, display_name, status) VALUES
(1, 1, 'admin', '$2a$10$ZX7H7tWp.lZK7N4FYG/2cuMlXFvw1HzGcLPhgQ7m2RnPNDc.b2qIu', '系统管理员', 'active');

INSERT INTO iam_user_role (id, user_id, role_id) VALUES
(1, 1, 1);

-- 默认科室
INSERT INTO iam_dept (id, parent_id, code, name, level, path, sort_order) VALUES
(1,  NULL, 'ROOT',          '协和医院',    1, '/1/',         1),
(10, 1,    'PHARMACY',      '药学部',      2, '/1/10/',     10),
(11, 1,    'CARDIO',        '心血管内科',  2, '/1/11/',     20),
(12, 1,    'NEPHRO',        '肾内科',      2, '/1/12/',     30),
(13, 1,    'ICU',           'ICU',         2, '/1/13/',     40),
(14, 1,    'RESPIRATORY',   '呼吸内科',    2, '/1/14/',     50),
(15, 1,    'INFECTIOUS',    '感染科',      2, '/1/15/',     60),
(16, 1,    'GASTRO',        '消化内科',    2, '/1/16/',     70);

INSERT INTO iam_user_dept (id, user_id, dept_id, is_primary) VALUES
(1, 1, 1, TRUE);
