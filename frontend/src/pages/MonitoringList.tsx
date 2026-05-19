import { Card, Table, Tag, Space, Button, Select, Typography } from 'antd';
import { PlayCircleOutlined } from '@ant-design/icons';
import { patients } from '@/mock';
import { RiskTag } from '@/components/RiskTag';
import { PageContainer } from '@/components/PageContainer';

const { Text } = Typography;

export default function MonitoringList() {
  const tasks = patients
    .filter((p) => p.aiAlerts > 0)
    .map((p, i) => ({
      id: 8000 + i, patient: p,
      taskTitle: p.aiAlerts > 1 ? `${p.aiAlerts} 条 AI 监护提示` : `1 条 AI 监护提示`,
      cohortName: p.deptName.includes('ICU') ? '心内 ICU 在院' : 'eGFR<60 + 抗菌药物',
      assignedAt: '今日 08:00',
      sla: p.riskLevel === 'high' ? '2h 内' : '24h 内',
    }));

  const columns = [
    { title: '风险', width: 80, render: (_: any, row: any) => <RiskTag level={row.patient.riskLevel} /> },
    {
      title: '患者', render: (_: any, row: any) => (
        <Space direction="vertical" size={0}>
          <strong>{row.patient.name}</strong>
          <Text type="secondary" style={{ fontSize: 12 }}>床 {row.patient.bedNo} · {row.patient.deptName}</Text>
        </Space>
      ),
    },
    { title: '任务', dataIndex: 'taskTitle', render: (v: string) => <Tag color="processing">{v}</Tag> },
    { title: '来源群组', dataIndex: 'cohortName' },
    { title: '分配时间', dataIndex: 'assignedAt' },
    { title: 'SLA', dataIndex: 'sla', render: (v: string) => <Tag>{v}</Tag> },
    {
      title: '操作', width: 160,
      render: (_: any, row: any) => (
        <Space>
          <Button type="primary" size="small">处理</Button>
          <Button size="small">忽略</Button>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer
      title="用药监护"
      extra={<Button type="primary" icon={<PlayCircleOutlined />}>批量执行群组</Button>}
    >
      <Card>
        <Space style={{ marginBottom: 16 }}>
          <Select defaultValue="all" style={{ width: 130 }} options={[
            { value: 'all', label: '所有风险' },
            { value: 'high', label: '高危' },
            { value: 'medium', label: '中危' },
          ]} />
          <Select defaultValue="all" style={{ width: 180 }} options={[
            { value: 'all', label: '所有群组' },
            { value: 'icu', label: '心内 ICU 在院' },
            { value: 'egfr', label: 'eGFR<60 + 抗菌药物' },
          ]} />
          <Select defaultValue="pending" style={{ width: 130 }} options={[
            { value: 'pending', label: '待处理' },
            { value: 'handled', label: '已处理' },
            { value: 'dismissed', label: '已忽略' },
          ]} />
        </Space>

        <Table
          dataSource={tasks}
          columns={columns as any}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 20 }}
        />
      </Card>
    </PageContainer>
  );
}
