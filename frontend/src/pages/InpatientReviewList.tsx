// 住院诊查 · 报告工作台
// 两条发起渠道：患者页 1 对 1（StartReviewButton）/ 本页多维筛选（StartReviewDrawer）
import { Button, Input, Table, Tag, Tooltip } from 'antd';
import { ExperimentOutlined, SearchOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState, useMemo } from 'react';
import { StatusPill } from '@/components/ui';
import { EmptyState, TableSkeleton } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { inpatientReviewApi, type InpatientReviewListItem } from '@/api/inpatientReview';
import { StartReviewDrawer } from '@/components/inpatient/StartReview';

const STATUS_META: Record<string, { label: string; tone: 'neutral' | 'success' | 'warning' | 'danger' | 'info' }> = {
  running:        { label: '分析中',     tone: 'info' },
  pending_review: { label: '待复核',     tone: 'warning' },
  approved:       { label: '已通过',     tone: 'success' },
  dismissed:      { label: '已驳回',     tone: 'neutral' },
  failed:         { label: '失败',       tone: 'danger' },
};

const FILTERS: Array<{ key: string; label: string }> = [
  { key: 'all',            label: '全部' },
  { key: 'pending_review', label: '待复核' },
  { key: 'approved',       label: '已通过' },
  { key: 'dismissed',      label: '已驳回' },
  { key: 'failed',         label: '失败' },
];

function StepBar({ step }: { step: number }) {
  return (
    <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} style={{ width: 14, height: 4, borderRadius: 2, background: i < (step ?? 0) ? '#2563eb' : '#e4e4e7' }} />
      ))}
      <span style={{ fontSize: 11, color: '#a1a1aa', marginLeft: 4 }}>{step ?? 0}/6</span>
    </div>
  );
}

function FindingChip({ n, label, tone }: { n?: number; label: string; tone: string }) {
  const active = (n ?? 0) > 0;
  return (
    <span style={{
      fontSize: 11, padding: '1px 7px', borderRadius: 5, whiteSpace: 'nowrap',
      background: active ? `${tone}14` : '#f4f4f5',
      color: active ? tone : '#a1a1aa', fontWeight: active ? 600 : 400,
    }}>{label} {n ?? 0}</span>
  );
}

export default function InpatientReviewList() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');
  const [kw, setKw] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data, isLoading, refetch } = useApiQuery(
    ['inpatient-reviews', 'list'],
    () => inpatientReviewApi.list(),
  );
  const all: InpatientReviewListItem[] = data ?? [];

  const counts: Record<string, number> = useMemo(() => {
    const c: Record<string, number> = { all: all.length };
    FILTERS.forEach((f) => { if (f.key !== 'all') c[f.key] = all.filter((r) => r.status === f.key).length; });
    return c;
  }, [all]);

  const filtered = useMemo(() => {
    let rows = filter === 'all' ? all : all.filter((r) => r.status === filter);
    if (kw.trim()) {
      const q = kw.trim();
      rows = rows.filter((r) => (r.patient_name ?? '').includes(q) || (r.bed_no ?? '').includes(q) || (r.dept_name ?? '').includes(q));
    }
    return rows;
  }, [all, filter, kw]);

  const columns = [
    {
      title: '患者', dataIndex: 'patient_name', width: 170,
      render: (_: any, r: InpatientReviewListItem) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 8, flexShrink: 0,
            background: 'linear-gradient(135deg,#2563eb,#1e40af)', color: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 600,
          }}>{(r.patient_name ?? '患')[0]}</div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, color: '#09090b' }}>{r.patient_name || '患者'}</div>
            <div style={{ fontSize: 11, color: '#a1a1aa', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {r.bed_no || '—'} · {r.dept_name || '—'}
            </div>
          </div>
        </div>
      ),
    },
    { title: '主治', dataIndex: 'attending', width: 90, render: (v: string) => <span style={{ fontSize: 12 }}>{v || '—'}</span> },
    {
      title: '关键发现', key: 'findings', width: 240,
      render: (_: any, r: InpatientReviewListItem) => (
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          <FindingChip n={r.finding_count} label="单药" tone="#d97706" />
          <FindingChip n={r.interaction_count} label="相互作用" tone="#dc2626" />
          <FindingChip n={r.adverse_count} label="不良" tone="#db2777" />
          <FindingChip n={r.advice_count} label="建议" tone="#2563eb" />
        </div>
      ),
    },
    { title: '进度', dataIndex: 'current_step', width: 130, render: (v: number) => <StepBar step={v ?? 0} /> },
    {
      title: '状态', dataIndex: 'status', width: 100,
      render: (v: string) => {
        const m = STATUS_META[v] ?? { label: v, tone: 'neutral' as const };
        return <StatusPill tone={m.tone} dot>{m.label}</StatusPill>;
      },
    },
    {
      title: '复核 / 时间', dataIndex: 'created_at', width: 150,
      render: (_: any, r: InpatientReviewListItem) => (
        <div style={{ fontSize: 11, color: '#71717a' }}>
          {r.reviewer_name && <div style={{ color: '#3f3f46' }}>{r.reviewer_name}</div>}
          <Tooltip title={r.created_at ? new Date(r.created_at).toLocaleString('zh-CN') : ''}>
            <span>{r.created_at ? new Date(r.created_at).toLocaleDateString('zh-CN') : '—'}</span>
          </Tooltip>
        </div>
      ),
    },
  ];

  return (
    <div>
      {/* 紧凑工具条（无营销大标题）*/}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
        <Input
          allowClear prefix={<SearchOutlined style={{ color: '#a1a1aa' }} />}
          placeholder="搜索患者 / 床号 / 科室"
          value={kw} onChange={(e) => setKw(e.target.value)}
          style={{ maxWidth: 280 }}
        />
        <Button type="primary" icon={<ExperimentOutlined />} onClick={() => setDrawerOpen(true)}>
          发起诊查
        </Button>
      </div>

      {/* 状态筛选 */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <button key={f.key} onClick={() => setFilter(f.key)} style={{
              padding: '4px 12px', background: active ? '#2563eb' : '#fff',
              color: active ? '#fff' : '#3f3f46',
              border: `1px solid ${active ? '#2563eb' : 'rgba(9,9,11,0.12)'}`,
              borderRadius: 999, fontSize: 12, fontWeight: 500, cursor: 'pointer',
              display: 'inline-flex', alignItems: 'center', gap: 6,
            }}>
              <span>{f.label}</span>
              <span style={{
                padding: '0 6px', minWidth: 18, height: 16, borderRadius: 8, fontSize: 11,
                background: active ? 'rgba(255,255,255,0.25)' : 'rgba(9,9,11,0.06)',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              }}>{counts[f.key] ?? 0}</span>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="暂无住院诊查报告"
          description="点击右上「发起诊查」按科室 / 医生 / 日期 / 疾病 / 药品筛选患者，启动六步整体用药分析"
        />
      ) : (
        <Table
          size="middle"
          rowKey="id"
          dataSource={filtered}
          columns={columns as any}
          onRow={(r) => ({ onClick: () => navigate(`/inpatient-reviews/${r.id}`), style: { cursor: 'pointer' } })}
          pagination={filtered.length > 20 ? { pageSize: 20 } : false}
        />
      )}

      <StartReviewDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} onStarted={() => refetch()} />
    </div>
  );
}
