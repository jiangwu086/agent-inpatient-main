// 住院诊查报告列表 · 六步整体用药分析 + 药师复核
import { Space, Table, Tag } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Surface } from '@/components/ui';
import { EmptyState, TableSkeleton } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { inpatientReviewApi, type InpatientReviewListItem } from '@/api/inpatientReview';

const STATUS_META: Record<string, { label: string; color: string }> = {
  running:        { label: '分析中',   color: 'processing' },
  pending_review: { label: '待药师复核', color: 'warning' },
  approved:       { label: '已通过',   color: 'success' },
  dismissed:      { label: '已驳回',   color: 'default' },
  failed:         { label: '失败',     color: 'error' },
};

const STATUS_LIST: Array<{ key: string; label: string; color: string }> = [
  { key: 'all',            label: '全部',        color: '#71717a' },
  { key: 'pending_review', label: '待药师复核',  color: '#d97706' },
  { key: 'approved',       label: '已通过',      color: '#16a34a' },
  { key: 'dismissed',      label: '已驳回',      color: '#a1a1aa' },
  { key: 'failed',         label: '失败',        color: '#dc2626' },
];

export default function InpatientReviewList() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<string>('all');

  const { data, isLoading } = useApiQuery(
    ['inpatient-reviews', 'list'],
    () => inpatientReviewApi.list(),
  );
  const all: InpatientReviewListItem[] = data ?? [];
  const counts: Record<string, number> = { all: all.length };
  STATUS_LIST.forEach((s) => {
    if (s.key === 'all') return;
    counts[s.key] = all.filter((r) => r.status === s.key).length;
  });
  const filtered = filter === 'all' ? all : all.filter((r) => r.status === filter);

  const columns = [
    { title: '患者', dataIndex: 'patient_name', key: 'patient_name',
      render: (v: string) => v || '—' },
    { title: '状态', dataIndex: 'status', key: 'status',
      render: (s: string) => {
        const m = STATUS_META[s] ?? { label: s, color: 'default' };
        return <Tag color={m.color}>{m.label}</Tag>;
      } },
    { title: '进度', dataIndex: 'current_step', key: 'current_step',
      render: (n: number) => `${n ?? 0}/6 步` },
    { title: '复核人', dataIndex: 'reviewer_name', key: 'reviewer_name',
      render: (v: string) => v || '—' },
    { title: '生成时间', dataIndex: 'created_at', key: 'created_at',
      render: (v: string) => (v ? new Date(v).toLocaleString('zh-CN') : '—') },
  ];

  return (
    <div>
      <div style={{ marginBottom: 10 }}>
        <Space size={6} wrap>
          {STATUS_LIST.map((s) => {
            const active = filter === s.key;
            return (
              <button key={s.key}
                onClick={() => setFilter(s.key)}
                style={{
                  padding: '5px 12px',
                  background: active ? s.color : '#ffffff',
                  color: active ? '#ffffff' : '#3f3f46',
                  border: `1px solid ${active ? s.color : 'rgba(9,9,11,0.12)'}`,
                  borderRadius: 999, fontSize: 12, fontWeight: 500, cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                }}>
                <span>{s.label}</span>
                <span style={{
                  padding: '0 6px', minWidth: 18, height: 16, borderRadius: 8,
                  background: active ? 'rgba(255,255,255,0.25)' : 'rgba(9,9,11,0.06)',
                  fontSize: 11, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                }}>{counts[s.key] ?? 0}</span>
              </button>
            );
          })}
        </Space>
      </div>

      <Surface padding={0}>
        {isLoading ? (
          <TableSkeleton />
        ) : filtered.length === 0 ? (
          <EmptyState title="暂无住院诊查报告" description="对重点患者群跑「住院诊查」智能体后，报告会出现在这里" />
        ) : (
          <Table
            rowKey="id"
            dataSource={filtered}
            columns={columns}
            pagination={{ pageSize: 20, hideOnSinglePage: true }}
            onRow={(r) => ({
              onClick: () => navigate(`/inpatient-reviews/${r.id}`),
              style: { cursor: 'pointer' },
            })}
          />
        )}
      </Surface>
    </div>
  );
}
