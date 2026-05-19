import { Card, Row, Col, Tag, Space, Button, Tabs, Typography, Progress, Avatar, Divider } from 'antd';
import { PlusOutlined, PlayCircleOutlined, EditOutlined, BellOutlined } from '@ant-design/icons';
import { cohorts } from '@/mock';
import { PageContainer } from '@/components/PageContainer';
import { useNavigate } from 'react-router-dom';

const { Text } = Typography;

export default function CohortList() {
  const navigate = useNavigate();

  const renderCard = (c: typeof cohorts[number]) => (
    <Card
      key={c.id}
      title={
        <Space>
          <span>{c.type === 'static' ? '📁' : '📌'}</span>
          <strong>{c.name}</strong>
          {c.isSubscribed && <Tag color="processing" icon={<BellOutlined />}>已订阅</Tag>}
        </Space>
      }
      extra={
        <Space>
          <Button type="primary" size="small" icon={<PlayCircleOutlined />}>立即执行</Button>
          <Button size="small" icon={<EditOutlined />}>编辑</Button>
        </Space>
      }
      style={{ marginBottom: 12 }}
      hoverable
      onClick={() => navigate('/cohorts/' + c.id)}
    >
      <div style={{ color: '#666', marginBottom: 12 }}>{c.description}</div>
      <Space wrap size={[8, 8]} style={{ marginBottom: 12 }}>
        <Tag color="default">{c.type === 'dynamic' ? '动态' : '静态'}</Tag>
        <Tag>共 {c.memberCount} 人</Tag>
        <Tag color="error">🔴 {c.riskDistribution.high}</Tag>
        <Tag color="warning">🟠 {c.riskDistribution.medium}</Tag>
        <Tag color="gold">🟡 {c.riskDistribution.low}</Tag>
        <Tag color="success">🟢 {c.riskDistribution.normal}</Tag>
      </Space>
      <Progress
        percent={Math.round((c.riskDistribution.high + c.riskDistribution.medium) / c.memberCount * 100)}
        status="active"
        size="small"
        format={(p) => `需关注 ${p}%`}
      />
      <Divider style={{ margin: '12px 0' }} />
      <Space style={{ fontSize: 12, color: '#999' }}>
        <Avatar size="small">{c.ownerName.charAt(0)}</Avatar>
        <span>{c.ownerName}</span>
        <span>·</span>
        <span>订阅 {c.subscriberCount ?? 0} 人</span>
        <span>·</span>
        <span>最后跑: {new Date(c.lastRefreshedAt).toLocaleString('zh-CN', { hour: '2-digit', minute: '2-digit', month: '2-digit', day: '2-digit' })}</span>
      </Space>
    </Card>
  );

  return (
    <PageContainer
      title="患者群组"
      extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/cohorts/new')}>创建群组</Button>}
    >
      <Tabs
        items={[
          { key: 'mine', label: '我创建的 (3)', children: <div>{cohorts.filter((c) => c.ownerName === '张药师').map(renderCard)}</div> },
          { key: 'subscribed', label: '我订阅的 (2)', children: <div>{cohorts.filter((c) => c.isSubscribed).map(renderCard)}</div> },
          { key: 'dept', label: '科室共享 (4)', children: <div>{cohorts.filter((c) => c.visibility !== 'private').map(renderCard)}</div> },
          { key: 'all', label: '全部', children: <div>{cohorts.map(renderCard)}</div> },
        ]}
      />
    </PageContainer>
  );
}
