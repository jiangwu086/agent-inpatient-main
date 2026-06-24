// 角色详情页 (/admin/roles/:id)
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space, Tabs, Avatar, Table, message } from 'antd';
import {
  ArrowLeftOutlined, EditOutlined, CopyOutlined, DeleteOutlined,
} from '@ant-design/icons';
import { useEffect } from 'react';
import { useHideChromeOnMount } from '@/stores/ui';
import { Surface, StatusPill } from '@/components/ui';
import { EmptyState } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { useQueryClient } from '@tanstack/react-query';
import { roleApi, userApi, permissionApi } from '@/api/iam';
import { HisBox } from '@/components/clinical/his';
import type { UserItem, RoleItem, Permission, PermissionCategory } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const fmtDateTime = (s?: string) => s
  ? new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  : '—';

const categoryLabel: Record<PermissionCategory, string> = {
  data: '数据', agent: '智能体', config: '配置', admin: '管理', audit: '审计',
};
const categoryColor: Record<PermissionCategory, string> = {
  data: '#2563eb', agent: '#7c3aed', config: '#0891b2', admin: '#dc2626', audit: '#d97706',
};

export default function RoleDetail() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: realRole, isLoading } = useApiQuery(['iam', 'role', id], () => roleApi.get(id!), { enabled: !!id });
  const { data: userPage } = useApiQuery(['iam', 'users'], () => userApi.list({ page: 1, size: 500 }));
  const { data: realPerms } = useApiQuery(['iam', 'perms'], () => permissionApi.list());
  const adminPermissions: Permission[] = realPerms ?? [];
  const [role, setRole] = useState<RoleItem | null>(null);
  useEffect(() => { if (realRole) setRole(realRole); }, [realRole]);

  const linkedUsers: UserItem[] = useMemo(
    () => role ? (userPage?.items ?? []).filter((u) => (u.roleIds ?? []).includes(role.id)) : [],
    [role, userPage],
  );

  if (!role) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="team"
          title={isLoading ? '加载中…' : '角色不存在'}
          action={{ label: '返回列表', onClick: () => navigate('/admin/roles'), type: 'default' }}
        />
      </div>
    );
  }

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* Banner */}
      <div style={{
        flexShrink: 0, padding: '10px 20px 12px',
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Space size={12} style={{ minWidth: 0 }}>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/roles')} />
            <div style={{
              width: 36, height: 36, borderRadius: 8, flexShrink: 0,
              background: role.isSystem ? '#eff6ff' : '#fef3c7',
              color: role.isSystem ? '#2563eb' : '#d97706',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: MONO, fontSize: 16, fontWeight: 600,
            }}>{(role.name ?? '?').charAt(0)}</div>
            <div style={{ lineHeight: 1.3, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                  {role.name}
                </h2>
                <code style={{ fontFamily: MONO, fontSize: 12, color: '#52525b' }}>{role.code}</code>
                {role.isSystem ? <StatusPill tone="neutral">系统内置</StatusPill> : <StatusPill tone="warning">自定义</StatusPill>}
                <StatusPill tone={role.status === 'active' ? 'success' : 'neutral'} dot>
                  {role.status === 'active' ? '启用' : '禁用'}
                </StatusPill>
              </div>
              <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
                <span>由 {role.createdBy} 创建于 {fmtDateTime(role.createdAt)}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: MONO }}>{role.permissions.length} 权限</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: MONO }}>{linkedUsers.length} 用户</span>
              </div>
            </div>
          </Space>
          <Space size={6}>
            <Button size="small" icon={<CopyOutlined />}
              onClick={async () => {
                try {
                  const r = await roleApi.duplicate(role.id);
                  message.success('已复制，跳转到新角色');
                  qc.invalidateQueries({ queryKey: ['iam', 'roles'] });
                  navigate(`/admin/roles/${r.id}/edit`);
                } catch (e: any) {
                  message.error(e?.message || '复制失败');
                }
              }}>复制</Button>
            <Button size="small"
              onClick={async () => {
                const next: RoleItem['status'] = role.status === 'active' ? 'disabled' : 'active';
                try {
                  await roleApi.update(role.id, { status: next });
                  setRole((r) => r ? ({ ...r, status: next }) : r);
                  qc.invalidateQueries({ queryKey: ['iam', 'role', String(role.id)] });
                  message.success(next === 'disabled' ? '已禁用' : '已启用');
                } catch (e: any) {
                  message.error(e?.message || '操作失败');
                }
              }}>
              {role.status === 'active' ? '禁用' : '启用'}
            </Button>
            {!role.isSystem && (
              <Button size="small" danger icon={<DeleteOutlined />}
                onClick={async () => {
                  try {
                    await roleApi.remove(role.id);
                    message.success('角色已删除');
                    qc.invalidateQueries({ queryKey: ['iam', 'roles'] });
                    navigate('/admin/roles');
                  } catch (e: any) {
                    message.error(e?.message || '删除失败：请先解除用户绑定');
                  }
                }}>删除</Button>
            )}
            <Button size="small" type="primary" icon={<EditOutlined />}
              disabled={role.id === 'super_admin'}
              onClick={() => navigate(`/admin/roles/${role.id}/edit`)}>编辑</Button>
          </Space>
        </div>
        {role.description && (
          <div style={{
            marginTop: 8, marginLeft: 60,
            fontSize: 12, color: '#52525b', lineHeight: 1.6, maxWidth: 880,
          }}>{role.description}</div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <Tabs
          defaultActiveKey="matrix"
          tabBarStyle={{ margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }}
          items={[
            { key: 'matrix',  label: `权限矩阵 · ${role.permissions.length}`, children: <MatrixTab role={role} permissions={adminPermissions} /> },
            { key: 'users',   label: `绑定用户 · ${linkedUsers.length}`, children: <UsersTab users={linkedUsers} /> },
            { key: 'history', label: '修改历史', children: <HistoryTab role={role} /> },
          ]}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>
    </div>
  );
}

/* ─── Tab 1: 权限矩阵 ─────────────────────────── */
function MatrixTab({ role, permissions: adminPermissions }: { role: RoleItem; permissions: Permission[] }) {
  const owned = new Set(role.permissions);
  // 按 category > group 二级结构
  const byCat = new Map<PermissionCategory, Map<string, Permission[]>>();
  for (const p of adminPermissions) {
    if (!byCat.has(p.category)) byCat.set(p.category, new Map());
    const gm = byCat.get(p.category)!;
    if (!gm.has(p.group)) gm.set(p.group, []);
    gm.get(p.group)!.push(p);
  }

  // 全局统计
  const catStats = (['data', 'agent', 'config', 'admin', 'audit'] as PermissionCategory[]).map((cat) => {
    const all = adminPermissions.filter((p) => p.category === cat);
    const hit = all.filter((p) => owned.has(p.code));
    return { cat, total: all.length, hit: hit.length };
  });

  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 16 }}>
        {catStats.map((s) => (
          <Surface key={s.cat} padding={14}>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase',
              color: categoryColor[s.cat], marginBottom: 6,
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, background: categoryColor[s.cat] }} />
              {categoryLabel[s.cat]}
            </div>
            <div style={{
              fontFamily: MONO, fontSize: 24, fontWeight: 600, color: '#09090b',
              lineHeight: 1, letterSpacing: '-0.02em',
            }}>
              {s.hit}<span style={{ fontSize: 14, color: '#a1a1aa' }}> / {s.total}</span>
            </div>
            <div style={{
              marginTop: 8, height: 4, borderRadius: 2,
              background: '#f4f4f5', overflow: 'hidden',
            }}>
              <div style={{
                width: `${s.total === 0 ? 0 : (s.hit / s.total) * 100}%`,
                height: '100%', background: categoryColor[s.cat],
              }} />
            </div>
          </Surface>
        ))}
      </div>

      {Array.from(byCat.entries()).map(([cat, gmap]) => (
        <HisBox key={cat} title={
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: categoryColor[cat] }} />
            {categoryLabel[cat]} 类权限
          </span>
        }>
          <div style={{ padding: '4px 14px 14px' }}>
            {Array.from(gmap.entries()).map(([group, ps]) => (
              <div key={group} style={{ marginBottom: 10 }}>
                <div style={{
                  fontSize: 11, fontWeight: 500, color: '#71717a',
                  marginBottom: 6, paddingBottom: 4,
                  borderBottom: '1px solid rgba(9,9,11,0.04)',
                }}>{group}</div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: '#fafaf9' }}>
                      <th style={{ textAlign: 'left', padding: '6px 8px', fontWeight: 500, color: '#71717a', fontSize: 11, width: 50 }}>拥有</th>
                      <th style={{ textAlign: 'left', padding: '6px 8px', fontWeight: 500, color: '#71717a', fontSize: 11 }}>权限</th>
                      <th style={{ textAlign: 'left', padding: '6px 8px', fontWeight: 500, color: '#71717a', fontSize: 11, width: 260, fontFamily: MONO }}>Code</th>
                      <th style={{ textAlign: 'center', padding: '6px 8px', fontWeight: 500, color: '#71717a', fontSize: 11, width: 70 }}>风险</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ps.map((p) => {
                      const has = owned.has(p.code);
                      return (
                        <tr key={p.code} style={{
                          borderTop: '1px solid rgba(9,9,11,0.04)',
                          background: has ? 'rgba(22,163,74,0.03)' : 'transparent',
                        }}>
                          <td style={{ padding: '8px', textAlign: 'center' }}>
                            <span style={{
                              display: 'inline-block', width: 16, height: 16, borderRadius: 3,
                              background: has ? '#16a34a' : '#f4f4f5',
                              border: has ? 'none' : '1px solid #e4e4e7',
                              color: '#ffffff', fontSize: 11, lineHeight: '14px', textAlign: 'center',
                            }}>{has ? '✓' : ''}</span>
                          </td>
                          <td style={{ padding: '8px', color: has ? '#09090b' : '#71717a' }}>
                            {p.name}
                            {p.description && <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 1 }}>{p.description}</div>}
                          </td>
                          <td style={{ padding: '8px', fontFamily: MONO, fontSize: 11, color: '#71717a' }}>{p.code}</td>
                          <td style={{ padding: '8px', textAlign: 'center' }}>
                            {p.risk === 'high' && <StatusPill tone="danger">高</StatusPill>}
                            {p.risk === 'medium' && <StatusPill tone="warning">中</StatusPill>}
                            {!p.risk && <span style={{ color: '#d4d4d8' }}>—</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </HisBox>
      ))}
    </div>
  );
}

/* ─── Tab 2: 绑定用户 ─────────────────────────── */
function UsersTab({ users }: { users: UserItem[] }) {
  const navigate = useNavigate();
  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
      <Surface padding={0}>
        {users.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#a1a1aa' }}>
            暂无用户绑定此角色
          </div>
        ) : (
          <Table
            dataSource={users}
            rowKey="id"
            size="middle"
            pagination={false}
            scroll={{ x: 'max-content' }}
            onRow={(u) => ({
              onClick: () => navigate(`/admin/users/${u.id}`),
              style: { cursor: 'pointer' },
            })}
            columns={[
              {
                title: '用户', width: 240,
                render: (_, u) => (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Avatar size={28} style={{ background: '#2563eb', fontWeight: 600 }}>{(u.displayName ?? '?').charAt(0)}</Avatar>
                    <div>
                      <div style={{ fontSize: 13, color: '#09090b' }}>{u.displayName}</div>
                      <div style={{ fontFamily: MONO, fontSize: 11, color: '#a1a1aa' }}>{u.staffNo}</div>
                    </div>
                  </div>
                ),
              },
              { title: '科室', dataIndex: 'primaryDeptName', width: 140 },
              { title: '职称', dataIndex: 'title', width: 100 },
              { title: '其他角色', render: (_, u) => (
                <Space size={4} wrap>
                  {(u.roleNames ?? []).filter((rn) => rn !== (u.roleNames?.[0])).map((rn) => (
                    <StatusPill key={rn} tone="accent">{rn}</StatusPill>
                  ))}
                </Space>
              ) },
              { title: '状态', dataIndex: 'status', width: 80,
                render: (s) => <StatusPill tone={s === 'active' ? 'success' : 'neutral'} dot>{s === 'active' ? '在用' : s === 'locked' ? '锁定' : s === 'pending' ? '待激活' : '停用'}</StatusPill> },
              { title: '最近登录', dataIndex: 'lastLoginAt', width: 140,
                render: (v) => <span style={{ fontFamily: MONO, fontSize: 11, color: '#71717a' }}>{fmtDateTime(v)}</span> },
            ]}
          />
        )}
      </Surface>
    </div>
  );
}

/* ─── Tab 3: 修改历史 ─────────────────────────── */
function HistoryTab({ role }: { role: RoleItem }) {
  const log = (role.changeLog ?? []).slice().reverse();
  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
      <HisBox title="变更 timeline">
        <div style={{ padding: '4px 14px 14px' }}>
          {log.length === 0 ? (
            <div style={{ padding: 16, color: '#a1a1aa', textAlign: 'center' }}>暂无变更记录</div>
          ) : log.map((c, i) => (
            <div key={i} style={{
              display: 'flex', gap: 12, padding: '10px 0',
              borderBottom: i < log.length - 1 ? '1px solid rgba(9,9,11,0.04)' : 'none',
            }}>
              <div style={{ width: 130, flexShrink: 0, fontFamily: MONO, fontSize: 11, color: '#71717a' }}>
                {fmtDateTime(c.ts)}
              </div>
              <div style={{
                width: 8, height: 8, borderRadius: '50%',
                background: c.action === '创建' ? '#16a34a' : c.action === '权限变更' ? '#2563eb' : '#d97706',
                marginTop: 5, flexShrink: 0,
              }} />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                  <StatusPill tone={c.action === '创建' ? 'success' : c.action === '权限变更' ? 'info' : 'warning'}>{c.action}</StatusPill>
                  <span style={{ fontSize: 11, color: '#71717a' }}>by {c.by}</span>
                </div>
                <div style={{ fontSize: 12, color: '#3f3f46', lineHeight: 1.6 }}>{c.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </HisBox>

      <HisBox title="元数据">
        <div style={{ padding: '4px 14px 14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px 24px', fontSize: 12 }}>
          <KV k="ID" v={role.id} mono />
          <KV k="Code" v={role.code} mono />
          <KV k="类型" v={role.isSystem ? '系统内置' : '自定义'} />
          <KV k="状态" v={role.status === 'active' ? '启用' : '禁用'} />
          <KV k="创建人" v={role.createdBy} />
          <KV k="创建时间" v={fmtDateTime(role.createdAt)} mono />
          <KV k="最后修改" v={fmtDateTime(role.lastModifiedAt)} mono />
          <KV k="权限数 / 用户数" v={`${role.permissions.length} / ${role.userCount}`} mono />
        </div>
      </HisBox>
    </div>
  );
}

function KV({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
      <span style={{ color: '#71717a' }}>{k}</span>
      <span style={{ color: '#09090b', fontWeight: 500, textAlign: 'right', ...(mono && { fontFamily: MONO }) }}>{v}</span>
    </div>
  );
}
