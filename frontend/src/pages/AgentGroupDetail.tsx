// 智能体组详情 (/agent-groups/:id)
import { useMemo, useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space, Tabs, Table, message } from 'antd';
import {
  ArrowLeftOutlined, ApartmentOutlined, EditOutlined, PlayCircleOutlined, PoweroffOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { EmptyState } from '@/components/EmptyState';
import { Surface, StatusPill } from '@/components/ui';
import { useApiQuery } from '@/hooks/useApi';
import { agentGroupApi, agentApi } from '@/api/agent';
import type { AgentGroupItem, AgentItem } from '@/types';

const fmtDate = (s?: string) => s ? new Date(s).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) : '—';
const fmtDateTime = (s?: string) => s
  ? new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  : '—';

const statusTone = (s: AgentGroupItem['status']): 'success' | 'info' | 'neutral' | 'warning' =>
  ({ active: 'success', canary: 'info', paused: 'warning', draft: 'neutral' } as const)[s] ?? 'neutral';
const statusLabel = (s: AgentGroupItem['status']) =>
  ({ active: '已启用', canary: '灰度', paused: '已暂停', draft: '草稿' }[s] ?? s);
const triggerLabel = (t?: AgentGroupItem['triggerType']) =>
  ({ event: '事件', cron: '定时', manual: '人工' } as Record<string, string>)[t ?? 'manual'] ?? '人工';

export default function AgentGroupDetail() {
  useHideChromeOnMount();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  // snowflake id 超过 JS 安全整数，禁 Number()，保留 string（见 memory: snowflake_id_precision）
  const numericId = id;
  const { data: groupData } = useApiQuery(
    ['agent-group', numericId],
    () => agentGroupApi.get(numericId!),
    { enabled: !!numericId },
  );
  const group = groupData;
  const { data: runsData } = useApiQuery(
    ['agent-group', numericId, 'runs'],
    () => agentGroupApi.runs(numericId!),
    { enabled: !!numericId && !!group },
  );
  const { data: agentsData } = useApiQuery(['agent', 'list'], () => agentApi.list());
  const agents: AgentItem[] = agentsData ?? [];
  const [paused, setPaused] = useState(false);
  useEffect(() => { if (group) setPaused(group.status === 'paused'); }, [group]);
  type RunRow = {
    id: number; date: string; patientName: string;
    status: 'success' | 'partial' | 'failed';
    durationMs: number; nodesTotal: number; nodesSuccess: number;
  };
  const runs: RunRow[] = (runsData as RunRow[] | undefined) ?? [];

  if (!group) {
    return (
      <div style={{ margin: -24, height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#ffffff' }}>
        <EmptyState
          icon="agent"
          title="智能体组不存在"
          action={{ label: '返回列表', onClick: () => navigate('/agent-groups'), type: 'default' }}
        />
      </div>
    );
  }

  const togglePause = () => {
    setPaused((p) => {
      message.success(p ? '智能体组已启用' : '智能体组已暂停');
      return !p;
    });
  };

  const effectiveStatus: AgentGroupItem['status'] = paused ? 'paused' : group.status;

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* ─── Banner ─── */}
      <div style={{
        flexShrink: 0, height: 52, padding: '0 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={12} style={{ minWidth: 0 }}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/agent-groups')} />
          <div style={{
            width: 32, height: 32, borderRadius: 8, flexShrink: 0,
            background: '#eff6ff', color: '#2563eb',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16,
          }}>
            <ApartmentOutlined />
          </div>
          <div style={{ lineHeight: 1.3, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                {group.name}
              </h2>
              {group.category && <StatusPill tone="accent">{group.category}</StatusPill>}
              <StatusPill tone={statusTone(effectiveStatus)} dot>{statusLabel(effectiveStatus)}</StatusPill>
              <StatusPill tone="neutral">{triggerLabel(group.triggerType)}</StatusPill>
            </div>
            <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
              <span>{group.ownerName} 负责</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>创建 {fmtDate(group.createdAt)}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>更新 {fmtDate(group.lastModifiedAt)}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span style={{ fontFamily: "'JetBrains Mono'" }}>{group.nodes.length} 节点</span>
            </div>
          </div>
        </Space>
        <Space size={6}>
          <Button size="small" icon={<PoweroffOutlined />} onClick={togglePause}>{paused ? '启用' : '暂停'}</Button>
          <Button size="small" icon={<EditOutlined />} onClick={() => navigate(`/agent-groups/${group.id}/edit`)}>编辑</Button>
          <Button size="small" type="primary" icon={<PlayCircleOutlined />}
            onClick={() => message.warning('真实智能体组立即执行接口尚未接入，当前不能执行')}>立即执行</Button>
        </Space>
      </div>

      {/* ─── Tabs ─── */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
        <Tabs
          defaultActiveKey="dag"
          className="scrollable-tabs"
          tabBarStyle={{ margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }}
          items={[
            { key: 'dag',     label: 'DAG 可视化', children: <DagTab group={group} agents={agents} /> },
            { key: 'history', label: '执行历史',   children: <HistoryTab runs={runs} /> },
            { key: 'nodes',   label: '节点配置',   children: <NodesTab group={group} agents={agents} /> },
            { key: 'trigger', label: '触发规则 / 设置', children: <TriggerTab group={group} /> },
          ]}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        />
      </div>
    </div>
  );
}

// ─── DAG 可视化 ────────────────────────────────────────
function DagTab({ group, agents }: { group: AgentGroupItem; agents: AgentItem[] }) {
  // 自动布局：根据节点的 position.x 把 x 归一化到画布
  const NODE_W = 180, NODE_H = 80;
  const COL_W = 240, ROW_H = 130;
  const PADDING = 60;

  // 列分组：按 position.x 排序，分配 column
  const sorted = [...group.nodes].sort((a, b) => a.position.x - b.position.x);
  const xToCol = new Map<number, number>();
  sorted.forEach((n, i) => { if (!xToCol.has(n.position.x)) xToCol.set(n.position.x, i); });

  const layout = group.nodes.map((n, i) => {
    const col = xToCol.get(n.position.x) ?? i;
    return {
      ...n,
      x: PADDING + col * COL_W,
      y: PADDING + (n.position.y / 80 - 1) * ROW_H,
    };
  });
  const layoutById = new Map(layout.map((n) => [n.id, n]));

  // 空 nodes 时 Math.max(...[]) = -Infinity → SVG 报错。空时给最小尺寸 + 提示
  const width = layout.length > 0
    ? Math.max(...layout.map((n) => n.x + NODE_W)) + PADDING
    : 320;
  const height = layout.length > 0
    ? Math.max(...layout.map((n) => n.y + NODE_H)) + PADDING + 20
    : 120;

  const agentMap = new Map(agents.map((a) => [a.id, a]));

  return (
    <div style={{ padding: 16, overflow: 'auto', flex: 1, background: '#f8fafc' }}>
      <Surface padding={0} style={{ overflow: 'auto' }}>
        <svg width={width} height={height} style={{ display: 'block', background: '#f8fafc' }}>
          {/* 箭头定义 */}
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" />
            </marker>
            <marker id="arrow-green" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#16a34a" />
            </marker>
            <marker id="arrow-red" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#dc2626" />
            </marker>
          </defs>

          {/* 边 */}
          {group.edges.map((e, i) => {
            const from = layoutById.get(e.from);
            const to = layoutById.get(e.to);
            if (!from || !to) return null;
            const x1 = from.x + NODE_W;
            const y1 = from.y + NODE_H / 2;
            const x2 = to.x;
            const y2 = to.y + NODE_H / 2;
            const cx1 = x1 + 40;
            const cx2 = x2 - 40;
            const d = `M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`;
            const cond = e.condition;
            const stroke = cond === 'success' || cond === '稳定' ? '#16a34a'
              : cond === 'fail' || cond === '失败' ? '#dc2626'
              : cond ? '#2563eb' : '#94a3b8';
            const markerId = cond === 'success' || cond === '稳定' ? 'arrow-green'
              : cond === 'fail' || cond === '失败' ? 'arrow-red'
              : 'arrow';
            const labelX = (x1 + x2) / 2;
            const labelY = (y1 + y2) / 2 - 6;
            return (
              <g key={i}>
                <path d={d} stroke={stroke} strokeWidth={1.6} fill="none" markerEnd={`url(#${markerId})`} />
                {cond && (
                  <g>
                    <rect x={labelX - 22} y={labelY - 10} width={44} height={16}
                      rx={3} fill="#ffffff" stroke={stroke} strokeWidth={0.8} />
                    <text x={labelX} y={labelY + 2} fontSize={10} textAnchor="middle"
                      fill={stroke} fontFamily="'PingFang SC', sans-serif">
                      {cond}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* 节点 */}
          {layout.map((n, i) => {
            const a = agentMap.get(n.agentId);
            return (
              <g key={n.id} transform={`translate(${n.x},${n.y})`}>
                <rect width={NODE_W} height={NODE_H} rx={8}
                  fill="#ffffff" stroke="#e2e8f0" strokeWidth={1} />
                <rect x={0} y={0} width={4} height={NODE_H}
                  rx={2} fill={i === 0 ? '#2563eb' : i === layout.length - 1 ? '#16a34a' : '#94a3b8'} />
                <circle cx={22} cy={20} r={9} fill={i === 0 ? '#dbeafe' : i === layout.length - 1 ? '#dcfce7' : '#f1f5f9'} />
                <text x={22} y={24} fontSize={11} fontWeight={600} textAnchor="middle"
                  fill={i === 0 ? '#1e40af' : i === layout.length - 1 ? '#15803d' : '#475569'}
                  fontFamily="'JetBrains Mono', monospace">
                  {i + 1}
                </text>
                <text x={38} y={24} fontSize={12} fontWeight={600} fill="#0f172a"
                  fontFamily="'PingFang SC', sans-serif">
                  {truncate(n.agentName, 12)}
                </text>
                <text x={14} y={48} fontSize={10} fill="#64748b" fontFamily="'PingFang SC', sans-serif">
                  {a?.category ?? '—'}
                </text>
                <text x={14} y={66} fontSize={10} fill="#94a3b8" fontFamily="'JetBrains Mono', monospace">
                  ~{a?.avgDurationMs ? (a.avgDurationMs / 1000).toFixed(1) : '—'}s · 采纳 {a?.acceptanceRate ? Math.round(a.acceptanceRate * 100) : '—'}%
                </text>
              </g>
            );
          })}
        </svg>
      </Surface>

      <div style={{ marginTop: 12, fontSize: 11, color: '#94a3b8', display: 'flex', gap: 16 }}>
        <span><span style={{ display: 'inline-block', width: 10, height: 2, background: '#94a3b8', verticalAlign: 'middle' }} /> 默认</span>
        <span><span style={{ display: 'inline-block', width: 10, height: 2, background: '#16a34a', verticalAlign: 'middle' }} /> success / 稳定</span>
        <span><span style={{ display: 'inline-block', width: 10, height: 2, background: '#dc2626', verticalAlign: 'middle' }} /> fail / 失败</span>
        <span><span style={{ display: 'inline-block', width: 10, height: 2, background: '#2563eb', verticalAlign: 'middle' }} /> 条件分支</span>
      </div>
    </div>
  );
}

function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n) + '…' : s;
}

// ─── 执行历史 ──────────────────────────────────────────
function HistoryTab({ runs }: { runs: Array<{
  id: number; date: string; patientName: string;
  status: 'success' | 'partial' | 'failed';
  durationMs: number; nodesTotal: number; nodesSuccess: number;
}> }) {
  const total = runs.length;
  const success = runs.filter((r) => r.status === 'success').length;
  const partial = runs.filter((r) => r.status === 'partial').length;
  const failed = runs.filter((r) => r.status === 'failed').length;

  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <Kpi label="累计执行" value={String(total)} color="#0f172a" />
        <Kpi label="成功" value={String(success)} color="#16a34a" />
        <Kpi label="部分成功" value={String(partial)} color="#d97706" />
        <Kpi label="失败" value={String(failed)} color="#dc2626" />
      </div>
      <Surface padding={0}>
        <Table
          dataSource={runs}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: '暂无执行记录' }}
          columns={[
            { title: '时间', dataIndex: 'date', width: 150,
              render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#475569' }}>{fmtDateTime(v)}</span> },
            { title: '患者', dataIndex: 'patientName', width: 120 },
            { title: '状态', dataIndex: 'status', width: 100,
              render: (s: 'success' | 'partial' | 'failed') => (
                <StatusPill tone={s === 'success' ? 'success' : s === 'partial' ? 'warning' : 'danger'} dot>
                  {s === 'success' ? '成功' : s === 'partial' ? '部分成功' : '失败'}
                </StatusPill>
              ) },
            { title: '耗时', dataIndex: 'durationMs', width: 100, align: 'right' as const,
              render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{(v / 1000).toFixed(1)}s</span> },
            { title: '节点', width: 120, align: 'right' as const,
              render: (_, r) => {
                const pct = r.nodesTotal > 0 ? r.nodesSuccess / r.nodesTotal : 0;
                const color = pct === 1 ? '#16a34a' : pct >= 0.5 ? '#d97706' : '#dc2626';
                return <span style={{ fontFamily: "'JetBrains Mono'", color }}>{r.nodesSuccess}/{r.nodesTotal}</span>;
              } },
            { title: '操作', width: 80, align: 'right' as const,
              render: () => <a style={{ color: '#2563eb' }} onClick={() => message.warning('真实执行详情接口尚未接入，当前不能执行')}>查看</a> },
          ]}
        />
      </Surface>
    </div>
  );
}

function Kpi({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <Surface padding={14}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 8 }}>{label}</div>
      <div style={{
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 24, fontWeight: 600, color,
        lineHeight: 1, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums',
      }}>{value}</div>
    </Surface>
  );
}

// ─── 节点配置 ──────────────────────────────────────────
function NodesTab({ group, agents }: { group: AgentGroupItem; agents: AgentItem[] }) {
  const agentMap = new Map(agents.map((a) => [a.id, a]));
  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 4 }}>
        节点列表 · 共 {group.nodes.length} 个
      </div>
      {group.nodes.map((n, i) => {
        const a = agentMap.get(n.agentId);
        return (
          <Surface key={n.id} padding={14}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%',
                background: i === 0 ? '#dbeafe' : i === group.nodes.length - 1 ? '#dcfce7' : '#f1f5f9',
                color: i === 0 ? '#1e40af' : i === group.nodes.length - 1 ? '#15803d' : '#475569',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: "'JetBrains Mono'", fontSize: 14, fontWeight: 600,
                flexShrink: 0,
              }}>{i + 1}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: '#0f172a' }}>{n.agentName}</span>
                  {a?.category && <StatusPill tone="accent">{a.category}</StatusPill>}
                  {a?.status && <StatusPill tone={a.status === 'active' ? 'success' : a.status === 'paused' ? 'warning' : 'neutral'} dot>
                    {({ active: '已启用', canary: '灰度', testing: '测试中', draft: '草稿', paused: '已暂停', archived: '归档' } as Record<string, string>)[a.status] ?? a.status}
                  </StatusPill>}
                </div>
                <div style={{ fontSize: 11, color: '#71717a' }}>
                  {a?.description ?? '—'}
                </div>
                <div style={{ marginTop: 6, display: 'flex', gap: 14, fontSize: 11, color: '#94a3b8', fontFamily: "'JetBrains Mono'" }}>
                  <span>模型 {a?.model ?? '—'}</span>
                  <span>·</span>
                  <span>耗时 ~{a?.avgDurationMs ? (a.avgDurationMs / 1000).toFixed(1) : '—'}s</span>
                  <span>·</span>
                  <span>采纳 {a?.acceptanceRate ? Math.round(a.acceptanceRate * 100) : '—'}%</span>
                  <span>·</span>
                  <span>7d {a?.invocations7d ?? '—'}</span>
                </div>
              </div>
              <Space>
                <Button size="small" type="link" onClick={() => message.warning('真实节点参数编辑接口尚未接入，当前不能执行')}>编辑参数</Button>
                {a && <Button size="small" type="link" href={`/agents/${a.id}`}>查看智能体 →</Button>}
              </Space>
            </div>
          </Surface>
        );
      })}
    </div>
  );
}

// ─── 触发规则 / 设置 ───────────────────────────────────
function TriggerTab({ group }: { group: AgentGroupItem }) {
  const [enabled, setEnabled] = useState(group.status === 'active' || group.status === 'canary');
  return (
    <div style={{ padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
        触发规则
      </div>
      <Surface padding={16}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <StatusPill tone={
            group.triggerType === 'event' ? 'warning' :
            group.triggerType === 'cron' ? 'info' : 'neutral'
          }>{triggerLabel(group.triggerType)}</StatusPill>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, color: '#0f172a' }}>
              {group.triggerType === 'event' ? '事件驱动触发'
                : group.triggerType === 'cron' ? '定时触发'
                : '人工触发'}
            </div>
            {group.triggerDetail && (
              <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{group.triggerDetail}</code>
            )}
          </div>
          <Button
            type={enabled ? 'primary' : 'default'} ghost={enabled}
            onClick={async () => {
              const next: AgentGroupItem['status'] = enabled ? 'paused' : 'active';
              try {
                await agentGroupApi.setStatus(group.id, next);
                setEnabled((v) => !v);
                message.success(enabled ? '已停用触发' : '已启用触发');
              } catch (e: any) {
                message.error(e?.message || '操作失败');
              }
            }}
          >
            {enabled ? '已启用' : '已停用'}
          </Button>
        </div>
      </Surface>

      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
        累计统计
      </div>
      <Surface padding={16}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 }}>
          <KV k="7 天调用" v={String(group.invocations7d)} mono />
          <KV k="采纳率" v={group.acceptanceRate != null ? `${Math.round(group.acceptanceRate * 100)}%` : '—'} mono />
          <KV k="平均耗时" v={group.avgDurationMs != null ? `${(group.avgDurationMs / 1000).toFixed(1)}s` : '—'} mono />
          <KV k="最近运行" v={fmtDateTime(group.lastRunAt)} />
        </div>
      </Surface>

      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
        元数据
      </div>
      <Surface padding={16}>
        <KV k="负责人" v={group.ownerName} />
        <KV k="类别" v={group.category ?? '—'} />
        <KV k="状态" v={statusLabel(group.status)} />
        <KV k="创建时间" v={fmtDateTime(group.createdAt)} />
        <KV k="最后修改" v={fmtDateTime(group.lastModifiedAt)} />
      </Surface>
    </div>
  );
}

function KV({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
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
