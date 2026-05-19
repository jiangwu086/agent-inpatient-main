import { Table, Space, Button, Select, Tag } from 'antd';
import { ClockCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { prescriptionReviews } from '@/mock';
import { RiskBadge, StatusPill, Surface, PageTitle, Metric } from '@/components/ui';
import type { PrescriptionReview } from '@/types';

export default function PrescriptionList() {
  const navigate = useNavigate();

  const pending = prescriptionReviews.filter((r) => r.reviewStatus === 'pending');
  const approved = prescriptionReviews.filter((r) => r.reviewStatus === 'approved');
  const order = { high: 0, medium: 1, low: 2, normal: 3 };
  const sorted = [...pending].sort((a, b) => order[a.aiRiskLevel] - order[b.aiRiskLevel]);

  return (
    <div>
      <PageTitle
        eyebrow="药师工作台"
        title="审方工作台"
        description="待审医嘱按 AI 风险等级自动排序，使用 j/k 上下，y/n/r 决策（通过/驳回/退改）"
        action={
          <Space>
            <Button>导出 PDF</Button>
            <Button type="primary">批量审方</Button>
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="待审方" value={pending.length} accent="danger" /></Surface>
        <Surface><Metric label="高危待审" value={pending.filter((p) => p.aiRiskLevel === 'high').length} accent="danger" /></Surface>
        <Surface><Metric label="退改中" value={3} accent="warning" /></Surface>
        <Surface><Metric label="今日已审" value={approved.length} accent="success" sublabel="本周 +12%" /></Surface>
      </div>

      <Surface padding={0}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between' }}>
          <Space>
            <Select defaultValue="all" style={{ width: 130 }}
              options={[{ value: 'all', label: '所有风险' }, { value: 'high', label: '高危' }, { value: 'medium', label: '中危' }]} />
            <Select defaultValue="all" style={{ width: 130 }}
              options={[{ value: 'all', label: '所有药品' }, { value: 'antibiotic', label: '抗菌药' }, { value: 'anticoagulant', label: '抗凝药' }]} />
            <Select defaultValue="today" style={{ width: 110 }}
              options={[{ value: 'today', label: '今日' }, { value: 'week', label: '本周' }]} />
          </Space>
          <div style={{ fontSize: 11, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ letterSpacing: '0.08em', textTransform: 'uppercase' }}>快捷键</span>
            {['j', 'k', '↵', 'y', 'n', 'r'].map((k) => (
              <kbd key={k} style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                minWidth: 18, height: 18, padding: '0 4px',
                background: '#f1f5f9', border: '1px solid #cbd5e1', borderBottom: '2px solid #cbd5e1',
                borderRadius: 3, fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#0f172a',
              }}>{k}</kbd>
            ))}
          </div>
        </div>

        <Table
          dataSource={sorted}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 20 }}
          onRow={(row) => ({ onClick: () => navigate(`/prescription-review/${row.id}`), style: { cursor: 'pointer' } })}
          columns={[
            {
              title: '#', width: 40, align: 'right' as const,
              render: (_, __, i) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }}>{String(i + 1).padStart(2, '0')}</span>,
            },
            { title: '风险', dataIndex: 'aiRiskLevel', width: 80, render: (l: any) => <RiskBadge level={l} /> },
            {
              title: '患者', width: 160,
              render: (_, r: PrescriptionReview) => (
                <div>
                  <div style={{ fontWeight: 500 }}>{r.patientName}</div>
                  <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{r.bedNo} · {r.deptName}</div>
                </div>
              ),
            },
            {
              title: '医嘱',
              render: (_, r: PrescriptionReview) => (
                <div>
                  <div style={{ fontWeight: 500, color: '#0f172a' }}>{r.drugName}</div>
                  <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#475569' }}>{r.dosageText}</div>
                </div>
              ),
            },
            {
              title: 'AI 风险点',
              render: (_, r: PrescriptionReview) => r.aiFindings.length > 0 ? (
                <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.6 }}>
                  {r.aiFindings.slice(0, 2).map((f, i) => (
                    <div key={i}>· {f.title}</div>
                  ))}
                </div>
              ) : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            { title: '开方', dataIndex: 'prescriberName', width: 80 },
            {
              title: '提交', width: 110,
              render: (_, r: PrescriptionReview) => {
                const mins = Math.floor((Date.now() - new Date(r.submittedAt).getTime()) / 60000);
                return <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{mins}m ago</span>;
              },
            },
            {
              title: '', width: 80, align: 'right' as const,
              render: (_, r: PrescriptionReview) => (
                <Button size="small" type="primary" onClick={(e) => { e.stopPropagation(); navigate(`/prescription-review/${r.id}`); }}>审查</Button>
              ),
            },
          ]}
        />
      </Surface>
    </div>
  );
}
