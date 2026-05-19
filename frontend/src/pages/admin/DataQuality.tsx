import { Card, Row, Col, Statistic, Table, Tag, Progress, Typography, Space, Button } from 'antd';
import { ArrowUpOutlined, ArrowDownOutlined, ReloadOutlined } from '@ant-design/icons';
import { Line } from '@ant-design/charts';
import { dataQualitySummary } from '@/mock';
import { PageContainer } from '@/components/PageContainer';

const { Text } = Typography;

export default function DataQuality() {
  const trendData = Array.from({ length: 30 }, (_, i) => ({
    date: `5-${String(i + 1).padStart(2, '0')}`,
    coverage: 0.92 + Math.random() * 0.06 - (i === 11 ? 0.08 : 0),
  }));

  return (
    <PageContainer
      title="数据质量看板"
      extra={<Button icon={<ReloadOutlined />}>刷新</Button>}
    >
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card>
            <Statistic
              title="字段覆盖率"
              value={dataQualitySummary.fieldCoverage.value * 100}
              precision={1} suffix="%"
              valueStyle={{ color: '#52c41a' }}
            />
            <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
              <ArrowUpOutlined style={{ color: '#52c41a' }} /> {(dataQualitySummary.fieldCoverage.trend * 100).toFixed(1)}% 周
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="字典命中率"
              value={dataQualitySummary.dictMatchRate.value * 100}
              precision={1} suffix="%"
              valueStyle={{ color: '#fa8c16' }}
            />
            <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
              <ArrowDownOutlined style={{ color: '#f5222d' }} /> {(Math.abs(dataQualitySummary.dictMatchRate.trend) * 100).toFixed(1)}% 周
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="解析失败率"
              value={dataQualitySummary.parseFailureRate.value * 100}
              precision={1} suffix="%"
              valueStyle={{ color: '#52c41a' }}
            />
            <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
              <ArrowUpOutlined style={{ color: '#fa8c16' }} /> {(dataQualitySummary.parseFailureRate.trend * 100).toFixed(1)}% 周
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title="Raw 留存" value={dataQualitySummary.rawStorageGb} suffix="GB" precision={1} />
          </Card>
        </Col>
      </Row>

      <Card title="按数据源" style={{ marginBottom: 16 }}>
        <Table
          size="middle"
          pagination={false}
          dataSource={dataQualitySummary.sources}
          rowKey="code"
          columns={[
            { title: '数据源', dataIndex: 'name', render: (v) => <strong>{v}</strong> },
            {
              title: '覆盖率', dataIndex: 'coverage', width: 180,
              render: (v) => <Progress percent={v * 100} size="small" format={(p) => `${p?.toFixed(0)}%`} />,
            },
            {
              title: '命中率', dataIndex: 'matchRate', width: 180,
              render: (v) => <Progress percent={v * 100} size="small" status={v > 0.9 ? 'success' : 'active'} format={(p) => `${p?.toFixed(0)}%`} />,
            },
            {
              title: '解析率', dataIndex: 'parseRate', width: 180,
              render: (v) => <Progress percent={v * 100} size="small" status={v > 0.95 ? 'success' : 'exception'} format={(p) => `${p?.toFixed(0)}%`} />,
            },
            { title: '今日量', dataIndex: 'todayCount', width: 120, render: (v) => v.toLocaleString() },
            {
              title: '状态', dataIndex: 'status', width: 100,
              render: (s) => (
                <Tag color={s === 'active' ? 'success' : s === 'paused' ? 'warning' : 'error'}>
                  {s === 'active' ? '🟢' : s === 'paused' ? '🟡' : '🔴'}{' '}
                  {s === 'active' ? '正常' : s === 'paused' ? '暂停' : '异常'}
                </Tag>
              ),
            },
          ]}
        />
      </Card>

      <Row gutter={16}>
        <Col span={14}>
          <Card title="字段命中率趋势 (近 30 天)">
            <Line
              data={trendData}
              xField="date"
              yField="coverage"
              height={260}
              smooth
              color="#1677ff"
              point={{ size: 3 }}
              yAxis={{
                min: 0.85, max: 1.0,
                label: { formatter: (v: any) => `${(Number(v) * 100).toFixed(0)}%` },
              }}
              annotations={[{
                type: 'text', position: ['2026-5-12', 0.86],
                content: '5-12 HIS 升级\n新增 SEX_CODE 字段',
                style: { fill: '#f5222d', fontSize: 11 },
              }]}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>
              整体: 94.2% (基线 95%) · 5-12 出现下降：HIS 升级新增 SEX_CODE 字段 · 5-15 修复后恢复
            </Text>
          </Card>
        </Col>
        <Col span={10}>
          <Card title="⚠️ 问题字段 Top 10">
            <Space direction="vertical" style={{ width: '100%' }} size={10}>
              {dataQualitySummary.topIssueFields.map((f) => (
                <div key={f.field} style={{ padding: 10, background: '#fafafa', borderRadius: 6, borderLeft: '3px solid #fa8c16' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <code style={{ fontWeight: 600 }}>{f.field}</code>
                    <Tag color={f.value === 0 ? 'error' : 'warning'}>{(f.value * 100).toFixed(0)}%</Tag>
                  </div>
                  <Text type="secondary" style={{ fontSize: 12 }}>{f.reason}</Text>
                  <div style={{ marginTop: 6 }}>
                    <Button size="small" type="link" style={{ padding: 0 }}>
                      {f.value === 0 ? '配置 →' : '优化 →'}
                    </Button>
                  </div>
                </div>
              ))}
            </Space>
          </Card>
        </Col>
      </Row>
    </PageContainer>
  );
}
