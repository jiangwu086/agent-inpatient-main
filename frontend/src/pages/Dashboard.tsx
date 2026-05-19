import { Card, Row, Col, Statistic, List, Space, Tag, Typography, Progress, Button } from 'antd';
import {
  ArrowUpOutlined, ArrowDownOutlined, RightOutlined,
  AlertOutlined, MonitorOutlined, EyeOutlined, CheckCircleOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { Column } from '@ant-design/charts';
import { dashboardSummary, highPriorityTodos, cohorts, currentUser } from '@/mock';
import { RiskTag } from '@/components/RiskTag';
import { PageContainer } from '@/components/PageContainer';

const { Text } = Typography;

export default function Dashboard() {
  const navigate = useNavigate();
  const today = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

  const subscribedCohorts = cohorts.filter((c) => c.isSubscribed).slice(0, 3);

  return (
    <PageContainer
      title={`早上好，${currentUser.displayName}！`}
      subtitle={today}
    >
      {/* 四个数字卡片 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card>
            <Statistic
              title={<span><AlertOutlined style={{ color: '#f5222d' }} /> 待审方</span>}
              value={dashboardSummary.pendingReviewCount}
              valueStyle={{ color: '#f5222d', fontSize: 28 }}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#999' }}>
              <ArrowUpOutlined style={{ color: '#f5222d' }} /> 比昨日 +3
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title={<span><MonitorOutlined style={{ color: '#fa8c16' }} /> 待监护</span>}
              value={dashboardSummary.pendingMonitoringCount}
              valueStyle={{ color: '#fa8c16', fontSize: 28 }}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#999' }}>
              <ArrowUpOutlined style={{ color: '#fa8c16' }} /> 比昨日 +12
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title={<span><EyeOutlined style={{ color: '#fadb14' }} /> 待复核</span>}
              value={dashboardSummary.pendingDoubleCheckCount}
              valueStyle={{ color: '#fadb14', fontSize: 28 }}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#999' }}>
              <ArrowDownOutlined style={{ color: '#52c41a' }} /> 比昨日 -2
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title={<span><CheckCircleOutlined style={{ color: '#52c41a' }} /> 今日完成</span>}
              value={dashboardSummary.todayCompletedCount}
              valueStyle={{ color: '#52c41a', fontSize: 28 }}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#999' }}>
              全院前 12%
            </div>
          </Card>
        </Col>
      </Row>

      {/* 高优先级 + 周工作量 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={14}>
          <Card
            title={<span>🚨 高优先级待办 ({highPriorityTodos.length})</span>}
            extra={<Button type="link" onClick={() => navigate('/prescription-review')}>查看全部 <RightOutlined /></Button>}
            bodyStyle={{ padding: 0 }}
          >
            <List
              dataSource={highPriorityTodos}
              renderItem={(item) => (
                <List.Item
                  style={{ padding: '14px 24px' }}
                  actions={[
                    <Button type="primary" danger size="small" onClick={() => navigate(`/prescription-review/${item.id}`)}>
                      立即处理
                    </Button>,
                  ]}
                >
                  <List.Item.Meta
                    avatar={<RiskTag level={item.riskLevel} />}
                    title={<>{item.patientName} · 床{item.bedNo} · <strong>{item.drugName}</strong></>}
                    description={
                      <Space>
                        <span>{item.reason}</span>
                        <Tag icon={<ClockCircleOutlined />} color="default">{item.submittedAgo}</Tag>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col span={10}>
          <Card title="📊 本周工作量">
            <Column
              data={dashboardSummary.weeklyChart.flatMap((d) => [
                { date: d.date, type: '已审', count: d.reviewed },
                { date: d.date, type: '高危拦截', count: d.flagged },
              ])}
              xField="date"
              yField="count"
              seriesField="type"
              isGroup
              color={['#1677ff', '#f5222d']}
              height={220}
              legend={{ position: 'top' }}
              columnStyle={{ radius: [3, 3, 0, 0] }}
            />
          </Card>
        </Col>
      </Row>

      {/* 我订阅的群组 */}
      <Card
        title="📌 我订阅的群组（自动跑）"
        extra={<Button type="link" onClick={() => navigate('/cohorts')}>管理 <RightOutlined /></Button>}
      >
        <Row gutter={16}>
          {subscribedCohorts.map((c) => (
            <Col span={8} key={c.id}>
              <Card type="inner" hoverable onClick={() => navigate('/cohorts')}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{c.name}</div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  当前 <strong>{c.memberCount}</strong> 人 · 最后跑 {new Date(c.lastRefreshedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                </Text>
                <div style={{ marginTop: 8 }}>
                  <Space size={4}>
                    <Tag color="error">🔴 {c.riskDistribution.high}</Tag>
                    <Tag color="warning">🟠 {c.riskDistribution.medium}</Tag>
                    <Tag color="gold">🟡 {c.riskDistribution.low}</Tag>
                    <Tag color="success">🟢 {c.riskDistribution.normal}</Tag>
                  </Space>
                </div>
                <Progress
                  percent={Math.round((c.riskDistribution.high + c.riskDistribution.medium) / c.memberCount * 100)}
                  size="small"
                  status="active"
                  format={(p) => <Text style={{ fontSize: 11 }}>{`需关注 ${p}%`}</Text>}
                  style={{ marginTop: 8 }}
                />
              </Card>
            </Col>
          ))}
        </Row>
      </Card>
    </PageContainer>
  );
}
