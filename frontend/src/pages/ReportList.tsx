import { Table, Space, Button, Select, Input, DatePicker } from 'antd';
import { ExportOutlined, FileTextOutlined, PlusOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { reports } from '@/mock';
import { StatusPill, Surface, PageTitle, Metric } from '@/components/ui';
import type { ReportItem } from '@/types';

const { RangePicker } = DatePicker;

const typeLabel: Record<ReportItem['type'], { label: string; tone: any }> = {
  prescription_review_summary: { label: '审方汇总', tone: 'info' },
  drug_evaluation:             { label: '药品评价', tone: 'accent' },
  adr_signal:                  { label: 'ADR 信号', tone: 'danger' },
  chronic_disease_followup:    { label: '慢病随访', tone: 'info' },
  mtm_plan:                    { label: 'MTM',     tone: 'success' },
  discharge_education:         { label: '出院教育', tone: 'neutral' },
  special_review:              { label: '专项点评', tone: 'warning' },
  pharmacy_consultation:       { label: '药学会诊', tone: 'accent' },
};

const statusConf: Record<ReportItem['status'], { label: string; tone: any }> = {
  draft:          { label: '草稿',   tone: 'neutral' },
  pending_review: { label: '待审',   tone: 'warning' },
  published:      { label: '已发布', tone: 'success' },
  archived:       { label: '已归档', tone: 'neutral' },
};

function fmt(s: string) {
  return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export default function ReportList() {
  const navigate = useNavigate();

  return (
    <div>
      <PageTitle
        eyebrow="智能体平台"
        title="报告中心"
        description="智能体输出的结构化评估报告 · 支持 PDF 导出 / 共享 / 归档"
        action={
          <Space>
            <Button icon={<ExportOutlined />}>批量导出</Button>
            <Button type="primary" icon={<PlusOutlined />}>新建报告</Button>
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="总报告数" value={reports.length} /></Surface>
        <Surface><Metric label="待审" value={reports.filter((r) => r.status === 'pending_review').length} accent="warning" /></Surface>
        <Surface><Metric label="本月发布" value={reports.filter((r) => r.status === 'published').length} accent="success" /></Surface>
        <Surface><Metric label="平均生成耗时" value="42s" accent="info" /></Surface>
      </div>

      <Surface padding={0}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' }}>
          <Space wrap>
            <Select defaultValue="all" style={{ width: 150 }}
              options={[{ value: 'all', label: '所有类型' }, ...Object.entries(typeLabel).map(([v, c]) => ({ value: v, label: c.label }))]} />
            <Select defaultValue="all" style={{ width: 120 }}
              options={[{ value: 'all', label: '所有状态' }, { value: 'draft', label: '草稿' }, { value: 'published', label: '已发布' }]} />
            <Select defaultValue="all" style={{ width: 160 }}
              options={[{ value: 'all', label: '所有智能体' }, { value: 'pharmacy_consultation', label: '药学会诊' }]} />
            <RangePicker placeholder={['开始', '结束']} />
          </Space>
          <Input.Search placeholder="搜索标题 / 患者 / 群组" style={{ width: 240 }} />
        </div>

        <Table
          dataSource={reports}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 20 }}
          columns={[
            {
              title: '报告',
              render: (_, r: ReportItem) => (
                <div>
                  <a onClick={() => navigate(`/reports/${r.id}`)} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <FileTextOutlined style={{ color: '#94a3b8' }} />
                    <strong style={{ color: '#0f172a' }}>{r.title}</strong>
                  </a>
                  {r.summary && (
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 3, maxWidth: 560, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.summary}
                    </div>
                  )}
                </div>
              ),
            },
            {
              title: '类型', dataIndex: 'type', width: 100,
              render: (t: ReportItem['type']) => <StatusPill tone={typeLabel[t].tone}>{typeLabel[t].label}</StatusPill>,
            },
            { title: '智能体', dataIndex: 'agentName', width: 140, render: (v) => <span style={{ fontSize: 12, color: '#475569' }}>{v}</span> },
            {
              title: '目标', width: 160,
              render: (_, r: ReportItem) => r.patientName
                ? <StatusPill tone="neutral">患者 · {r.patientName}</StatusPill>
                : r.cohortName ? <StatusPill tone="info">群组 · {r.cohortName}</StatusPill>
                : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            { title: '创建人', dataIndex: 'creatorName', width: 80 },
            {
              title: '状态', dataIndex: 'status', width: 90,
              render: (s: ReportItem['status']) => <StatusPill tone={statusConf[s].tone} dot>{statusConf[s].label}</StatusPill>,
            },
            {
              title: '时间', width: 110,
              render: (_, r: ReportItem) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{fmt(r.publishedAt ?? r.createdAt)}</span>,
            },
            {
              title: '', width: 110, align: 'right' as const,
              render: (_, r: ReportItem) => (
                <Space size={4}>
                  <Button size="small" type="link" onClick={() => navigate(`/reports/${r.id}`)}>查看</Button>
                  <Button size="small" type="link">PDF</Button>
                </Space>
              ),
            },
          ]}
        />
      </Surface>
    </div>
  );
}
