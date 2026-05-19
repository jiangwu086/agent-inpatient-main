import { Space, Button, Select, Tooltip, Table } from 'antd';
import { ClockCircleOutlined, ArrowRightOutlined, ExportOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { prescriptionReviews } from '@/mock';
import { RiskBadge, StatusPill, Surface, PageTitle, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
import type { PrescriptionReview, RiskLevel } from '@/types';

function PrescriptionCard({ r, navigate }: { r: PrescriptionReview; navigate: any }) {
  const mins = Math.floor((Date.now() - new Date(r.submittedAt).getTime()) / 60000);
  const minsStr = mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h${mins % 60}m`;
  return (
    <Surface hoverable onClick={() => navigate(`/prescription-review/${r.id}`)} padding={14}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <RiskBadge level={r.aiRiskLevel} />
            <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>#{r.id}</code>
          </div>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
            {r.drugName}
          </h3>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#3f3f46', marginTop: 3 }}>
            {r.dosageText}
          </div>
        </div>
        <Tooltip title={new Date(r.submittedAt).toLocaleString('zh-CN')}>
          <Space size={4} style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
            <ClockCircleOutlined style={{ fontSize: 10 }} />
            <span>{minsStr} ago</span>
          </Space>
        </Tooltip>
      </div>

      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
        <StatusPill tone="accent">{r.patientName}</StatusPill>
        <StatusPill tone="neutral">床 {r.bedNo}</StatusPill>
        <StatusPill tone="neutral">{r.deptName}</StatusPill>
      </div>

      {r.aiFindings.length > 0 && (
        <div style={{
          padding: '10px 12px', background: r.aiRiskLevel === 'high' ? '#fef2f2' : '#fafaf9',
          borderLeft: `2px solid ${r.aiRiskLevel === 'high' ? '#dc2626' : r.aiRiskLevel === 'medium' ? '#d97706' : '#71717a'}`,
          borderRadius: '0 5px 5px 0', marginBottom: 12,
        }}>
          <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: r.aiRiskLevel === 'high' ? '#991b1b' : '#71717a', marginBottom: 4 }}>
            AI 发现
          </div>
          <div style={{ fontSize: 12, color: '#3f3f46', lineHeight: 1.55 }}>
            {r.aiFindings.slice(0, 2).map((f, i) => (
              <div key={i} style={{ marginTop: i > 0 ? 4 : 0 }}>· {f.title}</div>
            ))}
            {r.aiFindings.length > 2 && (
              <div style={{ marginTop: 4, color: '#a1a1aa' }}>还有 {r.aiFindings.length - 2} 条...</div>
            )}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)' }}>
        <Space size={6} style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
          <span>开方 {r.prescriberName}</span>
        </Space>
        <Button size="small" type="primary" icon={<ArrowRightOutlined />} onClick={(e) => { e.stopPropagation(); navigate(`/prescription-review/${r.id}`); }}>
          审查
        </Button>
      </div>
    </Surface>
  );
}

export default function PrescriptionList() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('prescriptions', 'cards');
  const [risk, setRisk] = useState<RiskLevel | 'all'>('all');

  const pending = prescriptionReviews.filter((r) => r.reviewStatus === 'pending');
  const approved = prescriptionReviews.filter((r) => r.reviewStatus === 'approved');
  const order = { high: 0, medium: 1, low: 2, normal: 3 };
  const sorted = [...pending].sort((a, b) => order[a.aiRiskLevel] - order[b.aiRiskLevel]);
  const filtered = risk === 'all' ? sorted : sorted.filter((r) => r.aiRiskLevel === risk);

  const stats = [
    { key: 'all',    label: '待审方', count: pending.length, color: '#0f766e', sub: '待药师决策' },
    { key: 'high',   label: '高危',   count: pending.filter((p) => p.aiRiskLevel === 'high').length,   color: '#dc2626', sub: '需立即处理' },
    { key: 'medium', label: '中危',   count: pending.filter((p) => p.aiRiskLevel === 'medium').length, color: '#d97706', sub: '24h 内' },
    { key: 'approved', label: '今日已审', count: approved.length, color: '#16a34a', sub: '采纳率 87%' },
  ];

  return (
    <div>
      <PageTitle
        eyebrow="药师工作台"
        title="审方工作台"
        description="待审医嘱按 AI 风险等级自动排序 · 键盘党友好（j/k 上下，y/n/r 决策）"
        action={
          <Space>
            <Button icon={<ExportOutlined />}>导出 PDF</Button>
            <Button type="primary">批量审方</Button>
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
        {stats.map((s) => {
          const active = (s.key === 'approved' ? false : risk === s.key);
          const clickable = s.key !== 'approved';
          return (
            <Surface
              key={s.key}
              hoverable={clickable}
              onClick={clickable ? () => setRisk(s.key as any) : undefined}
              padding={14}
              style={active ? { borderColor: s.color, background: '#fafaf9' } : undefined}
            >
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: active ? s.color : '#71717a' }}>
                  {s.label}
                </span>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 24, fontWeight: 600, letterSpacing: '-0.02em', color: s.color }}>
                  {s.count}
                </span>
              </div>
              <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 6 }}>{s.sub}</div>
            </Surface>
          );
        })}
      </div>

      {/* Toolbar */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid rgba(9,9,11,0.08)',
      }}>
        <Space>
          <Select defaultValue="all" style={{ width: 130 }} size="small"
            options={[{ value: 'all', label: '所有药品' }, { value: 'antibiotic', label: '抗菌药' }, { value: 'anticoagulant', label: '抗凝药' }]} />
          <Select defaultValue="today" style={{ width: 110 }} size="small"
            options={[{ value: 'today', label: '今日' }, { value: 'week', label: '本周' }]} />
        </Space>
        <Space size={8}>
          <Space size={4} style={{ fontSize: 11, color: '#a1a1aa' }}>
            <span style={{ letterSpacing: '0.08em', textTransform: 'uppercase' }}>键盘</span>
            {['j', 'k', '↵', 'y', 'n', 'r'].map((k) => <kbd key={k}>{k}</kbd>)}
          </Space>
          <ViewToggle value={view} onChange={setView} />
        </Space>
      </div>

      {view === 'cards' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {filtered.map((r) => <PrescriptionCard key={r.id} r={r} navigate={navigate} />)}
        </div>
      )}

      {view === 'list' && (
        <Surface padding={0}>
          <Table dataSource={filtered} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
            onRow={(r) => ({ onClick: () => navigate(`/prescription-review/${r.id}`), style: { cursor: 'pointer' } })}
            columns={[
              { title: '#', width: 50, render: (_, __, i) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#a1a1aa' }}>{String(i + 1).padStart(2, '0')}</span> },
              { title: '风险', dataIndex: 'aiRiskLevel', width: 80, render: (l: any) => <RiskBadge level={l} /> },
              { title: '患者', width: 160, render: (_, r: PrescriptionReview) => (
                <div><div style={{ fontWeight: 500 }}>{r.patientName}</div><div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{r.bedNo} · {r.deptName}</div></div>
              )},
              { title: '医嘱', render: (_, r: PrescriptionReview) => (
                <div><div style={{ fontWeight: 500 }}>{r.drugName}</div><div style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#475569' }}>{r.dosageText}</div></div>
              )},
              { title: 'AI 发现', width: 280, render: (_, r: PrescriptionReview) => r.aiFindings.length > 0 ? (
                <div style={{ fontSize: 11, color: '#475569' }}>{r.aiFindings.slice(0, 2).map((f, i) => <div key={i}>· {f.title}</div>)}</div>
              ) : <span style={{ color: '#cbd5e1' }}>—</span> },
              { title: '开方', dataIndex: 'prescriberName', width: 80 },
              { title: '提交', dataIndex: 'submittedAt', width: 100, render: (v: string) => {
                const m = Math.floor((Date.now() - new Date(v).getTime()) / 60000);
                return <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60}m`}</span>;
              }},
              { title: '', width: 80, align: 'right' as const, render: (_, r: PrescriptionReview) => <Button size="small" type="primary" onClick={(e) => { e.stopPropagation(); navigate(`/prescription-review/${r.id}`); }}>审查</Button> },
            ]}
          />
        </Surface>
      )}
    </div>
  );
}
