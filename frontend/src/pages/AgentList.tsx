import { Card, Row, Col, Tag, Space, Button, Typography, Statistic, Progress } from 'antd';
import { PlusOutlined, EditOutlined, HistoryOutlined, EllipsisOutlined } from '@ant-design/icons';
import { agents } from '@/mock';
import { PageContainer } from '@/components/PageContainer';
import type { AgentItem } from '@/types';

const { Text } = Typography;

function statusTag(s: AgentItem['status'], canaryPct?: number) {
  const cfg: Record<AgentItem['status'], { color: string; label: string }> = {
    active:   { color: 'success',    label: '✓ 已启用' },
    canary:   { color: 'processing', label: `灰度 ${canaryPct}%` },
    testing:  { color: 'warning',    label: '⚠ 测试中' },
    draft:    { color: 'default',    label: '○ 草稿' },
    paused:   { color: 'default',    label: '⏸ 暂停' },
    archived: { color: 'default',    label: '已归档' },
  };
  return <Tag color={cfg[s].color}>{cfg[s].label}</Tag>;
}

export default function AgentList() {
  return (
    <PageContainer
      title="智能体"
      extra={<Button type="primary" icon={<PlusOutlined />}>新建智能体</Button>}
    >
      <Card style={{ marginBottom: 16 }}>
        <Space>
          <span>分类:</span>
          <Tag color="blue">全部 ({agents.length})</Tag>
          <Tag>审方 ({agents.filter((a) => a.category === '审方').length})</Tag>
          <Tag>监护 ({agents.filter((a) => a.category === '监护').length})</Tag>
          <Tag>教育 ({agents.filter((a) => a.category === '教育').length})</Tag>
        </Space>
      </Card>

      <Row gutter={[16, 16]}>
        {agents.map((a) => (
          <Col span={8} key={a.id}>
            <Card
              hoverable
              title={
                <Space>
                  <strong>{a.name}</strong>
                  <Text type="secondary" style={{ fontSize: 12 }}>v{a.currentVersion}</Text>
                </Space>
              }
              extra={statusTag(a.status, a.canaryPct)}
              actions={[
                <Space><EditOutlined /> 编辑</Space>,
                <Space><HistoryOutlined /> 历史</Space>,
                <EllipsisOutlined />,
              ]}
            >
              <div style={{ marginBottom: 8, fontSize: 12, color: '#666' }}>
                <Tag>{a.category}</Tag>
                <Tag>{a.triggerTypes[0] === 'event' ? '事件触发' : a.triggerTypes[0] === 'cohort' ? '群组' : '手动'}</Tag>
              </div>
              <div style={{ fontSize: 12, color: '#999', marginBottom: 12 }}>
                模型: {a.model}<br/>
                工具: {a.toolCount} 个 Skill
              </div>
              <Row gutter={8}>
                <Col span={8}>
                  <Statistic title="7天调用" value={a.invocations7d} valueStyle={{ fontSize: 16 }} />
                </Col>
                <Col span={8}>
                  <Statistic
                    title="采纳率"
                    value={a.acceptanceRate ? a.acceptanceRate * 100 : 0}
                    suffix="%"
                    precision={0}
                    valueStyle={{ fontSize: 16, color: a.acceptanceRate ? '#52c41a' : '#999' }}
                  />
                </Col>
                <Col span={8}>
                  <Statistic
                    title="平均耗时"
                    value={a.avgDurationMs ? (a.avgDurationMs / 1000).toFixed(1) : 0}
                    suffix="s"
                    valueStyle={{ fontSize: 16 }}
                  />
                </Col>
              </Row>
              {a.status === 'canary' && (
                <Progress percent={a.canaryPct} size="small" style={{ marginTop: 12 }} format={(p) => `灰度 ${p}%`} />
              )}
            </Card>
          </Col>
        ))}
        <Col span={8}>
          <Card hoverable style={{ minHeight: 280, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ textAlign: 'center', color: '#999' }}>
              <PlusOutlined style={{ fontSize: 32, marginBottom: 8 }} />
              <div>+ 创建智能体</div>
            </div>
          </Card>
        </Col>
      </Row>
    </PageContainer>
  );
}
