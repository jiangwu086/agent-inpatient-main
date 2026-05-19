// 用户管理列表 (/admin/users)
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Select, Table, Space, Avatar, Dropdown, message } from 'antd';
import {
  PlusOutlined, SearchOutlined, UserOutlined, MoreOutlined,
  LockOutlined, ReloadOutlined, StopOutlined,
} from '@ant-design/icons';
import { adminUsers, adminRoles, adminDepartments } from '@/mock';
import { Surface, PageTitle, StatusPill, Metric, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
import type { UserItem, UserStatus } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const statusTone: Record<UserStatus, 'success' | 'neutral' | 'warning' | 'danger'> = {
  active: 'success', pending: 'warning', locked: 'danger', disabled: 'neutral',
};
const statusLabel: Record<UserStatus, string> = {
  active: '在用', pending: '待激活', locked: '已锁定', disabled: '已停用',
};

const fmtDateTime = (s?: string) => s
  ? new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  : '—';

const avatarColor = (id: number) => {
  const cs = ['#2563eb', '#0891b2', '#7c3aed', '#dc2626', '#d97706', '#16a34a', '#0ea5e9'];
  return cs[id % cs.length];
};

export default function Users() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('admin-users', 'list');
  const [statusFilter, setStatusFilter] = useState<UserStatus | 'all'>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [q, setQ] = useState('');

  const filtered = useMemo(() => {
    return adminUsers.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (roleFilter !== 'all' && !u.roleIds.includes(roleFilter)) return false;
      if (deptFilter !== 'all' && String(u.primaryDeptId) !== deptFilter) return false;
      if (q) {
        const s = q.trim().toLowerCase();
        if (!u.displayName.toLowerCase().includes(s)
          && !u.staffNo.toLowerCase().includes(s)
          && !u.username.toLowerCase().includes(s)
          && !(u.phone ?? '').includes(s)) return false;
      }
      return true;
    });
  }, [statusFilter, roleFilter, deptFilter, q]);

  const total = adminUsers.length;
  const activeCount = adminUsers.filter((u) => u.status === 'active').length;
  const lockedCount = adminUsers.filter((u) => u.status === 'locked').length;
  const todayLoginCount = adminUsers.filter((u) => (u.lastLoginAt ?? '').startsWith('2026-05-20')).length;

  return (
    <div>
      <PageTitle
        eyebrow="组织"
        title="用户管理"
        description="账号 / 角色 / 科室绑定 / 重置密码 / 会话审计 · 等保三级合规"
        action={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/admin/users/new')}>
            新建用户
          </Button>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="账号总数" value={total} sublabel={`含 ${adminUsers.filter((u) => !u.roleIds.includes('super_admin')).length} 个业务账号`} /></Surface>
        <Surface><Metric label="启用中" value={activeCount} accent="success" sublabel={`占比 ${Math.round(activeCount / total * 100)}%`} /></Surface>
        <Surface><Metric label="今日已登录" value={todayLoginCount} accent="info" /></Surface>
        <Surface><Metric label="锁定 / 停用" value={lockedCount + adminUsers.filter((u) => u.status === 'disabled').length} accent={lockedCount > 0 ? 'danger' : 'default'} /></Surface>
      </div>

      <Surface padding={0}>
        <div style={{
          padding: '12px 16px', borderBottom: '1px solid rgba(9,9,11,0.06)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap',
        }}>
          <Space size={8} wrap>
            <Select
              size="small" value={statusFilter} onChange={setStatusFilter as any} style={{ width: 130 }}
              options={[
                { value: 'all', label: '全部状态' },
                { value: 'active', label: '在用' },
                { value: 'pending', label: '待激活' },
                { value: 'locked', label: '已锁定' },
                { value: 'disabled', label: '已停用' },
              ]}
            />
            <Select
              size="small" value={roleFilter} onChange={setRoleFilter} style={{ width: 160 }}
              options={[
                { value: 'all', label: '全部角色' },
                ...adminRoles.map((r) => ({ value: r.id, label: r.name })),
              ]}
            />
            <Select
              size="small" value={deptFilter} onChange={setDeptFilter} style={{ width: 180 }}
              options={[
                { value: 'all', label: '全部科室' },
                ...adminDepartments
                  .filter((d) => d.level >= 2)
                  .map((d) => ({ value: String(d.id), label: '· '.repeat(d.level - 2) + d.name })),
              ]}
            />
            <Input
              size="small" allowClear
              prefix={<SearchOutlined style={{ color: '#a1a1aa' }} />}
              placeholder="姓名 / 工号 / 手机"
              value={q} onChange={(e) => setQ(e.target.value)}
              style={{ width: 200 }}
            />
            <span style={{ fontSize: 11, color: '#a1a1aa', fontFamily: MONO }}>
              {filtered.length} / {total}
            </span>
          </Space>
          <ViewToggle value={view} onChange={setView} />
        </div>

        {view === 'list' ? (
          <Table<UserItem>
            dataSource={filtered}
            rowKey="id"
            size="middle"
            pagination={false}
            onRow={(u) => ({
              onClick: () => navigate(`/admin/users/${u.id}`),
              style: { cursor: 'pointer' },
            })}
            columns={[
              {
                title: '用户', width: 220,
                render: (_, u) => (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Avatar size={32} style={{ background: avatarColor(u.id), fontWeight: 600, flexShrink: 0 }}>
                      {u.displayName.charAt(0)}
                    </Avatar>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 500, color: '#09090b', display: 'flex', alignItems: 'center', gap: 6 }}>
                        {u.displayName}
                        {u.mfaEnabled && <span title="MFA 已启用" style={{ fontSize: 10, color: '#16a34a' }}>●MFA</span>}
                      </div>
                      <div style={{ fontFamily: MONO, fontSize: 11, color: '#a1a1aa' }}>{u.staffNo} · {u.username}</div>
                    </div>
                  </div>
                ),
              },
              {
                title: '角色', width: 200,
                render: (_, u) => (
                  <Space size={4} wrap>
                    {u.roleNames.slice(0, 2).map((r) => <StatusPill key={r} tone="accent">{r}</StatusPill>)}
                    {u.roleNames.length > 2 && <span style={{ fontSize: 11, color: '#71717a' }}>+{u.roleNames.length - 2}</span>}
                  </Space>
                ),
              },
              { title: '科室', width: 140, render: (_, u) => (
                <div>
                  <div style={{ fontSize: 12, color: '#09090b' }}>{u.primaryDeptName}</div>
                  {(u.extraDeptNames?.length ?? 0) > 0 && (
                    <div style={{ fontSize: 10, color: '#a1a1aa' }}>兼 {u.extraDeptNames!.join(' / ')}</div>
                  )}
                </div>
              ) },
              { title: '职称', dataIndex: 'title', width: 100, render: (v) => <span style={{ fontSize: 12 }}>{v ?? '—'}</span> },
              {
                title: '状态', dataIndex: 'status', width: 90,
                render: (s: UserStatus) => <StatusPill tone={statusTone[s]} dot>{statusLabel[s]}</StatusPill>,
              },
              {
                title: '联系方式', width: 160,
                render: (_, u) => (
                  <div style={{ fontFamily: MONO, fontSize: 11, color: '#52525b', lineHeight: 1.5 }}>
                    <div>{u.phone ?? '—'}</div>
                    <div style={{ color: '#a1a1aa' }}>{u.email ?? '—'}</div>
                  </div>
                ),
              },
              {
                title: '最近登录', width: 130,
                render: (_, u) => (
                  <div style={{ fontSize: 11, fontFamily: MONO, color: '#52525b' }}>
                    {fmtDateTime(u.lastLoginAt)}
                    {u.lastLoginIp && <div style={{ color: '#a1a1aa' }}>{u.lastLoginIp}</div>}
                  </div>
                ),
              },
              {
                title: '', width: 80, align: 'right' as const,
                render: (_, u) => (
                  <Space size={2} onClick={(e) => e.stopPropagation()}>
                    <Button size="small" type="link" onClick={() => navigate(`/admin/users/${u.id}/edit`)}>编辑</Button>
                    <Dropdown
                      menu={{
                        items: [
                          { key: 'reset', icon: <ReloadOutlined />, label: '重置密码', onClick: () => message.success(`已发起密码重置：${u.displayName}`) },
                          { key: 'lock', icon: <LockOutlined />, label: u.status === 'locked' ? '解锁' : '强制改密' },
                          { type: 'divider' as const },
                          { key: 'disable', icon: <StopOutlined />, danger: u.status !== 'disabled', label: u.status === 'disabled' ? '启用账号' : '停用账号' },
                        ],
                      }}
                    >
                      <Button size="small" type="text" icon={<MoreOutlined />} />
                    </Dropdown>
                  </Space>
                ),
              },
            ]}
          />
        ) : (
          <div style={{
            padding: 16, display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 12,
          }}>
            {filtered.map((u) => <UserCard key={u.id} u={u} />)}
            {filtered.length === 0 && (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40, color: '#a1a1aa' }}>
                没有符合筛选条件的用户
              </div>
            )}
          </div>
        )}
      </Surface>
    </div>
  );
}

function UserCard({ u }: { u: UserItem }) {
  const navigate = useNavigate();
  return (
    <Surface hoverable onClick={() => navigate(`/admin/users/${u.id}`)} padding={14}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
        <Avatar size={40} style={{ background: avatarColor(u.id), fontWeight: 600, flexShrink: 0 }} icon={!u.displayName ? <UserOutlined /> : undefined}>
          {u.displayName.charAt(0)}
        </Avatar>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 600, fontSize: 14, color: '#09090b' }}>{u.displayName}</span>
            <StatusPill tone={statusTone[u.status]} dot>{statusLabel[u.status]}</StatusPill>
          </div>
          <div style={{ fontFamily: MONO, fontSize: 11, color: '#71717a' }}>
            {u.staffNo} · {u.username}
          </div>
        </div>
        <Space size={4} onClick={(e) => e.stopPropagation()}>
          <Button size="small" type="text" onClick={() => navigate(`/admin/users/${u.id}`)}>详情</Button>
        </Space>
      </div>

      <div style={{
        background: '#fafaf9', borderRadius: 6, padding: '8px 10px',
        display: 'grid', gridTemplateColumns: '64px 1fr', gap: '4px 10px',
        fontSize: 11, marginBottom: 10,
      }}>
        <div style={{ color: '#a1a1aa' }}>主角色</div>
        <div>
          <Space size={4} wrap>
            {u.roleNames.map((r) => <StatusPill key={r} tone="accent">{r}</StatusPill>)}
          </Space>
        </div>
        <div style={{ color: '#a1a1aa' }}>科室</div>
        <div style={{ color: '#09090b' }}>
          {u.primaryDeptName}
          {(u.extraDeptNames?.length ?? 0) > 0 && (
            <span style={{ color: '#a1a1aa' }}> · 兼 {u.extraDeptNames!.join(' / ')}</span>
          )}
        </div>
        <div style={{ color: '#a1a1aa' }}>职称</div>
        <div style={{ color: '#09090b' }}>{u.title ?? '—'}</div>
        <div style={{ color: '#a1a1aa' }}>邮箱</div>
        <div style={{ fontFamily: MONO, color: '#52525b' }}>{u.email ?? '—'}</div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#a1a1aa' }}>
        <span style={{ fontFamily: MONO }}>登录 {fmtDateTime(u.lastLoginAt)}</span>
        <Space size={2} onClick={(e) => e.stopPropagation()}>
          <Button size="small" type="link" onClick={() => navigate(`/admin/users/${u.id}/edit`)}>编辑</Button>
          <Button size="small" type="link" onClick={() => message.success(`已发起密码重置：${u.displayName}`)}>重置密码</Button>
          <Button size="small" type="link" danger={u.status !== 'disabled'}>
            {u.status === 'disabled' ? '启用' : '停用'}
          </Button>
        </Space>
      </div>
    </Surface>
  );
}
