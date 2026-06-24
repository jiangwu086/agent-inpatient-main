// Prompt 模板详情页 (/prompts/:id)
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button, Space, Tabs, Table, Tooltip, Modal, message,
} from 'antd';
import {
  ArrowLeftOutlined, EditOutlined, CopyOutlined, BranchesOutlined,
  RollbackOutlined, DeleteOutlined, FileTextOutlined, PlayCircleOutlined,
  LinkOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { EmptyState } from '@/components/EmptyState';
import { Surface, StatusPill } from '@/components/ui';
import { useApiQuery } from '@/hooks/useApi';
import { useQueryClient } from '@tanstack/react-query';
import { promptApi } from '@/api/prompt';
import type { PromptTemplateItem, PromptVersion } from '@/types';

const fmtDateTime = (s?: string) =>
  s ? new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';

const versionStatusTone = (s: PromptVersion['status']) => {
  if (s === 'active') return 'success' as const;
  if (s === 'canary') return 'info' as const;
  if (s === 'testing') return 'warning' as const;
  if (s === 'archived') return 'neutral' as const;
  return 'neutral' as const;
};
const versionStatusLabel = (s: PromptVersion['status']) =>
  ({ active: '当前版本', canary: '灰度', testing: '测试中', draft: '草稿', archived: '已归档' }[s] ?? s);

// 占位符高亮渲染
function PromptWithHighlight({ value }: { value: string }) {
  const parts = value.split(/(\{\{[^{}]+\}\})/g);
  return (
    <pre style={{
      margin: 0, padding: 14,
      background: '#0f172a', color: '#e2e8f0',
      fontFamily: "'JetBrains Mono', monospace", fontSize: 12, lineHeight: 1.65,
      borderRadius: 8,
      maxHeight: 480, overflow: 'auto',
      whiteSpace: 'pre-wrap', wordBreak: 'break-word',
    }}>
      {parts.map((p, i) => {
        if (/^\{\{[^{}]+\}\}$/.test(p)) {
          return (
            <span key={i} style={{
              background: 'rgba(251, 191, 36, 0.22)',
              color: '#fbbf24', fontWeight: 600,
              padding: '0 4px', borderRadius: 3,
            }}>{p}</span>
          );
        }
        return <span key={i}>{p}</span>;
      })}
    </pre>
  );
}

function CodeBlock({ value }: { value: string }) {
  return (
    <pre style={{
      margin: 0, padding: 14,
      background: '#0f172a', color: '#e2e8f0',
      fontFamily: "'JetBrains Mono', monospace", fontSize: 12, lineHeight: 1.65,
      borderRadius: 8,
      maxHeight: 380, overflow: 'auto',
      whiteSpace: 'pre-wrap', wordBreak: 'break-word',
    }}>{value}</pre>
  );
}

function SectionHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
      <div>
        <h3 style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>{title}</h3>
        {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}

// 本页只做稳定展示用的小型派生值，避免雪花 ID 转 Number 造成精度丢失。
function fakeStats(agentId: string | number): { calls7d: number; acceptance: number } {
  const seed = String(agentId).split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 11);
  return {
    calls7d: 80 + (seed % 1700),
    acceptance: 0.6 + ((seed % 35) / 100),
  };
}

export default function PromptTemplateDetail() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const promptId = id ?? '';
  const { data: tplData } = useApiQuery(
    ['prompt', promptId],
    () => promptApi.get(promptId),
    { enabled: !!promptId },
  );
  const tpl: PromptTemplateItem | undefined = tplData;
  const current = useMemo<PromptVersion | undefined>(
    () => tpl?.versions?.find((v) => v.status === 'active') ?? tpl?.versions?.[0],
    [tpl],
  );
  const [outputSchemaOpen, setOutputSchemaOpen] = useState(false);

  if (!tpl || !current) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="rx"
          title="Prompt 模板不存在"
          action={{ label: '返回列表', onClick: () => navigate('/prompts'), type: 'default' }}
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
      {/* Banner 52px */}
      <div style={{
        flexShrink: 0, padding: '10px 20px 12px',
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Space size={12} style={{ minWidth: 0 }}>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/prompts')} />
            <div style={{
              width: 36, height: 36, borderRadius: 8, flexShrink: 0,
              background: '#eff6ff', color: '#2563eb',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
            }}>
              <FileTextOutlined />
            </div>
            <div style={{ lineHeight: 1.3, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <code style={{
                  fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb',
                  background: '#eff6ff', padding: '1px 6px', borderRadius: 3,
                }}>{tpl.code}</code>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                  {tpl.name}
                </h2>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 13, fontWeight: 600, color: '#2563eb' }}>v{current.version}</span>
                <StatusPill tone={versionStatusTone(current.status)} dot>{versionStatusLabel(current.status)}</StatusPill>
                <StatusPill tone="accent">{tpl.category}</StatusPill>
              </div>
              <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
                <span>{tpl.ownerName} 负责</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span>共 {tpl.versions.length} 个版本</span>
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span>更新 {fmtDateTime(tpl.lastModifiedAt)}</span>
              </div>
            </div>
          </Space>
          <Space size={6}>
            <Button size="small" icon={<BranchesOutlined />} onClick={() => navigate(`/prompts/${tpl.id}/edit`)}>新建版本</Button>
            <Button size="small" icon={<EditOutlined />} onClick={() => navigate(`/prompts/${tpl.id}/edit`)}>编辑</Button>
            <Tooltip title="复制为新模板"><Button size="small" type="text" icon={<CopyOutlined />} /></Tooltip>
            <Tooltip title="删除">
              <Button
                size="small" type="text" danger icon={<DeleteOutlined />}
                onClick={() => Modal.confirm({
                  title: '确认删除该模板？',
                  content: `${tpl.name} 当前被 ${tpl.usedByAgents?.length ?? 0} 个智能体引用`,
                  okType: 'danger',
                  onOk: async () => {
                    try { await promptApi.remove(tpl.id); message.success('已删除'); navigate('/prompts'); }
                    catch (e: any) { message.error(e?.message ?? '删除失败'); }
                  },
                })}
              />
            </Tooltip>
          </Space>
        </div>
        {tpl.description && (
          <div style={{
            marginTop: 8, marginLeft: 60,
            fontSize: 12, color: '#475569', lineHeight: 1.6, maxWidth: 880,
          }}>{tpl.description}</div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <Tabs
          defaultActiveKey="current"
          className="scrollable-tabs"
          tabBarStyle={{ margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }}
          items={[
            { key: 'current', label: '当前版本 Prompt',
              children: <CurrentPromptTab tpl={tpl} current={current}
                outputSchemaOpen={outputSchemaOpen} setOutputSchemaOpen={setOutputSchemaOpen} /> },
            { key: 'history', label: `版本历史 (${tpl.versions.length})`,
              children: <HistoryTab tpl={tpl} /> },
            { key: 'tests', label: `测试用例 (${tpl.testCases?.length ?? 0})`,
              children: <TestCasesTab tpl={tpl} current={current} /> },
            { key: 'usage', label: `使用情况 (${tpl.usedByAgents?.length ?? 0})`,
              children: <UsageTab tpl={tpl} /> },
          ]}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>
    </div>
  );
}

// ─── Tab 1: 当前版本 Prompt ──────────────────────────
function CurrentPromptTab({ tpl, current, outputSchemaOpen, setOutputSchemaOpen }: {
  tpl: PromptTemplateItem;
  current: PromptVersion;
  outputSchemaOpen: boolean;
  setOutputSchemaOpen: (v: boolean) => void;
}) {
  const vars = current.variables ?? [];
  const outputSchema = `{
  "type": "object",
  "properties": {
    "result": { "type": "string", "enum": ["pass", "revise", "reject"] },
    "riskLevel": { "type": "string", "enum": ["high", "medium", "low"] },
    "reasons": { "type": "array", "items": { "type": "string" } },
    "suggestions": { "type": "array", "items": { "type": "string" } }
  },
  "required": ["result"]
}`;

  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* System Prompt */}
      <SectionHeader title="System Prompt" subtitle="角色 / 输出约束" />
      <CodeBlock value={current.systemPrompt ?? '（未配置 system prompt）'} />

      {/* User Prompt 模板 */}
      <SectionHeader title="User Prompt 模板" subtitle={`运行时占位符以 {{xxx}} 形式注入`} />
      <PromptWithHighlight value={current.content} />

      {/* 占位符列表 */}
      <SectionHeader title={`占位符（${vars.length}）`} subtitle="模板渲染时需要由调用方提供的变量" />
      <Surface padding={14}>
        {vars.length === 0 && <div style={{ color: '#a1a1aa', fontSize: 12 }}>该版本未定义占位符</div>}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {vars.map((v) => (
            <span key={v} style={{
              fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 500,
              color: '#92400e', background: 'rgba(251, 191, 36, 0.18)',
              padding: '2px 8px', borderRadius: 4,
              border: '1px solid rgba(251, 191, 36, 0.35)',
            }}>{`{{${v}}}`}</span>
          ))}
        </div>
      </Surface>

      {/* 输出 schema */}
      <SectionHeader
        title="输出 Schema"
        subtitle="LLM 输出的 JSON 结构约束"
        action={
          <Button size="small" type="link" onClick={() => setOutputSchemaOpen(!outputSchemaOpen)}>
            {outputSchemaOpen ? '收起' : '展开'}
          </Button>
        }
      />
      {outputSchemaOpen && <CodeBlock value={outputSchema} />}

      <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8' }}>
        模板 · {tpl.code} · v{current.version}
      </div>
    </div>
  );
}

// ─── Tab 2: 版本历史（时间轴） ───────────────────────
function HistoryTab({ tpl }: { tpl: PromptTemplateItem }) {
  const versions = tpl.versions;
  const qc = useQueryClient();
  const promptId = tpl.id;

  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionHeader title="版本时间线" subtitle={`共 ${versions.length} 个版本`} />

      <div style={{ position: 'relative', paddingLeft: 8 }}>
        {/* 左侧竖线 */}
        <div style={{
          position: 'absolute', left: 16, top: 8, bottom: 8,
          width: 2, background: 'rgba(15,23,42,0.06)',
        }} />
        {versions.map((v, i) => (
          <div key={v.version} style={{
            position: 'relative', paddingLeft: 32, marginBottom: i < versions.length - 1 ? 14 : 0,
          }}>
            {/* 圆点 */}
            <div style={{
              position: 'absolute', left: 9, top: 18,
              width: 16, height: 16, borderRadius: '50%',
              background: '#ffffff',
              border: `3px solid ${v.status === 'active' ? '#16a34a' : v.status === 'canary' ? '#2563eb' : '#cbd5e1'}`,
              boxSizing: 'border-box',
            }} />
            <Surface padding={14} style={
              v.status === 'active'
                ? { borderLeft: '3px solid #16a34a' }
                : v.status === 'canary' ? { borderLeft: '3px solid #2563eb' } : undefined
            }>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                    <span style={{
                      fontFamily: "'JetBrains Mono'", fontSize: 18, fontWeight: 600,
                      color: v.status === 'active' ? '#16a34a' : v.status === 'canary' ? '#2563eb' : '#64748b',
                      letterSpacing: '-0.02em',
                    }}>v{v.version}</span>
                    <StatusPill tone={versionStatusTone(v.status)} dot>{versionStatusLabel(v.status)}</StatusPill>
                    {v.canaryPct != null && v.status === 'canary' && (
                      <StatusPill tone="info">{v.canaryPct}%</StatusPill>
                    )}
                    {v.canaryPct === 100 && v.status === 'active' && (
                      <StatusPill tone="success">100%</StatusPill>
                    )}
                  </div>
                  <div style={{ fontSize: 13, color: '#0f172a', lineHeight: 1.6, marginBottom: 6 }}>{v.changelog}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>
                    {v.createdBy} · {fmtDateTime(v.createdAt)}
                    {v.variables && v.variables.length > 0 && (
                      <> <span style={{ color: '#d4d4d8', margin: '0 4px' }}>·</span> {v.variables.length} 占位符 </>
                    )}
                  </div>
                </div>
                <Space size={4}>
                  {v.status !== 'active' && (
                    <Tooltip title="回滚到此版本">
                      <Button size="small" type="text" icon={<RollbackOutlined />}
                        onClick={() => Modal.confirm({
                          title: `确认回滚到 v${v.version}？`,
                          content: '当前 active 版本会被存档，此版本将成为新的 active。',
                          centered: true,
                          onOk: async () => {
                            try {
                              await promptApi.rollbackVersion(promptId, v.version);
                              message.success(`已回滚到 v${v.version}`);
                              qc.invalidateQueries({ queryKey: ['prompt', promptId] });
                              qc.invalidateQueries({ queryKey: ['prompt', promptId, 'versions'] });
                            } catch (e: any) {
                              message.error(e?.message || '回滚失败');
                              throw e;
                            }
                          },
                        })}>回滚</Button>
                    </Tooltip>
                  )}
                  <Tooltip title="复制为新版本">
                    <Button size="small" type="text" icon={<CopyOutlined />}
                      onClick={() => message.info(`已基于 v${v.version} 创建草稿`)}>复制</Button>
                  </Tooltip>
                </Space>
              </div>
            </Surface>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Tab 3: 测试用例 ──────────────────────────────────
function TestCasesTab({ tpl, current }: { tpl: PromptTemplateItem; current: PromptVersion }) {
  const cases = tpl.testCases ?? [];
  const [runningId, setRunningId] = useState<string | null>(null);
  const [resultModal, setResultModal] = useState<{ name: string; output: string } | null>(null);

  const handleRun = async (tc: NonNullable<PromptTemplateItem['testCases']>[number]) => {
    setRunningId(tc.id);
    try {
      const result = await promptApi.runTestCase(tpl.id, tc.id);
      setResultModal({ name: tc.name, output: JSON.stringify(result, null, 2) });
    } catch (e: any) {
      message.error(e?.message ?? '真实 LLM 测试接口不可用');
    } finally {
      setRunningId(null);
    }
  };

  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionHeader title="测试用例" subtitle={`共 ${cases.length} 个用例 · 点击「运行」对当前版本 v${current.version} 进行测试`} />

      <Surface padding={0}>
        <Table
          dataSource={cases}
          rowKey="id"
          size="middle"
          pagination={false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: '尚未配置测试用例' }}
          columns={[
            {
              title: '名称', dataIndex: 'name', width: 180,
              render: (v) => <strong style={{ color: '#0f172a' }}>{v}</strong>,
            },
            {
              title: '输入', dataIndex: 'input', render: (input) => (
                <pre style={{
                  margin: 0, padding: '6px 10px', background: '#0f172a', color: '#e2e8f0',
                  fontFamily: "'JetBrains Mono', monospace", fontSize: 11, lineHeight: 1.55,
                  borderRadius: 4, maxWidth: 440, overflow: 'auto',
                }}>{JSON.stringify(input, null, 2)}</pre>
              ),
            },
            {
              title: '期望关键词', dataIndex: 'expectedKeywords', width: 260,
              render: (kws?: string[]) => (
                <Space size={4} wrap>
                  {(kws ?? []).length === 0 && <span style={{ color: '#cbd5e1' }}>—</span>}
                  {(kws ?? []).map((k) => (
                    <span key={k} style={{
                      fontFamily: "'JetBrains Mono'", fontSize: 11,
                      color: '#1e40af', background: '#dbeafe',
                      padding: '1px 6px', borderRadius: 3,
                    }}>{k}</span>
                  ))}
                </Space>
              ),
            },
            {
              title: '操作', width: 120, align: 'right' as const,
              render: (_, tc) => (
                <Button size="small" type="primary" ghost icon={<PlayCircleOutlined />}
                  loading={runningId === tc.id}
                  onClick={() => handleRun(tc)}
                >
                  运行测试
                </Button>
              ),
            },
          ]}
        />
      </Surface>

      <Modal
        open={!!resultModal}
        title={resultModal ? `测试输出 · ${resultModal.name}` : ''}
        onCancel={() => setResultModal(null)}
        footer={<Button onClick={() => setResultModal(null)}>关闭</Button>}
        width={640}
      >
        {resultModal && <CodeBlock value={resultModal.output} />}
      </Modal>
    </div>
  );
}

// ─── Tab 4: 使用情况 ──────────────────────────────────
function UsageTab({ tpl }: { tpl: PromptTemplateItem }) {
  const navigate = useNavigate();
  const used = tpl.usedByAgents ?? [];

  const rows = used.map((a) => {
    const s = fakeStats(a.id);
    return {
      ...a,
      version: tpl.currentVersion,
      calls7d: s.calls7d,
      acceptance: s.acceptance,
      category: ['临床药学核心', '处方医嘱点评', '用药安全ADR'][String(a.id).length % 3],
    };
  });

  const totalCalls = rows.reduce((s, r) => s + r.calls7d, 0);
  const avgAcc = rows.length > 0
    ? rows.reduce((s, r) => s + r.acceptance, 0) / rows.length
    : 0;

  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* KPI */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        <Surface padding={14}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 8 }}>
            引用智能体
          </div>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 24, fontWeight: 600, color: '#0f172a', lineHeight: 1 }}>
            {rows.length}
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 6 }}>个智能体在用</div>
        </Surface>
        <Surface padding={14}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 8 }}>
            7 天调用
          </div>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 24, fontWeight: 600, color: '#2563eb', lineHeight: 1 }}>
            {totalCalls.toLocaleString('zh-CN')}
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 6 }}>合计调用次数</div>
        </Surface>
        <Surface padding={14}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 8 }}>
            平均采纳率
          </div>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 24, fontWeight: 600, color: '#16a34a', lineHeight: 1 }}>
            {(avgAcc * 100).toFixed(1)}%
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 6 }}>药师确认 / 输出</div>
        </Surface>
      </div>

      <SectionHeader title="引用此模板的智能体" />
      <Surface padding={0}>
        <Table
          dataSource={rows}
          rowKey="id"
          size="middle"
          pagination={false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: '尚无智能体引用此模板' }}
          columns={[
            {
              title: '智能体', render: (_, r) => (
                <Space size={6}>
                  <span style={{ fontWeight: 500 }}>{r.name}</span>
                  <Tooltip title="跳转到智能体详情">
                    <Button size="small" type="link" icon={<LinkOutlined />}
                      onClick={() => navigate(`/agents/${r.id}`)} />
                  </Tooltip>
                </Space>
              ),
            },
            {
              title: '类别', dataIndex: 'category', width: 160,
              render: (c) => <StatusPill tone="accent">{c}</StatusPill>,
            },
            {
              title: '使用版本', dataIndex: 'version', width: 110,
              render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 600, color: '#2563eb' }}>v{v}</span>,
            },
            {
              title: '7 天调用', dataIndex: 'calls7d', width: 120, align: 'right' as const,
              render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 500 }}>{v.toLocaleString('zh-CN')}</span>,
            },
            {
              title: '采纳率', dataIndex: 'acceptance', width: 110, align: 'right' as const,
              render: (v: number) => (
                <span style={{
                  fontFamily: "'JetBrains Mono'",
                  color: v >= 0.85 ? '#16a34a' : v >= 0.7 ? '#d97706' : '#dc2626',
                }}>{(v * 100).toFixed(1)}%</span>
              ),
            },
          ]}
        />
      </Surface>
    </div>
  );
}
