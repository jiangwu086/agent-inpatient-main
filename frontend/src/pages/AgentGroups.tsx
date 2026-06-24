// 智能体组列表（DAG 编排）
import { useState, useMemo } from 'react';
import { Space, Button, Select, Table, Avatar } from 'antd';
import { PlusOutlined, ApartmentOutlined, EditOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { Surface, StatusPill, ViewToggle } from '@/components/ui';
import { EmptyState, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useViewMode } from '@/hooks/useViewMode';
import { useApiQuery } from '@/hooks/useApi';
import { agentGroupApi } from '@/api/agent';
import type { AgentGroupItem } from '@/types';

const statusConf: Record<AgentGroupItem['status'], { tone: 'success' | 'info' | 'neutral' | 'warning'; label: string }> = {
  active: { tone: 'success', label: '已启用' },
  canary: { tone: 'info',    label: '灰度' },
  draft:  { tone: 'neutral', label: '草稿' },
  paused: { tone: 'warning', label: '已暂停' },
};

const triggerLabel = (t?: AgentGroupItem['triggerType']) =>
  ({ event: '事件', cron: '定时', manual: '人工' } as Record<string, string>)[t ?? 'manual'] ?? '人工';

const fmtDateTime = (s?: string) => s
  ? new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  : '—';

// ─── DAG mini 示意（卡片用）────────────────────────────
function DagMini({ group }: { group: AgentGroupItem }) {
  const nodes = group.nodes ?? [];
  const n = nodes.length;
  if (n === 0) return (
    <div style={{ padding: 14, background: '#fafaf9', borderRadius: 6, border: '1px solid #f1f5f9',
                  color: '#94a3b8', fontSize: 12, textAlign: 'center' }}>
      DAG 未配置
    </div>
  );
  return (
    <div style={{
      padding: 14, background: '#fafaf9', borderRadius: 6, border: '1px solid #f1f5f9',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    }}>
      {nodes.map((node, i) => {
        const isLast = i === n - 1;
        const isFirst = i === 0;
        return (
          <div key={node.id} style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 auto', minWidth: 0 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 0, flex: '0 0 auto' }}>
              <div style={{
                width: 26, height: 26, borderRadius: '50%',
                background: isLast ? '#dcfce7' : isFirst ? '#dbeafe' : '#ffffff',
                border: '1px solid ' + (isLast ? '#86efac' : isFirst ? '#93c5fd' : '#e2e8f0'),
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: "'JetBrains Mono'", fontSize: 11, fontWeight: 600,
                color: isLast ? '#15803d' : isFirst ? '#1e40af' : '#0f172a',
              }}>{i + 1}</div>
              <div style={{
                marginTop: 4, fontSize: 10, color: '#64748b',
                maxWidth: 86, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>{node.agentName}</div>
            </div>
            {!isLast && (
              <div style={{
                flex: 1, height: 1, background: '#cbd5e1', minWidth: 12,
                position: 'relative', alignSelf: 'flex-start', marginTop: 13,
              }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── 卡片 ──────────────────────────────────────────────
function GroupCard({ g }: { g: AgentGroupItem }) {
  const navigate = useNavigate();
  const conf = statusConf[g.status] ?? { tone: 'neutral' as const, label: g.status ?? '—' };
  return (
    <Surface hoverable onClick={() => navigate(`/agent-groups/${g.id}`)} style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12, gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
            <ApartmentOutlined style={{ color: '#2563eb', fontSize: 16 }} />
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.01em' }}>{g.name}</h3>
            <StatusPill tone={conf.tone} dot>{conf.label}</StatusPill>
            {g.category && <StatusPill tone="accent">{g.category}</StatusPill>}
            <StatusPill tone="neutral">{triggerLabel(g.triggerType)}</StatusPill>
          </div>
          {g.description && (
            <p style={{ margin: '0 0 8px', color: '#64748b', fontSize: 13 }}>{g.description}</p>
          )}
        </div>
        <Space size={6} onClick={(e) => e.stopPropagation()}>
          <Button size="small" type="primary" icon={<PlayCircleOutlined />}>立即执行</Button>
          <Button size="small" icon={<EditOutlined />} onClick={() => navigate(`/agent-groups/${g.id}/edit`)}>编辑</Button>
        </Space>
      </div>

      <DagMini group={g} />

      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginTop: 14,
      }}>
        <Stat label="节点数" value={`${(g.nodes ?? []).length}`} mono />
        <Stat label="7d 调用" value={`${g.invocations7d}`} mono />
        <Stat label="采纳率" value={g.acceptanceRate != null ? `${Math.round(g.acceptanceRate * 100)}%` : '—'}
          color={g.acceptanceRate != null && g.acceptanceRate >= 0.85 ? '#16a34a' : '#0f172a'} mono />
        <Stat label="最近执行" value={fmtDateTime(g.lastRunAt)} small />
      </div>

      <div style={{
        marginTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        fontSize: 11, color: '#94a3b8',
      }}>
        <Space size={6}>
          <Avatar size={20} style={{ background: '#2563eb', fontSize: 10 }}>{g.ownerName.charAt(0)}</Avatar>
          <span>{g.ownerName}</span>
          {g.triggerDetail && (
            <>
              <span>·</span>
              <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{g.triggerDetail}</code>
            </>
          )}
        </Space>
        <span>更新 {fmtDateTime(g.lastModifiedAt)}</span>
      </div>
    </Surface>
  );
}

function Stat({ label, value, mono, color, small }: {
  label: string; value: string; mono?: boolean; color?: string; small?: boolean;
}) {
  return (
    <div>
      <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>{label}</div>
      <div style={{
        fontSize: small ? 12 : 16, fontWeight: 600,
        color: color ?? '#0f172a', marginTop: 2, letterSpacing: small ? 0 : '-0.01em',
        ...(mono ? { fontFamily: "'JetBrains Mono', monospace", fontVariantNumeric: 'tabular-nums' } : {}),
      }}>{value}</div>
    </div>
  );
}

// ─── 列表表格 ──────────────────────────────────────────
function GroupTable({ data }: { data: AgentGroupItem[] }) {
  const navigate = useNavigate();
  return (
    <Surface padding={0}>
      <Table loading={false} dataSource={data} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
        scroll={{ x: 'max-content' }}
        onRow={(g) => ({ onClick: () => navigate(`/agent-groups/${g.id}`), style: { cursor: 'pointer' } })}
        columns={[
          { title: '状态', dataIndex: 'status', width: 90,
            render: (s: AgentGroupItem['status']) => <StatusPill tone={statusConf[s]?.tone} dot>{statusConf[s]?.label ?? '—'}</StatusPill> },
          { title: '编排', render: (_, g: AgentGroupItem) => (
            <div>
              <div style={{ fontWeight: 500 }}>{g.name}</div>
              {g.description && <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>{g.description}</div>}
            </div>
          )},
          { title: '类别', dataIndex: 'category', width: 90,
            render: (c) => c ? <StatusPill tone="accent">{c}</StatusPill> : <span style={{ color: '#cbd5e1' }}>—</span> },
          { title: '节点数', dataIndex: 'nodes', width: 80, align: 'right' as const,
            render: (ns: AgentGroupItem['nodes']) => <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 600 }}>{(ns ?? []).length}</span> },
          { title: '触发', dataIndex: 'triggerType', width: 90,
            render: (t) => <StatusPill tone="neutral">{triggerLabel(t)}</StatusPill> },
          { title: '7d 调用', dataIndex: 'invocations7d', width: 100, align: 'right' as const,
            render: (v) => <span style={{ fontFamily: "'JetBrains Mono'" }}>{v}</span> },
          { title: '采纳率', dataIndex: 'acceptanceRate', width: 90, align: 'right' as const,
            render: (v) => v != null
              ? <span style={{ fontFamily: "'JetBrains Mono'", color: v >= 0.85 ? '#16a34a' : v >= 0.7 ? '#d97706' : '#dc2626' }}>{Math.round(v * 100)}%</span>
              : <span style={{ color: '#cbd5e1' }}>—</span> },
          { title: '最近运行', dataIndex: 'lastRunAt', width: 140,
            render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmtDateTime(v)}</span> },
          { title: '操作', width: 100, align: 'right' as const, render: (_, g: AgentGroupItem) => (
            <Space size={6}>
              <a onClick={(e) => { e.stopPropagation(); navigate(`/agent-groups/${g.id}`); }} style={{ color: '#2563eb' }}>查看</a>
              <a onClick={(e) => { e.stopPropagation(); navigate(`/agent-groups/${g.id}/edit`); }} style={{ color: '#64748b' }}>编辑</a>
            </Space>
          )},
        ]}
      />
    </Surface>
  );
}

// ─── 主组件 ────────────────────────────────────────────
export default function AgentGroups() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('agent-groups', 'cards');
  const [status, setStatus] = useState<string[]>([]);
  const [category, setCategory] = useState<string[]>([]);

  const { data, isLoading } = useApiQuery(['agent-group', 'list'], () => agentGroupApi.list());
  const agentGroups: AgentGroupItem[] = data ?? [];

  const stCount = (s: AgentGroupItem['status']) => agentGroups.filter((g) => g.status === s).length;
  const categories = useMemo(
    () => Array.from(new Set(agentGroups.map((g) => g.category).filter(Boolean))) as string[],
    [agentGroups],
  );

  const filtered = agentGroups.filter((g) => {
    if (status.length > 0 && !status.includes(g.status)) return false;
    if (category.length > 0 && (!g.category || !category.includes(g.category))) return false;
    return true;
  });

  return (
    <div>
      {/* Toolbar */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 10, gap: 12, flexWrap: 'wrap',
      }}>
        <Space size={6} wrap>
          <Select
            mode="multiple" allowClear placeholder="状态" value={status} onChange={setStatus}
            style={{ minWidth: 220 }} maxTagCount="responsive"
            options={[
              { value: 'active', label: `已启用 (${stCount('active')})` },
              { value: 'canary', label: `灰度 (${stCount('canary')})` },
              { value: 'paused', label: `已暂停 (${stCount('paused')})` },
              { value: 'draft',  label: `草稿 (${stCount('draft')})` },
            ]}
          />
          <Select
            mode="multiple" allowClear placeholder="类别" value={category} onChange={setCategory}
            style={{ minWidth: 180 }} maxTagCount="responsive"
            options={categories.map((c) => ({ value: c, label: `${c} (${agentGroups.filter((g) => g.category === c).length})` }))}
          />
        </Space>
        <Space size={8}>
          <ViewToggle value={view} onChange={setView} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/agent-groups/new')}>新建编排</Button>
        </Space>
      </div>

      {/* 统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        共 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{agentGroups.length}</strong> 组
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#16a34a' }}>{stCount('active')} 已启用</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#2563eb' }}>{stCount('canary')} 灰度</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#64748b' }}>{stCount('draft')} 草稿</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 组
      </div>

      {view === 'cards' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 12 }}>
          {filtered.map((g) => <GroupCard key={g.id} g={g} />)}
        </div>
      )}
      {view === 'list' && <GroupTable data={filtered} />}
    </div>
  );
}
