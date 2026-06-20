// 用户编辑器 (/admin/users/new + /admin/users/:id/edit)
import { useMemo, useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button, Input, Select, Radio, Space, Switch, Cascader, message, Modal, Tabs,
} from 'antd';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftOutlined, SaveOutlined, UserAddOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { useAuthStore } from '@/stores/auth';
import { Surface, StatusPill } from '@/components/ui';
import { useApiQuery } from '@/hooks/useApi';
import { userApi, roleApi, deptApi } from '@/api/iam';
import MfaSetupModal from '@/components/MfaSetupModal';
import type { UserItem, UserStatus, DepartmentItem, RoleItem } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

interface DraftUser {
  staffNo: string;
  username: string;
  displayName: string;
  title?: string;
  gender?: 'male' | 'female';
  phone?: string;
  email?: string;
  status: UserStatus;
  primaryDeptId: number | null;
  extraDeptIds: number[];
  roleIds: string[];
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  initialPassword: string;
  remark?: string;
}

const emptyDraft: DraftUser = {
  staffNo: '', username: '', displayName: '',
  title: '药师', gender: 'male', phone: '', email: '',
  status: 'pending',
  primaryDeptId: null, extraDeptIds: [],
  roleIds: ['pharmacist'],
  mustChangePassword: true, mfaEnabled: false,
  initialPassword: 'Pumch@2026',
  remark: '',
};

function userToDraft(u: UserItem): DraftUser {
  return {
    staffNo: u.staffNo ?? '',
    username: u.username ?? '',
    displayName: u.displayName ?? '',
    title: u.title ?? '',
    gender: u.gender ?? 'male',
    phone: u.phone ?? '',
    email: u.email ?? '',
    status: u.status ?? 'active',
    primaryDeptId: u.primaryDeptId ?? null,
    extraDeptIds: u.extraDeptIds ?? [],
    roleIds: (u.roleIds ?? []).slice(),
    mustChangePassword: u.mustChangePassword ?? false,
    mfaEnabled: u.mfaEnabled ?? false,
    initialPassword: '',
    remark: u.remark ?? '',
  };
}

/* 构造科室级联选项 */
function buildDeptCascader(depts: DepartmentItem[]) {
  const map = new Map<number, any>();
  const roots: any[] = [];
  for (const d of depts) {
    map.set(d.id, { value: d.id, label: d.name, children: [] });
  }
  for (const d of depts) {
    const node = map.get(d.id)!;
    if (d.parentId == null) roots.push(node);
    else map.get(d.parentId)?.children.push(node);
  }
  const clean = (n: any) => { if (n.children.length === 0) delete n.children; else n.children.forEach(clean); };
  roots.forEach(clean);
  return roots;
}

function pathOf(depts: DepartmentItem[], deptId: number | null): number[] {
  if (deptId == null) return [];
  const d = depts.find((x) => x.id === deptId);
  if (!d) return [];
  return d.path.split('/').filter(Boolean).map(Number);
}

export default function UserEditor() {
  useHideChromeOnMount();
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id && id !== 'new';
  const { data: userData } = useApiQuery(
    ['iam', 'user', id],
    () => userApi.get(id!),
    { enabled: isEdit },
  );
  const { data: deptTree } = useApiQuery(['iam', 'depts'], () => deptApi.tree());
  const { data: rolePage } = useApiQuery(['iam', 'roles'], () => roleApi.list({ page: 1, size: 200 }));
  const adminDepartments: DepartmentItem[] = deptTree ?? [];
  // 后端 /roles 返回直接数组，roleApi 包装层兼容 PageResult，两种都判一下
  const adminRoles: RoleItem[] = Array.isArray(rolePage)
    ? (rolePage as unknown as RoleItem[])
    : (rolePage?.items ?? []);

  const baseUser = userData;
  const currentUser = useAuthStore((s) => s.user);
  const isSelf = isEdit && currentUser && String(currentUser.id) === String(id);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<DraftUser>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [mfaOpen, setMfaOpen] = useState(false);
  // userData 异步到达后才能回填表单
  useEffect(() => {
    if (baseUser) setDraft(userToDraft(baseUser));
  }, [baseUser]);

  const update = <K extends keyof DraftUser>(k: K, v: DraftUser[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  const deptOpts = useMemo(() => buildDeptCascader(adminDepartments), [adminDepartments]);

  const handleSave = () => {
    // 编辑场景 staffNo 可空（admin 等内置账号本来就没工号）；新建必填
    if (!isEdit && !draft.staffNo.trim()) {
      message.warning('请填写工号');
      return;
    }
    if (!draft.displayName.trim() || !draft.username.trim() || !draft.primaryDeptId) {
      message.warning('请填写姓名 / 登录名 / 主科室');
      return;
    }
    if (draft.roleIds.length === 0) {
      message.warning('请至少选择一个角色');
      return;
    }
    Modal.confirm({
      title: isEdit ? '保存更改？' : '创建用户？',
      content: isEdit
        ? '保存后将生效新角色 / 科室绑定，旧权限缓存会在 5 分钟内刷新'
        : `创建新用户 ${draft.displayName} (${draft.staffNo})，并通过短信发送初始密码`,
      okText: isEdit ? '保存' : '创建',
      cancelText: '取消',
      centered: true,
      okButtonProps: { loading: saving },
      onOk: async () => {
        setSaving(true);
        try {
          // 构造提交 payload；initialPassword 仅新建时发，编辑留空不改密码
          const payload: Partial<UserItem> = {
            staffNo: draft.staffNo.trim(),
            username: draft.username.trim(),
            displayName: draft.displayName.trim(),
            title: draft.title,
            gender: draft.gender,
            phone: draft.phone,
            email: draft.email,
            status: draft.status,
            primaryDeptId: draft.primaryDeptId ?? undefined,
            extraDeptIds: draft.extraDeptIds,
            roleIds: draft.roleIds,
            mustChangePassword: draft.mustChangePassword,
            // mfaEnabled 不在 payload 里 —— 管理员不能直接开启别人 MFA，必须用户自己扫码绑定。
            // 关闭走单独的 _reset-mfa endpoint。
            remark: draft.remark,
          };
          if (!isEdit && draft.initialPassword) {
            // 后端字段名是 password，前端 draft 里叫 initialPassword
            (payload as any).password = draft.initialPassword;
          }
          if (isEdit) {
            await userApi.update(id!, payload);
          } else {
            await userApi.create(payload);
          }
          message.success(isEdit ? '用户已更新' : '用户已创建');
          qc.invalidateQueries({ queryKey: ['iam', 'users'] });
          qc.invalidateQueries({ queryKey: ['iam', 'user', id] });
          navigate(isEdit ? `/admin/users/${id}` : '/admin/users');
        } catch (e: any) {
          message.error(e?.message || '保存失败，请稍后重试');
          throw e;  // 让 Modal 保持打开
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const selectedPerms = new Set(
    draft.roleIds.flatMap((rid) => adminRoles.find((r) => r.id === rid)?.permissions ?? []),
  );

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* Top Bar */}
      <div style={{
        flexShrink: 0, height: 52, padding: '0 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={10}>
          <Button type="text" icon={<ArrowLeftOutlined />}
            onClick={() => navigate(isEdit ? `/admin/users/${id}` : '/admin/users')} />
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
              {isEdit ? '编辑用户' : '新建用户'}
            </div>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b' }}>
              {draft.displayName.trim() || (isEdit ? baseUser?.displayName : '未命名')}
              {draft.staffNo && (
                <code style={{ fontFamily: MONO, fontSize: 12, color: '#52525b', marginLeft: 10, fontWeight: 400 }}>
                  {draft.staffNo}
                </code>
              )}
            </h2>
          </div>
        </Space>
        <Space size={6}>
          <Button onClick={() => navigate(isEdit ? `/admin/users/${id}` : '/admin/users')}>取消</Button>
          <Button type="primary" icon={isEdit ? <SaveOutlined /> : <UserAddOutlined />} onClick={handleSave}>
            {isEdit ? '保存' : '创建'}
          </Button>
        </Space>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflow: 'auto', padding: '20px 24px', background: '#fafafa' }}>
        <div style={{ maxWidth: 1320, margin: '0 auto' }}>
          {/* 顶部：权限预览（不再占 tab 宽度） */}
          <Surface padding={14} style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb' }}>
                  权限预览
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 2 }}>
                  <span style={{ fontFamily: MONO, fontSize: 24, fontWeight: 600, color: '#09090b', lineHeight: 1 }}>{selectedPerms.size}</span>
                  <span style={{ fontSize: 11, color: '#71717a' }}>共 {draft.roleIds.length} 个角色合并后的有效权限</span>
                </div>
              </div>

              <div style={{ borderLeft: '1px solid rgba(9,9,11,0.06)', height: 36 }} />

              <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                <div style={{ fontSize: 11, color: '#71717a', marginBottom: 4 }}>所选角色</div>
                <Space size={4} wrap>
                  {draft.roleIds.length === 0 && <span style={{ fontSize: 11, color: '#a1a1aa' }}>（未选）</span>}
                  {draft.roleIds.map((rid) => {
                    const r = adminRoles.find((x) => x.id === rid);
                    return r ? <StatusPill key={rid} tone="accent">{r.name}</StatusPill> : null;
                  })}
                </Space>
              </div>

              <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                <div style={{ fontSize: 11, color: '#71717a', marginBottom: 4 }}>主科室路径</div>
                <div style={{ fontFamily: MONO, fontSize: 11, color: '#52525b' }}>
                  {draft.primaryDeptId
                    ? pathOf(adminDepartments, draft.primaryDeptId).map((pid) => adminDepartments.find((d) => d.id === pid)?.name).filter(Boolean).join(' / ')
                    : <span style={{ color: '#dc2626' }}>未选</span>}
                </div>
              </div>

              <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                <div style={{ fontSize: 11, color: '#71717a', marginBottom: 4 }}>账号风险</div>
                <Space size={4} wrap>
                  {draft.mfaEnabled
                    ? <StatusPill tone="success">MFA 已开启</StatusPill>
                    : <StatusPill tone="warning">未启用 MFA</StatusPill>}
                  {draft.mustChangePassword && <StatusPill tone="info">首登需改密</StatusPill>}
                  {draft.roleIds.some((r) => ['super_admin', 'pharmacy_director'].includes(r)) && !draft.mfaEnabled && (
                    <StatusPill tone="danger">高权限建议 MFA</StatusPill>
                  )}
                </Space>
              </div>
            </div>
          </Surface>

          <div style={{ minWidth: 0 }}>
            <Surface padding={0}>
            <Tabs
              defaultActiveKey="basic"
              tabBarStyle={{ padding: '0 18px', marginBottom: 0, background: '#fafaf9' }}
              items={[
                {
                  key: 'basic',
                  label: '基本信息',
                  children: (
                    <div style={{ padding: 16 }}>
                      <Row2>
                        <Field label="工号" required={!isEdit}>
                          <Input value={draft.staffNo}
                            onChange={(e) => update('staffNo', e.target.value)}
                            placeholder="如：RX-021" style={{ fontFamily: MONO }} />
                        </Field>
                        <Field label="登录名" required>
                          <Input value={draft.username}
                            onChange={(e) => update('username', e.target.value)}
                            placeholder="拼音 / 邮箱前缀" style={{ fontFamily: MONO }} />
                        </Field>
                      </Row2>
                      <Row2>
                        <Field label="姓名" required>
                          <Input value={draft.displayName} onChange={(e) => update('displayName', e.target.value)} placeholder="如：张三" />
                        </Field>
                        <Field label="性别">
                          <Radio.Group value={draft.gender} onChange={(e) => update('gender', e.target.value)}>
                            <Radio value="male">男</Radio>
                            <Radio value="female">女</Radio>
                          </Radio.Group>
                        </Field>
                      </Row2>
                      <Row2>
                        <Field label="职称">
                          <Select value={draft.title} onChange={(v) => update('title', v)}
                            options={[
                              { value: '主任药师', label: '主任药师' },
                              { value: '副主任药师', label: '副主任药师' },
                              { value: '主管药师', label: '主管药师' },
                              { value: '药师', label: '药师' },
                              { value: '实习药师', label: '实习药师' },
                              { value: '实施工程师', label: '实施工程师' },
                              { value: '数据工程师', label: '数据工程师' },
                              { value: '系统管理员', label: '系统管理员' },
                              { value: '审计员', label: '审计员' },
                            ]} style={{ width: '100%' }} />
                        </Field>
                        <Field label="状态">
                          <Radio.Group value={draft.status} onChange={(e) => update('status', e.target.value)}>
                            <Radio value="active">在用</Radio>
                            <Radio value="pending">待激活</Radio>
                            <Radio value="disabled">停用</Radio>
                          </Radio.Group>
                        </Field>
                      </Row2>
                      <Row2>
                        <Field label="手机">
                          <Input value={draft.phone} onChange={(e) => update('phone', e.target.value)} placeholder="13800138000" style={{ fontFamily: MONO }} />
                        </Field>
                        <Field label="邮箱">
                          <Input value={draft.email} onChange={(e) => update('email', e.target.value)} placeholder="user@pumch.cn" style={{ fontFamily: MONO }} />
                        </Field>
                      </Row2>
                      <Field label="备注">
                        <Input.TextArea value={draft.remark} onChange={(e) => update('remark', e.target.value)} rows={2}
                          placeholder="如：分管 CCU + 心内 6F" />
                      </Field>
                    </div>
                  ),
                },
                {
                  key: 'security',
                  label: '账号与安全',
                  children: (
                    <div style={{ padding: 16 }}>
                      {!isEdit && (
                        <Field label="初始密码">
                          <Input.Password value={draft.initialPassword}
                            onChange={(e) => update('initialPassword', e.target.value)} style={{ fontFamily: MONO }} />
                          <div style={{ fontSize: 11, color: '#71717a', marginTop: 4 }}>
                            密码将通过短信发送给用户，默认要求首次登录强制修改
                          </div>
                        </Field>
                      )}
                      <Field label="首次登录强制改密">
                        <Switch checked={draft.mustChangePassword} onChange={(v) => update('mustChangePassword', v)} />
                      </Field>
                      <Field label="双因子认证 (MFA)">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          {draft.mfaEnabled
                            ? <StatusPill tone="success" dot>已开启</StatusPill>
                            : <StatusPill tone="warning">未启用</StatusPill>}
                          {isSelf && !draft.mfaEnabled && (
                            <Button size="small" type="primary" onClick={() => setMfaOpen(true)}>立即启用（扫码）</Button>
                          )}
                          {draft.mfaEnabled && isEdit && (
                            <Button size="small" danger
                              onClick={async () => {
                                try {
                                  await userApi.resetMfa(id!);
                                  message.success('已强制关闭该用户 MFA，secret 已清空');
                                  update('mfaEnabled', false);
                                } catch (e: any) {
                                  message.error(e?.message || '操作失败');
                                }
                              }}>{isSelf ? '关闭' : '强制关闭'}</Button>
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: '#71717a', marginTop: 6, lineHeight: 1.6 }}>
                          {isSelf
                            ? <>开启 MFA 需扫码绑定 Authenticator App 上的 secret，点上面按钮跳到 "个人资料 → 启用 MFA" 走完流程。</>
                            : <>管理员不能直接开启别人的 MFA（必须本人扫码绑定 secret）。请让用户进 "个人资料 → 启用 MFA" 自助开启；如已丢失手机+备份码可点"强制关闭"重置。</>}
                        </div>
                      </Field>
                    </div>
                  ),
                },
                {
                  key: 'dept',
                  label: '科室绑定',
                  children: (
                    <div style={{ padding: 16 }}>
                      <Field label="主科室" required>
                        <Cascader value={pathOf(adminDepartments, draft.primaryDeptId)}
                          onChange={(v) => update('primaryDeptId', v.length > 0 ? (v[v.length - 1] as number) : null)}
                          options={deptOpts} changeOnSelect expandTrigger="hover"
                          placeholder="选择主科室（如 心血管内科）" style={{ width: '100%' }}
                          displayRender={(_labels, selectedOptions) => {
                            // 当 options 尚未加载 / 不包含该节点时，AntD 默认直接渲染 id。
                            // 这里强制按 id 从 adminDepartments 拼出名称路径。
                            const ids = pathOf(adminDepartments, draft.primaryDeptId);
                            if (ids.length === 0) return '';
                            const names = ids
                              .map((pid) => adminDepartments.find((d) => d.id === pid)?.name)
                              .filter(Boolean);
                            return names.length > 0 ? names.join(' / ') : (selectedOptions?.map((o) => o.label).join(' / ') ?? '');
                          }}
                        />
                      </Field>
                      <Field label="兼管科室（可多选）">
                        <Select mode="multiple" value={draft.extraDeptIds}
                          onChange={(v) => update('extraDeptIds', v)}
                          options={adminDepartments
                            .filter((d) => d.level >= 3 && d.id !== draft.primaryDeptId)
                            .map((d) => ({ value: d.id, label: `${d.name}（${d.code}）` }))}
                          placeholder="如：CCU / RICU" style={{ width: '100%' }} />
                      </Field>
                    </div>
                  ),
                },
                {
                  key: 'role',
                  label: `角色与权限${draft.roleIds.length > 0 ? ` (${draft.roleIds.length})` : ''}`,
                  children: (
                    <div style={{ padding: 16 }}>
                      <div style={{ fontSize: 11, color: '#71717a', marginBottom: 10 }}>
                        可叠加多个角色，权限取并集
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
                        {adminRoles.map((r) => {
                          const checked = draft.roleIds.includes(r.id);
                          return (
                            <div key={r.id}
                              onClick={() => update('roleIds', checked
                                ? draft.roleIds.filter((x) => x !== r.id)
                                : [...draft.roleIds, r.id])}
                              style={{
                                border: `1px solid ${checked ? '#2563eb' : 'rgba(9,9,11,0.08)'}`,
                                background: checked ? '#eff6ff' : '#ffffff',
                                borderRadius: 6, padding: '10px 12px', cursor: 'pointer',
                                display: 'flex', alignItems: 'flex-start', gap: 10,
                                transition: 'all 120ms',
                              }}>
                              <div style={{
                                width: 16, height: 16, borderRadius: 3, flexShrink: 0,
                                background: checked ? '#2563eb' : '#ffffff',
                                border: `1px solid ${checked ? '#2563eb' : '#d4d4d8'}`,
                                color: '#ffffff', fontSize: 11, textAlign: 'center', lineHeight: '14px',
                                marginTop: 1,
                              }}>{checked ? '✓' : ''}</div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span style={{ fontWeight: 600, color: '#09090b', fontSize: 13 }}>{r.name}</span>
                                  {r.isSystem && <StatusPill tone="neutral">内置</StatusPill>}
                                  <span style={{ fontFamily: MONO, fontSize: 10, color: '#a1a1aa' }}>{(r.permissions ?? []).length} 权限</span>
                                </div>
                                {r.description && (
                                  <div style={{ fontSize: 11, color: '#71717a', marginTop: 2, lineHeight: 1.5 }}>
                                    {r.description}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ),
                },
              ]}
            />
            </Surface>
          </div>
        </div>
      </div>

      {isSelf && (
        <MfaSetupModal
          open={mfaOpen}
          onClose={() => setMfaOpen(false)}
          onEnabled={() => { setMfaOpen(false); update('mfaEnabled', true); message.success('MFA 已启用'); }}
        />
      )}
    </div>
  );
}

/* ─── 局部组件 ──────────────────────────────────── */
function SectionBox({ title, subtitle, children }: {
  title: string; subtitle?: string; children: React.ReactNode;
}) {
  return (
    <section style={{ marginBottom: 20 }}>
      <header style={{ marginBottom: 10 }}>
        <h3 style={{
          margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
          textTransform: 'uppercase', color: '#71717a',
        }}>{title}</h3>
        {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
      </header>
      <Surface padding={16}>{children}</Surface>
    </section>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{
        fontSize: 12, fontWeight: 500, color: '#475569', marginBottom: 6,
        display: 'flex', alignItems: 'center', gap: 4,
      }}>
        {label}
        {required && <span style={{ color: '#dc2626' }}>*</span>}
      </div>
      {children}
    </div>
  );
}

function Row2({ children }: { children: React.ReactNode }) {
  return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>{children}</div>;
}
