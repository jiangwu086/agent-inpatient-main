// 角色编辑器 (/admin/roles/new + /admin/roles/:id/edit)
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Input, Space, message, Modal } from 'antd';
import {
  ArrowLeftOutlined, SaveOutlined, RocketOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { adminPermissions } from '@/mock';
import { Surface, StatusPill } from '@/components/ui';
import { useApiQuery } from '@/hooks/useApi';
import { useQueryClient } from '@tanstack/react-query';
import { roleApi } from '@/api/iam';
import type { RoleItem, PermissionCategory } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const categoryLabel: Record<PermissionCategory, string> = {
  data: '数据', agent: '智能体', config: '配置', admin: '管理', audit: '审计',
};
const categoryColor: Record<PermissionCategory, string> = {
  data: '#2563eb', agent: '#7c3aed', config: '#0891b2', admin: '#dc2626', audit: '#d97706',
};

interface DraftRole {
  code: string;
  name: string;
  description: string;
  status: 'active' | 'disabled';
  permissions: Set<string>;
}

function roleToDraft(r: RoleItem): DraftRole {
  return {
    code: r.code, name: r.name,
    description: r.description ?? '',
    status: r.status,
    permissions: new Set(r.permissions),
  };
}

const emptyDraft: DraftRole = {
  code: '', name: '', description: '',
  status: 'active',
  permissions: new Set(),
};

export default function RoleEditor() {
  useHideChromeOnMount();
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEdit = !!id && id !== 'new';
  const { data: baseRole } = useApiQuery(
    ['iam', 'role', id],
    () => roleApi.get(id!),
    { enabled: isEdit },
  );
  const [draft, setDraft] = useState<DraftRole>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const qc = useQueryClient();
  // useMemo 不该用作 effect；baseRole 异步到达后用 useEffect 回填
  useEffect(() => {
    if (baseRole) setDraft(roleToDraft(baseRole));
  }, [baseRole]);
  const [activeCat, setActiveCat] = useState<PermissionCategory>('data');

  const togglePerm = (code: string) => {
    setDraft((d) => {
      const next = new Set(d.permissions);
      if (next.has(code)) next.delete(code); else next.add(code);
      return { ...d, permissions: next };
    });
  };

  const toggleGroup = (group: string, on: boolean) => {
    setDraft((d) => {
      const next = new Set(d.permissions);
      adminPermissions
        .filter((p) => p.group === group)
        .forEach((p) => { if (on) next.add(p.code); else next.delete(p.code); });
      return { ...d, permissions: next };
    });
  };

  // 分类统计
  const catStats = (['data', 'agent', 'config', 'admin', 'audit'] as PermissionCategory[]).map((cat) => {
    const all = adminPermissions.filter((p) => p.category === cat);
    const hit = all.filter((p) => draft.permissions.has(p.code));
    return { cat, total: all.length, hit: hit.length };
  });

  // 当前分类下按 group 分组
  const currentGroups = useMemo(() => {
    const map = new Map<string, typeof adminPermissions>();
    adminPermissions.filter((p) => p.category === activeCat).forEach((p) => {
      if (!map.has(p.group)) map.set(p.group, []);
      map.get(p.group)!.push(p);
    });
    return Array.from(map.entries());
  }, [activeCat]);

  const handleSave = () => {
    if (!draft.code.trim() || !draft.name.trim()) {
      message.warning('请填写角色名称和 Code');
      return;
    }
    if (draft.permissions.size === 0) {
      message.warning('请至少授予一个权限');
      return;
    }
    Modal.confirm({
      title: isEdit ? '保存角色变更？' : '创建角色？',
      content: isEdit
        ? `角色 ${draft.name} 的权限将立即生效，已绑定的 ${baseRole?.userCount ?? 0} 个用户在 5 分钟内同步`
        : `创建自定义角色 ${draft.name}，初始包含 ${draft.permissions.size} 个权限`,
      okText: isEdit ? '保存' : '创建',
      cancelText: '取消',
      centered: true,
      okButtonProps: { loading: saving },
      onOk: async () => {
        setSaving(true);
        try {
          const payload: Partial<RoleItem> = {
            code: draft.code.trim(),
            name: draft.name.trim(),
            description: draft.description,
            status: draft.status,
            permissions: Array.from(draft.permissions),
          };
          if (isEdit) {
            await roleApi.update(id!, payload);
          } else {
            await roleApi.create(payload);
          }
          message.success(isEdit ? '角色已更新' : '角色已创建');
          qc.invalidateQueries({ queryKey: ['iam', 'roles'] });
          qc.invalidateQueries({ queryKey: ['iam', 'role', id] });
          navigate(isEdit ? `/admin/roles/${id}` : '/admin/roles');
        } catch (e: any) {
          message.error(e?.message || '保存失败');
          throw e;  // Modal 保持打开
        } finally {
          setSaving(false);
        }
      },
    });
  };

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
            onClick={() => navigate(isEdit ? `/admin/roles/${id}` : '/admin/roles')} />
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
              {isEdit ? '编辑角色' : '新建角色'}
            </div>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b' }}>
              {draft.name.trim() || '未命名角色'}
              {draft.code && (
                <code style={{ fontFamily: MONO, fontSize: 12, color: '#52525b', marginLeft: 10, fontWeight: 400 }}>
                  {draft.code}
                </code>
              )}
            </h2>
          </div>
          {baseRole?.isSystem && <StatusPill tone="warning">编辑系统角色需谨慎</StatusPill>}
        </Space>
        <Space size={6}>
          <Button onClick={() => navigate(isEdit ? `/admin/roles/${id}` : '/admin/roles')}>取消</Button>
          <Button type="primary" icon={isEdit ? <SaveOutlined /> : <RocketOutlined />} onClick={handleSave}>
            {isEdit ? '保存' : '创建'}
          </Button>
        </Space>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexWrap: 'wrap', gap: 0, background: '#fafafa' }}>
        {/* 左侧：分类导航 */}
        <div style={{
          borderRight: '1px solid rgba(9,9,11,0.06)',
          background: '#ffffff', overflow: 'auto',
          padding: '16px 0',
          flex: '1 1 200px', minWidth: 0,
        }}>
          <div style={{ padding: '0 14px 10px', fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa' }}>
            权限分类
          </div>
          {catStats.map((s) => {
            const active = activeCat === s.cat;
            return (
              <button
                key={s.cat}
                onClick={() => setActiveCat(s.cat)}
                style={{
                  width: '100%', padding: '10px 14px', textAlign: 'left',
                  border: 'none', cursor: 'pointer',
                  background: active ? 'rgba(37,99,235,0.06)' : 'transparent',
                  borderLeft: `3px solid ${active ? categoryColor[s.cat] : 'transparent'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  fontFamily: 'inherit',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 8, height: 8, borderRadius: 2, background: categoryColor[s.cat] }} />
                  <span style={{ color: active ? '#09090b' : '#52525b', fontSize: 13, fontWeight: active ? 600 : 400 }}>
                    {categoryLabel[s.cat]}
                  </span>
                </span>
                <span style={{
                  fontFamily: MONO, fontSize: 11,
                  color: s.hit === s.total ? '#16a34a' : s.hit > 0 ? categoryColor[s.cat] : '#a1a1aa',
                }}>
                  {s.hit}/{s.total}
                </span>
              </button>
            );
          })}

          <div style={{ marginTop: 24, padding: '0 14px' }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginBottom: 8 }}>
              基本信息
            </div>
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 11, color: '#71717a', marginBottom: 4 }}>Code <span style={{ color: '#dc2626' }}>*</span></div>
              <Input size="small" value={draft.code}
                disabled={isEdit && baseRole?.isSystem}
                onChange={(e) => setDraft((d) => ({ ...d, code: e.target.value }))}
                placeholder="如：data_analyst"
                style={{ fontFamily: MONO }}
              />
            </div>
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 11, color: '#71717a', marginBottom: 4 }}>名称 <span style={{ color: '#dc2626' }}>*</span></div>
              <Input size="small" value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder="如：数据分析师"
              />
            </div>
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 11, color: '#71717a', marginBottom: 4 }}>描述</div>
              <Input.TextArea size="small" value={draft.description}
                onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                rows={3}
                placeholder="说明此角色的职责与使用场景"
              />
            </div>
          </div>
        </div>

        {/* 中间：权限勾选树 */}
        <div style={{ overflow: 'auto', padding: 20, flex: '2 1 480px', minWidth: 0 }}>
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            marginBottom: 14,
          }}>
            <h3 style={{
              margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b',
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <span style={{ width: 4, height: 14, background: categoryColor[activeCat], borderRadius: 2 }} />
              {categoryLabel[activeCat]} 类权限
            </h3>
            <div style={{ fontFamily: MONO, fontSize: 12, color: '#71717a' }}>
              {catStats.find((s) => s.cat === activeCat)?.hit ?? 0}
              <span style={{ color: '#a1a1aa' }}> / {catStats.find((s) => s.cat === activeCat)?.total ?? 0}</span>
            </div>
          </div>

          {currentGroups.map(([group, ps]) => {
            const groupHit = ps.filter((p) => draft.permissions.has(p.code)).length;
            const allSelected = groupHit === ps.length;
            return (
              <Surface key={group} padding={14} style={{ marginBottom: 12 }}>
                <div style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  marginBottom: 10, paddingBottom: 8,
                  borderBottom: '1px solid rgba(9,9,11,0.04)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 600, color: '#09090b', fontSize: 13 }}>{group}</span>
                    <span style={{ fontFamily: MONO, fontSize: 11, color: allSelected ? '#16a34a' : groupHit > 0 ? '#d97706' : '#a1a1aa' }}>
                      {groupHit} / {ps.length}
                    </span>
                  </div>
                  <Button size="small" type="link"
                    onClick={() => toggleGroup(group, !allSelected)}>
                    {allSelected ? '全部取消' : '全选'}
                  </Button>
                </div>
                <div style={{
                  display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 6,
                }}>
                  {ps.map((p) => {
                    const has = draft.permissions.has(p.code);
                    return (
                      <div
                        key={p.code}
                        onClick={() => togglePerm(p.code)}
                        style={{
                          display: 'flex', alignItems: 'flex-start', gap: 8,
                          padding: '8px 10px',
                          borderRadius: 4, cursor: 'pointer',
                          background: has ? 'rgba(37,99,235,0.04)' : '#ffffff',
                          border: `1px solid ${has ? 'rgba(37,99,235,0.2)' : 'rgba(9,9,11,0.06)'}`,
                          transition: 'all 100ms',
                        }}>
                        <div style={{
                          width: 14, height: 14, borderRadius: 3, flexShrink: 0,
                          background: has ? '#2563eb' : '#ffffff',
                          border: `1px solid ${has ? '#2563eb' : '#d4d4d8'}`,
                          color: '#ffffff', fontSize: 10, lineHeight: '12px', textAlign: 'center',
                          marginTop: 2,
                        }}>{has ? '✓' : ''}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontSize: 12, color: '#09090b' }}>{p.name}</span>
                            {p.risk === 'high' && <StatusPill tone="danger">高危</StatusPill>}
                            {p.risk === 'medium' && <StatusPill tone="warning">中</StatusPill>}
                          </div>
                          <div style={{ fontFamily: MONO, fontSize: 10, color: '#a1a1aa', marginTop: 1 }}>{p.code}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Surface>
            );
          })}
        </div>

        {/* 右侧：实时预览 */}
        <div style={{
          borderLeft: '1px solid rgba(9,9,11,0.06)',
          background: '#ffffff', overflow: 'auto',
          padding: 16,
          flex: '1 1 280px', minWidth: 0,
        }}>
          <div style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
            color: '#2563eb', marginBottom: 8,
          }}>
            已选 {draft.permissions.size} 个权限
          </div>
          <div style={{
            fontFamily: MONO, fontSize: 36, fontWeight: 600, color: '#09090b',
            lineHeight: 1, letterSpacing: '-0.03em', marginBottom: 4,
          }}>{draft.permissions.size}</div>
          <div style={{ fontSize: 11, color: '#71717a', marginBottom: 14 }}>
            / {adminPermissions.length} 个总权限
          </div>

          <div style={{ marginBottom: 14 }}>
            {catStats.map((s) => (
              <div key={s.cat} style={{ marginBottom: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                  <span style={{ color: '#52525b', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ width: 6, height: 6, borderRadius: 2, background: categoryColor[s.cat] }} />
                    {categoryLabel[s.cat]}
                  </span>
                  <span style={{ fontFamily: MONO, color: s.hit > 0 ? categoryColor[s.cat] : '#a1a1aa' }}>{s.hit}/{s.total}</span>
                </div>
                <div style={{ height: 4, borderRadius: 2, background: '#f4f4f5', overflow: 'hidden' }}>
                  <div style={{
                    width: `${s.total === 0 ? 0 : (s.hit / s.total) * 100}%`,
                    height: '100%', background: categoryColor[s.cat],
                  }} />
                </div>
              </div>
            ))}
          </div>

          {/* 风险提示 */}
          {(() => {
            const highRiskHit = adminPermissions.filter((p) => p.risk === 'high' && draft.permissions.has(p.code));
            if (highRiskHit.length === 0) return null;
            return (
              <div style={{
                padding: 10, background: 'rgba(220,38,38,0.04)',
                border: '1px solid rgba(220,38,38,0.16)',
                borderRadius: 6, marginBottom: 14,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#dc2626', fontWeight: 600, marginBottom: 6 }}>
                  <span>⚠</span> 包含 {highRiskHit.length} 个高危权限
                </div>
                <div style={{ fontSize: 11, color: '#7f1d1d', lineHeight: 1.6 }}>
                  {highRiskHit.slice(0, 3).map((p) => p.name).join(' · ')}
                  {highRiskHit.length > 3 && ` 等 ${highRiskHit.length} 项`}
                </div>
              </div>
            );
          })()}

          <div style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase',
            color: '#71717a', marginBottom: 8,
          }}>已选权限清单</div>
          <div style={{ maxHeight: 280, overflow: 'auto' }}>
            {Array.from(draft.permissions).map((code) => {
              const p = adminPermissions.find((x) => x.code === code);
              if (!p) return null;
              return (
                <div key={code} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '4px 0', fontSize: 11, gap: 8,
                }}>
                  <span style={{ color: '#09090b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                    {p.name}
                  </span>
                  <span style={{ width: 8, height: 8, borderRadius: 2, background: categoryColor[p.category], flexShrink: 0 }} />
                </div>
              );
            })}
            {draft.permissions.size === 0 && (
              <div style={{ fontSize: 11, color: '#a1a1aa', textAlign: 'center', padding: 20 }}>
                还未选择任何权限
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
