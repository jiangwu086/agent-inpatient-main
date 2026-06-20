// Skill 详情页 (/skills/:id)
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Input, Modal, Space, Tabs, Table, Switch, Popconfirm, message } from 'antd';
import {
  ArrowLeftOutlined, EditOutlined, CloudDownloadOutlined, PlayCircleOutlined,
  SettingOutlined, BookOutlined, CloudOutlined, BellOutlined,
} from '@ant-design/icons';
import type { ReactNode } from 'react';
import { useHideChromeOnMount } from '@/stores/ui';
import { EmptyState } from '@/components/EmptyState';
import { Surface, StatusPill } from '@/components/ui';
import { useApiQuery, useApiMutation } from '@/hooks/useApi';
import { skillApi, type SkillInvocationItem } from '@/api/skill';
import type { SkillItem } from '@/types';

// ─── helpers ─────────────────────────────────────────
const fmtDateTime = (s?: string) =>
  s ? new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';

const typeIcon = (t: SkillItem['type']): ReactNode =>
  ({
    function_call: <SettingOutlined />,
    rag: <BookOutlined />,
    external_api: <CloudOutlined />,
    external_async_api: <CloudOutlined />,
    webhook: <BellOutlined />,
  } as Record<string, ReactNode>)[t] ?? <SettingOutlined />;

const typeLabel = (t: SkillItem['type']) =>
  ({ function_call: 'Function Call', rag: 'RAG', external_api: 'External API', external_async_api: 'Async External API', webhook: 'Webhook' } as Record<string, string>)[t] ?? t;

const typeTone = (t: SkillItem['type']) =>
  ({ function_call: 'accent', rag: 'info', external_api: 'warning', external_async_api: 'warning', webhook: 'neutral' } as const)[t];

const statusLabel = (s: SkillItem['status']) =>
  ({ active: '可用', inactive: '停用', deprecated: '已弃用' } as Record<string, string>)[s] ?? s;
const statusTone = (s: SkillItem['status']) =>
  ({ active: 'success', inactive: 'neutral', deprecated: 'danger' } as const)[s];

const prettyJson = (v?: string) => {
  if (!v) return '';
  try { return JSON.stringify(JSON.parse(v), null, 2); } catch { return v; }
};

// ─── 主组件 ───────────────────────────────────────────
export default function SkillDetail() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: skillData } = useApiQuery(
    ['skill', id],
    () => skillApi.get(id!),
    { enabled: !!id },
  );
  const initial = skillData;
  const [skill, setSkill] = useState<SkillItem | null>(null);
  useEffect(() => { if (initial) setSkill(initial); }, [initial]);

  const subMut = useApiMutation((vars: { id: string | number; sub: boolean }) =>
    vars.sub ? skillApi.subscribe(vars.id) : skillApi.unsubscribe(vars.id),
  );
  const invocationsQuery = useApiQuery(
    ['skill', id, 'invocations'],
    () => skillApi.invocations(id!),
    { enabled: !!id },
  );
  const invocations = invocationsQuery.data ?? [];
  const invocationsLoading = invocationsQuery.isLoading;
  const [testOpen, setTestOpen] = useState(false);
  const [testPayload, setTestPayload] = useState('');
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState<Awaited<ReturnType<typeof skillApi.invoke>> | null>(null);

  const openTest = () => {
    setTestPayload(prettyJson(skill?.example) || '{}');
    setTestResult(null);
    setTestOpen(true);
  };

  const runTest = async () => {
    if (!skill) return;
    let payload: Record<string, unknown>;
    try {
      const parsed = JSON.parse(testPayload || '{}');
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        message.warning('测试入参必须是 JSON object');
        return;
      }
      payload = parsed as Record<string, unknown>;
    } catch {
      message.error('测试入参不是合法 JSON');
      return;
    }
    setTestLoading(true);
    setTestResult(null);
    try {
      const result = await skillApi.invoke(skill.id, payload);
      setTestResult(result);
      message[result.ok ? 'success' : 'error'](result.ok ? '测试调用成功' : '测试调用失败');
      await invocationsQuery.refetch();
    } catch (e: any) {
      message.error(e?.message ?? '测试调用失败');
    } finally {
      setTestLoading(false);
    }
  };

  const toggleSub = () => {
    setSkill((s) => {
      if (!s) return s;
      const next = !s.isSubscribed;
      subMut.mutate(
        { id: s.id, sub: next },
        {
          onSuccess: () => message.success(next ? '已订阅' : '已取消订阅'),
          onError: () => message.error('操作失败'),
        },
      );
      return { ...s, isSubscribed: next };
    });
  };

  if (!skill) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="experiment"
          title="Skill 不存在"
          action={{ label: '返回列表', onClick: () => navigate('/skills'), type: 'default' }}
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
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/skills')} />
            <div style={{
              width: 36, height: 36, borderRadius: 8, flexShrink: 0,
              background: '#eff6ff', color: '#2563eb',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
            }}>
              <span>{typeIcon(skill.type)}</span>
            </div>
            <div style={{ lineHeight: 1.3, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                  {skill.name}
                </h2>
                <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#64748b' }}>{skill.code}</code>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#94a3b8' }}>{skill.version}</span>
                <StatusPill tone={statusTone(skill.status)} dot>{statusLabel(skill.status)}</StatusPill>
                <StatusPill tone={typeTone(skill.type)}>{typeLabel(skill.type)}</StatusPill>
                <StatusPill tone="accent">{skill.category}</StatusPill>
                {skill.isSubscribed && <StatusPill tone="info">已订阅</StatusPill>}
              </div>
              <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
                <span>来源 {skill.source}</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: "'JetBrains Mono'" }}>同步 {fmtDateTime(skill.syncedAt)}</span>
              </div>
            </div>
          </Space>
          <Space size={6}>
            <Button size="small" icon={<PlayCircleOutlined />} onClick={openTest}>测试调用</Button>
            <Button
              size="small"
              type={skill.isSubscribed ? 'default' : 'primary'}
              onClick={toggleSub}
            >
              {skill.isSubscribed ? '取消订阅' : '订阅'}
            </Button>
            <Button size="small" icon={<EditOutlined />}
              onClick={() => navigate(`/skills/${skill.id}/edit`)}>编辑</Button>
            <Button size="small" icon={<CloudDownloadOutlined />}
              onClick={async () => {
                try { await skillApi.sync(); message.success('已触发同步'); }
                catch (e: any) { message.error(e?.message ?? '同步失败'); }
              }}>同步</Button>
          </Space>
        </div>
        {skill.description && (
          <div style={{
            marginTop: 8, marginLeft: 60,
            fontSize: 12, color: '#475569', lineHeight: 1.6, maxWidth: 880,
          }}>{skill.description}</div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <Tabs
          defaultActiveKey="overview"
          className="scrollable-tabs"
          tabBarStyle={{ margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }}
          items={[
            { key: 'overview', label: '概览',     children: <OverviewTab skill={skill} /> },
            { key: 'spec',     label: '接口文档', children: <SpecTab skill={skill} /> },
            { key: 'history',  label: '调用历史', children: <HistoryTab invocations={invocations} loading={invocationsLoading} /> },
            { key: 'settings', label: '设置 / 订阅', children: <SettingsTab skill={skill} onToggleSub={toggleSub} /> },
          ]}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>
      <Modal
        title="测试调用 Skill"
        open={testOpen}
        onCancel={() => setTestOpen(false)}
        width={920}
        okText="执行测试"
        cancelText="关闭"
        confirmLoading={testLoading}
        onOk={runTest}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Alert
            type="info"
            showIcon
            message="会真实调用后端 /_invoke"
            description="如果是外部异步 Skill，后端会提交任务并轮询到终态；调用结果会写入调用历史。"
          />
          <div>
            <div style={{ fontSize: 12, color: '#475569', marginBottom: 6 }}>测试入参 JSON</div>
            <Input.TextArea
              value={testPayload}
              onChange={(e) => setTestPayload(e.target.value)}
              rows={12}
              style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}
            />
          </div>
          {testResult && (
            <div>
              <div style={{ fontSize: 12, color: '#475569', marginBottom: 6 }}>调用结果</div>
              <pre style={{
                margin: 0,
                padding: 12,
                background: '#0f172a',
                color: '#e2e8f0',
                borderRadius: 8,
                maxHeight: 320,
                overflow: 'auto',
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 12,
                lineHeight: 1.6,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}>{prettyJson(JSON.stringify(testResult))}</pre>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

// ─── Tab: 概览 ───────────────────────────────────────
function OverviewTab({ skill }: { skill: SkillItem }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 12 }}>
        <Surface padding={14}>
          <SectionHeader title="输入示例" subtitle="实际调用时的 JSON Payload" />
          <CodeBlock value={skill.example ?? '（暂无示例）'} />
        </Surface>

        <Surface padding={14}>
          <SectionHeader title="元信息" />
          <KVRow k="分类" v={skill.category} />
          <KVRow k="类型" v={typeLabel(skill.type)} />
          <KVRow k="来源" v={skill.source} />
          <KVRow k="版本" v={skill.version} mono />
          <KVRow k="调用模式" v={skill.invocationMode ?? '—'} mono />
          <KVRow k="创建任务 URL" v={skill.endpointUrl ?? '—'} mono />
          <KVRow k="认证方式" v={skill.authMethod ?? '—'} mono />
          <KVRow k="请求超时" v={skill.timeoutMs ? `${Math.round(skill.timeoutMs / 1000)} s` : '—'} mono />
          <KVRow k="轮询总超时" v={skill.timeoutSeconds ? `${skill.timeoutSeconds} s` : '—'} mono />
          <KVRow k="失败重试" v={skill.retryCount != null ? `${skill.retryCount} 次` : '—'} mono />
          <KVRow k="订阅状态" v={skill.isSubscribed ? '已订阅' : '未订阅'} />
          <KVRow k="最后同步" v={fmtDateTime(skill.syncedAt)} mono />
        </Surface>
      </div>
    </div>
  );
}

// ─── Tab: 接口文档 ───────────────────────────────────
function SpecTab({ skill }: { skill: SkillItem }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Surface padding={14}>
        <SectionHeader title="接入配置" subtitle="来自当前 Skill 配置，不含密钥明文" />
        <KVRow k="创建任务 URL" v={skill.endpointUrl ?? '—'} mono />
        <KVRow k="调用模式" v={skill.invocationMode ?? '—'} mono />
        <KVRow k="认证方式" v={skill.authMethod ?? '—'} mono />
        <KVRow k="请求超时" v={skill.timeoutMs ? `${Math.round(skill.timeoutMs / 1000)} s` : '—'} mono />
        <KVRow k="轮询总超时" v={skill.timeoutSeconds ? `${skill.timeoutSeconds} s` : '—'} mono />
        <KVRow k="接口文档" v={skill.docUrl ?? '—'} mono />
      </Surface>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Surface padding={0}>
          <div style={{ padding: '8px 12px', fontSize: 11, color: '#71717a', borderBottom: '1px solid rgba(9,9,11,0.04)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            Input Schema
          </div>
          <pre style={{
            margin: 0, padding: 14, background: '#0f172a', color: '#e2e8f0',
            fontFamily: "'JetBrains Mono', monospace", fontSize: 12, lineHeight: 1.6,
            maxHeight: 380, overflow: 'auto', borderRadius: '0 0 8px 8px',
            whiteSpace: 'pre-wrap', wordBreak: 'break-word',
          }}>{prettyJson(skill.inputSchema) || '（未配置）'}</pre>
        </Surface>
        <Surface padding={0}>
          <div style={{ padding: '8px 12px', fontSize: 11, color: '#71717a', borderBottom: '1px solid rgba(9,9,11,0.04)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            Output Schema
          </div>
          <pre style={{
            margin: 0, padding: 14, background: '#0f172a', color: '#e2e8f0',
            fontFamily: "'JetBrains Mono', monospace", fontSize: 12, lineHeight: 1.6,
            maxHeight: 380, overflow: 'auto', borderRadius: '0 0 8px 8px',
            whiteSpace: 'pre-wrap', wordBreak: 'break-word',
          }}>{prettyJson(skill.outputSchema) || '（未配置）'}</pre>
        </Surface>
      </div>

      <Surface padding={14}>
        <SectionHeader title="调用示例" />
        <CodeBlock value={skill.example ?? '（暂无示例）'} />
      </Surface>
    </div>
  );
}

// ─── Tab: 调用历史 ───────────────────────────────────
function HistoryTab({ invocations, loading }: { invocations: SkillInvocationItem[]; loading: boolean }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto' }}>
      <Surface padding={0}>
        <Table
          dataSource={invocations}
          rowKey="id"
          size="middle"
          loading={loading}
          pagination={{ pageSize: 15 }}
          scroll={{ x: 'max-content' }}
          columns={[
            {
              title: '时间', dataIndex: 'invokedAt', width: 140,
              render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{fmtDateTime(v)}</span>,
            },
            {
              title: 'Invocation ID', dataIndex: 'invocationId', width: 260,
              render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{v || '—'}</code>,
            },
            {
              title: '执行 ID', dataIndex: 'executionId', width: 160,
              render: (v) => v ? <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{v}</code> : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: 'HTTP', dataIndex: 'httpStatus', width: 80,
              render: (v) => v ? <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v}</span> : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: '耗时', dataIndex: 'durationMs', width: 80, align: 'right' as const,
              render: (v) => v != null ? <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{(v / 1000).toFixed(1)}s</span> : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: '状态', dataIndex: 'status', width: 90,
              render: (s) =>
                s === 'success' || s === 'completed' ? <StatusPill tone="success" dot>成功</StatusPill> :
                s === 'running' || s === 'pending' ? <StatusPill tone="info" dot>运行中</StatusPill> :
                s === 'timeout' ? <StatusPill tone="warning" dot>超时</StatusPill> :
                s === 'cancelled' ? <StatusPill tone="neutral" dot>取消</StatusPill> :
                <StatusPill tone="danger" dot>失败</StatusPill>,
            },
            {
              title: '错误', dataIndex: 'errorMessage', width: 320,
              render: (v) => v ? <span style={{ fontSize: 11, color: '#dc2626' }}>{v}</span> : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
          ]}
        />
      </Surface>
    </div>
  );
}

// ─── Tab: 设置 / 订阅 ──────────────────────────────
function SettingsTab({ skill, onToggleSub }: { skill: SkillItem; onToggleSub: () => void }) {
  const navigate = useNavigate();
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Surface padding={16}>
        <SectionHeader title="订阅状态" subtitle="订阅后此 Skill 可被智能体引用与调用" />
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '12px 0',
        }}>
          <div>
            <div style={{ fontSize: 13, color: '#09090b', fontWeight: 500 }}>
              {skill.isSubscribed ? '已订阅此 Skill' : '尚未订阅'}
            </div>
            <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>
              {skill.isSubscribed ? '智能体可引用此 Skill；可在此处取消订阅' : '订阅后即可在智能体中使用'}
            </div>
          </div>
          <Switch checked={!!skill.isSubscribed} onChange={onToggleSub} disabled={skill.status === 'deprecated'} />
        </div>
      </Surface>

      <Surface padding={16}>
        <SectionHeader title="调用配置" subtitle="来自后端 Skill 配置" />
        <KVRow k="请求超时" v={skill.timeoutMs ? `${Math.round(skill.timeoutMs / 1000)} s` : '—'} mono />
        <KVRow k="轮询总超时" v={skill.timeoutSeconds ? `${skill.timeoutSeconds} s` : '—'} mono />
        <KVRow k="失败重试次数" v={skill.retryCount != null ? `${skill.retryCount} 次` : '—'} mono />
        <KVRow k="创建任务 URL" v={skill.endpointUrl ?? '—'} mono />
        <KVRow k="认证方式" v={skill.authMethod ?? '—'} mono />
        <KVRow k="服务端版本" v={skill.version} mono />
        <KVRow k="最后同步" v={fmtDateTime(skill.syncedAt)} mono />
      </Surface>

      <Surface padding={16} style={{ borderColor: 'rgba(220,38,38,0.18)' }}>
        <SectionHeader title="危险操作" />
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '8px 0',
        }}>
          <div>
            <div style={{ fontSize: 12, color: '#0f172a', fontWeight: 500 }}>取消订阅此 Skill</div>
            <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>
              引用此 Skill 的智能体将不再能调用，可能导致流程失败
            </div>
          </div>
          <Popconfirm
            title="确认取消订阅？"
            okText="确认取消订阅"
            okButtonProps={{ danger: true }}
            cancelText="再想想"
            onConfirm={() => {
              if (skill.isSubscribed) onToggleSub();
              navigate('/skills');
            }}
            disabled={!skill.isSubscribed}
          >
            <Button danger disabled={!skill.isSubscribed}>取消订阅</Button>
          </Popconfirm>
        </div>
      </Surface>
    </div>
  );
}

// ─── 小组件 ─────────────────────────────────────────
function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <h3 style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
        {title}
      </h3>
      {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
    </div>
  );
}

function CodeBlock({ value }: { value: string }) {
  return (
    <pre style={{
      margin: 0, padding: 14,
      background: '#0f172a', color: '#e2e8f0',
      fontFamily: "'JetBrains Mono', monospace", fontSize: 12, lineHeight: 1.65,
      borderRadius: 8,
      maxHeight: 280, overflow: 'auto',
      whiteSpace: 'pre-wrap', wordBreak: 'break-word',
    }}>{value}</pre>
  );
}

function KVRow({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
      padding: '6px 0', borderBottom: '1px solid rgba(9,9,11,0.04)', gap: 12,
    }}>
      <span style={{ fontSize: 11, color: '#71717a' }}>{k}</span>
      <span style={{
        fontSize: 12, color: '#09090b', fontWeight: 500, textAlign: 'right',
        ...(mono ? { fontFamily: "'JetBrains Mono', monospace", fontVariantNumeric: 'tabular-nums' } : {}),
      }}>{v}</span>
    </div>
  );
}
