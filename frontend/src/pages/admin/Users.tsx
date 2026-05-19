import { Table, Space, Button, Avatar, Input, Select } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, Metric } from '@/components/ui';

const users = [
  { id: 1, name: '系统管理员', username: 'admin',       phone: '—',           dept: '药学部',         roles: ['admin'],            status: 'active',   lastLogin: '2026-05-19T08:00:00Z' },
  { id: 12, name: '张药师',    username: '13800138000', phone: '138****8000', dept: '心血管内科',     roles: ['pharmacist'],       status: 'active',   lastLogin: '2026-05-19T09:30:00Z' },
  { id: 13, name: '王主任',    username: '13900139001', phone: '139****9001', dept: '药学部',         roles: ['chief_pharmacist'], status: 'active',   lastLogin: '2026-05-19T07:45:00Z' },
  { id: 14, name: '李药师',    username: '13700137002', phone: '137****7002', dept: '肾内科',         roles: ['pharmacist'],       status: 'active',   lastLogin: '2026-05-18T18:20:00Z' },
  { id: 15, name: '陈药师',    username: '13600136003', phone: '136****6003', dept: '感染科',         roles: ['pharmacist'],       status: 'active',   lastLogin: '2026-05-18T11:00:00Z' },
  { id: 16, name: '钱药师',    username: '13500135004', phone: '135****5004', dept: '肿瘤科',         roles: ['pharmacist'],       status: 'disabled', lastLogin: '2026-05-10T16:00:00Z' },
  { id: 20, name: '李实施',    username: 'li.shishi',   phone: '188****8888', dept: '药学部',         roles: ['implementor'],      status: 'active',   lastLogin: '2026-05-19T08:30:00Z' },
];

const roleLabel: Record<string, string> = {
  admin: '管理员',
  chief_pharmacist: '主任药师',
  pharmacist: '药师',
  physician: '临床医师',
  implementor: '实施工程师',
};

export default function Users() {
  return (
    <div>
      <PageTitle
        eyebrow="组织"
        title="用户管理"
        description="用户账号 / 角色 / 科室绑定 / 密码重置 · 等保三级合规"
        action={<Button type="primary" icon={<PlusOutlined />}>新建用户</Button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="用户总数" value={users.length} /></Surface>
        <Surface><Metric label="活跃" value={users.filter((u) => u.status === 'active').length} accent="success" /></Surface>
        <Surface><Metric label="禁用" value={users.filter((u) => u.status === 'disabled').length} /></Surface>
        <Surface><Metric label="今日登录" value={5} accent="info" /></Surface>
      </div>

      <Surface padding={0}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between' }}>
          <Space>
            <Select defaultValue="all" style={{ width: 140 }} options={[
              { value: 'all', label: '所有科室' }, { value: 'pharmacy', label: '药学部' }, { value: 'cardio', label: '心血管内科' },
            ]} />
            <Select defaultValue="all" style={{ width: 140 }} options={[
              { value: 'all', label: '所有角色' }, ...Object.entries(roleLabel).map(([k, v]) => ({ value: k, label: v })),
            ]} />
            <Select defaultValue="all" style={{ width: 120 }} options={[
              { value: 'all', label: '所有状态' }, { value: 'active', label: '活跃' }, { value: 'disabled', label: '禁用' },
            ]} />
          </Space>
          <Input prefix={<SearchOutlined style={{ color: '#94a3b8' }} />} placeholder="姓名 / 工号" style={{ width: 220 }} />
        </div>

        <Table
          dataSource={users}
          rowKey="id"
          size="middle"
          pagination={false}
          columns={[
            {
              title: '用户',
              render: (_, u: any) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Avatar size={32} style={{ background: 'linear-gradient(135deg, #2563eb, #3b82f6)', fontWeight: 600 }}>{u.name.charAt(0)}</Avatar>
                  <div>
                    <div style={{ fontWeight: 500 }}>{u.name}</div>
                    <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }}>{u.username}</div>
                  </div>
                </div>
              ),
            },
            { title: '手机', dataIndex: 'phone', width: 130, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v}</span> },
            { title: '科室', dataIndex: 'dept', width: 130 },
            {
              title: '角色', dataIndex: 'roles', width: 150,
              render: (rs: string[]) => <Space size={4}>{rs.map((r) => <StatusPill key={r} tone="accent">{roleLabel[r]}</StatusPill>)}</Space>,
            },
            { title: '状态', dataIndex: 'status', width: 90, render: (s) => <StatusPill tone={s === 'active' ? 'success' : 'neutral'} dot>{s === 'active' ? '活跃' : '禁用'}</StatusPill> },
            { title: '最近登录', dataIndex: 'lastLogin', width: 140, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{new Date(v).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span> },
            {
              title: '', width: 160, align: 'right' as const,
              render: () => <Space size={4}><Button size="small" type="link">编辑</Button><Button size="small" type="link">改角色</Button><Button size="small" type="link">重置密码</Button></Space>,
            },
          ]}
        />
      </Surface>
    </div>
  );
}
