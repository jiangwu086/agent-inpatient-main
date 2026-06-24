import { Space, Button, Table, Select } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { stageInfo } from '@/mock/agents'; // 静态枚举 metadata
import { StatusPill, Surface, ViewToggle } from '@/components/ui';
import { EmptyState, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useViewMode } from '@/hooks/useViewMode';
import { useApiQuery } from '@/hooks/useApi';
import { agentApi } from '@/api/agent';
import type { AgentItem, AgentStage } from '@/types';

const statusTone = (s: AgentItem['status']) => {
  if (s === 'active') return 'success' as const;
  if (s === 'canary') return 'info' as const;
  if (s === 'testing') return 'warning' as const;
  return 'neutral' as const;
};

const statusLabel = (s: AgentItem['status'], canaryPct?: number) => {
  if (s === 'canary') return `灰度 ${canaryPct}%`;
  return { active: '已启用', testing: '测试中', draft: '草稿', paused: '暂停', archived: '归档' }[s] ?? s;
};

function AgentCard({ a }: { a: AgentItem }) {
  const navigate = useNavigate();
  return (
    <Surface
      hoverable
      onClick={() => navigate(`/agents/${a.id}`)}
      style={{ marginBottom: 0 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a' }}>{a.name}</h3>
            <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }}>v{a.currentVersion}</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            <StatusPill tone={statusTone(a.status)} dot>{statusLabel(a.status, a.canaryPct)}</StatusPill>
            {(a.stages ?? []).map((s) => (
              <StatusPill key={s} tone="accent">{stageInfo[s]?.label ?? s}</StatusPill>
            ))}
          </div>
          {a.description && (
            <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.55, marginBottom: 12, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
              {a.description}
            </div>
          )}
        </div>
      </div>

      <div style={{
        display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12,
        padding: 12, background: '#fafaf9', borderRadius: 6, border: '1px solid #f1f5f9',
        fontFamily: "'JetBrains Mono'",
      }}>
        <div>
          <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>7d 调用</div>
          <div style={{ fontSize: 17, fontWeight: 600, color: '#0f172a', marginTop: 2 }}>{(a.invocations7d ?? 0).toLocaleString()}</div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>采纳率</div>
          <div style={{ fontSize: 17, fontWeight: 600, color: a.acceptanceRate ? '#15803d' : '#94a3b8', marginTop: 2 }}>
            {a.acceptanceRate != null ? `${Math.round((a.acceptanceRate || 0) * 100)}%` : '—'}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>平均耗时</div>
          <div style={{ fontSize: 17, fontWeight: 600, color: '#0f172a', marginTop: 2 }}>
            {a.avgDurationMs != null ? `${((a.avgDurationMs || 0) / 1000).toFixed(1)}s` : '—'}
          </div>
        </div>
      </div>

      {a.status === 'canary' && a.canaryPct && (
        <div style={{ marginTop: 10, padding: '6px 10px', background: '#dbeafe', borderRadius: 4 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
            <span style={{ color: '#1e40af', fontWeight: 500 }}>灰度发布中</span>
            <span style={{ fontFamily: "'JetBrains Mono'", color: '#1e40af' }}>{a.canaryPct}%</span>
          </div>
          <div style={{ height: 4, background: '#bfdbfe', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{ width: `${a.canaryPct}%`, height: '100%', background: '#3b82f6', transition: 'width 400ms' }} />
          </div>
        </div>
      )}
    </Surface>
  );
}

export default function AgentList() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('agents', 'cards');
  const [stages, setStages] = useState<AgentStage[]>([]);
  const [statuses, setStatuses] = useState<string[]>([]);

  const { data, isLoading } = useApiQuery(['agent', 'list'], () => agentApi.list());
  const agents: AgentItem[] = data ?? [];

  const filtered = agents.filter((a) => {
    if (stages.length > 0 && !stages.some((s) => a.stages.includes(s))) return false;
    if (statuses.length > 0 && !statuses.includes(a.status)) return false;
    return true;
  });

  const stageCount = (s: AgentStage) => agents.filter((a) => a.stages.includes(s)).length;
  const statCount  = (s: string) => agents.filter((a) => a.status === s).length;

  return (
    <div>
      {/* Toolbar - 一行：筛选 + 视图 + 操作按钮 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }}>
        <Space wrap size={6}>
          <Select
            mode="multiple" allowClear placeholder="阶段" value={stages} onChange={setStages}
            style={{ minWidth: 200 }} maxTagCount="responsive"
            options={(['admission', 'inpatient', 'discharge', 'post_discharge', 'cross_stage'] as AgentStage[]).map((s) => ({
              value: s, label: `${stageInfo[s]?.label ?? s} (${stageCount(s)})`,
            }))}
          />
          <Select
            mode="multiple" allowClear placeholder="状态" value={statuses} onChange={setStatuses}
            style={{ minWidth: 180 }} maxTagCount="responsive"
            options={[
              { value: 'active',  label: `已启用 (${statCount('active')})` },
              { value: 'canary',  label: `灰度 (${statCount('canary')})` },
              { value: 'testing', label: `测试中 (${statCount('testing')})` },
              { value: 'draft',   label: `草稿 (${statCount('draft')})` },
              { value: 'paused',  label: `暂停 (${statCount('paused')})` },
            ]}
          />
        </Space>
        <Space size={8}>
          <ViewToggle value={view} onChange={setView} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/agents/new')}>新建智能体</Button>
        </Space>
      </div>

      {/* 表格左上角统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        共 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{agents.length}</strong> 个
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#16a34a' }}>{statCount('active')} 已启用</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#2563eb' }}>{statCount('canary')} 灰度</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#d97706' }}>{statCount('testing')} 测试</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#71717a' }}>{statCount('draft')} 草稿</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 个
      </div>

      {view === 'cards' && (
        isLoading && agents.length === 0 ? <CardListSkeleton count={9} />
        : filtered.length === 0 ? (
          <Surface padding={0}>
            <EmptyState
              icon={(stages.length > 0 || statuses.length > 0) ? 'filter' : 'agent'}
              title={(stages.length > 0 || statuses.length > 0) ? '没有匹配的智能体' : '智能体管理就绪'}
              action={(stages.length > 0 || statuses.length > 0) ? { label: '清空筛选', onClick: () => { setStages([]); setStatuses([]); }, type: 'default' } : { label: '新建智能体', onClick: () => navigate('/agents/new'), type: 'primary' }}
            />
          </Surface>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 12 }}>
            {filtered.map((a) => <AgentCard key={a.id} a={a} />)}
          </div>
        )
      )}

      {view === 'list' && (
        isLoading && agents.length === 0 ? <TableSkeleton rows={10} cols={8} /> :
        <Surface padding={0}>
          <Table dataSource={filtered} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
            scroll={{ x: 'max-content' }}
            onRow={(a) => ({ onClick: () => navigate(`/agents/${a.id}`), style: { cursor: 'pointer' } })}
            columns={[
              { title: '智能体', render: (_, a: AgentItem) => (
                <div><div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><strong>{a.name}</strong><span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#a1a1aa' }}>v{a.currentVersion}</span></div>{a.description && <div style={{ fontSize: 11, color: '#71717a', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 400 }}>{a.description}</div>}</div>
              )},
              { title: '分类', dataIndex: 'category', width: 120, render: (v) => <StatusPill tone="accent">{v}</StatusPill> },
              { title: '阶段', dataIndex: 'stages', width: 200, render: (s: AgentStage[]) => <Space size={4}>{(s ?? []).map((x) => <StatusPill key={x} tone="neutral">{stageInfo[x]?.label ?? x}</StatusPill>)}</Space> },
              { title: '状态', dataIndex: 'status', width: 100, render: (s, a: AgentItem) => <StatusPill tone={statusTone(s)} dot>{statusLabel(s, a.canaryPct)}</StatusPill> },
              { title: '7d 调用', dataIndex: 'invocations7d', width: 90, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{(v ?? 0).toLocaleString()}</span> },
              { title: '采纳率', dataIndex: 'acceptanceRate', width: 90, render: (v) => v ? <span style={{ fontFamily: "'JetBrains Mono'", color: '#16a34a' }}>{Math.round(v * 100)}%</span> : <span style={{ color: '#cbd5e1' }}>—</span> },
              { title: '耗时', dataIndex: 'avgDurationMs', width: 80, render: (v) => v ? <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{(v / 1000).toFixed(1)}s</span> : <span style={{ color: '#cbd5e1' }}>—</span> },
              { title: '操作', width: 60, align: 'right' as const, render: (_, a: AgentItem) => (
                <a onClick={(e) => { e.stopPropagation(); navigate(`/agents/${a.id}`); }} style={{ color: '#2563eb' }}>查看</a>
              )},
            ]}
          />
        </Surface>
      )}
    </div>
  );
}
