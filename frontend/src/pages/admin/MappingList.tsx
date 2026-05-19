import { Card, Table, Tag, Space, Button, Progress, Typography } from 'antd';
import { PlusOutlined, EditOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '@/components/PageContainer';

const { Text } = Typography;

const mappings = [
  { id: 1, sourceName: '协和-HIS-主库', targetResource: 'patient',              version: 12, status: 'active',   coverage: 0.94, lastUpdated: '2026-05-18T08:30:00Z' },
  { id: 2, sourceName: '协和-HIS-主库', targetResource: 'encounter',            version: 5,  status: 'active',   coverage: 0.98, lastUpdated: '2026-05-17T14:20:00Z' },
  { id: 3, sourceName: '协和-HIS-主库', targetResource: 'medication_request',   version: 8,  status: 'active',   coverage: 0.91, lastUpdated: '2026-05-18T08:30:00Z' },
  { id: 4, sourceName: '协和-HIS-主库', targetResource: 'condition',            version: 4,  status: 'active',   coverage: 0.96, lastUpdated: '2026-05-15T11:00:00Z' },
  { id: 5, sourceName: '协和-LIS-检验', targetResource: 'observation',          version: 6,  status: 'active',   coverage: 0.93, lastUpdated: '2026-05-16T10:15:00Z' },
  { id: 6, sourceName: '协和-LIS-检验', targetResource: 'diagnostic_report',    version: 2,  status: 'draft',    coverage: 0.78, lastUpdated: '2026-05-18T09:00:00Z' },
  { id: 7, sourceName: '协和-药库',     targetResource: 'medication_administration', version: 1, status: 'draft', coverage: 0.62, lastUpdated: '2026-05-17T16:45:00Z' },
];

const resourceLabels: Record<string, string> = {
  patient: '患者',
  encounter: '就诊',
  condition: '诊断',
  medication_request: '医嘱',
  medication_administration: '给药执行',
  observation: '检验',
  diagnostic_report: '报告',
};

export default function MappingList() {
  const navigate = useNavigate();
  return (
    <PageContainer
      title="Mapping 配置"
      subtitle="字段映射配置（核心 IP - 每家医院实施成本的决定因素）"
      extra={<Button type="primary" icon={<PlusOutlined />}>新建 Mapping</Button>}
    >
      <Card>
        <Table
          dataSource={mappings}
          rowKey="id"
          pagination={false}
          columns={[
            { title: '数据源', dataIndex: 'sourceName', render: (v) => <strong>{v}</strong> },
            {
              title: '目标资源', dataIndex: 'targetResource',
              render: (v) => <Space><Tag color="blue">{resourceLabels[v] ?? v}</Tag><Text type="secondary" style={{ fontSize: 11 }}><code>{v}</code></Text></Space>,
            },
            { title: '版本', dataIndex: 'version', width: 80, render: (v) => <Tag>v{v}</Tag> },
            {
              title: '状态', dataIndex: 'status', width: 100,
              render: (s) => <Tag color={s === 'active' ? 'success' : 'processing'}>{s === 'active' ? '已发布' : '草稿'}</Tag>,
            },
            {
              title: '字段命中率', dataIndex: 'coverage', width: 200,
              render: (v) => <Progress percent={Math.round(v * 100)} size="small" status={v > 0.9 ? 'success' : 'active'} />,
            },
            {
              title: '最后更新', dataIndex: 'lastUpdated', width: 160,
              render: (v) => new Date(v).toLocaleString('zh-CN'),
            },
            {
              title: '操作', width: 180,
              render: (_, r) => (
                <Space>
                  <Button size="small" type="link" icon={<EditOutlined />} onClick={() => navigate(`/admin/mappings/${r.id}`)}>编辑</Button>
                  <Button size="small" type="link">测试</Button>
                  <Button size="small" type="link">历史版本</Button>
                </Space>
              ),
            },
          ]}
        />
      </Card>
    </PageContainer>
  );
}
