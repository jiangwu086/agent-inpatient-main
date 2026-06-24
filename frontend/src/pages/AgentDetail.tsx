// 智能体详情页 (/agents/:id)
import { useState, useEffect } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space, Tabs, Table, Tooltip, message, Modal } from 'antd';
import {
  ArrowLeftOutlined, EditOutlined, PlayCircleOutlined, RobotOutlined,
  PoweroffOutlined, BranchesOutlined, RollbackOutlined, CopyOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { stageInfo } from '@/mock/agents';  // 静态枚举（stage 显示用）
import { Surface, StatusPill } from '@/components/ui';
import { useApiQuery } from '@/hooks/useApi';
import { useQueryClient } from '@tanstack/react-query';
import { agentApi, agentExecutionApi } from '@/api/agent';
import type { AgentItem, AgentDailyStat, AgentVersion, AgentExecutionItem } from '@/types';

// ─── helpers ───────────────────────────────────────────
const fmtNum = (n: number) => n.toLocaleString('zh-CN');
const fmtDate = (s?: string) => s ? new Date(s).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) : '—';
const fmtDateTime = (s?: string) => s ? new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';

const statusTone = (s: AgentItem['status']) => {
  if (s === 'active') return 'success' as const;
  if (s === 'canary') return 'info' as const;
  if (s === 'testing') return 'warning' as const;
  if (s === 'paused') return 'neutral' as const;
  return 'neutral' as const;
};
const statusLabel = (s: AgentItem['status'], canaryPct?: number) => {
  if (s === 'canary') return `灰度 ${canaryPct ?? '?'}%`;
  return { active: '已启用', testing: '测试中', draft: '草稿', paused: '已暂停', archived: '已归档' }[s] ?? s;
};

const versionStatusTone = (s: AgentVersion['status']) => {
  if (s === 'active') return 'success' as const;
  if (s === 'canary') return 'info' as const;
  if (s === 'testing') return 'warning' as const;
  if (s === 'archived') return 'neutral' as const;
  return 'neutral' as const;
};
const versionStatusLabel = (s: AgentVersion['status']) =>
  ({ active: '当前版本', testing: '测试中', canary: '灰度', draft: '草稿', archived: '历史' }[s] ?? s);

// ─── 主组件 ─────────────────────────────────────────────
export default function AgentDetail() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const numericId = String(id ?? '');
  const valid = !!numericId && numericId !== 'undefined';
  const { data: agentData } = useApiQuery(
    ['agent', numericId],
    () => agentApi.get(numericId as any),
    { enabled: valid },
  );
  const { data: executionData } = useApiQuery(
    ['agent', numericId, 'executions'],
    () => agentExecutionApi.list({ agentId: numericId, page: 1, size: 50 } as any),
    { enabled: valid },
  );
  const agent: AgentItem | undefined = agentData;
  const [paused, setPaused] = useState(false);
  useEffect(() => { if (agent) setPaused(agent.status === 'paused'); }, [agent]);
  const executions = executionData ?? [];
  if (!agent) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="agent"
          title="Agent 不存在"
          action={{ label: '返回列表', onClick: () => navigate('/agents'), type: 'default' }}
        />
      </div>
    );
  }
  const stats = agent.dailyStats ?? [];

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recent7d = executions.filter((e) => e.startedAt && new Date(e.startedAt).getTime() >= sevenDaysAgo);
  const completed7d = recent7d.filter((e) => {
    const status = e.status as string;
    return status === 'completed' || status === 'success';
  });
  const durations7d = completed7d
    .map((e) => e.durationMs)
    .filter((v): v is number => typeof v === 'number' && v > 0);
  const sum7dInvocations = recent7d.length;
  const avgDur7d = durations7d.length > 0
    ? Math.round(durations7d.reduce((s, x) => s + x, 0) / durations7d.length)
    : 0;
  const decided7d = recent7d.filter((e) => !!e.decision);
  const accepted7d = decided7d.filter((e) => e.decision === 'approve');
  const acceptRate7d = decided7d.length > 0 ? accepted7d.length / decided7d.length : undefined;

  const togglePause = () => {
    setPaused((p) => {
      message.success(p ? '智能体已启用' : '智能体已暂停');
      return !p;
    });
  };

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* ─── Banner ─── */}
      <div style={{
        flexShrink: 0, padding: '10px 20px 12px',
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Space size={12} style={{ minWidth: 0 }}>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/agents')} />
            <div style={{
              width: 36, height: 36, borderRadius: 8, flexShrink: 0,
              background: '#eff6ff', color: '#2563eb',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
            }}>
              <RobotOutlined />
            </div>
            <div style={{ lineHeight: 1.3, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                  {agent.name}
                </h2>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#94a3b8' }}>v{agent.currentVersion}</span>
                <StatusPill tone={statusTone(paused ? 'paused' : agent.status)} dot>
                  {statusLabel(paused ? 'paused' : agent.status, agent.canaryPct)}
                </StatusPill>
                {agent.priority && <StatusPill tone={agent.priority === 'P0' ? 'danger' : agent.priority === 'P1' ? 'warning' : 'neutral'}>{agent.priority}</StatusPill>}
                <StatusPill tone="accent">{agent.category}</StatusPill>
                {agent.stages.map((s) => (
                  <StatusPill key={s} tone="neutral">{stageInfo[s].label}</StatusPill>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
                {agent.ownerName && <span>{agent.ownerName} 负责</span>}
                {agent.createdAt && (
                  <>
                    <span style={{ color: '#d4d4d8' }}>·</span>
                    <span>创建 {fmtDate(agent.createdAt)}</span>
                  </>
                )}
                {agent.lastModifiedAt && (
                  <>
                    <span style={{ color: '#d4d4d8' }}>·</span>
                    <span>更新 {fmtDate(agent.lastModifiedAt)}</span>
                  </>
                )}
                <span style={{ color: '#d4d4d8' }}>·</span>
                <span style={{ fontFamily: "'JetBrains Mono'" }}>{agent.model}</span>
              </div>
            </div>
          </Space>
          <Space size={6}>
            <Button size="small" icon={<PoweroffOutlined />} onClick={togglePause}>
              {paused ? '启用' : '暂停'}
            </Button>
            <Button size="small" icon={<BranchesOutlined />}
              onClick={() => navigate(`/agents/${agent.id}/edit`)}>新建版本</Button>
            <Button size="small" icon={<EditOutlined />}
              onClick={() => navigate(`/agents/${agent.id}/edit`)}>编辑</Button>
            <Button size="small" type="primary" icon={<PlayCircleOutlined />}
              onClick={() => message.info('请在患者或群组上下文中执行该智能体')}>立即执行</Button>
          </Space>
        </div>
        {agent.description && (
          <div style={{
            marginTop: 8, marginLeft: 60,
            fontSize: 12, color: '#475569', lineHeight: 1.6, maxWidth: 880,
          }}>{agent.description}</div>
        )}
      </div>

      {/* ─── Tabs ─── */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <Tabs
          defaultActiveKey="overview"
          className="scrollable-tabs"
          tabBarStyle={{ margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }}
          items={[
            { key: 'overview', label: '概览',
              children: <OverviewTab agent={agent}
                sum7dInvocations={sum7dInvocations}
                acceptRate7d={acceptRate7d}
                avgDur7d={avgDur7d}
                stats={stats}
                executions={executions}
              /> },
            { key: 'config', label: 'Prompt + 模型 + 工具',
              children: <ConfigTab agent={agent} /> },
            { key: 'version', label: '版本发布 + 触发规则',
              children: <VersionTriggerTab agent={agent} /> },
            { key: 'history', label: '执行历史 + 统计',
              children: <HistoryTab agent={agent} executions={executions} /> },
          ]}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>
    </div>
  );
}

// ─── Tab 1: 概览 ───────────────────────────────────────
function OverviewTab({ agent, sum7dInvocations, acceptRate7d, avgDur7d, stats, executions }: {
  agent: AgentItem;
  sum7dInvocations: number;
  acceptRate7d?: number;
  avgDur7d: number;
  stats: AgentDailyStat[];
  executions: AgentExecutionItem[];
}) {
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* KPI 4 卡 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <KpiCard label="近 7 天调用" value={fmtNum(sum7dInvocations)} sub={`日均 ${fmtNum(Math.round(sum7dInvocations / 7))}`} color="#0f172a" />
        {acceptRate7d != null && (
          <KpiCard label="采纳率" value={`${Math.round(acceptRate7d * 100)}%`} sub="药师确认/输出" color="#16a34a" />
        )}
        {avgDur7d > 0 && (
          <KpiCard label="平均耗时" value={formatDuration(avgDur7d)} sub="真实执行均值" color="#0f172a" />
        )}
      </div>

      {/* 两个趋势图 */}
      {stats.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Surface padding={14}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
                14 天调用趋势
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>柱：每日调用次数</div>
            </div>
            <InvocationBars stats={stats} />
          </Surface>
          <Surface padding={14}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
                14 天采纳率趋势
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>线：药师采纳率</div>
            </div>
            <AcceptanceLine stats={stats} />
          </Surface>
        </div>
      )}

      {/* 最近 5 条执行 + 关联群组 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 12 }}>
        <Surface padding={14}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }}>
            最近 5 条执行
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {executions.length === 0 && <EmptyInline text="暂无真实执行记录" />}
            {executions.slice(0, 5).map((e) => (
              <div key={e.id} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '8px 0', borderBottom: '1px solid rgba(9,9,11,0.04)',
                fontSize: 12,
              }}>
                <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb', minWidth: 80 }}>
                  {e.id}
                </code>
                <span style={{ flex: 1, color: '#0f172a' }}>
                  {e.patientName || e.patientMrn || '—'}
                </span>
                <StatusPill tone={executionStatusTone(e.status)}>
                  {executionStatusLabel(e.status)}
                </StatusPill>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b', minWidth: 50, textAlign: 'right' }}>
                  {formatDuration(e.durationMs)}
                </span>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b', minWidth: 90, textAlign: 'right' }}>
                  {fmtDateTime(e.startedAt)}
                </span>
              </div>
            ))}
          </div>
        </Surface>

        <Surface padding={14}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }}>
            关联范围
          </div>
          <KVRow k="业务类别" v={agent.category} />
          <KVRow k="适用阶段" v={agent.stages.map((s) => stageInfo[s].label).join(' / ')} />
          <KVRow k="触发方式" v={agent.triggerTypes.map((t) => ({ event: '事件', cohort: '群组', cron: '定时', manual: '人工' } as Record<string, string>)[t] ?? t).join(' / ')} />
          <KVRow k="触发事件" v={agent.triggerEvent ?? '—'} mono />
          {(agent.skills?.length ?? 0) > 0 && <KVRow k="关联工具" v={`${agent.skills?.length ?? 0} 个`} />}
          <KVRow k="当前版本" v={`v${agent.currentVersion}`} mono />
          {agent.model && <KVRow k="模型" v={agent.model} mono />}
          <KVRow k="优先级" v={agent.priority ?? '—'} />
        </Surface>
      </div>
    </div>
  );
}

// ─── Tab 2: Prompt + 模型 + 工具 ─────────────────────
function ConfigTab({ agent }: { agent: AgentItem }) {
  const [showSchema, setShowSchema] = useState(false);
  const defaultSystemPrompt = '你是临床药师，请基于患者档案做专业判断。';
  const hasSystemPrompt = !!agent.systemPrompt?.trim() && agent.systemPrompt.trim() !== defaultSystemPrompt;
  const hasUserPrompt = !!agent.promptTemplate?.trim();
  const hasInputSchema = !!agent.inputSchema?.trim() && agent.inputSchema.trim() !== '{}';
  const hasOutputSchema = !!agent.outputSchema?.trim() && agent.outputSchema.trim() !== '{}';
  const hasSchema = hasInputSchema || hasOutputSchema;
  const hasModelConfig = !!agent.model || agent.temperature != null || agent.maxTokens != null;
  const skills = agent.skills ?? [];
  const hasAnyConfig = hasSystemPrompt || hasUserPrompt || hasModelConfig || skills.length > 0 || hasSchema;
  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* 系统 Prompt */}
      {hasSystemPrompt && (
        <>
          <SectionHeader title="系统 Prompt" subtitle="角色定义 / 输出约束" />
          <CodeBlock value={agent.systemPrompt!} />
        </>
      )}

      {/* 用户 Prompt 模板 */}
      {hasUserPrompt && (
        <>
          <SectionHeader title="用户 Prompt 模板" subtitle={`运行时占位符以 {{xxx}} 形式注入`} />
          <PromptWithHighlight value={agent.promptTemplate!} />
        </>
      )}

      {/* 模型卡片 */}
      {hasModelConfig && (
        <>
          <SectionHeader title="模型配置" />
          <Surface padding={14}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
              {agent.model && <ModelStat label="LLM" value={agent.model} mono />}
              {agent.temperature != null && <ModelStat label="Temperature" value={agent.temperature.toFixed(2)} mono />}
              {agent.maxTokens != null && <ModelStat label="Max Tokens" value={String(agent.maxTokens)} mono />}
            </div>
          </Surface>
        </>
      )}

      {/* 工具 / Skill */}
      {skills.length > 0 && (
        <>
          <SectionHeader title="关联工具 / Skill" subtitle={`共 ${skills.length} 个`} />
          <Surface padding={0}>
            {skills.map((s, i) => (
              <div key={s.id} style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '12px 14px',
                borderBottom: i < skills.length - 1 ? '1px solid rgba(9,9,11,0.04)' : 'none',
              }}>
                <StatusPill tone={s.type === 'rag' ? 'info' : s.type === 'external_api' ? 'warning' : 'accent'}>
                  {s.type}
                </StatusPill>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 500, color: '#09090b' }}>{s.name}</div>
                  {s.description && <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>{s.description}</div>}
                </div>
                <StatusPill tone="success">已关联</StatusPill>
              </div>
            ))}
          </Surface>
        </>
      )}

      {/* Input/Output Schema */}
      {hasSchema && (
        <>
          <SectionHeader
            title="输入 / 输出 Schema"
            action={
              <Button size="small" type="link" onClick={() => setShowSchema((v) => !v)}>
                {showSchema ? '收起' : '展开'} JSON
              </Button>
            }
          />
          {showSchema && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {hasInputSchema && (
                <Surface padding={0}>
                  <div style={{ padding: '8px 12px', fontSize: 11, color: '#71717a', borderBottom: '1px solid rgba(9,9,11,0.04)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                    Input Schema
                  </div>
                  <pre style={{
                    margin: 0, padding: 12, background: '#0f172a', color: '#e2e8f0',
                    fontFamily: "'JetBrains Mono', monospace", fontSize: 11, lineHeight: 1.55,
                    maxHeight: 320, overflow: 'auto',
                  }}>{agent.inputSchema}</pre>
                </Surface>
              )}
              {hasOutputSchema && (
                <Surface padding={0}>
                  <div style={{ padding: '8px 12px', fontSize: 11, color: '#71717a', borderBottom: '1px solid rgba(9,9,11,0.04)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                    Output Schema
                  </div>
                  <pre style={{
                    margin: 0, padding: 12, background: '#0f172a', color: '#e2e8f0',
                    fontFamily: "'JetBrains Mono', monospace", fontSize: 11, lineHeight: 1.55,
                    maxHeight: 320, overflow: 'auto',
                  }}>{agent.outputSchema}</pre>
                </Surface>
              )}
            </div>
          )}
        </>
      )}
      {!hasAnyConfig && (
        <Surface padding={0}>
          <EmptyInline text="暂无 Prompt、工具或 Schema 配置" />
        </Surface>
      )}
    </div>
  );
}

// ─── Tab 3: 版本 + 触发 ───────────────────────────────
function VersionTriggerTab({ agent }: { agent: AgentItem }) {
  const versions = agent.versionHistory ?? [];
  const current = versions.find((v) => v.status === 'active') ?? versions[0];
  const [triggers, setTriggers] = useState(agent.triggers ?? []);
  const qc = useQueryClient();
  const numericId = agent.id;

  const toggleTrigger = (tid: string) => {
    setTriggers((arr) => arr.map((t) => t.id === tid ? { ...t, enabled: !t.enabled } : t));
    message.success('已更新触发规则');
  };

  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* 当前版本卡 */}
      {current && (
        <Surface padding={16} style={{ borderLeft: '3px solid #2563eb' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Space size={10}>
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, color: '#2563eb', letterSpacing: '-0.02em' }}>
                v{current.version}
              </span>
              <StatusPill tone={versionStatusTone(current.status)} dot>{versionStatusLabel(current.status)}</StatusPill>
              {(current.canaryPct ?? 0) > 0 && (
                <StatusPill tone="info">灰度 {current.canaryPct}%</StatusPill>
              )}
            </Space>
            <Space size={6}>
              <Button size="small" icon={<BranchesOutlined />}>新建草稿版本</Button>
            </Space>
          </div>
          <div style={{ marginTop: 10, fontSize: 13, color: '#475569', lineHeight: 1.6 }}>{current.changelog}</div>
          {formatVersionMeta(current) && (
            <div style={{ marginTop: 8, fontSize: 11, color: '#71717a' }}>
              {formatVersionMeta(current)}
            </div>
          )}
        </Surface>
      )}

      {/* 版本时间轴 */}
      <SectionHeader title="版本历史" subtitle={`${versions.length} 个版本`} />
      <Surface padding={0}>
        {versions.length === 0 && (
          <div style={{ padding: 24, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>
            暂无历史版本
          </div>
        )}
        {versions.map((v, i) => (
          <div key={v.version} style={{
            display: 'flex', gap: 14,
            padding: '14px 16px',
            borderBottom: i < versions.length - 1 ? '1px solid rgba(9,9,11,0.04)' : 'none',
            opacity: v.status === 'active' ? 1 : 0.92,
          }}>
            <div style={{
              minWidth: 70, fontFamily: "'JetBrains Mono'",
              fontSize: 15, fontWeight: 600,
              color: v.status === 'active' ? '#2563eb' : '#475569',
              letterSpacing: '-0.02em',
            }}>v{v.version}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <StatusPill tone={versionStatusTone(v.status)} dot>{versionStatusLabel(v.status)}</StatusPill>
                {(v.canaryPct ?? 0) > 0 && <StatusPill tone="info">{v.canaryPct}%</StatusPill>}
              </div>
              <div style={{ fontSize: 12, color: '#3f3f46', lineHeight: 1.6, marginBottom: 4 }}>
                {v.changelog}
              </div>
              {formatVersionMeta(v) && (
                <div style={{ fontSize: 11, color: '#94a3b8' }}>
                  {formatVersionMeta(v)}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4 }}>
              {v.status !== 'active' && (
                <>
                  <Tooltip title="复制并新建版本">
                    <Button size="small" type="text" icon={<CopyOutlined />} onClick={() => message.info('已复制 v' + v.version + ' 创建草稿')}>复制</Button>
                  </Tooltip>
                  <Tooltip title="回滚到此版本">
                    <Button size="small" type="text" icon={<RollbackOutlined />}
                      onClick={() => Modal.confirm({
                        title: `确认回滚到 v${v.version}？`,
                        content: '当前 active 版本会被存档，此版本将成为新的 active。',
                        centered: true,
                        onOk: async () => {
                          try {
                            await agentApi.rollback(numericId, v.version);
                            message.success(`已回滚到 v${v.version}`);
                            qc.invalidateQueries({ queryKey: ['agent', 'agent', numericId] });
                            qc.invalidateQueries({ queryKey: ['agent', 'agent', numericId, 'versions'] });
                          } catch (e: any) {
                            message.error(e?.message || '回滚失败');
                            throw e;
                          }
                        },
                      })}>回滚</Button>
                  </Tooltip>
                </>
              )}
            </div>
          </div>
        ))}
      </Surface>

      {/* 触发规则 */}
      <SectionHeader
        title="触发规则"
        subtitle="决定智能体何时被自动调用"
      />
      <Surface padding={0}>
        {triggers.length === 0 && (
          <div style={{ padding: 24, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>
            未配置触发规则，当前为人工触发
          </div>
        )}
        {triggers.map((t, i) => (
          <div key={t.id} style={{
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '12px 14px',
            borderBottom: i < triggers.length - 1 ? '1px solid rgba(9,9,11,0.04)' : 'none',
          }}>
            <StatusPill tone={
              t.type === 'event' ? 'warning' :
              t.type === 'cron' ? 'info' :
              t.type === 'cohort' ? 'accent' : 'neutral'
            }>
              {{ event: '事件', cron: '定时', cohort: '群组', manual: '人工' }[t.type]}
            </StatusPill>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, color: '#09090b' }}>{t.description}</div>
              {t.detail && (
                <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
                  {t.detail}
                </code>
              )}
            </div>
            <Button
              size="small"
              type={t.enabled ? 'primary' : 'default'}
              ghost={t.enabled}
              onClick={() => toggleTrigger(t.id)}
            >
              {t.enabled ? '已启用' : '已停用'}
            </Button>
          </div>
        ))}
      </Surface>
    </div>
  );
}

// ─── Tab 4: 执行历史 + 统计 ──────────────────────────
function HistoryTab({ agent, executions }: {
  agent: AgentItem;
  executions: AgentExecutionItem[];
}) {
  const stats = agent.dailyStats ?? [];
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const weekExecutions = executions.filter((e) => e.startedAt && new Date(e.startedAt).getTime() >= sevenDaysAgo);
  const durations = executions
    .map((e) => e.durationMs)
    .filter((v): v is number => typeof v === 'number' && v > 0);
  const avgDur = durations.length > 0
    ? Math.round(durations.reduce((s, x) => s + x, 0) / durations.length)
    : 0;
  const hasDuration = executions.some((e) => typeof e.durationMs === 'number' && e.durationMs > 0);
  const hasDecision = executions.some((e) => !!e.decision);
  const executionColumns = [
    { title: 'Exec ID', dataIndex: 'id', width: 100, render: (v: string) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb' }}>{v}</code> },
    { title: '时间', dataIndex: 'startedAt', width: 150, render: (v: string) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{fmtDateTime(v)}</span> },
    { title: '患者', width: 160, render: (_: unknown, r: AgentExecutionItem) => r.patientName || r.patientMrn || '—' },
    { title: '触发', dataIndex: 'trigger', width: 80, render: (t: string) => <StatusPill tone="neutral">{({ event: '事件', manual: '人工', cron: '定时', cohort: '群组' } as Record<string, string>)[t] ?? t}</StatusPill> },
    { title: '状态', dataIndex: 'status', width: 90, render: (s: string) => <StatusPill tone={executionStatusTone(s)} dot>{executionStatusLabel(s)}</StatusPill> },
    ...(hasDuration ? [
      { title: '耗时', dataIndex: 'durationMs', width: 90, align: 'right' as const, render: (v: number) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{formatDuration(v)}</span> },
    ] : []),
    ...(hasDecision ? [
      { title: '决策', dataIndex: 'decision', width: 90, render: (v: string) => <StatusPill tone={v === 'approve' ? 'success' : v === 'reject' ? 'danger' : 'warning'}>{decisionLabel(v)}</StatusPill> },
    ] : []),
  ];

  return (
    <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* 统计 4 卡 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <KpiCard label="累计调用" value={fmtNum(executions.length)} sub="真实执行记录" color="#0f172a" />
        <KpiCard label="本周调用" value={fmtNum(weekExecutions.length)} sub="近 7 天" color="#2563eb" />
        {avgDur > 0 && <KpiCard label="平均耗时" value={formatDuration(avgDur)} sub="真实执行均值" color="#0f172a" />}
      </div>

      {/* 14 天分组表 */}
      {stats.length > 0 && (
        <>
          <SectionHeader title="14 天统计分组" />
          <Surface padding={0}>
            <Table
              dataSource={[...stats].reverse()}
              rowKey="date"
              size="middle"
              pagination={false}
              scroll={{ x: 'max-content' }}
              columns={[
                { title: '日期', dataIndex: 'date', width: 120, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v}</span> },
                { title: '调用', dataIndex: 'invocations', width: 80, align: 'right' as const,
                  render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 500 }}>{fmtNum(v)}</span> },
                { title: '采纳', dataIndex: 'accepted', width: 80, align: 'right' as const,
                  render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", color: '#16a34a' }}>{fmtNum(v)}</span> },
                { title: '驳回', dataIndex: 'rejected', width: 80, align: 'right' as const,
                  render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", color: '#dc2626' }}>{fmtNum(v)}</span> },
                { title: '采纳率', width: 100, align: 'right' as const,
                  render: (_, r: AgentDailyStat) => {
                    const rate = r.invocations > 0 ? r.accepted / r.invocations : 0;
                    return <span style={{ fontFamily: "'JetBrains Mono'", color: rate >= 0.85 ? '#16a34a' : rate >= 0.7 ? '#d97706' : '#dc2626' }}>
                      {(rate * 100).toFixed(1)}%
                    </span>;
                  } },
                { title: '平均耗时', dataIndex: 'avgDurationMs', width: 110, align: 'right' as const,
                  render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{formatDuration(v)}</span> },
              ]}
            />
          </Surface>
        </>
      )}

      {/* 详细执行记录 */}
      <SectionHeader
        title="详细执行记录"
        action={
          <Button size="small" type="link" href={`/agents/${agent.id}/executions`}>
            查看全部执行历史 →
          </Button>
        }
      />
      <Surface padding={0}>
        <Table
          dataSource={executions}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 'max-content' }}
          columns={executionColumns}
          locale={{ emptyText: <EmptyInline text="暂无真实执行记录" /> }}
        />
      </Surface>
    </div>
  );
}

// ─── 通用小组件 ───────────────────────────────────────
function SectionHeader({ title, subtitle, action }: {
  title: string; subtitle?: string; action?: React.ReactNode;
}) {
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

function KpiCard({ label, value, sub, color }: { label: string; value: string; sub?: string; color: string }) {
  return (
    <Surface padding={14}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 8 }}>
        {label}
      </div>
      <div style={{
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 24, fontWeight: 600, color,
        lineHeight: 1, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums',
      }}>{value}</div>
      {sub && <div style={{ marginTop: 6, fontSize: 11, color: '#94a3b8' }}>{sub}</div>}
    </Surface>
  );
}

function ModelStat({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 4 }}>
        {label}
      </div>
      <div style={{
        fontSize: 14, color: '#09090b', fontWeight: 500,
        ...(mono ? { fontFamily: "'JetBrains Mono', monospace", fontVariantNumeric: 'tabular-nums' } : {}),
      }}>{value}</div>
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
      maxHeight: 380, overflow: 'auto',
      whiteSpace: 'pre-wrap', wordBreak: 'break-word',
    }}>{value}</pre>
  );
}

function PromptWithHighlight({ value }: { value: string }) {
  // 用 split 拆分占位符并高亮
  const parts = value.split(/(\{\{\w+\}\})/g);
  return (
    <pre style={{
      margin: 0, padding: 14,
      background: '#0f172a', color: '#e2e8f0',
      fontFamily: "'JetBrains Mono', monospace", fontSize: 12, lineHeight: 1.65,
      borderRadius: 8,
      maxHeight: 380, overflow: 'auto',
      whiteSpace: 'pre-wrap', wordBreak: 'break-word',
    }}>
      {parts.map((p, i) => {
        if (/^\{\{\w+\}\}$/.test(p)) {
          return (
            <span key={i} style={{
              background: 'rgba(251, 191, 36, 0.18)',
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

function EmptyInline({ text }: { text: string }) {
  return (
    <div style={{ padding: 18, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>
      {text}
    </div>
  );
}

function formatDuration(v?: number) {
  return typeof v === 'number' && v > 0 ? `${(v / 1000).toFixed(1)}s` : '—';
}

function executionStatusTone(status?: string) {
  if (status === 'failed') return 'danger' as const;
  if (status === 'timeout') return 'warning' as const;
  if (status === 'running') return 'info' as const;
  return 'success' as const;
}

function executionStatusLabel(status?: string) {
  return ({
    completed: '完成',
    success: '完成',
    partial: '部分完成',
    failed: '失败',
    timeout: '超时',
    running: '运行中',
    cancelled: '取消',
    suspended: '暂停',
  } as Record<string, string>)[status ?? ''] ?? (status || '—');
}

function decisionLabel(v?: string) {
  return ({
    approve: '通过',
    revise: '退改',
    reject: '驳回',
  } as Record<string, string>)[v ?? ''] ?? (v || '—');
}

function formatVersionMeta(v: AgentVersion) {
  return [v.createdBy, v.createdAt ? fmtDateTime(v.createdAt) : undefined].filter(Boolean).join(' · ');
}

// ─── 内联 SVG 趋势图 ─────────────────────────────────
function InvocationBars({ stats }: { stats: AgentDailyStat[] }) {
  if (stats.length === 0) return <div style={{ color: '#a1a1aa', fontSize: 12 }}>暂无数据</div>;
  const max = Math.max(...stats.map((s) => s.invocations), 1);
  const W = 320, H = 140, padding = 16;
  const innerW = W - padding * 2, innerH = H - padding * 2;
  const bw = innerW / stats.length;
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: 'block' }}>
      {[0.25, 0.5, 0.75].map((y) => (
        <line key={y} x1={padding} x2={W - padding}
          y1={padding + innerH * (1 - y)} y2={padding + innerH * (1 - y)}
          stroke="rgba(15,23,42,0.06)" strokeDasharray="2 2" />
      ))}
      {stats.map((s, i) => {
        const h = (s.invocations / max) * innerH;
        const x = padding + bw * i + 1.5;
        const y = padding + innerH - h;
        return (
          <g key={s.date}>
            <rect x={x} y={y} width={bw - 3} height={h}
              fill="#2563eb" rx={1.5} opacity={0.92}>
              <title>{s.date}: {s.invocations} 次</title>
            </rect>
          </g>
        );
      })}
      <text x={padding} y={H - 2} fontSize={9} fill="#94a3b8" fontFamily="'JetBrains Mono'">
        {stats[0]?.date.slice(5)}
      </text>
      <text x={W - padding} y={H - 2} fontSize={9} fill="#94a3b8" textAnchor="end" fontFamily="'JetBrains Mono'">
        {stats[stats.length - 1]?.date.slice(5)}
      </text>
      <text x={padding} y={12} fontSize={9} fill="#94a3b8" fontFamily="'JetBrains Mono'">
        max {max}
      </text>
    </svg>
  );
}

function AcceptanceLine({ stats }: { stats: AgentDailyStat[] }) {
  if (stats.length === 0) return <div style={{ color: '#a1a1aa', fontSize: 12 }}>暂无数据</div>;
  const W = 320, H = 140, padding = 16;
  const innerW = W - padding * 2, innerH = H - padding * 2;
  const points = stats.map((s, i) => {
    const rate = s.invocations > 0 ? s.accepted / s.invocations : 0;
    const x = padding + (innerW / Math.max(1, stats.length - 1)) * i;
    const y = padding + innerH - rate * innerH;
    return [x, y, rate, s.date] as const;
  });
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const areaPath = `${path} L ${points[points.length - 1][0]} ${padding + innerH} L ${points[0][0]} ${padding + innerH} Z`;
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: 'block' }}>
      {[0, 0.5, 1].map((y) => (
        <line key={y} x1={padding} x2={W - padding}
          y1={padding + innerH * (1 - y)} y2={padding + innerH * (1 - y)}
          stroke="rgba(15,23,42,0.06)" strokeDasharray="2 2" />
      ))}
      <path d={areaPath} fill="rgba(22,163,74,0.08)" />
      <path d={path} fill="none" stroke="#16a34a" strokeWidth={1.6} />
      {points.map((p) => (
        <circle key={p[3]} cx={p[0]} cy={p[1]} r={2} fill="#16a34a">
          <title>{p[3]}: {(p[2] * 100).toFixed(1)}%</title>
        </circle>
      ))}
      <text x={padding} y={12} fontSize={9} fill="#94a3b8" fontFamily="'JetBrains Mono'">100%</text>
      <text x={padding} y={H - 4} fontSize={9} fill="#94a3b8" fontFamily="'JetBrains Mono'">0%</text>
      <text x={W - padding} y={H - 4} fontSize={9} fill="#94a3b8" textAnchor="end" fontFamily="'JetBrains Mono'">
        {stats[stats.length - 1]?.date.slice(5)}
      </text>
    </svg>
  );
}
