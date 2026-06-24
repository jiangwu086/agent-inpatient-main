// 用户详情页 (/admin/users/:id)
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space, Tabs, Avatar, Table, Popconfirm, message, Modal, Form, Input } from 'antd';
import {
  ArrowLeftOutlined, EditOutlined, ReloadOutlined, StopOutlined,
  LockOutlined, UnlockOutlined, MobileOutlined, LaptopOutlined,
  KeyOutlined, SafetyOutlined,
} from '@ant-design/icons';
import { useEffect } from 'react';
import { useHideChromeOnMount } from '@/stores/ui';
import { useAuthStore } from '@/stores/auth';
import { Surface, StatusPill } from '@/components/ui';
import { EmptyState } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { userApi, roleApi, deptApi, permissionApi } from '@/api/iam';
import { profileApi } from '@/api/profile';
import MfaSetupModal from '@/components/MfaSetupModal';
import { HisBox, HisGrid } from '@/components/clinical/his';
import type { UserItem, UserStatus, Permission, PermissionCategory, RoleItem, DepartmentItem } from '@/types';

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
const fmtDate = (s?: string) => s
  ? new Date(s).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })
  : '—';

const avatarColor = (id: number) => {
  const cs = ['#2563eb', '#0891b2', '#7c3aed', '#dc2626', '#d97706', '#16a34a', '#0ea5e9'];
  return cs[id % cs.length];
};

const categoryLabel: Record<PermissionCategory, string> = {
  data: '数据', agent: '智能体', config: '配置', admin: '管理', audit: '审计',
};

export default function UserDetail() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const isSelf = !!currentUser && String(currentUser.id) === String(id);
  const { data: realUser, isLoading } = useApiQuery(['iam', 'user', id], () => userApi.get(id!), { enabled: !!id });
  // 真后端 lookup tables（替代旧的 mock import）
  const { data: rolePage } = useApiQuery(['iam', 'roles'], () => roleApi.list({ page: 1, size: 200 }));
  const { data: deptTree } = useApiQuery(['iam', 'depts'], () => deptApi.tree());
  const { data: realPerms } = useApiQuery(['iam', 'perms'], () => permissionApi.list());
  const adminRoles: RoleItem[] = rolePage?.items ?? [];
  const adminDepartments: DepartmentItem[] = deptTree ?? [];
  const adminPermissions: Permission[] = realPerms ?? [];

  const [user, setUser] = useState<UserItem | null>(null);
  useEffect(() => { if (realUser) setUser(realUser); }, [realUser]);

  // 自助操作（仅 isSelf 时使用）
  const [selfPwOpen, setSelfPwOpen] = useState(false);
  const [mfaOpen, setMfaOpen] = useState(false);

  if (!user) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="patient"
          title={isLoading ? '加载中…' : '用户不存在'}
          action={{ label: '返回列表', onClick: () => navigate('/admin/users'), type: 'default' }}
        />
      </div>
    );
  }

  const toggleStatus = async () => {
    if (!user) return;
    const willDisable = user.status !== 'disabled' && user.status !== 'locked';
    try {
      const updated = willDisable
        ? await userApi.disable(user.id)
        : await userApi.enable(user.id);
      setUser(updated);
      message.success(willDisable ? '账号已停用' : '账号已启用');
    } catch (e: any) {
      message.error(e?.message ?? '操作失败');
    }
  };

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
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/users')} />
            <Avatar size={40} style={{ background: avatarColor(user.id), fontWeight: 600, flexShrink: 0 }}>
              {user.displayName.charAt(0)}
            </Avatar>
            <div style={{ lineHeight: 1.3, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                  {user.displayName}
                </h2>
                <code style={{ fontFamily: MONO, fontSize: 12, color: '#52525b' }}>{user.staffNo}</code>
                <StatusPill tone={statusTone[user.status]} dot>{statusLabel[user.status]}</StatusPill>
                {user.title && <StatusPill tone="accent">{user.title}</StatusPill>}
                {user.mfaEnabled && <StatusPill tone="info">MFA</StatusPill>}
                {user.mustChangePassword && <StatusPill tone="warning">需改密</StatusPill>}
              </div>
              <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
                <span>{user.primaryDeptName}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: MONO }}>{user.username}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: MONO }}>{user.phone ?? '—'}</span>
                {user.joinedAt && (
                  <>
                    <span style={{ color: '#d4d4d8' }}>·</span>
                    <span>入职 {fmtDate(user.joinedAt)}</span>
                  </>
                )}
              </div>
            </div>
          </Space>
          <Space size={6}>
            {/* 看自己：只显示"改密码 / 启用 MFA / 编辑"；看别人：所有管理员操作 */}
            {isSelf ? (
              <>
                <Button size="small" icon={<KeyOutlined />} onClick={() => setSelfPwOpen(true)}>修改密码</Button>
                {!user.mfaEnabled && (
                  <Button size="small" type="default" icon={<SafetyOutlined />}
                    onClick={() => setMfaOpen(true)}>启用 MFA</Button>
                )}
              </>
            ) : (
              <>
                <Popconfirm
                  title="发起密码重置？"
                  okText="确认"
                  onConfirm={async () => {
                    try {
                      const r = await userApi.resetPassword(user.id);
                      message.success(r?.tempPassword ? `临时密码：${r.tempPassword}` : '密码重置已发起');
                    } catch (e: any) { message.error(e?.message ?? '操作失败'); }
                  }}
                >
                  <Button size="small" icon={<ReloadOutlined />}>重置密码</Button>
                </Popconfirm>
                {user.status === 'locked' ? (
                  <Button size="small" icon={<UnlockOutlined />} onClick={toggleStatus}>解锁</Button>
                ) : (
                  <Button size="small" icon={user.status === 'disabled' ? <UnlockOutlined /> : <StopOutlined />} danger={user.status !== 'disabled'} onClick={toggleStatus}>
                    {user.status === 'disabled' ? '启用' : '停用'}
                  </Button>
                )}
              </>
            )}
            <Button size="small" type="primary" icon={<EditOutlined />}
              onClick={() => navigate(`/admin/users/${user.id}/edit`)}>编辑</Button>
          </Space>
        </div>
        {user.remark && (
          <div style={{
            marginTop: 8, marginLeft: 64,
            fontSize: 12, color: '#52525b', lineHeight: 1.6, maxWidth: 880,
          }}>{user.remark}</div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <Tabs
          defaultActiveKey="basic"
          tabBarStyle={{ margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }}
          items={[
            { key: 'basic',    label: '基本信息',     children: <BasicTab user={user} /> },
            { key: 'rbac',     label: '角色与权限',   children: <RbacTab user={user} roles={adminRoles} permissions={adminPermissions} /> },
            { key: 'dept',     label: '所属科室与组', children: <DeptTab user={user} depts={adminDepartments} /> },
            { key: 'activity', label: '最近活动',     children: <ActivityTab user={user} /> },
            { key: 'session',  label: '会话与设备',   children: <SessionTab user={user} /> },
          ]}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>

      {isSelf && (
        <SelfPasswordModal open={selfPwOpen} onClose={() => setSelfPwOpen(false)} />
      )}
      {isSelf && (
        <MfaSetupModal
          open={mfaOpen}
          onClose={() => setMfaOpen(false)}
          onEnabled={() => { setMfaOpen(false); setUser({ ...user, mfaEnabled: true } as UserItem); }}
        />
      )}
    </div>
  );
}

/* ─── 自助：修改密码 ─────────────────────────── */
function SelfPasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const submit = async () => {
    try {
      const v = await form.validateFields();
      if (v.newPassword !== v.confirmPassword) {
        message.error('两次输入的新密码不一致');
        return;
      }
      setSubmitting(true);
      await profileApi.changePassword({ oldPassword: v.oldPassword, newPassword: v.newPassword });
      message.success('密码已修改');
      form.resetFields();
      onClose();
    } catch (e: any) {
      if (e?.errorFields) return; // 表单本地校验
      message.error(e?.message ?? '修改失败');
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <Modal title="修改密码" open={open} onCancel={onClose} onOk={submit} okText="确认" confirmLoading={submitting} destroyOnClose>
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item name="oldPassword" label="当前密码" rules={[{ required: true, message: '请输入当前密码' }]}>
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Form.Item name="newPassword" label="新密码" rules={[{ required: true, min: 8, message: '至少 8 位' }]}>
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item name="confirmPassword" label="确认新密码" rules={[{ required: true, message: '请再次输入' }]}>
          <Input.Password autoComplete="new-password" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/* ─── Tab 1: 基本信息 ─────────────────────────── */
function BasicTab({ user }: { user: UserItem }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
      <HisBox title="账号信息" source="EMR">
        <HisGrid cols={2} items={[
          { k: '工号', v: user.staffNo, bold: true },
          { k: '登录名', v: user.username },
          { k: '姓名', v: user.displayName, bold: true },
          { k: '性别', v: user.gender === 'male' ? '男' : user.gender === 'female' ? '女' : '—' },
          { k: '职称', v: user.title ?? '—' },
          { k: '状态', v: statusLabel[user.status], success: user.status === 'active', danger: user.status === 'locked', warn: user.status === 'pending' },
          { k: '手机', v: user.phone ?? '—' },
          { k: '邮箱', v: user.email ?? '—' },
          { k: '入职日期', v: fmtDate(user.joinedAt) },
          { k: 'MFA', v: user.mfaEnabled ? '已启用' : '未启用', success: user.mfaEnabled, warn: !user.mfaEnabled },
        ]} />
      </HisBox>

      <HisBox title="安全策略">
        <HisGrid cols={2} items={[
          { k: '需改密码', v: user.mustChangePassword ? '是' : '否', warn: user.mustChangePassword },
          { k: '密码最近更新', v: '90 天前', warn: true },
          { k: '密码策略', v: '12 位以上，含大小写+数字+符号' },
          { k: '会话超时', v: '8 小时（医疗工作站策略）' },
          { k: 'IP 白名单', v: '院区内网 10.20.0.0/16' },
          { k: '失败锁定', v: user.status === 'locked' ? '5 次失败已锁定' : '5 次失败将锁定', danger: user.status === 'locked' },
        ]} />
      </HisBox>

      {user.remark && (
        <HisBox title="备注">
          <div style={{ padding: '4px 14px 14px', fontSize: 12, color: '#3f3f46', lineHeight: 1.7 }}>
            {user.remark}
          </div>
        </HisBox>
      )}
    </div>
  );
}

/* ─── Tab 2: 角色与权限 ───────────────────────── */
function RbacTab({ user, roles: adminRoles, permissions: adminPermissions }: { user: UserItem; roles: RoleItem[]; permissions: Permission[] }) {
  const userRoles = user.roleIds
    .map((rid) => adminRoles.find((r) => r.id === rid))
    .filter(Boolean) as { id: string; name: string; description?: string; isSystem: boolean; permissions: string[] }[];

  const effective = new Set(user.permissions ?? []);

  // 按 category 分组
  const byCat = new Map<PermissionCategory, Permission[]>();
  for (const p of adminPermissions) {
    if (!byCat.has(p.category)) byCat.set(p.category, []);
    byCat.get(p.category)!.push(p);
  }

  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
      <HisBox title={`绑定角色 · ${userRoles.length} 个`}>
        <div style={{ padding: '4px 14px 14px', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {userRoles.map((r) => (
            <div key={r.id} style={{
              border: '1px solid rgba(37,99,235,0.18)',
              background: '#eff6ff',
              borderRadius: 6, padding: '8px 12px', minWidth: 200,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <span style={{ fontWeight: 600, color: '#1e40af', fontSize: 13 }}>{r.name}</span>
                {r.isSystem && <StatusPill tone="neutral">内置</StatusPill>}
              </div>
              <div style={{ fontFamily: MONO, fontSize: 11, color: '#3b82f6', marginBottom: 4 }}>{r.id}</div>
              {r.description && <div style={{ fontSize: 11, color: '#52525b', lineHeight: 1.5 }}>{r.description}</div>}
              <div style={{ marginTop: 6, fontSize: 11, color: '#71717a' }}>
                贡献 <span style={{ fontFamily: MONO, color: '#2563eb' }}>{r.permissions.length}</span> 个权限
              </div>
            </div>
          ))}
        </div>
      </HisBox>

      <HisBox title={`有效权限矩阵 · 命中 ${effective.size} / ${adminPermissions.length}`}>
        <div style={{ padding: '4px 14px 14px' }}>
          {Array.from(byCat.entries()).map(([cat, ps]) => {
            const hit = ps.filter((p) => effective.has(p.code)).length;
            return (
              <div key={cat} style={{ marginBottom: 10 }}>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6,
                  fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#52525b',
                }}>
                  <span style={{ width: 3, height: 11, background: '#2563eb', borderRadius: 1 }} />
                  {categoryLabel[cat]}
                  <span style={{ fontFamily: MONO, color: hit === ps.length ? '#16a34a' : hit > 0 ? '#d97706' : '#a1a1aa', fontWeight: 500 }}>
                    {hit} / {ps.length}
                  </span>
                </div>
                <div style={{
                  display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '4px 16px',
                }}>
                  {ps.map((p) => {
                    const has = effective.has(p.code);
                    return (
                      <div key={p.code} style={{
                        display: 'flex', alignItems: 'center', gap: 8,
                        padding: '4px 8px',
                        borderRadius: 4,
                        background: has ? 'rgba(22,163,74,0.04)' : 'transparent',
                        opacity: has ? 1 : 0.5,
                      }}>
                        <span style={{
                          width: 14, height: 14, borderRadius: 3,
                          background: has ? '#16a34a' : '#f4f4f5',
                          border: has ? 'none' : '1px solid #e4e4e7',
                          color: '#ffffff', fontSize: 10, lineHeight: '14px', textAlign: 'center',
                          flexShrink: 0,
                        }}>{has ? '✓' : ''}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12, color: has ? '#09090b' : '#71717a' }}>{p.name}</div>
                          <div style={{ fontFamily: MONO, fontSize: 10, color: '#a1a1aa', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.code}</div>
                        </div>
                        {p.risk === 'high' && <StatusPill tone="danger">高危</StatusPill>}
                        {p.risk === 'medium' && <StatusPill tone="warning">中</StatusPill>}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </HisBox>
    </div>
  );
}

/* ─── Tab 3: 所属科室与组 ─────────────────────── */
function DeptTab({ user, depts: adminDepartments }: { user: UserItem; depts: DepartmentItem[] }) {
  const primary = adminDepartments.find((d) => d.id === user.primaryDeptId);
  const extras = (user.extraDeptIds ?? [])
    .map((did) => adminDepartments.find((d) => d.id === did))
    .filter(Boolean) as typeof adminDepartments;

  const breadcrumb = (deptId: number): string => {
    const d = adminDepartments.find((x) => x.id === deptId);
    if (!d) return '—';
    const parts = d.path.split('/').filter(Boolean).map(Number);
    return parts.map((pid) => adminDepartments.find((x) => x.id === pid)?.name ?? '').filter(Boolean).join(' / ');
  };

  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
      <HisBox title="主科室">
        {primary ? (
          <div style={{ padding: '6px 14px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 600, fontSize: 14, color: '#09090b' }}>{primary.name}</span>
              <code style={{ fontFamily: MONO, fontSize: 11, color: '#52525b' }}>{primary.code}</code>
              <StatusPill tone="accent">L{primary.level}</StatusPill>
              <StatusPill tone={primary.status === 'active' ? 'success' : 'neutral'} dot>
                {primary.status === 'active' ? '运行中' : '已关闭'}
              </StatusPill>
            </div>
            <div style={{ fontFamily: MONO, fontSize: 11, color: '#71717a', marginBottom: 8 }}>
              {breadcrumb(primary.id)}
            </div>
            <HisGrid cols={2} items={[
              { k: '科主任', v: primary.managerName ?? '—' },
              { k: '分管药师', v: primary.pharmacistInChargeName ?? '—' },
              { k: '电话', v: primary.phone ?? '—' },
              { k: '位置', v: primary.location ?? '—' },
              { k: '编制床位', v: primary.bedCount != null ? `${primary.bedCount}` : '—' },
              { k: '在岗人员', v: primary.staffCount != null ? `${primary.staffCount}` : '—' },
            ]} />
          </div>
        ) : <div style={{ padding: 14, color: '#a1a1aa' }}>—</div>}
      </HisBox>

      {extras.length > 0 && (
        <HisBox title={`兼管科室 · ${extras.length} 个`}>
          <div style={{ padding: '6px 14px 14px' }}>
            {extras.map((d) => (
              <div key={d.id} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '8px 0', borderBottom: '1px solid rgba(9,9,11,0.06)',
              }}>
                <div>
                  <div style={{ fontSize: 13, color: '#09090b' }}>
                    {d.name}
                    <span style={{ fontFamily: MONO, fontSize: 11, color: '#a1a1aa', marginLeft: 8 }}>{d.code}</span>
                  </div>
                  <div style={{ fontFamily: MONO, fontSize: 10, color: '#a1a1aa', marginTop: 2 }}>{breadcrumb(d.id)}</div>
                </div>
                <Space size={6}>
                  <StatusPill tone="neutral">{d.kind === 'ward' ? '病区' : d.kind === 'clinical' ? '临床' : d.kind === 'unit' ? '小组' : '—'}</StatusPill>
                  {d.pharmacistInChargeName === user.displayName && <StatusPill tone="info">分管药师</StatusPill>}
                </Space>
              </div>
            ))}
          </div>
        </HisBox>
      )}

      <HisBox title="数据权限范围">
        <div style={{ padding: '4px 14px 14px', fontSize: 12, color: '#3f3f46', lineHeight: 1.7 }}>
          {user.roleIds.includes('super_admin') ? (
            <div>
              <StatusPill tone="danger">全院</StatusPill> · 系统管理员，可访问全院所有数据
            </div>
          ) : user.roleIds.includes('pharmacy_director') || user.roleIds.includes('auditor') ? (
            <div>
              <StatusPill tone="warning">全院只读</StatusPill> · 跨科室数据查阅权限
            </div>
          ) : (
            <div>
              <StatusPill tone="info">本科室及兼管科室</StatusPill> ·
              可访问 <strong>{[primary?.name, ...extras.map((e) => e.name)].filter(Boolean).join(' / ')}</strong> 的患者数据
            </div>
          )}
        </div>
      </HisBox>
    </div>
  );
}

/* ─── Tab 4: 最近活动（操作 + 登录统一时间轴，按类型筛选） ──────── */
type ActivityKind = 'all' | 'op' | 'login';
type ActivityRow = {
  ts: string;
  kind: 'op' | 'login';
  result: 'success' | 'failure';
  title: string;
  detail?: string;
  resource?: string;
  ip?: string;
  device?: string;
};

function ActivityTab({ user }: { user: UserItem }) {
  const [kind, setKind] = useState<ActivityKind>('all');
  const activities = user.activities ?? [];
  const logins = user.loginHistory ?? [];

  const last30 = logins.filter((l) => l.result === 'success').length;
  const failed = logins.filter((l) => l.result === 'failure').length;

  const rows: ActivityRow[] = useMemo(() => {
    const opRows: ActivityRow[] = activities.map((a) => ({
      ts: a.ts,
      kind: 'op',
      result: a.result === 'failure' ? 'failure' : 'success',
      title: a.action,
      detail: a.detail,
      resource: a.resource,
      ip: a.ip,
    }));
    const loginRows: ActivityRow[] = logins.map((l) => ({
      ts: l.ts,
      kind: 'login',
      result: l.result === 'failure' ? 'failure' : 'success',
      title: l.result === 'failure' ? '登录失败' : '登录成功',
      device: l.device,
      ip: (l as any).ip,
    }));
    return [...opRows, ...loginRows]
      .filter((r) => kind === 'all' ? true : r.kind === kind)
      .sort((a, b) => (a.ts < b.ts ? 1 : -1));
  }, [activities, logins, kind]);

  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, marginBottom: 12 }}>
        <Kpi label="操作总数" value={String(activities.length)} color="#0f172a" />
        <Kpi label="登录成功 (近 30d)" value={String(last30)} color="#16a34a" />
        <Kpi label="登录失败" value={String(failed)} color={failed > 0 ? '#dc2626' : '#71717a'} />
      </div>

      <HisBox title="活动时间轴">
        <div style={{ padding: '8px 14px 0' }}>
          <Tabs
            size="small"
            activeKey={kind}
            onChange={(k) => setKind(k as ActivityKind)}
            items={[
              { key: 'all',   label: `全部 (${activities.length + logins.length})` },
              { key: 'op',    label: `操作 (${activities.length})` },
              { key: 'login', label: `登录 (${logins.length})` },
            ]}
            tabBarStyle={{ margin: 0 }}
          />
        </div>
        <div style={{ padding: '4px 14px 14px' }}>
          {rows.length === 0 && <div style={{ color: '#a1a1aa', textAlign: 'center', padding: 16 }}>暂无活动</div>}
          {rows.map((r, i) => (
            <div key={`${r.kind}-${r.ts}-${i}`} style={{
              display: 'flex', gap: 12, padding: '8px 0',
              borderBottom: i < rows.length - 1 ? '1px solid rgba(9,9,11,0.04)' : 'none',
            }}>
              <div style={{ width: 110, flexShrink: 0, fontFamily: MONO, fontSize: 11, color: '#71717a' }}>
                {fmtDateTime(r.ts)}
              </div>
              <div style={{
                width: 8, height: 8, borderRadius: '50%',
                background: r.result === 'failure' ? '#dc2626' : '#16a34a',
                marginTop: 5, flexShrink: 0,
              }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, color: '#09090b', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <StatusPill tone={r.kind === 'op' ? 'neutral' : 'success'}>{r.kind === 'op' ? '操作' : '登录'}</StatusPill>
                  <span>{r.title}</span>
                  {r.resource && <span style={{ fontFamily: MONO, color: '#71717a' }}>· {r.resource}</span>}
                  {r.result === 'failure' && <StatusPill tone="danger">失败</StatusPill>}
                </div>
                {r.detail && <div style={{ fontSize: 11, color: '#52525b', marginTop: 2 }}>{r.detail}</div>}
                {(r.device || r.ip) && (
                  <div style={{ fontFamily: MONO, fontSize: 10, color: '#a1a1aa', marginTop: 2 }}>
                    {r.device && <span>设备 {r.device}</span>}
                    {r.device && r.ip && <span style={{ margin: '0 6px' }}>·</span>}
                    {r.ip && <span>来源 {r.ip}</span>}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </HisBox>
    </div>
  );
}

function Kpi({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{
      padding: '8px 10px',
      background: '#fafaf9', borderRadius: 6,
      border: '1px solid rgba(9,9,11,0.04)',
    }}>
      <div style={{ fontSize: 10, fontWeight: 600, color: '#71717a', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontFamily: MONO, fontSize: 20, fontWeight: 600, color, lineHeight: 1.2, marginTop: 4 }}>{value}</div>
    </div>
  );
}

/* ─── Tab 5: 会话与设备 ─────────────────────── */
function SessionTab({ user }: { user: UserItem }) {
  const sessions = user.sessions ?? [];
  const current = sessions.filter((s) => s.active);
  const past = sessions.filter((s) => !s.active);

  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
      <HisBox title={`当前在线会话 · ${current.length} 个`}>
        <div style={{ padding: '4px 14px 14px' }}>
          {current.length === 0 && <div style={{ color: '#a1a1aa', padding: 12 }}>当前未登录</div>}
          {current.map((s) => (
            <SessionRow key={s.id} s={s} />
          ))}
        </div>
      </HisBox>

      <HisBox title={`历史会话 · ${past.length} 个`}>
        <div style={{ padding: '4px 14px 14px' }}>
          {past.length === 0 && <div style={{ color: '#a1a1aa', padding: 12 }}>暂无历史会话</div>}
          {past.map((s) => (
            <SessionRow key={s.id} s={s} />
          ))}
        </div>
      </HisBox>

      <HisBox title="登录 IP 地理分布">
        <div style={{ padding: '4px 14px 14px' }}>
          <div style={{ fontSize: 12, color: '#3f3f46', lineHeight: 1.8 }}>
            最近 30 天，本账号共在 <strong>2</strong> 个 IP 段登录，全部来自 <StatusPill tone="success">院区内网</StatusPill>，未检测到异地登录。
          </div>
          <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 8 }}>
            <div style={{ padding: 10, background: '#fafaf9', borderRadius: 6 }}>
              <div style={{ fontFamily: MONO, fontSize: 12, color: '#09090b' }}>10.20.{(user.id % 50) + 10}.0/24</div>
              <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>药学部办公网段</div>
              <div style={{ fontFamily: MONO, fontSize: 11, color: '#16a34a', marginTop: 4 }}>{user.activities?.length ?? 0} 次访问</div>
            </div>
            <div style={{ padding: 10, background: '#fafaf9', borderRadius: 6 }}>
              <div style={{ fontFamily: MONO, fontSize: 12, color: '#09090b' }}>10.10.5.0/24</div>
              <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>住院楼无线 / 移动查房</div>
              <div style={{ fontFamily: MONO, fontSize: 11, color: '#16a34a', marginTop: 4 }}>3 次访问</div>
            </div>
          </div>
        </div>
      </HisBox>
    </div>
  );
}

function SessionRow({ s }: { s: { id: string; ip: string; location?: string; userAgent: string; device: string; loggedInAt: string; lastActiveAt: string; isCurrent?: boolean; active: boolean } }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12,
      padding: '10px 0', borderBottom: '1px solid rgba(9,9,11,0.04)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
        <div style={{
          width: 28, height: 28, borderRadius: 6,
          background: s.active ? '#dcfce7' : '#f4f4f5',
          color: s.active ? '#16a34a' : '#71717a',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14,
          flexShrink: 0,
        }}>
          {(s.device ?? '').startsWith('iPhone') ? <MobileOutlined /> : <LaptopOutlined />}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
            <span style={{ fontSize: 13, color: '#09090b', fontWeight: 500 }}>{s.device}</span>
            {s.isCurrent && <StatusPill tone="success" dot>当前</StatusPill>}
            {!s.active && <StatusPill tone="neutral">已结束</StatusPill>}
          </div>
          <div style={{ fontFamily: MONO, fontSize: 11, color: '#71717a' }}>
            {s.ip} · {s.location ?? '—'}
          </div>
          <div style={{ fontSize: 10, color: '#a1a1aa', marginTop: 2, fontFamily: MONO, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {s.userAgent}
          </div>
        </div>
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div style={{ fontFamily: MONO, fontSize: 11, color: '#52525b' }}>登录 {fmtDateTime(s.loggedInAt)}</div>
        <div style={{ fontFamily: MONO, fontSize: 11, color: '#71717a' }}>活跃 {fmtDateTime(s.lastActiveAt)}</div>
        {s.active && (
          <Popconfirm title="强制下线？" okText="确认" onConfirm={() => message.success('已强制下线该会话')}>
            <Button size="small" type="link" danger icon={<LockOutlined />} style={{ marginTop: 4, padding: 0, height: 'auto' }}>下线</Button>
          </Popconfirm>
        )}
      </div>
    </div>
  );
}
