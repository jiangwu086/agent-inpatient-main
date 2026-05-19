import { Card, Table, Tag, Space, Button, Select, Input, Typography, DatePicker } from 'antd';
import { ExportOutlined, FileTextOutlined, PlusOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { reports } from '@/mock';
import { PageContainer } from '@/components/PageContainer';
import type { ReportItem } from '@/types';

const { Text } = Typography;
const { RangePicker } = DatePicker;

const typeLabel: Record<ReportItem['type'], { label: string; color: string }> = {
  prescription_review_summary: { label: '审方汇总',   color: 'blue' },
  drug_evaluation:             { label: '药品评价',   color: 'purple' },
  adr_signal:                  { label: 'ADR 信号',   color: 'red' },
  chronic_disease_followup:    { label: '慢病随访',   color: 'cyan' },
  mtm_plan:                    { label: 'MTM 计划',   color: 'green' },
  discharge_education:         { label: '出院教育',   color: 'gold' },
  special_review:              { label: '专项点评',   color: 'volcano' },
  pharmacy_consultation:       { label: '药学会诊',   color: 'magenta' },
};

const statusLabel: Record<ReportItem['status'], { label: string; color: string }> = {
  draft:          { label: '草稿',   color: 'default' },
  pending_review: { label: '待审',   color: 'warning' },
  published:      { label: '已发布', color: 'success' },
  archived:       { label: '已归档', color: 'default' },
};

export default function ReportList() {
  const navigate = useNavigate();

  return (
    <PageContainer
      title="报告中心"
      subtitle="智能体输出的结构化评估报告"
      extra={
        <Space>
          <Button icon={<ExportOutlined />}>批量导出</Button>
          <Button type="primary" icon={<PlusOutlined />}>新建报告</Button>
        </Space>
      }
    >
      <Card>
        <Space wrap style={{ marginBottom: 16 }} size={12}>
          <Select defaultValue="all" style={{ width: 160 }} options={[
            { value: 'all', label: '所有类型' },
            ...Object.entries(typeLabel).map(([v, c]) => ({ value: v, label: c.label })),
          ]} />
          <Select defaultValue="all" style={{ width: 130 }} options={[
            { value: 'all', label: '所有状态' },
            { value: 'draft', label: '草稿' },
            { value: 'pending_review', label: '待审' },
            { value: 'published', label: '已发布' },
          ]} />
          <Select defaultValue="all" style={{ width: 160 }} options={[
            { value: 'all', label: '所有智能体' },
            { value: 'pharmacy_consultation', label: '药学会诊' },
            { value: 'order_review_batch', label: '医嘱点评' },
          ]} />
          <RangePicker placeholder={['开始', '结束']} />
          <Input.Search placeholder="搜索标题 / 患者 / 群组" style={{ width: 220 }} />
        </Space>

        <Table
          dataSource={reports}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 20 }}
          columns={[
            {
              title: '报告',
              render: (_, r: ReportItem) => (
                <Space direction="vertical" size={2}>
                  <a onClick={() => navigate(`/reports/${r.id}`)}>
                    <FileTextOutlined style={{ marginRight: 6 }} />
                    <strong>{r.title}</strong>
                  </a>
                  {r.summary && (
                    <Text type="secondary" style={{ fontSize: 12, maxWidth: 600, display: 'inline-block' }}>
                      {r.summary.substring(0, 100)}{r.summary.length > 100 ? '...' : ''}
                    </Text>
                  )}
                </Space>
              ),
            },
            {
              title: '类型', dataIndex: 'type', width: 110,
              render: (t: ReportItem['type']) => <Tag color={typeLabel[t].color}>{typeLabel[t].label}</Tag>,
            },
            { title: '智能体', dataIndex: 'agentName', width: 150 },
            {
              title: '目标', width: 180,
              render: (_, r: ReportItem) => r.patientName
                ? <Tag>患者: {r.patientName}</Tag>
                : r.cohortName ? <Tag color="cyan">群组: {r.cohortName}</Tag>
                : <Text type="secondary">—</Text>,
            },
            { title: '创建人', dataIndex: 'creatorName', width: 80 },
            { title: '科室', dataIndex: 'deptName', width: 90 },
            {
              title: '状态', dataIndex: 'status', width: 90,
              render: (s: ReportItem['status']) => <Tag color={statusLabel[s].color}>{statusLabel[s].label}</Tag>,
            },
            {
              title: '时间', width: 140,
              render: (_, r: ReportItem) => (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {new Date(r.publishedAt ?? r.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                </Text>
              ),
            },
            {
              title: '操作', width: 130,
              render: (_, r: ReportItem) => (
                <Space>
                  <Button size="small" type="link" onClick={() => navigate(`/reports/${r.id}`)}>查看</Button>
                  <Button size="small" type="link">下载 PDF</Button>
                </Space>
              ),
            },
          ]}
        />
      </Card>
    </PageContainer>
  );
}
