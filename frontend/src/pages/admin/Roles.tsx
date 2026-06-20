// 角色权限列表 (/admin/roles)
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Select, Table, Space, message } from 'antd';
import {
  PlusOutlined, SearchOutlined, EditOutlined, CopyOutlined,
} from '@ant-design/icons';
import { adminPermissions } from '@/mock';
import { Surface, StatusPill } from '@/components/ui';
import { TableEmpty, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { useQueryClient } from '@tanstack/react-query';
import { roleApi } from '@/api/iam';
import type { RoleItem, PermissionCategory } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const fmtDate = (s?: string) => s ? new Date(s).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }) : '—';

const categoryLabel: Record<PermissionCategory, string> = {
  data: '数据', agent: '智能体', config: '配置', admin: '管理', audit: '审计',
};
const categoryColor: Record<PermissionCategory, string> = {
  data: '#2563eb', agent: '#7c3aed', config: '#0891b2', admin: '#dc2626', audit: '#d97706',
};

export default function Roles() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'system' | 'custom'>('all');

  const { data: rolePage, isLoading } = useApiQuery(['iam', 'roles'], () => roleApi.list({ page: 1, size: 200 }));
  const adminRoles: RoleItem[] = rolePage?.items ?? [];
  const hasActiveFilter = typeFilter !== 'all' || !!q;
  const clearFilters = () => { setTypeFilter('all'); setQ(''); };

  const filtered = useMemo(() => {
    return adminRoles.filter((r) => {
      if (typeFilter === 'system' && !r.isSystem) return false;
      if (typeFilter === 'custom' && r.isSystem) return false;
      if (q) {
        const s = q.trim().toLowerCase();
        if (!r.name.toLowerCase().includes(s) && !r.code.toLowerCase().includes(s)
          && !(r.description ?? '').toLowerCase().includes(s)) return false;
      }
      return true;
    });
  }, [q, typeFilter, adminRoles]);

  const total = adminRoles.length;

  return (
    <div>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 16, gap: 12, flexWrap: 'wrap',
      }}>
        <Space size={8} wrap>
          <Select
            size="small" value={typeFilter} onChange={setTypeFilter} style={{ width: 130 }}
            options={[
              { value: 'all', label: '全部角色' },
              { value: 'system', label: '内置' },
              { value: 'custom', label: '自定义' },
            ]}
          />
          <Input
            size="small" allowClear
            prefix={<SearchOutlined style={{ color: '#a1a1aa' }} />}
            placeholder="角色名 / Code"
            value={q} onChange={(e) => setQ(e.target.value)}
            style={{ width: 220 }}
          />
          <span style={{ fontSize: 11, color: '#a1a1aa', fontFamily: MONO }}>
            {filtered.length} / {total}
          </span>
        </Space>
        <Space size={8}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/admin/roles/new')}>
            新建角色
          </Button>
        </Space>
      </div>

      <Surface padding={0}>

        <Table<RoleItem>
          loading={isLoading} dataSource={filtered}
          rowKey="id"
          size="middle"
          pagination={false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: <TableEmpty
            icon={hasActiveFilter ? 'filter' : 'team'}
            title={hasActiveFilter ? '没有匹配的角色' : '角色权限接入就绪'}
            action={hasActiveFilter ? { label: '清空筛选', onClick: clearFilters, type: 'default' } : { label: '新建角色', onClick: () => navigate('/admin/roles/new'), type: 'primary' }}
          /> }}
          onRow={(r) => ({
            onClick: () => navigate(`/admin/roles/${r.id}`),
            style: { cursor: 'pointer' },
          })}
          columns={[
            {
              title: '角色', width: 260,
              render: (_, r) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: 6, flexShrink: 0,
                    background: r.isSystem ? '#eff6ff' : '#fef3c7',
                    color: r.isSystem ? '#2563eb' : '#d97706',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontFamily: MONO, fontSize: 14, fontWeight: 600,
                  }}>{(r.name ?? '?').charAt(0)}</div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontWeight: 600, color: '#09090b' }}>{r.name}</span>
                      {r.isSystem && <StatusPill tone="neutral">内置</StatusPill>}
                      {!r.isSystem && <StatusPill tone="warning">自定义</StatusPill>}
                    </div>
                    <div style={{ fontFamily: MONO, fontSize: 11, color: '#a1a1aa' }}>{r.code}</div>
                  </div>
                </div>
              ),
            },
            {
              title: '描述', dataIndex: 'description',
              render: (v) => <span style={{ fontSize: 12, color: '#52525b' }}>{v ?? '—'}</span>,
            },
            {
              title: '权限', width: 220,
              render: (_, r) => {
                const byCat = new Map<PermissionCategory, number>();
                for (const c of r.permissions) {
                  const p = adminPermissions.find((x) => x.code === c);
                  if (p) byCat.set(p.category, (byCat.get(p.category) ?? 0) + 1);
                }
                return (
                  <div>
                    <div style={{ fontFamily: MONO, fontSize: 12, color: '#09090b' }}>
                      {r.permissions.length}
                      <span style={{ color: '#a1a1aa', marginLeft: 4 }}>/ {adminPermissions.length}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                      {(['data', 'agent', 'config', 'admin', 'audit'] as PermissionCategory[]).map((cat) => {
                        const cnt = byCat.get(cat) ?? 0;
                        return cnt > 0 ? (
                          <div key={cat} title={categoryLabel[cat]} style={{
                            display: 'inline-flex', alignItems: 'center', gap: 3,
                            fontSize: 10, color: categoryColor[cat],
                          }}>
                            <span style={{ width: 6, height: 6, borderRadius: 1, background: categoryColor[cat] }} />
                            <span style={{ fontFamily: MONO }}>{cnt}</span>
                          </div>
                        ) : null;
                      })}
                    </div>
                  </div>
                );
              },
            },
            {
              title: '用户数', dataIndex: 'userCount', width: 90, align: 'right' as const,
              render: (v) => <span style={{ fontFamily: MONO, fontSize: 13, color: v > 0 ? '#09090b' : '#a1a1aa' }}>{v}</span>,
            },
            {
              title: '状态', dataIndex: 'status', width: 90,
              render: (s: 'active' | 'disabled') => (
                <StatusPill tone={s === 'active' ? 'success' : 'neutral'} dot>
                  {s === 'active' ? '启用' : '禁用'}
                </StatusPill>
              ),
            },
            { title: '创建人', dataIndex: 'createdBy', width: 110, render: (v) => <span style={{ fontSize: 12, color: '#52525b' }}>{v}</span> },
            { title: '更新', dataIndex: 'lastModifiedAt', width: 110, render: (v) => <span style={{ fontFamily: MONO, fontSize: 11, color: '#71717a' }}>{fmtDate(v)}</span> },
            {
              title: '', width: 140, align: 'right' as const,
              render: (_, r) => (
                <Space size={2} onClick={(e) => e.stopPropagation()}>
                  <Button size="small" type="link" icon={<EditOutlined />}
                    disabled={r.isSystem && r.id === 'super_admin'}
                    onClick={() => navigate(`/admin/roles/${r.id}/edit`)}>编辑</Button>
                  <Button size="small" type="link" icon={<CopyOutlined />}
                    onClick={async () => {
                      try {
                        const dup = await roleApi.duplicate(r.id);
                        message.success(`已复制 ${r.name}`);
                        qc.invalidateQueries({ queryKey: ['iam', 'roles'] });
                        navigate(`/admin/roles/${dup.id}/edit`);
                      } catch (e: any) {
                        message.error(e?.message || '复制失败');
                      }
                    }}>复制</Button>
                </Space>
              ),
            },
          ]}
        />
      </Surface>
    </div>
  );
}
