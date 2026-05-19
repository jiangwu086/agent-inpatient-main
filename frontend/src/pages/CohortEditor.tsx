import { Card, Form, Input, Radio, Select, Space, Button, Tag, Typography, Divider, Row, Col, Statistic } from 'antd';
import { ArrowLeftOutlined, PlusOutlined, CloseOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '@/components/PageContainer';

const { Text } = Typography;

export default function CohortEditor() {
  const navigate = useNavigate();

  return (
    <PageContainer
      title="创建群组"
      breadcrumb={[{ title: '患者群组', href: '/cohorts' }, { title: '创建' }]}
    >
      <Form layout="vertical" initialValues={{
        name: 'eGFR<60 + 抗菌药物使用',
        type: 'dynamic',
        refresh: '30min',
      }}>
        <Card title="基本信息" style={{ marginBottom: 16 }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="名称" name="name" required>
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="描述" name="description">
                <Input placeholder="可选" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="类型" name="type">
                <Radio.Group>
                  <Radio value="dynamic">动态群组（条件匹配，自动更新）</Radio>
                  <Radio value="static">静态群组（一次性快照）</Radio>
                </Radio.Group>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="刷新频率" name="refresh">
                <Radio.Group>
                  <Radio value="30min">每 30 分钟</Radio>
                  <Radio value="daily">每天 7:00</Radio>
                  <Radio value="manual">仅手动</Radio>
                </Radio.Group>
              </Form.Item>
            </Col>
          </Row>
        </Card>

        <Card
          title={<>筛选条件 <Tag color="processing">实时预览中…</Tag></>}
          extra={<Space><Button size="small" icon={<PlusOutlined />}>添加条件</Button><Button size="small" icon={<PlusOutlined />}>添加条件组</Button></Space>}
          style={{ marginBottom: 16 }}
        >
          <Card type="inner" size="small" style={{ background: '#fafafa' }}>
            <Radio.Group defaultValue="and" style={{ marginBottom: 12 }}>
              <Radio value="and">全部满足 (AND)</Radio>
              <Radio value="or">任一满足 (OR)</Radio>
            </Radio.Group>

            <Space direction="vertical" style={{ width: '100%' }} size={8}>
              <div style={{ background: 'white', padding: 8, borderRadius: 4 }}>
                <Space>
                  <Tag>入院状态</Tag>
                  <Select defaultValue="in_progress" style={{ width: 120 }} options={[
                    { value: 'in_progress', label: '在院' },
                    { value: 'discharged', label: '已出院' },
                  ]} />
                  <Button size="small" type="text" icon={<CloseOutlined />} />
                </Space>
              </div>

              <div style={{ background: 'white', padding: 8, borderRadius: 4 }}>
                <Space>
                  <Tag>科室</Tag>
                  <Select mode="multiple" defaultValue={['cardio', 'nephro']} style={{ width: 220 }} options={[
                    { value: 'cardio', label: '心血管内科' },
                    { value: 'nephro', label: '肾内科' },
                    { value: 'icu', label: 'ICU' },
                  ]} />
                  <Button size="small" type="text" icon={<CloseOutlined />} />
                </Space>
              </div>

              <div style={{ background: 'white', padding: 8, borderRadius: 4 }}>
                <Space>
                  <Tag>检验.eGFR</Tag>
                  <Select defaultValue="lt" style={{ width: 80 }} options={[
                    { value: 'lt', label: '<' },
                    { value: 'gt', label: '>' },
                    { value: 'between', label: '在…之间' },
                  ]} />
                  <Input defaultValue="60" style={{ width: 80 }} />
                  <Text>最近</Text>
                  <Select defaultValue="7d" style={{ width: 80 }} options={[
                    { value: '7d', label: '7 天' },
                    { value: '30d', label: '30 天' },
                  ]} />
                  <Text>内</Text>
                  <Button size="small" type="text" icon={<CloseOutlined />} />
                </Space>
              </div>

              <div style={{ background: 'white', padding: 8, borderRadius: 4 }}>
                <Space>
                  <Tag>当前用药</Tag>
                  <Text>包含 ATC =</Text>
                  <Select defaultValue="J01" style={{ width: 200 }} options={[
                    { value: 'J01', label: 'J01 (抗菌药)' },
                    { value: 'B01', label: 'B01 (抗血栓)' },
                  ]} />
                  <Button size="small" type="text" icon={<CloseOutlined />} />
                </Space>
              </div>

              <Card type="inner" size="small" style={{ background: '#fff7e6', borderLeft: '3px solid #fa8c16' }}>
                <Radio.Group defaultValue="or" size="small" style={{ marginBottom: 8 }}>
                  <Radio value="and">全部满足 (AND)</Radio>
                  <Radio value="or">任一满足 (OR)</Radio>
                </Radio.Group>
                <Space direction="vertical" size={6} style={{ width: '100%' }}>
                  <Space>
                    <Tag>诊断 ICD-10</Tag>
                    <Select defaultValue="N18" style={{ width: 160 }} options={[{ value: 'N18', label: 'N18 (慢性肾病)' }]} />
                  </Space>
                  <Space>
                    <Tag>既往史</Tag>
                    <Input defaultValue='包含 "肾功能不全"' style={{ width: 200 }} />
                  </Space>
                </Space>
              </Card>
            </Space>
          </Card>
        </Card>

        <Card title="实时预览" style={{ marginBottom: 16 }}>
          <Row gutter={32} align="middle">
            <Col><Statistic title="当前匹配" value={12} suffix="人" valueStyle={{ color: '#1677ff' }} /></Col>
            <Col><Divider type="vertical" /></Col>
            <Col>
              <Space direction="vertical" size={4}>
                <Text type="secondary">床位分布</Text>
                <Space><Tag>心内 5</Tag><Tag>肾内 7</Tag></Space>
              </Space>
            </Col>
            <Col><Divider type="vertical" /></Col>
            <Col>
              <Space direction="vertical" size={4}>
                <Text type="secondary">年龄分布</Text>
                <Space size={4}>
                  <Tag>60-70: 4</Tag><Tag>70-80: 6</Tag><Tag>{'>80'}: 2</Tag>
                </Space>
              </Space>
            </Col>
            <Col flex="auto" style={{ textAlign: 'right' }}>
              <Button>查看名单</Button>
            </Col>
          </Row>
        </Card>

        <div style={{ textAlign: 'right' }}>
          <Space>
            <Button onClick={() => navigate('/cohorts')}>取消</Button>
            <Button>保存草稿</Button>
            <Button type="primary">创建并执行</Button>
          </Space>
        </div>
      </Form>
    </PageContainer>
  );
}
