// 住院诊查 · 报告工作台
// 两条发起渠道：患者页 1 对 1（StartReviewButton）/ 本页多维筛选（StartReviewDrawer）
// 异步发起：发起后列表立即出现「分析中」记录，运行中自动轮询刷新。
import { Button, Input, Table, Tooltip, Dropdown, message } from 'antd';
import { ExperimentOutlined, SearchOutlined, SyncOutlined, PrinterOutlined, FileWordOutlined, DownOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState, useMemo } from 'react';
import { StatusPill } from '@/components/ui';
import { EmptyState, TableSkeleton } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { inpatientReviewApi, type InpatientReviewListItem } from '@/api/inpatientReview';
import { StartReviewDrawer } from '@/components/inpatient/StartReview';
import { printReviewReport, downloadReviewReportWord } from '@/components/inpatient/reportExport';

const STATUS_META: Record<string, { label: string; tone: 'neutral' | 'success' | 'warning' | 'danger' | 'info' }> = {
  running:        { label: '分析中',     tone: 'info' },
  pending_review: { label: '待复核',     tone: 'warning' },
  approved:       { label: '已通过',     tone: 'success' },
  dismissed:      { label: '已驳回',     tone: 'neutral' },
  failed:         { label: '失败',       tone: 'danger' },
};

const TILES: Array<{ key: string; label: string; color: string }> = [
  { key: 'all',            label: '全部',   color: '#2563eb' },
  { key: 'running',        label: '分析中', color: '#0891b2' },
  { key: 'pending_review', label: '待复核', color: '#d97706' },
  { key: 'approved',       label: '已通过', color: '#16a34a' },
  { key: 'dismissed',      label: '已驳回', color: '#71717a' },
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

  const { data, isLoading, refetch, isFetching } = useApiQuery(
    ['inpatient-reviews', 'list'],
    () => inpatientReviewApi.list(),
    // 有「分析中」记录时每 4s 轮询，后台跑完自动转「待复核」
    { refetchInterval: (q: any) => ((q.state.data ?? []).some((r: InpatientReviewListItem) => r.status === 'running') ? 4000 : false) },
  );
  const all: InpatientReviewListItem[] = data ?? [];

  const counts: Record<string, number> = useMemo(() => {
    const c: Record<string, number> = { all: all.length };
    TILES.forEach((t) => { if (t.key !== 'all') c[t.key] = all.filter((r) => r.status === t.key).length; });
    return c;
  }, [all]);
  const running = counts.running ?? 0;

  const filtered = useMemo(() => {
    let rows = filter === 'all' ? all : all.filter((r) => r.status === filter);
    if (kw.trim()) {
      const q = kw.trim();
      rows = rows.filter((r) => (r.patient_name ?? '').includes(q) || (r.bed_no ?? '').includes(q) || (r.dept_name ?? '').includes(q));
    }
    return rows;
  }, [all, filter, kw]);

  // 列表行直接导出：按需拉详情再生成报告
  const exportRow = async (id: string, mode: 'print' | 'word') => {
    const hide = message.loading('生成报告…', 0);
    try {
      const d = await inpatientReviewApi.detail(id);
      if (mode === 'word') { downloadReviewReportWord(d); message.success('已导出 Word 报告'); }
      else if (!printReviewReport(d)) message.warning('浏览器拦截了弹窗，请允许后重试');
    } catch (e: any) {
      message.error(e?.message ?? '导出失败');
    } finally { hide(); }
  };

  const columns = [
    {
      title: '患者', dataIndex: 'patient_name', width: 180,
      render: (_: any, r: InpatientReviewListItem) => (
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600, color: '#09090b' }}>{r.patient_name || '患者'}</div>
          <div style={{ fontSize: 11, color: '#a1a1aa', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {r.bed_no || '—'} · {r.dept_name || '—'}
          </div>
        </div>
      ),
    },
    { title: '主治', dataIndex: 'attending', width: 90, render: (v: string) => <span style={{ fontSize: 12 }}>{v || '—'}</span> },
    {
      title: '关键发现', key: 'findings', width: 250,
      render: (_: any, r: InpatientReviewListItem) => (
        r.status === 'running'
          ? <span style={{ fontSize: 12, color: '#0891b2' }}><SyncOutlined spin /> 分析中…</span>
          : (
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              <FindingChip n={r.finding_count} label="单药" tone="#d97706" />
              <FindingChip n={r.interaction_count} label="相互作用" tone="#dc2626" />
              <FindingChip n={r.adverse_count} label="不良" tone="#db2777" />
              <FindingChip n={r.advice_count} label="建议" tone="#2563eb" />
            </div>
          )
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
      title: '复核 / 时间', dataIndex: 'created_at', width: 140,
      render: (_: any, r: InpatientReviewListItem) => (
        <div style={{ fontSize: 11, color: '#71717a' }}>
          {r.reviewer_name && <div style={{ color: '#3f3f46' }}>{r.reviewer_name}</div>}
          <Tooltip title={r.created_at ? new Date(r.created_at).toLocaleString('zh-CN') : ''}>
            <span>{r.created_at ? new Date(r.created_at).toLocaleDateString('zh-CN') : '—'}</span>
          </Tooltip>
        </div>
      ),
    },
    {
      title: '导出', key: 'op', width: 84,
      render: (_: any, r: InpatientReviewListItem) => (
        r.status === 'running'
          ? <span style={{ color: '#cbd5e1' }}>—</span>
          : (
            <Dropdown trigger={['click']} menu={{ items: [
              { key: 'print', icon: <PrinterOutlined />, label: '打印 / PDF', onClick: ({ domEvent }) => { domEvent.stopPropagation(); exportRow(r.id, 'print'); } },
              { key: 'word', icon: <FileWordOutlined />, label: '导出 Word', onClick: ({ domEvent }) => { domEvent.stopPropagation(); exportRow(r.id, 'word'); } },
            ] }}>
              <a onClick={(e) => e.stopPropagation()} style={{ color: '#2563eb' }}>导出 <DownOutlined style={{ fontSize: 9 }} /></a>
            </Dropdown>
          )
      ),
    },
  ];

  return (
    <div>
      {/* 顶部统计 + 操作 */}
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 10, marginBottom: 14 }}>
        {TILES.map((t) => {
          const active = filter === t.key;
          const n = counts[t.key] ?? 0;
          return (
            <button key={t.key} onClick={() => setFilter(t.key)} style={{
              flex: 1, textAlign: 'left', cursor: 'pointer',
              padding: '10px 14px', borderRadius: 10,
              background: active ? '#fff' : '#fafafa',
              border: `1px solid ${active ? t.color : 'rgba(9,9,11,0.07)'}`,
              boxShadow: active ? `0 0 0 1px ${t.color}` : 'none',
              transition: 'all 120ms',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 7, height: 7, borderRadius: 99, background: t.color }} />
                <span style={{ fontSize: 12, color: '#71717a' }}>{t.label}</span>
                {t.key === 'running' && n > 0 && <SyncOutlined spin style={{ fontSize: 11, color: t.color, marginLeft: 'auto' }} />}
              </div>
              <div style={{ fontSize: 24, fontWeight: 700, color: active ? t.color : '#18181b', marginTop: 4, lineHeight: 1.1 }}>{n}</div>
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
        <Input
          allowClear prefix={<SearchOutlined style={{ color: '#a1a1aa' }} />}
          placeholder="搜索患者 / 床号 / 科室"
          value={kw} onChange={(e) => setKw(e.target.value)}
          style={{ maxWidth: 280 }}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {running > 0 && (
            <span style={{ fontSize: 12, color: '#0891b2' }}>
              <SyncOutlined spin /> {running} 例分析中{isFetching ? '（刷新中）' : ''}
            </span>
          )}
          <Button type="primary" icon={<ExperimentOutlined />} onClick={() => setDrawerOpen(true)}>发起诊查</Button>
        </div>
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
          pagination={filtered.length > 20 ? { pageSize: 20, showTotal: (t) => `共 ${t} 条` } : false}
        />
      )}

      <StartReviewDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} onStarted={() => refetch()} />
    </div>
  );
}
