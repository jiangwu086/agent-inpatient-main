import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space, Tabs, message } from 'antd';
import {
  ArrowLeftOutlined, ReloadOutlined,
  RobotOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { Surface, StatusPill } from '@/components/ui';
import { EmptyState } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { agentExecutionApi } from '@/api/agent';
import type {
  AgentExecutionDetail as Detail, AgentExecutionStep,
  AgentExecutionStatus, AgentExecutionTrigger, AgentExecutionStepType,
} from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const statusConf: Record<string, { tone: 'success' | 'info' | 'warning' | 'danger' | 'neutral'; label: string; color: string }> = {
  // 后端 agent_execution.ck_agent_exec_status 真实枚举
  completed: { tone: 'success', label: '已完成',   color: '#16a34a' },
  running:   { tone: 'info',    label: '运行中',   color: '#2563eb' },
  suspended: { tone: 'warning', label: '已挂起',   color: '#d97706' },
  failed:    { tone: 'danger',  label: '失败',     color: '#dc2626' },
  cancelled: { tone: 'neutral', label: '已取消',   color: '#71717a' },
  timeout:   { tone: 'danger',  label: '超时',     color: '#dc2626' },
  // 兼容 mock 老枚举
  success:   { tone: 'success', label: '成功',     color: '#16a34a' },
  partial:   { tone: 'warning', label: '部分成功', color: '#d97706' },
};

const triggerLabel: Record<AgentExecutionTrigger, string> = {
  manual: '人工',
  event:  '事件',
  cron:   '定时',
  api:    'API',
  cohort: '群组',
};

const stepTypeConf: Record<AgentExecutionStepType, { color: string; bg: string; label: string }> = {
  agent:  { color: '#1e40af', bg: '#dbeafe', label: 'AGENT' },
  skill:  { color: '#92400e', bg: '#fef3c7', label: 'SKILL' },
  llm:    { color: '#991b1b', bg: '#fee2e2', label: 'LLM'   },
  rag:    { color: '#5b21b6', bg: '#ede9fe', label: 'RAG'   },
  branch: { color: '#475569', bg: '#f1f5f9', label: 'BRANCH'},
};

const fmtDateTime = (s?: string) => {
  if (!s) return '—';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '—';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
};

const fmtDuration = (ms?: number) => {
  if (typeof ms !== 'number' || ms <= 0) return '—';
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`;
  return `${ms}ms`;
};

export default function AgentExecutionDetail() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: execData, isLoading, refetch } = useApiQuery(['agent', 'exec', id], () => agentExecutionApi.get(id!), { enabled: !!id });
  const exec: Detail | null = execData as unknown as Detail | null;

  if (!exec) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="agent"
          title={isLoading ? '加载中…' : '执行记录不存在'}
          action={{ label: '返回列表', onClick: () => navigate('/admin/agent-executions'), type: 'default' }}
        />
      </div>
    );
  }

  const st = statusConf[exec.status] ?? { tone: 'neutral' as const, label: exec.status ?? '—', color: '#71717a' };
  const hasDuration = typeof exec.durationMs === 'number' && exec.durationMs > 0;
  const hasSteps = exec.stepCount > 0 || exec.steps.length > 0;
  const hasTokens = (exec.tokensIn ?? 0) > 0 || (exec.tokensOut ?? 0) > 0;
  const hasIo = hasUsefulJson(exec.inputJson) || hasUsefulJson(exec.outputJson);
  const tabItems = [
    { key: 'overview', label: '执行概览', children: <OverviewTab exec={exec} /> },
    ...(hasSteps ? [{ key: 'trace', label: `执行链路 · ${exec.steps.length}`, children: <TraceTab steps={exec.steps} /> }] : []),
    ...(hasIo ? [{ key: 'io', label: '输入输出', children: <IoTab exec={exec} /> }] : []),
    ...(exec.errorStack || exec.status === 'failed' || exec.status === 'timeout'
      ? [{ key: 'error', label: <span style={{ color: '#dc2626' }}>错误堆栈</span>, children: <ErrorTab exec={exec} /> }]
      : []),
  ];

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* ─── Banner ─── */}
      <div style={{
        flexShrink: 0, height: 56, padding: '0 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={12} style={{ minWidth: 0 }}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/agent-executions')} />
          <div style={{
            width: 32, height: 32, borderRadius: 8, flexShrink: 0,
            background: st.tone === 'success' ? '#dcfce7' : st.tone === 'danger' ? '#fee2e2' : st.tone === 'warning' ? '#fef3c7' : '#dbeafe',
            color: st.color,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16,
          }}>
            <RobotOutlined />
          </div>
          <div style={{ lineHeight: 1.3, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                {exec.agentName}
                <span style={{ fontFamily: MONO, fontSize: 11, color: '#94a3b8', marginLeft: 6 }}>v{exec.agentVersion}</span>
              </h2>
              <code style={{ fontFamily: MONO, fontSize: 11, color: '#2563eb' }}>{exec.id}</code>
              <StatusPill tone={st.tone} dot>{st.label}</StatusPill>
              <StatusPill tone="neutral">{triggerLabel[exec.trigger]}</StatusPill>
            </div>
            <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 3, fontFamily: MONO }}>
              <span>{fmtDateTime(exec.startedAt)}</span>
              {hasDuration && (
                <>
                  <span style={{ color: '#d4d4d8' }}>·</span>
                  <span style={{ color: exec.durationMs > 10000 ? '#dc2626' : '#475569' }}>{fmtDuration(exec.durationMs)}</span>
                </>
              )}
              {hasSteps && (
                <>
                  <span style={{ color: '#d4d4d8' }}>·</span>
                  <span>{exec.stepCount} 步骤</span>
                </>
              )}
              {hasTokens && (
                <>
                  <span style={{ color: '#d4d4d8' }}>·</span>
                  <span>in {exec.tokensIn} / out {exec.tokensOut}</span>
                </>
              )}
              {exec.patientName && (
                <>
                  <span style={{ color: '#d4d4d8' }}>·</span>
                  <span style={{ fontFamily: 'inherit', color: '#1e40af' }}>{exec.patientName}</span>
                </>
              )}
            </div>
          </div>
        </Space>
        <Space size={6}>
          <Button size="small" icon={<ReloadOutlined />} onClick={async () => { await refetch(); message.success('已刷新'); }}>刷新</Button>
        </Space>
      </div>

      {/* ─── Tabs ─── */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <Tabs
          defaultActiveKey="overview"
          tabBarStyle={{ margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }}
          items={tabItems}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// Overview
// ────────────────────────────────────────────────────────────

function OverviewTab({ exec }: { exec: Detail }) {
  const skillSteps = exec.steps.filter((s) => s.type === 'skill').length;
  const llmSteps = exec.steps.filter((s) => s.type === 'llm').length;
  const ragSteps = exec.steps.filter((s) => s.type === 'rag').length;
  const failedSteps = exec.steps.filter((s) => s.status !== 'success').length;
  const totalTokens = exec.steps.reduce((acc, s) => acc + (s.tokensIn ?? 0) + (s.tokensOut ?? 0), 0);
  const hasDuration = typeof exec.durationMs === 'number' && exec.durationMs > 0;
  const hasStepStats = exec.steps.length > 0;
  const hasContext = (exec.contextLog ?? []).length > 0;

  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
      {(hasDuration || hasStepStats || totalTokens > 0) && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
          {hasDuration && <KpiBox label="总耗时" value={fmtDuration(exec.durationMs)} color={exec.durationMs > 10000 ? '#dc2626' : '#0f172a'} />}
          {skillSteps > 0 && <KpiBox label="Skill 调用" value={String(skillSteps)} color="#d97706" />}
          {llmSteps > 0 && <KpiBox label="LLM 调用" value={String(llmSteps)} color="#dc2626" />}
          {ragSteps > 0 && <KpiBox label="RAG 检索" value={String(ragSteps)} color="#5b21b6" />}
          {totalTokens > 0 && <KpiBox label="Token 总消耗" value={totalTokens.toLocaleString('zh-CN')} color="#0f172a" />}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 12 }}>
        <Surface padding={0}>
          <SectionHead title="META" />
          <div style={{ padding: '8px 16px 14px' }}>
            <KvRow k="执行 ID" v={<code style={{ fontFamily: MONO, fontSize: 11, color: '#2563eb' }}>{exec.id}</code>} />
            <KvRow k="智能体" v={<span>{exec.agentName} <span style={{ fontFamily: MONO, color: '#94a3b8', fontSize: 11 }}>v{exec.agentVersion}</span></span>} />
            <KvRow k="触发方式" v={<StatusPill tone="neutral">{triggerLabel[exec.trigger]}</StatusPill>} />
            {exec.triggerDetail && <KvRow k="触发详情" v={<code style={{ fontFamily: MONO, fontSize: 11, color: '#475569' }}>{exec.triggerDetail}</code>} />}
            {exec.triggeredBy && <KvRow k="触发人" v={exec.triggeredBy} />}
            <KvRow k="患者" v={exec.patientName
              ? <span><StatusPill tone="info">{exec.patientName}</StatusPill> <code style={{ fontFamily: MONO, fontSize: 11, color: '#a1a1aa', marginLeft: 6 }}>{exec.patientMrn}</code></span>
              : '—'} />
            <KvRow k="开始时间" v={<span style={{ fontFamily: MONO, fontSize: 12 }}>{fmtDateTime(exec.startedAt)}</span>} />
            {exec.finishedAt && <KvRow k="结束时间" v={<span style={{ fontFamily: MONO, fontSize: 12 }}>{fmtDateTime(exec.finishedAt)}</span>} />}
            <KvRow k="状态" v={<StatusPill tone={statusConf[exec.status]?.tone} dot>{statusConf[exec.status]?.label ?? '—'}</StatusPill>}
              last={failedSteps === 0} />
            {failedSteps > 0 && (
              <KvRow k="失败步骤" v={<span style={{ color: '#dc2626', fontWeight: 600 }}>{failedSteps} / {exec.steps.length}</span>} last />
            )}
          </div>
        </Surface>

        <Surface padding={0}>
          <SectionHead title="上下文链路" />
          <div style={{ padding: '8px 0 8px' }}>
            {!hasContext && <EmptyInline text="暂无上下文链路记录" />}
            {(exec.contextLog ?? []).map((c, i) => {
              const isCurrent = c.id === exec.id;
              return (
                <div key={i} style={{
                  padding: '8px 16px',
                  borderTop: i === 0 ? 'none' : '1px solid rgba(15,23,42,0.04)',
                  display: 'flex', alignItems: 'center', gap: 10,
                  background: isCurrent ? '#eff6ff' : 'transparent',
                }}>
                  <code style={{ fontFamily: MONO, fontSize: 10, color: '#71717a', width: 92, flexShrink: 0 }}>
                    {fmtDateTime(c.ts).slice(5, 16)}
                  </code>
                  <code style={{ fontFamily: MONO, fontSize: 11, color: isCurrent ? '#1e40af' : '#475569', width: 92, flexShrink: 0 }}>
                    {c.id}
                  </code>
                  <span style={{ fontSize: 12, color: '#334155', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {c.action}
                  </span>
                  {isCurrent && <StatusPill tone="info">当前</StatusPill>}
                </div>
              );
            })}
          </div>
        </Surface>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// Trace (timeline)
// ────────────────────────────────────────────────────────────

function TraceTab({ steps }: { steps: AgentExecutionStep[] }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set(steps.map((s) => s.id)));
  const totalMs = steps.reduce((acc, s) => acc + s.durationMs, 0);

  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
        color: '#71717a', marginBottom: 10,
      }}>
        <span>执行链路 · {steps.length} 步骤 · {fmtDuration(totalMs)}</span>
        <Space size={6}>
          <Button size="small" type="link" onClick={() => setExpanded(new Set(steps.map((s) => s.id)))}>全部展开</Button>
          <Button size="small" type="link" onClick={() => setExpanded(new Set())}>全部折叠</Button>
        </Space>
      </div>

      <div style={{ position: 'relative', paddingLeft: 24 }}>
        {/* timeline rail */}
        <div style={{
          position: 'absolute', left: 12, top: 4, bottom: 4,
          width: 2, background: 'rgba(15,23,42,0.06)',
        }} />
        {steps.map((s) => {
          const isOpen = expanded.has(s.id);
          const cfg = stepTypeConf[s.type];
          const widthPct = Math.max(2, Math.min(100, (s.durationMs / Math.max(totalMs, 1)) * 100));
          const isFail = s.status !== 'success';
          return (
            <div key={s.id} style={{ position: 'relative', marginBottom: 10 }}>
              {/* dot */}
              <div style={{
                position: 'absolute', left: -19, top: 12,
                width: 12, height: 12, borderRadius: '50%',
                background: isFail ? '#dc2626' : cfg.color,
                border: '2px solid #ffffff',
                boxShadow: '0 0 0 2px rgba(15,23,42,0.06)',
              }} />
              <Surface padding={0} hoverable>
                <div
                  style={{ padding: '10px 14px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}
                  onClick={() => {
                    const next = new Set(expanded);
                    if (next.has(s.id)) next.delete(s.id); else next.add(s.id);
                    setExpanded(next);
                  }}
                >
                  <span style={{
                    fontFamily: MONO, fontSize: 10, fontWeight: 700,
                    background: cfg.bg, color: cfg.color,
                    padding: '2px 6px', borderRadius: 3, letterSpacing: '0.04em',
                  }}>{cfg.label}</span>
                  <span style={{
                    fontFamily: MONO, fontSize: 11, color: '#94a3b8', width: 18,
                  }}>#{s.index}</span>
                  <span style={{ flex: 1, fontSize: 13, fontWeight: 500, color: '#0f172a', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {s.name}
                    {s.model && <code style={{ fontFamily: MONO, fontSize: 10, color: '#a1a1aa', marginLeft: 8 }}>{s.model}</code>}
                  </span>
                  {(s.tokensIn != null || s.tokensOut != null) && (
                    <span style={{ fontFamily: MONO, fontSize: 11, color: '#64748b' }}>
                      <span style={{ color: '#0f172a', fontWeight: 500 }}>{s.tokensIn ?? 0}</span>
                      <span style={{ color: '#cbd5e1', margin: '0 3px' }}>/</span>
                      <span style={{ color: '#0f172a', fontWeight: 500 }}>{s.tokensOut ?? 0}</span>
                      <span style={{ color: '#94a3b8', marginLeft: 2 }}>tok</span>
                    </span>
                  )}
                  <span style={{ fontFamily: MONO, fontSize: 11, fontWeight: 500,
                    color: s.durationMs > 5000 ? '#dc2626' : s.durationMs > 1000 ? '#d97706' : '#0f172a', width: 70, textAlign: 'right' }}>
                    {fmtDuration(s.durationMs)}
                  </span>
                  <StatusPill tone={isFail ? 'danger' : 'success'} dot>{isFail ? s.status : 'OK'}</StatusPill>
                  <span style={{ width: 14, textAlign: 'center', color: '#94a3b8', fontSize: 11 }}>
                    {isOpen ? '▾' : '▸'}
                  </span>
                </div>
                {/* duration bar */}
                <div style={{ height: 3, background: '#f1f5f9' }}>
                  <div style={{ width: `${widthPct}%`, height: '100%', background: isFail ? '#dc2626' : cfg.color, transition: 'width 200ms' }} />
                </div>
                {isOpen && (
                  <div style={{ padding: '10px 14px 14px', borderTop: '1px dashed rgba(15,23,42,0.06)' }}>
                    {s.notes && (
                      <div style={{ fontSize: 12, color: '#475569', marginBottom: 8, lineHeight: 1.6 }}>{s.notes}</div>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginBottom: 4 }}>
                          INPUT
                        </div>
                        <CodeBlock content={s.input ?? '—'} />
                      </div>
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginBottom: 4 }}>
                          OUTPUT
                        </div>
                        <CodeBlock content={s.output ?? '—'} />
                      </div>
                    </div>
                    {s.errorMessage && (
                      <div style={{ marginTop: 10 }}>
                        <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#dc2626', marginBottom: 4 }}>
                          ERROR
                        </div>
                        <pre style={{
                          margin: 0, padding: 10, background: '#0f172a', color: '#fca5a5',
                          fontFamily: MONO, fontSize: 11, lineHeight: 1.6, borderRadius: 4,
                          whiteSpace: 'pre-wrap', wordBreak: 'break-all',
                        }}>{s.errorMessage}</pre>
                      </div>
                    )}
                  </div>
                )}
              </Surface>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// IO
// ────────────────────────────────────────────────────────────

function IoTab({ exec }: { exec: Detail }) {
  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
      <Surface padding={0}>
        <SectionHead title="INPUT JSON" />
        <JsonBlock json={exec.inputJson} />
      </Surface>
      <Surface padding={0}>
        <SectionHead title="OUTPUT JSON" accent={(statusConf[exec.status] ?? statusConf.completed)?.color} />
        <JsonBlock json={exec.outputJson} />
      </Surface>
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// Error
// ────────────────────────────────────────────────────────────

function ErrorTab({ exec }: { exec: Detail }) {
  const failedStep = exec.steps.find((s) => s.status !== 'success');
  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Surface padding={0} style={{ borderColor: 'rgba(220,38,38,0.24)' }}>
        <SectionHead title="错误摘要" accent="#dc2626" />
        <div style={{ padding: '8px 16px 14px' }}>
          <KvRow k="错误代码" v={exec.errorCode
            ? <code style={{ fontFamily: MONO, fontSize: 12, color: '#dc2626', fontWeight: 600 }}>{exec.errorCode}</code>
            : '—'} />
          <KvRow k="错误消息" v={exec.errorMessage ?? failedStep?.errorMessage ?? '—'} />
          <KvRow k="失败步骤" v={failedStep
            ? <span><code style={{ fontFamily: MONO, fontSize: 11, color: '#dc2626' }}>#{failedStep.index}</code> {failedStep.name}</span>
            : '—'} last />
        </div>
      </Surface>

      {exec.errorStack && (
        <Surface padding={0} style={{ borderColor: 'rgba(220,38,38,0.24)' }}>
          <SectionHead title="STACK TRACE" accent="#dc2626" />
          <pre style={{
            margin: 0, padding: 14, background: '#0f172a', color: '#fca5a5',
            fontFamily: MONO, fontSize: 11, lineHeight: 1.7,
            borderRadius: '0 0 4px 4px',
            whiteSpace: 'pre', overflow: 'auto', maxHeight: 480,
          }}>{exec.errorStack}</pre>
        </Surface>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────────────────────

function SectionHead({ title, accent }: { title: string; accent?: string }) {
  return (
    <div style={{
      padding: '10px 16px 6px', display: 'flex', alignItems: 'center', gap: 8,
      fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
      color: accent ?? '#2563eb',
    }}>
      <span style={{ width: 3, height: 11, background: accent ?? '#2563eb', borderRadius: 2 }} />
      {title}
    </div>
  );
}

function KvRow({ k, v, last }: { k: string; v: React.ReactNode; last?: boolean }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'baseline', gap: 12,
      padding: '6px 0',
      borderBottom: last ? 'none' : '1px solid rgba(15,23,42,0.04)',
    }}>
      <span style={{ width: 92, fontSize: 11, color: '#71717a' }}>{k}</span>
      <span style={{ flex: 1, fontSize: 12, color: '#09090b', wordBreak: 'break-all' }}>{v}</span>
    </div>
  );
}

function KpiBox({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <Surface padding={14}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }}>{label}</div>
      <div style={{
        fontFamily: MONO,
        fontSize: 22, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.02em',
        color: color ?? '#0f172a',
        fontVariantNumeric: 'tabular-nums',
      }}>{value}</div>
    </Surface>
  );
}

function CodeBlock({ content }: { content: string }) {
  return (
    <pre style={{
      margin: 0, padding: 10, background: '#0f172a', color: '#e2e8f0',
      fontFamily: MONO, fontSize: 11, lineHeight: 1.6,
      borderRadius: 4, overflow: 'auto', maxHeight: 220,
      whiteSpace: 'pre-wrap', wordBreak: 'break-all',
    }}>{content}</pre>
  );
}

function JsonBlock({ json }: { json: string }) {
  return (
    <pre style={{
      margin: 0, padding: 12, background: '#0f172a', color: '#e2e8f0',
      fontFamily: MONO, fontSize: 11, lineHeight: 1.7,
      borderRadius: '0 0 4px 4px', overflow: 'auto',
      maxHeight: 'calc(100vh - 220px)', whiteSpace: 'pre',
    }}>{json}</pre>
  );
}

function EmptyInline({ text }: { text: string }) {
  return (
    <div style={{ padding: 18, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>
      {text}
    </div>
  );
}

function hasUsefulJson(json?: string) {
  if (!json) return false;
  const trimmed = json.trim();
  return trimmed !== '' && trimmed !== '{}' && trimmed !== '[]' && trimmed !== 'null';
}

// 把基础 steps 按目标 duration 缩放，根据状态调整最后步骤
function scaleStepsForDuration(base: AgentExecutionStep[], targetMs: number, status: AgentExecutionStatus): AgentExecutionStep[] {
  const total = base.reduce((acc, s) => acc + s.durationMs, 0);
  const ratio = total > 0 ? targetMs / total : 1;
  const cloned = base.map((s) => ({ ...s, durationMs: Math.round(s.durationMs * ratio) }));
  if (status === 'failed' || status === 'timeout') {
    const lastIdx = Math.min(cloned.length - 1, 3);
    cloned[lastIdx] = {
      ...cloned[lastIdx],
      status: status === 'timeout' ? 'timeout' : 'failed',
      errorMessage: status === 'timeout'
        ? 'upstream timeout after 30000ms'
        : 'step execution failed: see error tab',
    };
    for (let i = lastIdx + 1; i < cloned.length; i++) {
      cloned[i] = { ...cloned[i], status: 'skipped', durationMs: 0 };
    }
  }
  return cloned;
}

function buildErrorStack(code: string, msg: string): string {
  return `[${code}] ${msg}
  at SkillInvoker.invoke (skill_invoker.py:142)
  at AgentRunner.runStep (agent_runner.py:218)
  at AgentRunner.runWorkflow (agent_runner.py:91)
  at WorkflowExecutor.execute (workflow_executor.java:78)
  at AgentExecutionService.run (AgentExecutionService.java:124)
  at AgentExecutionController.run (AgentExecutionController.java:46)
caused by:
  TimeoutError: Upstream vLLM did not respond within 30000ms
  at httpClient.post (http_client.py:88)
  at vllm.completion (vllm.py:45)
`;
}
