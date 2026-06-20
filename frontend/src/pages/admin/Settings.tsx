// 管理后台 / 系统设置 - HIS 风全屏 banner + 左侧 SectionNav + 右侧滚动
import { useMemo, useRef, useState } from 'react';
import {
  Button, Space, Modal, Form, Input, InputNumber, Select, Switch, message, Popconfirm, Tag,
} from 'antd';
import {
  SettingOutlined, EditOutlined, ReloadOutlined, SaveOutlined, CloudDownloadOutlined,
  SafetyOutlined, MailOutlined, BellOutlined, LockOutlined, DatabaseOutlined,
  InfoCircleOutlined, RobotOutlined, ApiOutlined, PlusOutlined, DeleteOutlined, StarFilled,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { systemSettings as mockSettings } from '@/mock';
import { useApiQuery } from '@/hooks/useApi';
import { useQueryClient } from '@tanstack/react-query';
import { settingsApi, llmEndpointApi, type LlmEndpointView, type LlmEndpointCreatePayload } from '@/api/settings';
import { useEffect } from 'react';
import { Surface, StatusPill } from '@/components/ui';
// 递归构造"空骨架"：保留同结构，字符串→''，数字→0，布尔→false，数组→[]
function buildEmpty<T>(s: T): T {
  if (s === null || s === undefined) return s;
  if (Array.isArray(s)) return [] as unknown as T;
  switch (typeof s) {
    case 'string':  return '' as unknown as T;
    case 'number':  return 0 as unknown as T;
    case 'boolean': return false as unknown as T;
    case 'object': {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(s as object)) out[k] = buildEmpty((s as Record<string, unknown>)[k]);
      return out as T;
    }
    default: return s;
  }
}
const initialSettings = buildEmpty(mockSettings);
import { HisBox, HisGrid, SectionNav, useSectionSpy } from '@/components/clinical/his';
import type { SystemSettings } from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const fmtDateTime = (s?: string) =>
  s ? new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
const fmtDate = (s?: string) =>
  s ? new Date(s).toLocaleDateString('zh-CN') : '—';

const sections = [
  { id: 'sec-llm',       label: 'LLM 模型' },
  { id: 'sec-embedding', label: '嵌入模型' },
  { id: 'sec-smtp',      label: '邮件 SMTP' },
  { id: 'sec-sms',       label: '短信通知' },
  { id: 'sec-password',  label: '登录策略', accent: true },
  { id: 'sec-security',  label: '安全合规', accent: true },
  { id: 'sec-backup',    label: '数据备份' },
  { id: 'sec-system',    label: '系统信息' },
];

export default function Settings() {
  useHideChromeOnMount();
  const qc = useQueryClient();
  const [settings, setSettings] = useState<SystemSettings>(initialSettings);
  // 后端 GET /settings/_all 聚合接口，用真实配置 deep-merge mock 默认骨架（保留 license / 子字段）
  const { data: realSettings } = useApiQuery(['settings', 'all'], () => settingsApi.all());
  useEffect(() => {
    if (!realSettings || typeof realSettings !== 'object') return;
    const real = realSettings as unknown as Record<string, unknown>;
    setSettings((prev) => {
      const prevMap = prev as unknown as Record<string, unknown>;
      const merged: Record<string, unknown> = { ...prevMap };
      for (const k of Object.keys(real)) {
        const r = real[k];
        const d = prevMap[k];
        merged[k] = (r && typeof r === 'object' && d && typeof d === 'object' && !Array.isArray(d))
          ? { ...(d as object), ...(r as object) }
          : (r ?? d);
      }
      return merged as unknown as SystemSettings;
    });
  }, [realSettings]);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [healthChecking, setHealthChecking] = useState(false);
  const [backingUp, setBackingUp] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeId] = useSectionSpy(scrollRef, 'sec-llm', settings.system.version);

  const license = settings.system.license;
  const daysToExpire = useMemo(() => {
    const d = (new Date(license.expiresAt).getTime() - new Date('2026-05-20').getTime()) / 86400_000;
    return Math.round(d);
  }, [license.expiresAt]);

  const handleHealthCheck = async () => {
    setHealthChecking(true);
    try {
      const arr = await llmEndpointApi.testAll();
      const healthy = arr.filter((x) => x.status === 'healthy').length;
      setSettings((s) => ({
        ...s,
        llm: { ...s.llm, healthCheckedAt: new Date().toISOString(),
               healthStatus: healthy === arr.length ? 'healthy' : (healthy > 0 ? 'degraded' : 'down') },
      }));
      qc.invalidateQueries({ queryKey: ['llm', 'endpoints'] });
      message[healthy === arr.length ? 'success' : 'warning'](`健康检测：${healthy}/${arr.length} 在线`);
    } catch (e: any) {
      message.error(e?.message || '健康检测失败');
    } finally {
      setHealthChecking(false);
    }
  };

  const handleBackupNow = async () => {
    setBackingUp(true);
    try {
      const r = await settingsApi.backupNow();
      message.success(`已触发备份任务 · ${r.taskId}`);
    } catch (e: any) {
      message.error(e?.message || '触发备份失败');
    } finally {
      setBackingUp(false);
    }
  };

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* ─── Banner ─── */}
      <div style={{
        flexShrink: 0, padding: '10px 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={12} style={{ minWidth: 0 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8, flexShrink: 0,
            background: '#eff6ff', color: '#2563eb',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16,
          }}>
            <SettingOutlined />
          </div>
          <div style={{ lineHeight: 1.3, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                系统设置
              </h2>
              <StatusPill tone="info">{settings.system.deployMode}</StatusPill>
              <StatusPill tone="success" dot>{license.organization}</StatusPill>
              <StatusPill tone={daysToExpire < 90 ? 'warning' : 'neutral'}>
                授权剩余 {daysToExpire} 天
              </StatusPill>
            </div>
            <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
              <span style={{ fontFamily: MONO }}>{settings.system.productCode}@{settings.system.version}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span style={{ fontFamily: MONO }}>build {settings.system.buildHash}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>构建 {fmtDateTime(settings.system.buildAt)}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>{settings.system.chipPlatform}</span>
            </div>
          </div>
        </Space>
        <Space size={6}>
          <Button size="small" icon={<ReloadOutlined spin={healthChecking} />} onClick={handleHealthCheck}>
            健康检测
          </Button>
        </Space>
      </div>

      {/* ─── Body: 左 Sidebar + 右 滚动 ─── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', background: '#f8fafc' }}>
        {/* 左 sidebar 230px */}
        <div style={{
          width: 230, flexShrink: 0, padding: '14px 12px',
          background: '#ffffff',
          borderRight: '1px solid rgba(15,23,42,0.04)',
          overflowY: 'auto',
        }}>
          <div style={{
            fontSize: 10, fontWeight: 600, letterSpacing: '0.1em',
            textTransform: 'uppercase', color: '#a1a1aa', padding: '4px 10px 8px',
          }}>配置分组</div>
          <SidebarNav sections={sections} scrollRef={scrollRef} activeId={activeId} />
          <div style={{
            margin: '14px 10px 4px', padding: '10px 12px',
            background: '#fafaf9', borderRadius: 6,
            border: '1px solid rgba(15,23,42,0.04)',
          }}>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', color: '#71717a', textTransform: 'uppercase' }}>
              当前激活模型
            </div>
            <div style={{
              marginTop: 6, fontFamily: MONO, fontSize: 12, color: '#0f172a', fontWeight: 500,
              wordBreak: 'break-all', lineHeight: 1.4,
            }}>
              {settings.llm.defaultModel}
            </div>
            <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#71717a' }}>
              <StatusPill tone={settings.llm.healthStatus === 'healthy' ? 'success' : 'warning'} dot>
                {settings.llm.healthStatus}
              </StatusPill>
              <span style={{ fontFamily: MONO }}>{settings.llm.healthCheckedAt ? fmtDateTime(settings.llm.healthCheckedAt) : '未巡检'}</span>
            </div>
          </div>
          <div style={{
            margin: '10px 10px 4px', padding: '10px 12px',
            background: '#fafaf9', borderRadius: 6,
            border: '1px solid rgba(15,23,42,0.04)',
          }}>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', color: '#71717a', textTransform: 'uppercase' }}>
              在线节点
            </div>
            <div style={{
              marginTop: 6, fontFamily: MONO, fontSize: 18, color: '#16a34a', fontWeight: 600,
            }}>
              {settings.system.cluster.filter((c) => c.status === 'healthy').length}
              <span style={{ color: '#71717a', fontSize: 12, fontWeight: 400 }}> / {settings.system.cluster.length}</span>
            </div>
          </div>
        </div>

        {/* 右 滚动内容 */}
        <div ref={scrollRef} style={{
          flex: 1, overflowY: 'auto', padding: '12px 16px 60vh',
          scrollbarGutter: 'stable', position: 'relative',
        }}>
          <LlmSection onEdit={() => setEditKey('llm')} />
          <EmbeddingSection settings={settings} onEdit={() => setEditKey('embedding')} />
          <SmtpSection settings={settings} onEdit={() => setEditKey('smtp')}
            onTest={async () => {
              try { const r = await settingsApi.smtpTest(); message[r.ok ? 'success' : 'error'](r.message || (r.ok ? '已发送' : '失败')); }
              catch (e: any) { message.error(e?.message || '测试失败'); }
            }} />
          <SmsSection settings={settings} onEdit={() => setEditKey('sms')} />
          <PasswordSection settings={settings} onEdit={() => setEditKey('password')} />
          <SecuritySection settings={settings} onEdit={() => setEditKey('security')} />
          <BackupSection settings={settings} onEdit={() => setEditKey('backup')}
            onBackupNow={handleBackupNow} backingUp={backingUp} />
          <SystemSectionView settings={settings} daysToExpire={daysToExpire} />
        </div>
      </div>

      <EditModal
        openKey={editKey}
        settings={settings}
        onClose={() => setEditKey(null)}
        onSave={(patch) => {
          setSettings((s) => ({ ...s, ...patch }));
          setEditKey(null);
          message.success('已保存');
        }}
      />
    </div>
  );
}

// ─── Sidebar 自定义（比 SectionNav 更宽，按 spec 230px sidebar） ────
function SidebarNav({ sections, scrollRef, activeId }: {
  sections: { id: string; label: string; accent?: boolean }[];
  scrollRef: React.RefObject<HTMLDivElement | null>;
  activeId: string;
}) {
  // 复用 SectionNav 的 click 行为但用更宽样式
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {sections.map((s) => {
        const active = s.id === activeId;
        return (
          <button
            key={s.id}
            onClick={() => {
              const root = scrollRef.current;
              const el = root?.querySelector('#' + s.id) as HTMLElement | null;
              if (!root || !el) return;
              const elTop = el.getBoundingClientRect().top - root.getBoundingClientRect().top;
              root.scrollTo({ top: root.scrollTop + elTop - 8, behavior: 'smooth' });
            }}
            style={{
              width: '100%', padding: '7px 10px',
              display: 'flex', alignItems: 'center', gap: 8,
              border: 'none', cursor: 'pointer',
              background: active ? '#eff6ff' : 'transparent',
              color: active ? '#2563eb' : (s.accent ? '#3f3f46' : '#52525b'),
              borderRadius: 4,
              fontSize: 12, fontWeight: active ? 600 : 500, textAlign: 'left',
              transition: 'all 120ms',
              fontFamily: 'inherit',
            }}
            onMouseEnter={(e) => {
              if (!active) e.currentTarget.style.background = '#f4f4f5';
            }}
            onMouseLeave={(e) => {
              if (!active) e.currentTarget.style.background = 'transparent';
            }}
          >
            <span style={{
              width: 5, height: 5, borderRadius: 3, flexShrink: 0,
              background: active ? '#2563eb' : (s.accent ? '#d97706' : '#cbd5e1'),
            }} />
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

// ─── 公用 section header ──────────────────────────────
function SectionHead({ id, icon, title, subtitle, action }: {
  id: string;
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div id={id} style={{
      display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
      padding: '4px 4px 8px', scrollMarginTop: 12,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{
          width: 24, height: 24, borderRadius: 5, background: '#eff6ff', color: '#2563eb',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13,
        }}>{icon}</div>
        <div>
          <h3 style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.01em' }}>
            {title}
          </h3>
          {subtitle && <div style={{ fontSize: 11, color: '#71717a', marginTop: 1 }}>{subtitle}</div>}
        </div>
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

// ─── LLM Section ──────────────────────────────────────
// 真实接通 sys_llm_endpoint。列表 / 新增 / 编辑 / 删除 / 设默认 / 测试连接。
function LlmSection({ onEdit }: { onEdit: () => void }) {
  const qc = useQueryClient();
  const { data: endpoints, isLoading, refetch } = useApiQuery<LlmEndpointView[]>(
    ['llm', 'endpoints', 'inference'],
    () => llmEndpointApi.list(false),
  );
  const list = endpoints ?? [];
  const defaultEp = list.find((e) => e.isDefault);

  const [editTarget, setEditTarget] = useState<LlmEndpointView | null>(null);
  const [creating, setCreating] = useState(false);
  const [testingId, setTestingId] = useState<number | null>(null);
  const [testingAll, setTestingAll] = useState(false);

  const invalidate = () => qc.invalidateQueries({ queryKey: ['llm', 'endpoints'] });

  const handleTest = async (id: number) => {
    setTestingId(id);
    try {
      const r = await llmEndpointApi.test(id);
      message[r.status === 'healthy' ? 'success' : 'warning'](`连接 ${r.status === 'healthy' ? '正常' : r.status}`);
      invalidate();
    } catch (e: any) {
      message.error(e?.message || '测试失败');
    } finally { setTestingId(null); }
  };

  const handleTestAll = async () => {
    setTestingAll(true);
    try {
      const arr = await llmEndpointApi.testAll();
      const healthy = arr.filter((x) => x.status === 'healthy').length;
      message.info(`${healthy}/${arr.length} 健康`);
      invalidate();
    } catch (e: any) {
      message.error(e?.message || '健康检测失败');
    } finally { setTestingAll(false); }
  };

  const handleSetDefault = async (id: number) => {
    try { await llmEndpointApi.setDefault(id); message.success('已设为默认'); invalidate(); }
    catch (e: any) { message.error(e?.message || '操作失败'); }
  };

  const handleDelete = async (id: number) => {
    try { await llmEndpointApi.remove(id); message.success('已删除'); invalidate(); }
    catch (e: any) { message.error(e?.message || '删除失败（默认 endpoint 不能删除）'); }
  };

  return (
    <>
      <SectionHead id="sec-llm" icon={<RobotOutlined />} title="LLM 模型配置"
        subtitle="推理后端 / API 密钥 / 速率限流 / 健康巡检"
        action={
          <Space size={4}>
            <Button size="small" icon={<ReloadOutlined spin={testingAll} />} onClick={handleTestAll}>
              全部健康检测
            </Button>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => refetch()}>刷新</Button>
            <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>新增模型</Button>
            <Button size="small" icon={<EditOutlined />} onClick={onEdit}>全局策略</Button>
          </Space>
        } />

      <HisBox title="主推理服务（business-app → ai-engine → vLLM）">
        {defaultEp ? (
          <HisGrid items={[
            { k: '默认模型',   v: defaultEp.code, bold: true },
            { k: '健康状态',   v: defaultEp.healthStatus ?? '未检测',
              success: defaultEp.healthStatus === 'healthy',
              warn:    defaultEp.healthStatus === 'degraded',
              danger:  defaultEp.healthStatus === 'down',
            },
            { k: '推理后端',   v: defaultEp.provider },
            { k: 'Endpoint',  v: defaultEp.endpoint },
            { k: 'Model',     v: defaultEp.model },
            { k: 'API Key',   v: defaultEp.apiKey || '未设置' },
            { k: '上下文',    v: defaultEp.contextLen ? `${(defaultEp.contextLen / 1024).toFixed(0)}K` : '未配置' },
            { k: 'GPU',       v: defaultEp.gpuCount ? `${defaultEp.gpuCount} × ${defaultEp.gpuType ?? '未配置型号'}` : '未配置' },
            { k: '请求超时',  v: `${defaultEp.timeoutSeconds ?? 60} 秒` },
            { k: '速率 QPM',  v: defaultEp.rateLimitQpm ? `${defaultEp.rateLimitQpm} 请求/分钟` : '不限' },
            { k: '最近检测',  v: fmtDateTime(defaultEp.healthCheckedAt || undefined), span: 2 },
          ]} />
        ) : (
          <div style={{ padding: '20px 14px', color: '#94a3b8', fontSize: 12 }}>
            尚未配置任何推理 endpoint，点右上角"新增模型"添加。
          </div>
        )}
      </HisBox>

      <HisBox title={
        <span>可用模型清单 <span style={{ fontFamily: MONO, color: '#94a3b8', fontWeight: 400 }}>{list.length}</span></span>
      }>
        <div style={{ padding: '4px 12px 12px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: '#fafaf9', color: '#71717a', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                <th style={th()}>模型 / Code</th>
                <th style={th()}>后端</th>
                <th style={{ ...th(), fontFamily: MONO }}>Endpoint</th>
                <th style={th('right')}>上下文</th>
                <th style={th('right')}>GPU</th>
                <th style={th()}>状态</th>
                <th style={th()}>健康</th>
                <th style={th('right')}>操作</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && list.length === 0 && (
                <tr><td colSpan={8} style={{ ...td(), color: '#94a3b8', padding: '20px 8px', textAlign: 'center' }}>加载中…</td></tr>
              )}
              {!isLoading && list.length === 0 && (
                <tr><td colSpan={8} style={{ ...td(), color: '#94a3b8', padding: '20px 8px', textAlign: 'center' }}>暂无模型配置，点击右上角"新增模型"</td></tr>
              )}
              {list.map((m) => (
                <tr key={m.id} style={{
                  borderBottom: '1px solid #f4f4f5',
                  background: m.isDefault ? '#fef9c310' : 'transparent',
                }}>
                  <td style={td()}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {m.isDefault && <Tag color="gold" style={{ margin: 0, fontSize: 10, padding: '0 4px', lineHeight: '16px' }}>默认</Tag>}
                      <span style={{ fontFamily: MONO, fontWeight: 500, color: '#0f172a' }}>{m.code}</span>
                    </div>
                    <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>{m.name} · {m.model}</div>
                  </td>
                  <td style={td()}>{m.provider}</td>
                  <td style={{ ...td(), fontFamily: MONO, color: '#475569', fontSize: 11 }}>{m.endpoint}</td>
                  <td style={td('right', true)}>{m.contextLen ? `${(m.contextLen / 1024).toFixed(0)}K` : <span style={{ color: '#94a3b8' }}>未配</span>}</td>
                  <td style={td('right', true)}>{m.gpuCount ? `${m.gpuCount}` : <span style={{ color: '#94a3b8' }}>无</span>}</td>
                  <td style={td()}>
                    {m.status === 'active' && <StatusPill tone="success" dot>active</StatusPill>}
                    {m.status === 'standby' && <StatusPill tone="info" dot>standby</StatusPill>}
                    {m.status === 'inactive' && <StatusPill tone="neutral">inactive</StatusPill>}
                  </td>
                  <td style={td()}>
                    {m.healthStatus === 'healthy'  && <StatusPill tone="success" dot>healthy</StatusPill>}
                    {m.healthStatus === 'degraded' && <StatusPill tone="warning" dot>degraded</StatusPill>}
                    {m.healthStatus === 'down'     && <StatusPill tone="danger" dot>down</StatusPill>}
                    {!m.healthStatus && <span style={{ color: '#cbd5e1' }}>—</span>}
                  </td>
                  <td style={{ ...td('right') }}>
                    <Space size={2}>
                      <Button size="small" type="text" icon={<ThunderboltOutlined />}
                        loading={testingId === m.id} onClick={() => handleTest(m.id)} title="测试连接" />
                      {!m.isDefault && (
                        <Button size="small" type="text" icon={<StarFilled style={{ color: '#d4d4d8' }} />}
                          onClick={() => handleSetDefault(m.id)} title="设为默认" />
                      )}
                      <Button size="small" type="text" icon={<EditOutlined />}
                        onClick={() => setEditTarget(m)} title="编辑" />
                      <Popconfirm title="确认删除该 endpoint？" okText="删除" cancelText="取消" okButtonProps={{ danger: true }}
                        disabled={m.isDefault}
                        onConfirm={() => handleDelete(m.id)}>
                        <Button size="small" type="text" icon={<DeleteOutlined />}
                          disabled={m.isDefault} danger title={m.isDefault ? '默认 endpoint 不能删除' : '删除'} />
                      </Popconfirm>
                    </Space>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </HisBox>

      <LlmEndpointEditModal
        open={creating || editTarget !== null}
        target={editTarget}
        onClose={() => { setCreating(false); setEditTarget(null); }}
        onSaved={() => { setCreating(false); setEditTarget(null); invalidate(); }}
      />
    </>
  );
}

// ─── LLM Endpoint 新增 / 编辑 弹窗 ────────────────────
function LlmEndpointEditModal({ open, target, onClose, onSaved }: {
  open: boolean;
  target: LlmEndpointView | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (target) {
      form.setFieldsValue({
        code: target.code, name: target.name, provider: target.provider,
        endpoint: target.endpoint, model: target.model,
        contextLength: target.contextLen, gpuCount: target.gpuCount, gpuType: target.gpuType,
        status: target.status, isDefault: target.isDefault,
        rateLimitQpm: target.rateLimitQpm, timeoutSeconds: target.timeoutSeconds ?? 60,
        apiKeyEncrypted: '',  // 不回显，留空表示不改
        unitPriceCentsPer1kIn: target.unitPriceCentsPer1kIn,
        unitPriceCentsPer1kOut: target.unitPriceCentsPer1kOut,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ provider: 'vllm', status: 'active', timeoutSeconds: 60, isDefault: false });
    }
  }, [open, target, form]);

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const payload: LlmEndpointCreatePayload = { ...values };
      if (!payload.apiKeyEncrypted) delete payload.apiKeyEncrypted;  // 编辑时空字符串 = 不改
      if (target) {
        await llmEndpointApi.update(target.id, payload);
        message.success('已更新');
      } else {
        await llmEndpointApi.create(payload);
        message.success('已新增');
      }
      onSaved();
    } catch (e: any) {
      if (e?.errorFields) return;  // 表单校验失败
      message.error(e?.message || '保存失败');
    } finally { setSaving(false); }
  };

  return (
    <Modal
      open={open}
      title={target ? `编辑 endpoint · ${target.code}` : '新增 LLM endpoint'}
      onCancel={onClose}
      onOk={handleSave}
      confirmLoading={saving}
      okText="保存"
      cancelText="取消"
      width={680}
      destroyOnClose
    >
      <Form form={form} layout="vertical" preserve={false} size="middle">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
          <Form.Item label="代码 (唯一)" name="code" rules={[{ required: true, message: 'code 必填' }]}>
            <Input placeholder="qwen-72b" style={{ fontFamily: MONO }} disabled={!!target} />
          </Form.Item>
          <Form.Item label="显示名" name="name" rules={[{ required: true, message: '名称必填' }]}>
            <Input placeholder="Qwen2.5-72B 主推理" />
          </Form.Item>
          <Form.Item label="推理后端" name="provider" rules={[{ required: true }]}>
            <Select options={[
              { value: 'vllm',    label: 'vLLM (NVIDIA)' },
              { value: 'mindie',  label: 'MindIE (昇腾)' },
              { value: 'openai',  label: 'OpenAI 兼容' },
              { value: 'deepseek',label: 'DeepSeek' },
              { value: 'anthropic', label: 'Anthropic (评测)' },
            ]} />
          </Form.Item>
          <Form.Item label="模型 ID" name="model" rules={[{ required: true, message: 'model 必填' }]}>
            <Input placeholder="qwen2.5-72b-instruct-awq" style={{ fontFamily: MONO }} />
          </Form.Item>
          <Form.Item label="Endpoint URL" name="endpoint" rules={[{ required: true, type: 'url', message: '需要有效 URL' }]} style={{ gridColumn: '1 / 3' }}>
            <Input placeholder="http://vllm:8000/v1" style={{ fontFamily: MONO }} />
          </Form.Item>
          <Form.Item label={target ? 'API Key（留空不修改）' : 'API Key'} name="apiKeyEncrypted" style={{ gridColumn: '1 / 3' }}>
            <Input.Password
              placeholder={target ? `当前: ${target.apiKey || '未设置'}` : '私有部署留空 / 外网需填入'}
              autoComplete="new-password"
              style={{ fontFamily: MONO }}
            />
          </Form.Item>
          <Form.Item label="上下文长度" name="contextLength">
            <InputNumber min={1024} max={1048576} step={1024} placeholder="32768" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="GPU 数量" name="gpuCount">
            <InputNumber min={0} max={64} placeholder="4" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="GPU 型号" name="gpuType">
            <Input placeholder="A800-80G / Ascend-910B" />
          </Form.Item>
          <Form.Item label="状态" name="status" rules={[{ required: true }]}>
            <Select options={[
              { value: 'active',   label: 'active · 生产可用' },
              { value: 'standby',  label: 'standby · 待命降级' },
              { value: 'inactive', label: 'inactive · 停用' },
            ]} />
          </Form.Item>
          <Form.Item label="速率限流 QPM" name="rateLimitQpm">
            <InputNumber min={0} placeholder="不限留空" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="请求超时 (秒)" name="timeoutSeconds">
            <InputNumber min={5} max={600} placeholder="60" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="单价 ¢/1K (输入)" name="unitPriceCentsPer1kIn">
            <InputNumber min={0} placeholder="外网模型计费用" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="单价 ¢/1K (输出)" name="unitPriceCentsPer1kOut">
            <InputNumber min={0} placeholder="外网模型计费用" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="设为默认" name="isDefault" valuePropName="checked" style={{ gridColumn: '1 / 3' }}>
            <Switch checkedChildren="是" unCheckedChildren="否" />
          </Form.Item>
        </div>
      </Form>
    </Modal>
  );
}

function th(align: 'left' | 'right' = 'left'): React.CSSProperties {
  return { textAlign: align, padding: '6px 8px', fontWeight: 600, borderBottom: '1px solid #e4e4e7', whiteSpace: 'nowrap' };
}
function td(align: 'left' | 'right' = 'left', mono = false): React.CSSProperties {
  return { textAlign: align, padding: '6px 8px', color: '#0f172a', verticalAlign: 'top',
    fontFamily: mono ? MONO : undefined };
}

// ─── Embedding Section ────────────────────────────────
function EmbeddingSection({ settings, onEdit }: { settings: SystemSettings; onEdit: () => void }) {
  const e = settings.embedding;
  return (
    <>
      <SectionHead id="sec-embedding" icon={<ApiOutlined />} title="嵌入模型"
        subtitle="向量召回与 RAG 索引使用"
        action={<Button size="small" type="primary" icon={<EditOutlined />} onClick={onEdit}>编辑</Button>} />
      <HisBox title="当前使用">
        <HisGrid items={[
          { k: '模型',   v: e.model, bold: true },
          { k: '维度',   v: `${e.dim}` },
          { k: '后端',   v: e.provider },
          { k: 'Endpoint', v: e.endpoint },
          { k: '批大小', v: `${e.batchSize}` },
          { k: '缓存',   v: e.cacheEnabled ? '启用 (Redis)' : '关闭', success: e.cacheEnabled },
        ]} />
      </HisBox>
      <HisBox title="候选模型">
        <div style={{ padding: '4px 12px 12px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: '#fafaf9', color: '#71717a', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                <th style={th()}>模型</th>
                <th style={th('right')}>维度</th>
                <th style={th('right')}>大小</th>
                <th style={th()}>来源</th>
                <th style={th()}>状态</th>
              </tr>
            </thead>
            <tbody>
              {e.candidateModels.map((m) => (
                <tr key={m.code} style={{ borderBottom: '1px solid #f4f4f5' }}>
                  <td style={{ ...td(), fontFamily: MONO, fontWeight: 500 }}>{m.code}</td>
                  <td style={td('right', true)}>{m.dim}</td>
                  <td style={td('right', true)}>{m.sizeGb > 0 ? `${m.sizeGb} GB` : '云端'}</td>
                  <td style={td()}>{m.source}</td>
                  <td style={td()}>
                    {m.active
                      ? <StatusPill tone="success" dot>使用中</StatusPill>
                      : <StatusPill tone="neutral">待机</StatusPill>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </HisBox>
    </>
  );
}

// ─── SMTP Section ────────────────────────────────────
function SmtpSection({ settings, onEdit, onTest }: {
  settings: SystemSettings; onEdit: () => void; onTest: () => void;
}) {
  const s = settings.smtp;
  return (
    <>
      <SectionHead id="sec-smtp" icon={<MailOutlined />} title="邮件 SMTP"
        subtitle="审方通知、报告推送、系统降级邮件"
        action={
          <Space size={4}>
            <Button size="small" onClick={onTest}>测试发送</Button>
            <Button size="small" type="primary" icon={<EditOutlined />} onClick={onEdit}>编辑</Button>
          </Space>
        } />
      <HisBox title="SMTP 配置">
        <HisGrid items={[
          { k: '主机', v: s.host, bold: true },
          { k: '端口', v: `${s.port} (${s.starttls ? 'STARTTLS' : '明文'})` },
          { k: '账号', v: s.username },
          { k: '密码', v: s.password },
          { k: '发件人', v: s.sender, span: 2 },
          { k: '连接池', v: `${s.poolSize} 连接` },
          { k: '启用', v: s.enabled ? '启用' : '关闭', success: s.enabled },
          { k: '最近测试', v: `${fmtDateTime(s.lastTestAt)} · ${s.lastTestStatus === 'success' ? '成功' : '失败'}`,
            success: s.lastTestStatus === 'success', danger: s.lastTestStatus === 'failed', span: 2 },
        ]} />
      </HisBox>
    </>
  );
}

// ─── SMS / 通知 Section ──────────────────────────────
function SmsSection({ settings, onEdit }: { settings: SystemSettings; onEdit: () => void }) {
  const s = settings.sms;
  return (
    <>
      <SectionHead id="sec-sms" icon={<BellOutlined />} title="短信 / 通知"
        subtitle="对接医院通信平台 Webhook"
        action={<Button size="small" type="primary" icon={<EditOutlined />} onClick={onEdit}>编辑</Button>} />
      <HisBox title="通信平台">
        <HisGrid items={[
          { k: '通道',     v: s.provider, bold: true },
          { k: '启用',     v: s.enabled ? '启用' : '关闭', success: s.enabled },
          { k: 'Webhook',  v: s.webhookUrl, span: 2 },
          { k: '鉴权头',   v: s.authHeader, span: 2 },
          { k: '速率限制', v: `${s.rateLimitPerMin} 条/分` },
        ]} />
      </HisBox>
      <HisBox title="模板">
        <div style={{ padding: '4px 12px 12px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: '#fafaf9', color: '#71717a', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                <th style={th()}>模板代码</th>
                <th style={th()}>名称</th>
                <th style={th()}>通道</th>
                <th style={th()}>默认接收者</th>
              </tr>
            </thead>
            <tbody>
              {s.templates.map((t) => (
                <tr key={t.code} style={{ borderBottom: '1px solid #f4f4f5' }}>
                  <td style={{ ...td(), fontFamily: MONO, color: '#475569' }}>{t.code}</td>
                  <td style={{ ...td(), fontWeight: 500 }}>{t.name}</td>
                  <td style={td()}><Tag color="blue" style={{ margin: 0 }}>{t.channel}</Tag></td>
                  <td style={td()}>{t.target}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </HisBox>
    </>
  );
}

// ─── Password / 登录策略 ──────────────────────────────
function PasswordSection({ settings, onEdit }: { settings: SystemSettings; onEdit: () => void }) {
  const p = settings.password;
  const complexity = [
    p.requireUpper && '大写',
    p.requireLower && '小写',
    p.requireDigit && '数字',
    p.requireSymbol && '特殊字符',
  ].filter(Boolean).join(' + ');
  return (
    <>
      <SectionHead id="sec-password" icon={<LockOutlined />} title="密码与登录策略"
        subtitle="符合等保三级要求"
        action={<Button size="small" type="primary" icon={<EditOutlined />} onClick={onEdit}>编辑</Button>} />
      <HisBox title="密码规则" danger>
        <HisGrid items={[
          { k: '最短长度', v: `${p.minLength} 位` },
          { k: '复杂度',   v: complexity || '未限定' },
          { k: '历史限制', v: `禁用最近 ${p.historyCount} 次密码` },
          { k: '失效天数', v: `${p.expireDays} 天` },
          { k: '失败锁定', v: `${p.lockAfterFails} 次失败 / 锁定 ${p.lockDurationMin} 分钟`, span: 2 },
          { k: '多因子',   v: p.mfaEnabled ? `启用 (${p.mfaMethod})` : '关闭', success: p.mfaEnabled, span: 2 },
        ]} />
      </HisBox>
      <HisBox title="单点登录 (SSO)">
        <div style={{ padding: '4px 12px 12px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: '#fafaf9', color: '#71717a', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                <th style={th()}>身份源</th>
                <th style={th()}>域 / 标识</th>
                <th style={th('right')}>已绑定用户</th>
                <th style={th()}>状态</th>
              </tr>
            </thead>
            <tbody>
              {p.sso.map((s) => (
                <tr key={s.code} style={{ borderBottom: '1px solid #f4f4f5' }}>
                  <td style={{ ...td(), fontWeight: 500 }}>{s.name}</td>
                  <td style={{ ...td(), fontFamily: MONO, color: '#475569' }}>{s.domain}</td>
                  <td style={td('right', true)}>{s.boundUsers.toLocaleString('zh-CN')}</td>
                  <td style={td()}>
                    {s.enabled
                      ? <StatusPill tone="success" dot>启用</StatusPill>
                      : <StatusPill tone="neutral">关闭</StatusPill>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </HisBox>
    </>
  );
}

// ─── Security / 合规 ──────────────────────────────────
function SecuritySection({ settings, onEdit }: { settings: SystemSettings; onEdit: () => void }) {
  const sec = settings.security;
  return (
    <>
      <SectionHead id="sec-security" icon={<SafetyOutlined />} title="安全与合规"
        subtitle="审计日志、数据脱敏、IP 白名单"
        action={<Button size="small" type="primary" icon={<EditOutlined />} onClick={onEdit}>编辑</Button>} />
      <HisBox title="审计 & 加密" danger>
        <HisGrid items={[
          { k: '审计保留', v: `${sec.auditRetentionDays} 天 (${Math.round(sec.auditRetentionDays / 365)} 年)`, bold: true },
          { k: '追加写入', v: sec.auditAppendOnly ? '强制 (DB 仅 INSERT)' : '关闭', success: sec.auditAppendOnly },
          { k: '传输加密', v: sec.tlsVersion },
          { k: '导出脱敏', v: sec.dataMaskingForExport ? '启用' : '关闭', success: sec.dataMaskingForExport },
          { k: '字段加密', v: sec.fieldEncryption.join(' / '), span: 2 },
          { k: '会话超时', v: `${sec.sessionTimeoutMin} 分钟` },
          { k: '敏感双审', v: sec.sensitiveOpDualReview ? '启用' : '关闭', success: sec.sensitiveOpDualReview },
        ]} />
      </HisBox>
      <HisBox title={
        <span>IP 白名单 <StatusPill tone={sec.ipWhitelistEnabled ? 'success' : 'neutral'} dot>
          {sec.ipWhitelistEnabled ? '启用' : '关闭'}
        </StatusPill></span>
      }>
        <div style={{ padding: '4px 12px 12px', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {sec.ipWhitelist.map((ip) => (
            <code key={ip} style={{
              fontFamily: MONO, fontSize: 12,
              padding: '3px 8px', borderRadius: 4,
              background: '#f4f4f5', color: '#0f172a',
              border: '1px solid #e4e4e7',
            }}>{ip}</code>
          ))}
        </div>
      </HisBox>
    </>
  );
}

// ─── Backup ───────────────────────────────────────────
function BackupSection({ settings, onEdit, onBackupNow, backingUp }: {
  settings: SystemSettings; onEdit: () => void; onBackupNow: () => void; backingUp: boolean;
}) {
  const b = settings.backup;
  return (
    <>
      <SectionHead id="sec-backup" icon={<DatabaseOutlined />} title="数据备份"
        subtitle="PostgreSQL 全量 + WAL 增量"
        action={
          <Space size={4}>
            <Button size="small" icon={<CloudDownloadOutlined spin={backingUp} />} onClick={onBackupNow}>
              立即备份
            </Button>
            <Button size="small" type="primary" icon={<EditOutlined />} onClick={onEdit}>编辑</Button>
          </Space>
        } />
      <HisBox title="备份策略">
        <HisGrid items={[
          { k: '启用',       v: b.enabled ? '启用' : '关闭', success: b.enabled },
          { k: '调度',       v: `${b.scheduleHuman} (${b.schedule})` },
          { k: '保留',       v: `${b.retentionDays} 天` },
          { k: '增量',       v: b.incremental ? '启用' : '关闭', success: b.incremental },
          { k: '存储位置',   v: b.storageTarget, span: 2 },
          { k: '静态加密',   v: b.encryptAtRest ? '启用 (AES-256)' : '关闭', success: b.encryptAtRest },
          { k: '下次备份',   v: b.nextBackupAt ? fmtDateTime(b.nextBackupAt) : '按调度自动执行' },
          { k: '上次备份',
            v: `${fmtDateTime(b.lastBackupAt)} · ${b.lastBackupSizeMb} MB · ${b.lastBackupDurationSec}s · ${b.lastBackupStatus === 'success' ? '成功' : b.lastBackupStatus === 'warning' ? '完成 (耗时偏长)' : '失败'}`,
            success: b.lastBackupStatus === 'success',
            warn: b.lastBackupStatus === 'warning',
            danger: b.lastBackupStatus === 'failed',
            span: 2 },
        ]} />
      </HisBox>
      <HisBox title="近 5 次备份">
        <div style={{ padding: '4px 12px 12px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: '#fafaf9', color: '#71717a', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                <th style={th()}>时间</th>
                <th style={th('right')}>大小</th>
                <th style={th('right')}>耗时</th>
                <th style={th()}>状态</th>
              </tr>
            </thead>
            <tbody>
              {b.history.map((h, i) => (
                <tr key={i} style={{ borderBottom: '1px solid #f4f4f5' }}>
                  <td style={{ ...td(), fontFamily: MONO, color: '#475569' }}>{fmtDateTime(h.ts)}</td>
                  <td style={td('right', true)}>{h.sizeMb.toLocaleString('zh-CN')} MB</td>
                  <td style={td('right', true)}>{h.durationSec}s</td>
                  <td style={td()}>
                    {h.status === 'success' && <StatusPill tone="success" dot>成功</StatusPill>}
                    {h.status === 'warning' && <StatusPill tone="warning" dot>耗时偏长</StatusPill>}
                    {h.status === 'failed' && <StatusPill tone="danger" dot>失败</StatusPill>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </HisBox>
    </>
  );
}

// ─── System / License ────────────────────────────────
function SystemSectionView({ settings, daysToExpire }: { settings: SystemSettings; daysToExpire: number }) {
  const sys = settings.system;
  const lic = sys.license;
  return (
    <>
      <SectionHead id="sec-system" icon={<InfoCircleOutlined />} title="系统信息 / 许可证"
        subtitle="构建版本、集群拓扑、模块授权" />
      <HisBox title="产品 & 部署">
        <HisGrid items={[
          { k: '产品',     v: sys.productName, bold: true },
          { k: '版本',     v: `${sys.version} (${sys.buildHash})` },
          { k: '部署模式', v: sys.deployMode, success: true },
          { k: '芯片平台', v: sys.chipPlatform },
          { k: '构建时间', v: sys.buildAt ? fmtDateTime(sys.buildAt) : '未记录' },
          { k: '集群规模', v: `${sys.cluster.length} 节点 / ${sys.cluster.filter((c) => c.status === 'healthy').length} 在线` },
        ]} />
      </HisBox>

      <HisBox title="集群拓扑">
        <div style={{ padding: '4px 12px 12px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: '#fafaf9', color: '#71717a', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                <th style={th()}>主机</th>
                <th style={th()}>IP</th>
                <th style={th()}>角色</th>
                <th style={th('right')}>在线天数</th>
                <th style={th()}>状态</th>
              </tr>
            </thead>
            <tbody>
              {sys.cluster.map((n) => (
                <tr key={n.host} style={{ borderBottom: '1px solid #f4f4f5' }}>
                  <td style={{ ...td(), fontFamily: MONO, fontWeight: 500 }}>{n.host}</td>
                  <td style={{ ...td(), fontFamily: MONO, color: '#475569' }}>{n.ip}</td>
                  <td style={td()}><Tag color="blue" style={{ margin: 0 }}>{n.role}</Tag></td>
                  <td style={td('right', true)}>{n.uptimeDays}d</td>
                  <td style={td()}>
                    {n.status === 'healthy' && <StatusPill tone="success" dot>healthy</StatusPill>}
                    {n.status === 'degraded' && <StatusPill tone="warning" dot>degraded</StatusPill>}
                    {n.status === 'down' && <StatusPill tone="danger" dot>down</StatusPill>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </HisBox>

      <HisBox title={
        <span>许可证 <StatusPill tone={daysToExpire < 90 ? 'warning' : 'success'} dot>
          剩余 {daysToExpire} 天
        </StatusPill></span>
      } danger={daysToExpire < 30}>
        <HisGrid items={[
          { k: '授权机构', v: lic.organization, bold: true },
          { k: '许可证编号', v: lic.licenseNo },
          { k: '颁发日期', v: lic.issuedAt ? fmtDate(lic.issuedAt) : '未授权' },
          { k: '到期日期', v: lic.expiresAt ? fmtDate(lic.expiresAt) : '永久授权', warn: daysToExpire < 180 },
          { k: '授权用户', v: `${lic.currentUsers} / ${lic.maxUsers}` },
          { k: '到期剩余', v: `${daysToExpire} 天`, warn: daysToExpire < 90 },
        ]} />
        <div style={{ padding: '0 12px 12px' }}>
          <div style={{ fontSize: 11, color: '#71717a', marginBottom: 6 }}>已激活模块</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {lic.modules.map((m) => (
              <Tag key={m} color="green" style={{ margin: 0 }}>{m}</Tag>
            ))}
          </div>
        </div>
      </HisBox>
    </>
  );
}

// ─── Edit Modal ───────────────────────────────────────
function EditModal({ openKey, settings, onClose, onSave }: {
  openKey: string | null;
  settings: SystemSettings;
  onClose: () => void;
  onSave: (patch: Partial<SystemSettings>) => void;
}) {
  const [form] = Form.useForm();

  if (!openKey) return null;

  const title = ({
    llm: 'LLM 模型配置',
    embedding: '嵌入模型',
    smtp: '邮件 SMTP',
    sms: '短信 / 通知',
    password: '密码与登录策略',
    security: '安全与合规',
    backup: '数据备份',
  } as Record<string, string>)[openKey] ?? '编辑配置';

  let initial: any = {};
  if (openKey === 'llm') initial = settings.llm;
  if (openKey === 'embedding') initial = settings.embedding;
  if (openKey === 'smtp') initial = settings.smtp;
  if (openKey === 'sms') initial = settings.sms;
  if (openKey === 'password') initial = settings.password;
  if (openKey === 'security') initial = settings.security;
  if (openKey === 'backup') initial = settings.backup;

  const handleOk = () => {
    form.validateFields().then((values) => {
      const patch: Partial<SystemSettings> = {};
      if (openKey === 'llm')       patch.llm = { ...settings.llm, ...values };
      if (openKey === 'embedding') patch.embedding = { ...settings.embedding, ...values };
      if (openKey === 'smtp')      patch.smtp = { ...settings.smtp, ...values };
      if (openKey === 'sms')       patch.sms = { ...settings.sms, ...values };
      if (openKey === 'password')  patch.password = { ...settings.password, ...values };
      if (openKey === 'security')  patch.security = { ...settings.security, ...values };
      if (openKey === 'backup')    patch.backup = { ...settings.backup, ...values };
      onSave(patch);
    });
  };

  return (
    <Modal
      open
      title={`编辑 · ${title}`}
      onCancel={onClose}
      onOk={handleOk}
      okText="保存"
      cancelText="取消"
      width={620}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" initialValues={initial} preserve={false}>
        {openKey === 'llm' && (
          <>
            <Form.Item label="推理后端" name="provider">
              <Select options={[
                { value: 'vLLM',    label: 'vLLM (NVIDIA)' },
                { value: 'MindIE',  label: 'MindIE (昇腾)' },
                { value: 'OpenAI 兼容', label: 'OpenAI 兼容 API' },
              ]} />
            </Form.Item>
            <Form.Item label="Base URL" name="baseUrl">
              <Input style={{ fontFamily: MONO }} />
            </Form.Item>
            <Form.Item label="API Key" name="apiKey">
              <Input.Password style={{ fontFamily: MONO }} />
            </Form.Item>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item label="默认模型" name="defaultModel"><Input style={{ fontFamily: MONO }} /></Form.Item>
              <Form.Item label="降级模型" name="fallbackModel"><Input style={{ fontFamily: MONO }} /></Form.Item>
              <Form.Item label="请求超时 (ms)" name="requestTimeoutMs"><InputNumber style={{ width: '100%' }} /></Form.Item>
              <Form.Item label="重试次数" name="maxRetries"><InputNumber style={{ width: '100%' }} min={0} max={5} /></Form.Item>
              <Form.Item label="速率 RPM" name="rateLimitRpm"><InputNumber style={{ width: '100%' }} /></Form.Item>
              <Form.Item label="速率 TPM" name="rateLimitTpm"><InputNumber style={{ width: '100%' }} /></Form.Item>
            </div>
            <Form.Item label="流式输出" name="streamEnabled" valuePropName="checked">
              <Switch />
            </Form.Item>
          </>
        )}

        {openKey === 'embedding' && (
          <>
            <Form.Item label="模型" name="model"><Input style={{ fontFamily: MONO }} /></Form.Item>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item label="维度" name="dim"><InputNumber style={{ width: '100%' }} /></Form.Item>
              <Form.Item label="批大小" name="batchSize"><InputNumber style={{ width: '100%' }} /></Form.Item>
            </div>
            <Form.Item label="Endpoint" name="endpoint"><Input style={{ fontFamily: MONO }} /></Form.Item>
            <Form.Item label="缓存" name="cacheEnabled" valuePropName="checked"><Switch /></Form.Item>
          </>
        )}

        {openKey === 'smtp' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
              <Form.Item label="主机" name="host"><Input style={{ fontFamily: MONO }} /></Form.Item>
              <Form.Item label="端口" name="port"><InputNumber style={{ width: '100%' }} /></Form.Item>
            </div>
            <Form.Item label="STARTTLS" name="starttls" valuePropName="checked"><Switch /></Form.Item>
            <Form.Item label="账号" name="username"><Input /></Form.Item>
            <Form.Item label="密码" name="password"><Input.Password /></Form.Item>
            <Form.Item label="发件人" name="sender"><Input /></Form.Item>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item label="连接池" name="poolSize"><InputNumber style={{ width: '100%' }} /></Form.Item>
              <Form.Item label="启用" name="enabled" valuePropName="checked"><Switch /></Form.Item>
            </div>
          </>
        )}

        {openKey === 'sms' && (
          <>
            <Form.Item label="Webhook URL" name="webhookUrl"><Input style={{ fontFamily: MONO }} /></Form.Item>
            <Form.Item label="鉴权头" name="authHeader"><Input style={{ fontFamily: MONO }} /></Form.Item>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item label="速率 (条/分)" name="rateLimitPerMin"><InputNumber style={{ width: '100%' }} /></Form.Item>
              <Form.Item label="启用" name="enabled" valuePropName="checked"><Switch /></Form.Item>
            </div>
          </>
        )}

        {openKey === 'password' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item label="最短长度" name="minLength"><InputNumber style={{ width: '100%' }} min={6} max={64} /></Form.Item>
              <Form.Item label="历史限制" name="historyCount"><InputNumber style={{ width: '100%' }} /></Form.Item>
              <Form.Item label="失效天数" name="expireDays"><InputNumber style={{ width: '100%' }} /></Form.Item>
              <Form.Item label="MFA 方式" name="mfaMethod">
                <Select options={[
                  { value: 'TOTP', label: 'TOTP (Google Authenticator)' },
                  { value: 'SMS',  label: '短信验证码' },
                  { value: 'U2F',  label: 'U2F 硬件密钥' },
                ]} />
              </Form.Item>
              <Form.Item label="失败次数锁定" name="lockAfterFails"><InputNumber style={{ width: '100%' }} /></Form.Item>
              <Form.Item label="锁定时长 (分)" name="lockDurationMin"><InputNumber style={{ width: '100%' }} /></Form.Item>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
              <Form.Item label="大写" name="requireUpper" valuePropName="checked"><Switch /></Form.Item>
              <Form.Item label="小写" name="requireLower" valuePropName="checked"><Switch /></Form.Item>
              <Form.Item label="数字" name="requireDigit" valuePropName="checked"><Switch /></Form.Item>
              <Form.Item label="特殊字符" name="requireSymbol" valuePropName="checked"><Switch /></Form.Item>
            </div>
            <Form.Item label="多因子认证" name="mfaEnabled" valuePropName="checked"><Switch /></Form.Item>
          </>
        )}

        {openKey === 'security' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item label="审计保留 (天)" name="auditRetentionDays"><InputNumber style={{ width: '100%' }} /></Form.Item>
              <Form.Item label="会话超时 (分)" name="sessionTimeoutMin"><InputNumber style={{ width: '100%' }} /></Form.Item>
              <Form.Item label="TLS 版本" name="tlsVersion">
                <Select options={[
                  { value: 'TLS 1.2', label: 'TLS 1.2' },
                  { value: 'TLS 1.3', label: 'TLS 1.3' },
                ]} />
              </Form.Item>
              <Form.Item label="IP 白名单" name="ipWhitelistEnabled" valuePropName="checked"><Switch /></Form.Item>
              <Form.Item label="导出脱敏" name="dataMaskingForExport" valuePropName="checked"><Switch /></Form.Item>
              <Form.Item label="敏感双审" name="sensitiveOpDualReview" valuePropName="checked"><Switch /></Form.Item>
              <Form.Item label="审计追加" name="auditAppendOnly" valuePropName="checked"><Switch /></Form.Item>
            </div>
          </>
        )}

        {openKey === 'backup' && (
          <>
            <Form.Item label="调度 (Cron)" name="schedule"><Input style={{ fontFamily: MONO }} /></Form.Item>
            <Form.Item label="存储位置" name="storageTarget"><Input style={{ fontFamily: MONO }} /></Form.Item>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item label="保留天数" name="retentionDays"><InputNumber style={{ width: '100%' }} /></Form.Item>
              <Form.Item label="启用" name="enabled" valuePropName="checked"><Switch /></Form.Item>
              <Form.Item label="增量" name="incremental" valuePropName="checked"><Switch /></Form.Item>
              <Form.Item label="静态加密" name="encryptAtRest" valuePropName="checked"><Switch /></Form.Item>
            </div>
          </>
        )}
      </Form>
    </Modal>
  );
}
