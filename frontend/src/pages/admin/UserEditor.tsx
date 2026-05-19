// 用户编辑器 (/admin/users/new + /admin/users/:id/edit)
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button, Input, Select, Radio, Space, Switch, Cascader, message, Modal,
} from 'antd';
import {
  ArrowLeftOutlined, SaveOutlined, UserAddOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { adminUsers, adminRoles, adminDepartments } from '@/mock';
import { Surface, StatusPill } from '@/components/ui';
import type { UserItem, UserStatus } from '@/types';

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
    staffNo: u.staffNo, username: u.username, displayName: u.displayName,
    title: u.title, gender: u.gender, phone: u.phone, email: u.email,
    status: u.status,
    primaryDeptId: u.primaryDeptId, extraDeptIds: u.extraDeptIds ?? [],
    roleIds: u.roleIds.slice(),
    mustChangePassword: u.mustChangePassword ?? false,
    mfaEnabled: u.mfaEnabled ?? false,
    initialPassword: '',
    remark: u.remark,
  };
}

/* 构造科室级联选项 */
function buildDeptCascader() {
  const map = new Map<number, any>();
  const roots: any[] = [];
  for (const d of adminDepartments) {
    map.set(d.id, { value: d.id, label: d.name, children: [] });
  }
  for (const d of adminDepartments) {
    const node = map.get(d.id)!;
    if (d.parentId == null) roots.push(node);
    else map.get(d.parentId)?.children.push(node);
  }
  // 清理空 children
  const clean = (n: any) => { if (n.children.length === 0) delete n.children; else n.children.forEach(clean); };
  roots.forEach(clean);
  return roots;
}

function pathOf(deptId: number | null): number[] {
  if (deptId == null) return [];
  const d = adminDepartments.find((x) => x.id === deptId);
  if (!d) return [];
  return d.path.split('/').filter(Boolean).map(Number);
}

export default function UserEditor() {
  useHideChromeOnMount();
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id && id !== 'new';
  const baseUser = useMemo(
    () => (isEdit ? adminUsers.find((u) => String(u.id) === id) : undefined),
    [id, isEdit],
  );
  const [draft, setDraft] = useState<DraftUser>(baseUser ? userToDraft(baseUser) : emptyDraft);

  const update = <K extends keyof DraftUser>(k: K, v: DraftUser[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  const deptOpts = useMemo(buildDeptCascader, []);

  const handleSave = () => {
    if (!draft.staffNo.trim() || !draft.displayName.trim() || !draft.username.trim() || !draft.primaryDeptId) {
      message.warning('请填写工号 / 姓名 / 登录名 / 主科室');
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
      okText: isEdit ? '保存' : '创建', cancelText: '取消',
      onOk: () => {
        message.success(isEdit ? '用户已更新' : '用户已创建');
        navigate(isEdit ? `/admin/users/${id}` : '/admin/users');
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
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, maxWidth: 1320, margin: '0 auto', alignItems: 'flex-start' }}>
          <div style={{ flex: '1 1 480px', minWidth: 0 }}>
            <SectionBox title="基本信息" subtitle="工号 / 姓名 / 性别 / 职称 / 联系方式">
              <Row2>
                <Field label="工号" required>
                  <Input
                    value={draft.staffNo}
                    onChange={(e) => update('staffNo', e.target.value)}
                    placeholder="如：RX-021"
                    style={{ fontFamily: MONO }}
                  />
                </Field>
                <Field label="登录名" required>
                  <Input
                    value={draft.username}
                    onChange={(e) => update('username', e.target.value)}
                    placeholder="拼音 / 邮箱前缀"
                    style={{ fontFamily: MONO }}
                  />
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
                  <Select
                    value={draft.title}
                    onChange={(v) => update('title', v)}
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
                    ]}
                    style={{ width: '100%' }}
                  />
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
            </SectionBox>

            <SectionBox title="账号与安全" subtitle="初始密码 / 强制改密 / MFA">
              {!isEdit && (
                <Field label="初始密码">
                  <Input.Password
                    value={draft.initialPassword}
                    onChange={(e) => update('initialPassword', e.target.value)}
                    style={{ fontFamily: MONO }}
                  />
                  <div style={{ fontSize: 11, color: '#71717a', marginTop: 4 }}>
                    密码将通过短信发送给用户，默认要求首次登录强制修改
                  </div>
                </Field>
              )}
              <div style={{
                display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14,
              }}>
                <Field label="首次登录强制改密">
                  <Switch checked={draft.mustChangePassword} onChange={(v) => update('mustChangePassword', v)} />
                </Field>
                <Field label="双因子认证 (MFA)">
                  <Switch checked={draft.mfaEnabled} onChange={(v) => update('mfaEnabled', v)} />
                  <div style={{ fontSize: 11, color: '#71717a', marginTop: 4 }}>
                    高权限账号（主任 / 管理员）建议开启
                  </div>
                </Field>
              </div>
            </SectionBox>

            <SectionBox title="科室绑定" subtitle="主科室决定数据范围 / 兼管科室可选">
              <Field label="主科室" required>
                <Cascader
                  value={pathOf(draft.primaryDeptId)}
                  onChange={(v) => update('primaryDeptId', v.length > 0 ? (v[v.length - 1] as number) : null)}
                  options={deptOpts}
                  changeOnSelect
                  expandTrigger="hover"
                  placeholder="选择主科室（如 心血管内科）"
                  style={{ width: '100%' }}
                />
              </Field>
              <Field label="兼管科室（可多选）">
                <Select
                  mode="multiple"
                  value={draft.extraDeptIds}
                  onChange={(v) => update('extraDeptIds', v)}
                  options={adminDepartments
                    .filter((d) => d.level >= 3 && d.id !== draft.primaryDeptId)
                    .map((d) => ({ value: d.id, label: `${d.name}（${d.code}）` }))}
                  placeholder="如：CCU / RICU"
                  style={{ width: '100%' }}
                />
              </Field>
            </SectionBox>

            <SectionBox title="角色绑定" subtitle="可叠加多个角色，权限取并集">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
                {adminRoles.map((r) => {
                  const checked = draft.roleIds.includes(r.id);
                  return (
                    <div
                      key={r.id}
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
                          <span style={{ fontFamily: MONO, fontSize: 10, color: '#a1a1aa' }}>{r.permissions.length} 权限</span>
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
            </SectionBox>
          </div>

          {/* 右栏：实时预览 */}
          <div style={{ flex: '1 1 320px', minWidth: 0 }}>
            <div style={{ position: 'sticky', top: 0 }}>
              <Surface padding={14}>
                <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 8 }}>
                  权限预览
                </div>
                <div style={{
                  fontFamily: MONO, fontSize: 28, fontWeight: 600, color: '#09090b',
                  lineHeight: 1, marginBottom: 4,
                }}>{selectedPerms.size}</div>
                <div style={{ fontSize: 11, color: '#71717a', marginBottom: 12 }}>
                  共 {draft.roleIds.length} 个角色合并后的有效权限
                </div>

                <div style={{ fontSize: 11, color: '#71717a', marginBottom: 6 }}>所选角色</div>
                <Space size={4} wrap style={{ marginBottom: 14 }}>
                  {draft.roleIds.length === 0 && <span style={{ fontSize: 11, color: '#a1a1aa' }}>（未选）</span>}
                  {draft.roleIds.map((rid) => {
                    const r = adminRoles.find((x) => x.id === rid);
                    return r ? <StatusPill key={rid} tone="accent">{r.name}</StatusPill> : null;
                  })}
                </Space>

                <div style={{ fontSize: 11, color: '#71717a', marginBottom: 6 }}>主科室路径</div>
                <div style={{ fontFamily: MONO, fontSize: 11, color: '#52525b', marginBottom: 14 }}>
                  {draft.primaryDeptId
                    ? pathOf(draft.primaryDeptId).map((pid) => adminDepartments.find((d) => d.id === pid)?.name).filter(Boolean).join(' / ')
                    : <span style={{ color: '#dc2626' }}>未选</span>}
                </div>

                <div style={{ fontSize: 11, color: '#71717a', marginBottom: 6 }}>账号风险</div>
                <Space size={4} wrap>
                  {draft.mfaEnabled
                    ? <StatusPill tone="success">MFA 已开启</StatusPill>
                    : <StatusPill tone="warning">未启用 MFA</StatusPill>}
                  {draft.mustChangePassword && <StatusPill tone="info">首登需改密</StatusPill>}
                  {draft.roleIds.some((r) => ['super_admin', 'pharmacy_director'].includes(r)) && !draft.mfaEnabled && (
                    <StatusPill tone="danger">高权限建议 MFA</StatusPill>
                  )}
                </Space>
              </Surface>
            </div>
          </div>
        </div>
      </div>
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
