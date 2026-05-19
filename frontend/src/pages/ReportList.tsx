import { Space, Button, Select, Input, DatePicker, Table } from 'antd';
import { ExportOutlined, FileTextOutlined, PlusOutlined, SearchOutlined, DownloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { reports } from '@/mock';
import { StatusPill, Surface, PageTitle, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
import type { ReportItem } from '@/types';

const { RangePicker } = DatePicker;

const typeConf: Record<ReportItem['type'], { label: string; tone: any; color: string }> = {
  prescription_review_summary: { label: '审方汇总', tone: 'info',    color: '#2563eb' },
  drug_evaluation:             { label: '药品评价', tone: 'accent',  color: '#0f766e' },
  adr_signal:                  { label: 'ADR 信号', tone: 'danger',  color: '#dc2626' },
  chronic_disease_followup:    { label: '慢病随访', tone: 'info',    color: '#2563eb' },
  mtm_plan:                    { label: 'MTM',     tone: 'success', color: '#16a34a' },
  discharge_education:         { label: '出院教育', tone: 'neutral', color: '#71717a' },
  special_review:              { label: '专项点评', tone: 'warning', color: '#d97706' },
  pharmacy_consultation:       { label: '药学会诊', tone: 'accent',  color: '#0f766e' },
};

const statusConf: Record<ReportItem['status'], { label: string; tone: any }> = {
  draft:          { label: '草稿',   tone: 'neutral' },
  pending_review: { label: '待审',   tone: 'warning' },
  published:      { label: '已发布', tone: 'success' },
  archived:       { label: '归档',   tone: 'neutral' },
};

function fmt(s: string) {
  return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function ReportCard({ r, navigate }: { r: ReportItem; navigate: any }) {
  const tc = typeConf[r.type];
  return (
    <Surface hoverable onClick={() => navigate(`/reports/${r.id}`)} padding={14}>
      <div style={{ display: 'flex', gap: 12, marginBottom: 10 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 6,
          background: '#fafaf9', color: tc.color,
          border: '1px solid rgba(9,9,11,0.06)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}>
          <FileTextOutlined style={{ fontSize: 15 }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
            <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>RPT-{r.id}</code>
          </div>
          <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {r.title}
          </h3>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
        <StatusPill tone={tc.tone}>{tc.label}</StatusPill>
        <StatusPill tone={statusConf[r.status].tone} dot>{statusConf[r.status].label}</StatusPill>
        <StatusPill tone="neutral">{r.agentName}</StatusPill>
      </div>

      {r.summary && (
        <p style={{
          margin: '0 0 12px', fontSize: 12, color: '#3f3f46', lineHeight: 1.6,
          display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden',
        }}>{r.summary}</p>
      )}

      <div style={{
        padding: 10, background: '#fafaf9', borderRadius: 6, marginBottom: 12,
        display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#71717a',
      }}>
        {r.patientName && (
          <div>
            <div style={{ fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginBottom: 2 }}>患者</div>
            <div style={{ color: '#09090b', fontWeight: 500 }}>{r.patientName}</div>
          </div>
        )}
        {r.cohortName && (
          <div>
            <div style={{ fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginBottom: 2 }}>群组</div>
            <div style={{ color: '#09090b', fontWeight: 500 }}>{r.cohortName}</div>
          </div>
        )}
        <div>
          <div style={{ fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginBottom: 2 }}>创建</div>
          <div style={{ color: '#09090b', fontWeight: 500 }}>{r.creatorName}</div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)' }}>
        <Space size={8} style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
          <span>{r.deptName}</span>
          <span style={{ color: '#d4d4d8' }}>·</span>
          <span>{fmt(r.publishedAt ?? r.createdAt)}</span>
        </Space>
        <Space size={4}>
          <Button type="text" size="small" icon={<DownloadOutlined />} title="下载 PDF" />
        </Space>
      </div>
    </Surface>
  );
}

export default function ReportList() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('reports', 'cards');
  const [filter, setFilter] = useState<'all' | 'published' | 'pending_review' | 'draft'>('all');

  const filtered = filter === 'all' ? reports : reports.filter((r) => r.status === filter);

  const stats = [
    { key: 'all',            label: '全部',     count: reports.length, color: '#09090b', sub: '历史报告' },
    { key: 'published',      label: '已发布',   count: reports.filter((r) => r.status === 'published').length, color: '#16a34a', sub: '可公开' },
    { key: 'pending_review', label: '待审',     count: reports.filter((r) => r.status === 'pending_review').length, color: '#d97706', sub: '等待审核' },
    { key: 'draft',          label: '草稿',     count: reports.filter((r) => r.status === 'draft').length, color: '#71717a', sub: '编辑中' },
  ];

  return (
    <div>
      <PageTitle
        eyebrow="智能体平台"
        title="报告中心"
        description="智能体生成的结构化评估报告 · 支持 PDF 导出 / 共享 / 归档"
        action={
          <Space>
            <Button icon={<ExportOutlined />}>批量导出</Button>
            <Button type="primary" icon={<PlusOutlined />}>新建报告</Button>
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
        {stats.map((s) => {
          const active = filter === s.key;
          return (
            <Surface
              key={s.key}
              hoverable
              onClick={() => setFilter(s.key as any)}
              padding={14}
              style={active ? { borderColor: s.color, background: '#fafaf9' } : undefined}
            >
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: active ? s.color : '#71717a' }}>
                  {s.label}
                </span>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em', color: s.color }}>
                  {s.count}
                </span>
              </div>
              <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 6 }}>{s.sub}</div>
            </Surface>
          );
        })}
      </div>

      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid rgba(9,9,11,0.08)', flexWrap: 'wrap', gap: 10,
      }}>
        <Space wrap size={8}>
          <Select defaultValue="all" style={{ width: 150 }} size="small"
            options={[{ value: 'all', label: '所有类型' }, ...Object.entries(typeConf).map(([v, c]) => ({ value: v, label: c.label }))]} />
          <Select defaultValue="all" style={{ width: 160 }} size="small"
            options={[{ value: 'all', label: '所有智能体' }, { value: 'pharmacy_consultation', label: '药学会诊' }]} />
          <RangePicker placeholder={['开始', '结束']} size="small" />
        </Space>
        <Space size={8}>
          <Input size="small" prefix={<SearchOutlined style={{ color: '#a1a1aa', fontSize: 12 }} />} placeholder="搜索标题 / 患者 / 群组" style={{ width: 240 }} />
          <ViewToggle value={view} onChange={setView} />
        </Space>
      </div>

      {view === 'cards' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {filtered.map((r) => <ReportCard key={r.id} r={r} navigate={navigate} />)}
        </div>
      )}

      {view === 'list' && (
        <Surface padding={0}>
          <Table dataSource={filtered} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
            onRow={(r) => ({ onClick: () => navigate(`/reports/${r.id}`), style: { cursor: 'pointer' } })}
            columns={[
              { title: '编号', dataIndex: 'id', width: 100, render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#0f766e' }}>RPT-{v}</code> },
              { title: '标题', render: (_, r: ReportItem) => <div><div style={{ fontWeight: 500 }}>{r.title}</div>{r.summary && <div style={{ fontSize: 11, color: '#71717a', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 500 }}>{r.summary}</div>}</div> },
              { title: '类型', dataIndex: 'type', width: 100, render: (t: ReportItem['type']) => <StatusPill tone={typeConf[t].tone}>{typeConf[t].label}</StatusPill> },
              { title: '智能体', dataIndex: 'agentName', width: 140 },
              { title: '目标', width: 150, render: (_, r: ReportItem) => r.patientName ? <StatusPill tone="neutral">{r.patientName}</StatusPill> : r.cohortName ? <StatusPill tone="info">{r.cohortName}</StatusPill> : <span style={{ color: '#cbd5e1' }}>—</span> },
              { title: '创建人', dataIndex: 'creatorName', width: 80 },
              { title: '状态', dataIndex: 'status', width: 90, render: (s: ReportItem['status']) => <StatusPill tone={statusConf[s].tone} dot>{statusConf[s].label}</StatusPill> },
              { title: '时间', width: 110, render: (_, r: ReportItem) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmt(r.publishedAt ?? r.createdAt)}</span> },
              { title: '操作', width: 60, align: 'right' as const, render: (_, r) => <a onClick={(e) => { e.stopPropagation(); navigate(`/reports/${r.id}`); }} style={{ color: '#0f766e' }}>查看</a> },
            ]}
          />
        </Surface>
      )}
    </div>
  );
}
