import { Table, Space, Button, Tag } from 'antd';
import { PlusOutlined, CheckOutlined, MinusOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, Metric } from '@/components/ui';

const roles = [
  { code: 'super_admin',      name: '超级管理员',   isSystem: true,  users: 0 },
  { code: 'admin',            name: '管理员',       isSystem: true,  users: 1 },
  { code: 'implementor',      name: '实施工程师',   isSystem: true,  users: 1 },
  { code: 'chief_pharmacist', name: '主任药师',     isSystem: true,  users: 1 },
  { code: 'pharmacist',       name: '药师',         isSystem: true,  users: 4 },
  { code: 'physician',        name: '临床医师',     isSystem: true,  users: 12 },
];

const permissionMatrix = [
  { code: 'prescription:view',    name: '查看审方',       admin: 'full',    chief: 'full',    pharm: 'full',    impl: 'view',  physician: 'view' },
  { code: 'prescription:review',  name: '审方决策',       admin: 'full',    chief: 'full',    pharm: 'full',    impl: 'no',    physician: 'no' },
  { code: 'monitoring:handle',    name: '处理监护任务',   admin: 'full',    chief: 'full',    pharm: 'full',    impl: 'no',    physician: 'no' },
  { code: 'patient:view',         name: '查看患者',       admin: 'full',    chief: 'full',    pharm: 'full',    impl: 'view',  physician: 'full' },
  { code: 'patient:export',       name: '导出患者数据',   admin: 'full',    chief: 'full',    pharm: 'no',      impl: 'no',    physician: 'no' },
  { code: 'cohort:manage',        name: '管理群组',       admin: 'full',    chief: 'full',    pharm: 'limit',   impl: 'no',    physician: 'no' },
  { code: 'agent:manage',         name: '配置智能体',     admin: 'full',    chief: 'full',    pharm: 'no',      impl: 'no',    physician: 'no' },
  { code: 'connector:manage',     name: '管理 Connector', admin: 'full',    chief: 'no',      pharm: 'no',      impl: 'full',  physician: 'no' },
  { code: 'mapping:manage',       name: '管理 Mapping',   admin: 'full',    chief: 'no',      pharm: 'no',      impl: 'full',  physician: 'no' },
  { code: 'iam:user_manage',      name: '用户管理',       admin: 'full',    chief: 'no',      pharm: 'no',      impl: 'no',    physician: 'no' },
  { code: 'audit:view_all',       name: '查看全院审计',   admin: 'full',    chief: 'no',      pharm: 'no',      impl: 'full',  physician: 'no' },
  { code: 'system:settings',      name: '系统设置',       admin: 'no',      chief: 'no',      pharm: 'no',      impl: 'no',    physician: 'no' },
];

function Mark({ v }: { v: string }) {
  if (v === 'full')  return <span style={{ color: '#15803d', fontSize: 14 }}><CheckOutlined /></span>;
  if (v === 'limit') return <StatusPill tone="warning">受限</StatusPill>;
  if (v === 'view')  return <StatusPill tone="info">只读</StatusPill>;
  return <span style={{ color: '#cbd5e1' }}><MinusOutlined /></span>;
}

export default function Roles() {
  return (
    <div>
      <PageTitle
        eyebrow="组织"
        title="角色权限"
        description="基于 RBAC 的功能权限 + 科室数据范围矩阵 · 24 个权限点 / 6 个内置角色"
        action={<Button type="primary" icon={<PlusOutlined />}>新建角色</Button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 12, marginBottom: 20 }}>
        {roles.map((r) => (
          <Surface key={r.code} padding={14}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0f766e', marginBottom: 4 }}>
              {r.name}
            </div>
            <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#94a3b8', marginBottom: 8 }}>{r.code}</div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, color: '#0f172a' }}>{r.users}</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>用户</div>
            </div>
            {r.isSystem && <StatusPill tone="neutral">系统内置</StatusPill>}
          </Surface>
        ))}
      </div>

      <Surface padding={0}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0f766e' }}>
            权限矩阵
          </div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>勾选 = 拥有此权限 · 受限 / 只读 = 部分权限</div>
        </div>
        <Table
          dataSource={permissionMatrix}
          rowKey="code"
          size="middle"
          pagination={false}
          columns={[
            { title: '权限', dataIndex: 'name', render: (v) => <strong>{v}</strong> },
            { title: 'Code', dataIndex: 'code', width: 220, render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }}>{v}</code> },
            { title: '管理员',      dataIndex: 'admin',     width: 90, align: 'center' as const, render: (v) => <Mark v={v} /> },
            { title: '主任药师',    dataIndex: 'chief',     width: 90, align: 'center' as const, render: (v) => <Mark v={v} /> },
            { title: '药师',        dataIndex: 'pharm',     width: 90, align: 'center' as const, render: (v) => <Mark v={v} /> },
            { title: '实施',        dataIndex: 'impl',      width: 90, align: 'center' as const, render: (v) => <Mark v={v} /> },
            { title: '临床医师',    dataIndex: 'physician', width: 90, align: 'center' as const, render: (v) => <Mark v={v} /> },
          ]}
        />
      </Surface>
    </div>
  );
}
