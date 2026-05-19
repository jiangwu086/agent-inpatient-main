import { Card, Row, Col, Table, Tag, Space, Button, Tabs, Input, Progress, Typography } from 'antd';
import { ThunderboltOutlined, ImportOutlined, PlusOutlined } from '@ant-design/icons';
import { dictionaryEntries } from '@/mock';
import { PageContainer } from '@/components/PageContainer';

const { Text } = Typography;

const dicts = [
  { code: 'drug',  name: '药品字典', total: 1248, matched: 1156, label: '院内 medCode ↔ 国家药品本位码 ↔ ATC' },
  { code: 'icd10', name: 'ICD-10 诊断', total: 8234, matched: 8088, label: '院内 ↔ ICD-10 标准' },
  { code: 'dept',  name: '科室字典', total: 87, matched: 87, label: '院内科室 ↔ 标准科室分类' },
  { code: 'loinc', name: '检验项目 LOINC', total: 562, matched: 521, label: '院内 LIS 码 ↔ LOINC' },
];

const statusConfig = {
  auto:             { color: 'success', label: '✓ 自动' },
  human_confirmed:  { color: 'blue',    label: '👤 人工确认' },
  rejected:         { color: 'error',   label: '✗ 已拒绝' },
  unmatched:        { color: 'warning', label: '⚠ 待匹配' },
};

export default function DictionaryList() {
  return (
    <PageContainer
      title="字典对齐"
      subtitle="将院内编码对齐到国家标准 (药品本位码 / ICD-10 / LOINC)"
      extra={
        <Space>
          <Button icon={<ImportOutlined />}>Excel 导入</Button>
          <Button type="primary" icon={<ThunderboltOutlined />}>LLM 自动匹配</Button>
        </Space>
      }
    >
      <Row gutter={16} style={{ marginBottom: 16 }}>
        {dicts.map((d) => (
          <Col span={6} key={d.code}>
            <Card size="small" hoverable>
              <div style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>{d.label}</div>
              <div style={{ fontWeight: 600, fontSize: 16 }}>{d.name}</div>
              <div style={{ marginTop: 8 }}>
                <Progress
                  percent={Math.round((d.matched / d.total) * 100)}
                  size="small"
                  format={(p) => <span style={{ fontSize: 11 }}>{p}%</span>}
                />
                <Text type="secondary" style={{ fontSize: 11 }}>{d.matched} / {d.total} 已对齐</Text>
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <Card>
        <Tabs
          tabBarExtraContent={
            <Space>
              <Input.Search placeholder="搜索源编码 / 标准编码" style={{ width: 280 }} />
              <Button icon={<PlusOutlined />}>新增条目</Button>
            </Space>
          }
          items={[
            { key: 'drug', label: '药品字典 (1248)' },
            { key: 'icd10', label: 'ICD-10 (8234)' },
            { key: 'dept', label: '科室 (87)' },
            { key: 'loinc', label: 'LOINC (562)' },
          ]}
        />

        <Table
          size="middle"
          dataSource={dictionaryEntries.filter((e) => e.dictCode === 'drug').concat(dictionaryEntries.filter((e) => e.dictCode !== 'drug'))}
          rowKey="id"
          pagination={{ pageSize: 20 }}
          columns={[
            { title: '院内编码', dataIndex: 'sourceCode', width: 120, render: (v) => <code>{v}</code> },
            { title: '院内名称', dataIndex: 'sourceLabel' },
            {
              title: '标准编码', dataIndex: 'standardCode', width: 140,
              render: (v) => v ? <code style={{ color: '#52c41a' }}>{v}</code> : <Text type="warning">未对齐</Text>,
            },
            { title: '标准名称', dataIndex: 'standardLabel', render: (v) => v ?? <Text type="secondary">—</Text> },
            {
              title: '置信度', dataIndex: 'confidence', width: 100,
              render: (v) => v != null ? (
                <Tag color={v > 0.9 ? 'success' : v > 0.7 ? 'warning' : 'error'}>{(v * 100).toFixed(0)}%</Tag>
              ) : <Text type="secondary">—</Text>,
            },
            {
              title: '状态', dataIndex: 'matchStatus', width: 120,
              render: (s: keyof typeof statusConfig) => <Tag color={statusConfig[s].color}>{statusConfig[s].label}</Tag>,
            },
            {
              title: '操作', width: 140,
              render: (_, r: any) => (
                <Space>
                  <Button size="small" type="link">确认</Button>
                  <Button size="small" type="link">改</Button>
                  {r.matchStatus === 'unmatched' && <Button size="small" type="link" danger>跳过</Button>}
                </Space>
              ),
            },
          ]}
        />
      </Card>
    </PageContainer>
  );
}
