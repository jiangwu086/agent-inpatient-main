import { Card, Row, Col, Tag, Space, Button, Typography, Statistic, Badge, Tooltip } from 'antd';
import {
  PlusOutlined, SettingOutlined, ApiOutlined, FileSearchOutlined,
  PauseOutlined, ReloadOutlined, DatabaseOutlined, GlobalOutlined, FileOutlined,
} from '@ant-design/icons';
import { connectors } from '@/mock';
import { PageContainer } from '@/components/PageContainer';
import type { ConnectorItem } from '@/types';

const { Text } = Typography;

const statusConfig = {
  active:  { color: 'success', label: '🟢 运行中', badge: 'success' as const },
  paused:  { color: 'warning', label: '🟡 暂停', badge: 'warning' as const },
  error:   { color: 'error',   label: '🔴 错误', badge: 'error' as const },
};

const sourceTypeIcons = {
  db_pull: <DatabaseOutlined />,
  hl7_mllp: <ApiOutlined />,
  fhir_subscription: <ApiOutlined />,
  webhook: <GlobalOutlined />,
  file_watch: <FileOutlined />,
};

const sourceTypeLabels = {
  db_pull: 'PostgreSQL DB Pull',
  hl7_mllp: 'HL7 v2 MLLP 监听',
  fhir_subscription: 'FHIR Subscription',
  webhook: 'REST Webhook',
  file_watch: 'File Watch',
};

export default function ConnectorList() {
  return (
    <PageContainer
      title="数据接入 · Connector"
      subtitle="接入院内 HIS / LIS / PACS / 药库 等数据源"
      extra={<Button type="primary" icon={<PlusOutlined />}>新建 Connector</Button>}
    >
      {/* 概览 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card><Statistic title="总数据源" value={connectors.length} /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="运行中" value={connectors.filter((c) => c.status === 'active').length} valueStyle={{ color: '#52c41a' }} /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="异常" value={connectors.filter((c) => c.status === 'error').length} valueStyle={{ color: '#f5222d' }} /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="今日事件总量" value={connectors.reduce((s, c) => s + c.todayEvents, 0)} suffix="条" /></Card>
        </Col>
      </Row>

      <Space direction="vertical" style={{ width: '100%' }} size={12}>
        {connectors.map((c) => (
          <Card key={c.id} hoverable>
            <Row gutter={16} align="middle">
              <Col span={1}>
                <Badge status={statusConfig[c.status].badge} />
              </Col>
              <Col span={6}>
                <Space>
                  {sourceTypeIcons[c.sourceType]}
                  <div>
                    <strong style={{ fontSize: 15 }}>{c.name}</strong>
                    <div style={{ fontSize: 12, color: '#999' }}>{sourceTypeLabels[c.sourceType]}</div>
                  </div>
                </Space>
              </Col>
              <Col span={5}>
                <Text type="secondary" style={{ fontSize: 12, fontFamily: 'monospace' }}>
                  {c.endpoint}
                </Text>
              </Col>
              <Col span={4}>
                <div style={{ fontSize: 12 }}>最后同步:</div>
                <strong style={{ fontSize: 13 }}>
                  {c.status === 'error' ? (
                    <Text type="danger">{new Date(c.lastSyncAt).toLocaleString('zh-CN')}</Text>
                  ) : (
                    new Date(c.lastSyncAt).toLocaleString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                  )}
                </strong>
              </Col>
              <Col span={4}>
                <Space>
                  <Tooltip title={`今日 ${c.todayEvents} 条`}>
                    <Tag color="blue">{c.todayEvents.toLocaleString()} 条/今日</Tag>
                  </Tooltip>
                  <Tooltip title="成功率">
                    <Tag color={c.successRate > 0.95 ? 'success' : c.successRate > 0 ? 'warning' : 'error'}>
                      {(c.successRate * 100).toFixed(1)}%
                    </Tag>
                  </Tooltip>
                </Space>
              </Col>
              <Col span={4}>
                <Space>
                  <Button size="small" icon={<SettingOutlined />}>配置</Button>
                  <Button size="small" icon={<FileSearchOutlined />}>Mapping</Button>
                  <Button size="small" icon={c.status === 'active' ? <PauseOutlined /> : <ReloadOutlined />}>
                    {c.status === 'active' ? '暂停' : '重启'}
                  </Button>
                </Space>
              </Col>
            </Row>
            {c.errorMessage && (
              <div style={{ marginTop: 10, padding: 8, background: '#fff1f0', borderLeft: '3px solid #f5222d', fontSize: 12 }}>
                ⚠️ {c.errorMessage}
              </div>
            )}
          </Card>
        ))}
      </Space>
    </PageContainer>
  );
}
