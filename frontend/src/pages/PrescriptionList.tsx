import { Card, Table, Tag, Space, Button, Select, Typography, Badge } from 'antd';
import { ClockCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { prescriptionReviews } from '@/mock';
import { RiskTag } from '@/components/RiskTag';
import { PageContainer } from '@/components/PageContainer';
import type { PrescriptionReview } from '@/types';

const { Text } = Typography;

export default function PrescriptionList() {
  const navigate = useNavigate();

  const pending = prescriptionReviews.filter((r) => r.reviewStatus === 'pending');
  const approved = prescriptionReviews.filter((r) => r.reviewStatus === 'approved');

  // 按风险等级排序
  const order = { high: 0, medium: 1, low: 2, normal: 3 };
  const sorted = [...pending].sort((a, b) => order[a.aiRiskLevel] - order[b.aiRiskLevel]);

  const columns = [
    {
      title: '#', dataIndex: 'aiRiskLevel', width: 80,
      render: (level: any) => <RiskTag level={level} />,
    },
    {
      title: '患者', width: 160,
      render: (_: any, row: PrescriptionReview) => (
        <Space direction="vertical" size={0}>
          <strong>{row.patientName}</strong>
          <Text type="secondary" style={{ fontSize: 12 }}>床 {row.bedNo} · {row.deptName}</Text>
        </Space>
      ),
    },
    {
      title: '医嘱', render: (_: any, row: PrescriptionReview) => (
        <Space direction="vertical" size={0}>
          <strong>{row.drugName}</strong> <span>{row.dosageText}</span>
        </Space>
      ),
    },
    { title: '开方医师', dataIndex: 'prescriberName', width: 100 },
    {
      title: 'AI 风险点', width: 280,
      render: (_: any, row: PrescriptionReview) => row.aiFindings.length > 0 ? (
        <Space direction="vertical" size={2}>
          {row.aiFindings.slice(0, 2).map((f, i) => (
            <Text key={i} style={{ fontSize: 12 }}>· {f.title}</Text>
          ))}
        </Space>
      ) : <Text type="secondary">无</Text>,
    },
    {
      title: '提交时间', dataIndex: 'submittedAt', width: 100,
      render: (v: string) => {
        const minsAgo = Math.floor((Date.now() - new Date(v).getTime()) / 60000);
        return <Tag icon={<ClockCircleOutlined />}>{minsAgo} 分钟前</Tag>;
      },
    },
    {
      title: '操作', width: 130,
      render: (_: any, row: PrescriptionReview) => (
        <Space>
          <Button type="primary" size="small" onClick={() => navigate(`/prescription-review/${row.id}`)}>审查</Button>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer title="审方工作台">
      <Card>
        <Space style={{ marginBottom: 16 }}>
          <Select defaultValue="all" style={{ width: 130 }} options={[
            { value: 'all', label: '所有风险' },
            { value: 'high', label: '高危' },
            { value: 'medium', label: '中危' },
          ]} />
          <Select defaultValue="all" style={{ width: 130 }} options={[
            { value: 'all', label: '所有类型' },
            { value: 'antibiotic', label: '抗菌药' },
            { value: 'anticoagulant', label: '抗凝药' },
          ]} />
          <Select defaultValue="today" style={{ width: 130 }} options={[
            { value: 'today', label: '今日' },
            { value: 'week', label: '本周' },
          ]} />
        </Space>

        <Space size={24} style={{ marginBottom: 16 }}>
          <Badge count={pending.length} color="#f5222d">
            <span style={{ padding: '4px 12px' }}>待审方</span>
          </Badge>
          <Badge count={3} color="#fa8c16">
            <span style={{ padding: '4px 12px' }}>退改中</span>
          </Badge>
          <Badge count={approved.length} color="#52c41a">
            <span style={{ padding: '4px 12px' }}>今日已审</span>
          </Badge>
        </Space>

        <Table
          dataSource={sorted}
          columns={columns as any}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 20 }}
          onRow={(row) => ({
            onDoubleClick: () => navigate(`/prescription-review/${row.id}`),
            style: { cursor: 'pointer' },
          })}
        />

        <div style={{ marginTop: 12, color: '#999', fontSize: 12 }}>
          快捷键: <Tag>j</Tag>/<Tag>k</Tag> 上下条 ·
          <Tag>Enter</Tag> 审查 ·
          <Tag>y</Tag>/<Tag>n</Tag>/<Tag>r</Tag> 通过/驳回/退改
        </div>
      </Card>
    </PageContainer>
  );
}
