import { Card, Table, Tag, Space, Button, Select, Input, DatePicker, Typography } from 'antd';
import { ExportOutlined, ReloadOutlined } from '@ant-design/icons';
import { auditLogs } from '@/mock';
import { PageContainer } from '@/components/PageContainer';

const { Text } = Typography;
const { RangePicker } = DatePicker;

export default function AuditLog() {
  return (
    <PageContainer
      title="审计日志"
      subtitle="所有操作全量留存，保留 5 年（等保三级要求）"
      extra={
        <Space>
          <Button icon={<ExportOutlined />}>导出</Button>
          <Button icon={<ReloadOutlined />}>刷新</Button>
        </Space>
      }
    >
      <Card>
        <Space wrap style={{ marginBottom: 16 }} size={12}>
          <Select defaultValue="all" style={{ width: 140 }} options={[
            { value: 'all', label: '所有操作人' },
            { value: 'system', label: '[系统]' },
            { value: '12', label: '张药师' },
          ]} />
          <Input placeholder="搜索患者" style={{ width: 180 }} allowClear />
          <Select defaultValue="all" style={{ width: 160 }} options={[
            { value: 'all', label: '所有操作类型' },
            { value: 'review', label: '审方决策' },
            { value: 'execution', label: '智能体执行' },
          ]} />
          <RangePicker showTime placeholder={['开始', '结束']} />
          <Select defaultValue="all" style={{ width: 160 }} options={[
            { value: 'all', label: '所有 Agent' },
            { value: 'antimicrobial', label: '抗菌药物审查' },
          ]} />
        </Space>

        <Table
          size="middle"
          dataSource={auditLogs}
          rowKey="id"
          pagination={{ pageSize: 20 }}
          expandable={{
            expandedRowRender: (record) => (
              <Card size="small" style={{ background: '#fafafa', margin: 0 }}>
                <Space direction="vertical" size={4}>
                  <Text strong>详情:</Text>
                  <Text>{record.detail || '—'}</Text>
                  <div style={{ marginTop: 8, fontSize: 12, color: '#999' }}>
                    <strong>traceId:</strong> trace-{record.id}-9c4f5a · <strong>IP:</strong> 10.10.0.42 · <strong>UA:</strong> Chrome/120 macOS
                  </div>
                </Space>
              </Card>
            ),
          }}
          columns={[
            { title: '时间', dataIndex: 'occurredAt', width: 170, render: (v) => new Date(v).toLocaleString('zh-CN') },
            {
              title: '操作人', dataIndex: 'userName', width: 110,
              render: (v) => v === '[系统]' ? <Tag>系统</Tag> : <Text>{v}</Text>,
            },
            {
              title: '患者', dataIndex: 'patientName', width: 130,
              render: (v) => v ? <Tag color="blue">{v}</Tag> : <Text type="secondary">—</Text>,
            },
            { title: '操作', dataIndex: 'action', render: (v) => <strong>{v}</strong> },
            {
              title: '资源', width: 200,
              render: (_, r) => <Text type="secondary" style={{ fontSize: 12 }}><code>{r.resourceType}#{r.resourceId}</code></Text>,
            },
            {
              title: '结果', dataIndex: 'result', width: 80,
              render: (r) => <Tag color={r === 'success' ? 'success' : 'error'}>{r === 'success' ? '✓ 成功' : '✗ 失败'}</Tag>,
            },
          ]}
        />
      </Card>
    </PageContainer>
  );
}
