import { Card, Row, Col, Descriptions, Tabs, Table, Tag, Space, Button, Avatar, Typography, Alert, Divider, Empty } from 'antd';
import {
  UserOutlined, ArrowLeftOutlined, MedicineBoxOutlined, FileTextOutlined,
  ExclamationCircleOutlined, PlayCircleOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { Line } from '@ant-design/charts';
import { patients } from '@/mock';
import { RiskTag } from '@/components/RiskTag';

const { Title, Text } = Typography;

export default function PatientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const patient = patients.find((p) => p.id === Number(id)) ?? patients[0];

  return (
    <div>
      {/* 顶部固定患者横幅 */}
      <Card style={{ marginBottom: 16 }} bodyStyle={{ padding: '16px 24px' }}>
        <Space align="center" size={16}>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>返回</Button>
          <Avatar size={48} icon={<UserOutlined />} style={{ background: patient.gender === 'male' ? '#1677ff' : '#eb2f96' }} />
          <div>
            <Title level={4} style={{ margin: 0 }}>
              {patient.name}
              <Tag style={{ marginLeft: 12 }}>{patient.gender === 'male' ? '男' : '女'}</Tag>
              <Tag>{patient.age} 岁</Tag>
              <Tag color="blue">床 {patient.bedNo}</Tag>
              <Tag color="cyan">{patient.deptName}</Tag>
            </Title>
            <Text type="secondary">
              入院 {patient.admittedAt.substring(0, 10)} ({patient.lengthOfStayDays} 天) · 主诊: {patient.primaryDiagnosis}
            </Text>
          </div>
          <div style={{ marginLeft: 'auto' }}>
            <RiskTag level={patient.riskLevel} />
          </div>
        </Space>
      </Card>

      <Row gutter={16}>
        {/* 左：基本信息 */}
        <Col span={10}>
          <Card title={<><FileTextOutlined /> 基本信息</>} style={{ marginBottom: 16 }} size="small">
            <Descriptions column={2} size="small">
              <Descriptions.Item label="身高">{patient.heightCm} cm</Descriptions.Item>
              <Descriptions.Item label="体重">{patient.weightKg} kg</Descriptions.Item>
              <Descriptions.Item label="BMI">{patient.bmi}</Descriptions.Item>
              <Descriptions.Item label="eGFR">
                {patient.egfr ? (
                  <span style={{ color: patient.egfr < 30 ? '#f5222d' : 'inherit' }}>
                    {patient.egfr} ml/min {patient.egfr < 30 && '⚠️'}
                  </span>
                ) : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="过敏" span={2}>
                {patient.allergies?.length ? patient.allergies.map((a) => <Tag key={a} color="red">{a}</Tag>) : '无'}
              </Descriptions.Item>
              <Descriptions.Item label="既往" span={2}>
                {patient.pastConditions?.join('，') ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="主诉" span={2}>
                {patient.chiefComplaint ?? '—'}
              </Descriptions.Item>
            </Descriptions>
          </Card>

          <Card title="🩺 当前诊断 (ICD-10)" size="small">
            <Space direction="vertical" style={{ width: '100%' }}>
              <div>
                <Tag color="red">主诊</Tag>
                <strong>I21.4</strong> 急性 NSTEMI
              </div>
              <div>
                <Tag>次诊</Tag>
                <strong>N18.3</strong> 慢性肾病 3 期
              </div>
              <div>
                <Tag>次诊</Tag>
                <strong>E11.9</strong> 2 型糖尿病
              </div>
            </Space>
          </Card>
        </Col>

        {/* 右：AI 监护提示 */}
        <Col span={14}>
          <Card
            title={<><ExclamationCircleOutlined style={{ color: '#fa8c16' }} /> AI 监护提示 (2)</>}
            extra={<Button size="small" icon={<PlayCircleOutlined />}>重新评估</Button>}
            style={{ marginBottom: 16 }}
          >
            <Alert
              type="error"
              showIcon
              message={<><strong>万古霉素剂量需调整</strong> <RiskTag level="high" size="small" /></>}
              description={
                <div style={{ marginTop: 6 }}>
                  eGFR 28，建议 1g q24h
                  <div style={{ marginTop: 6 }}>
                    <Button size="small" type="link" style={{ padding: 0 }}>查看依据</Button>
                    <Divider type="vertical" />
                    <Button size="small" type="link" style={{ padding: 0 }} onClick={() => navigate('/prescription-review/5001')}>立即处理 →</Button>
                  </div>
                </div>
              }
              style={{ marginBottom: 12 }}
            />
            <Alert
              type="warning"
              showIcon
              message={<><strong>阿托伐他汀 + 红霉素相互作用</strong> <RiskTag level="medium" size="small" /></>}
              description={
                <div style={{ marginTop: 6 }}>
                  建议替代克拉霉素
                  <div style={{ marginTop: 6 }}>
                    <Button size="small" type="link" style={{ padding: 0 }}>查看依据</Button>
                    <Divider type="vertical" />
                    <Button size="small" type="link" style={{ padding: 0 }}>立即处理 →</Button>
                  </div>
                </div>
              }
            />
            <div style={{ marginTop: 8, color: '#999', fontSize: 12 }}>上次评估：5 分钟前 · 智能体 抗菌药物审查 v3.2</div>
          </Card>
        </Col>
      </Row>

      {/* Tabs */}
      <Card style={{ marginTop: 16 }}>
        <Tabs
          defaultActiveKey="medications"
          items={[
            {
              key: 'medications', label: <><MedicineBoxOutlined /> 医嘱 ({patient.currentMedications?.length ?? 0})</>,
              children: (
                <Table
                  size="small"
                  rowKey="id"
                  pagination={false}
                  dataSource={patient.currentMedications ?? []}
                  columns={[
                    { title: '开始时间', dataIndex: 'startedAt', render: (v) => v.substring(5, 16) },
                    { title: '药品', dataIndex: 'drugName', render: (v) => <strong>{v}</strong> },
                    { title: '剂量', dataIndex: 'dosage' },
                    { title: '频次', dataIndex: 'frequency' },
                    { title: '给药途径', dataIndex: 'route' },
                    { title: '状态', dataIndex: 'status', render: (s) => <Tag color="processing">{s === 'active' ? '在用' : s}</Tag> },
                    {
                      title: 'AI', dataIndex: 'aiFlag', width: 200,
                      render: (flag, row: any) => flag ? (
                        <Space size={4}>
                          <RiskTag level={flag} size="small" />
                          <span style={{ fontSize: 12 }}>{row.aiNote}</span>
                        </Space>
                      ) : <Tag color="success">✓ 合理</Tag>,
                    },
                  ]}
                />
              ),
            },
            {
              key: 'labs', label: '检验 (32)',
              children: patient.observations?.length ? (
                <Row gutter={16}>
                  {patient.observations.map((obs) => {
                    const data = obs.values.map((v) => ({
                      date: v.observedAt.substring(5, 10),
                      value: v.value,
                      abnormal: !!v.abnormal,
                    }));
                    const last = obs.values[obs.values.length - 1];
                    return (
                      <Col span={8} key={obs.code}>
                        <Card size="small" type="inner" title={
                          <Space>
                            <strong>{obs.label}</strong>
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              当前 {last.value} {last.unit}
                              {last.abnormal && (last.abnormal === 'high' ? ' ↑' : ' ↓')}
                            </Text>
                          </Space>
                        }>
                          <Line
                            data={data}
                            xField="date"
                            yField="value"
                            height={140}
                            point={{ size: 4, shape: 'circle' }}
                            color="#1677ff"
                            yAxis={{ label: { formatter: (v: any) => `${v}` } }}
                          />
                        </Card>
                      </Col>
                    );
                  })}
                </Row>
              ) : <Empty />,
            },
            { key: 'imaging', label: '影像', children: <Empty description="V2 阶段开发" /> },
            { key: 'notes', label: '病历', children: <Empty description="V2 阶段开发" /> },
            { key: 'history', label: '用药史', children: <Empty description="V2 阶段开发" /> },
            { key: 'timeline', label: '时间轴', children: <Empty description="V2 阶段开发" /> },
          ]}
        />
      </Card>

      <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
        <Button type="primary" icon={<PlayCircleOutlined />}>运行智能体</Button>
        <Button>生成出院教育</Button>
        <Button>上报 ADR</Button>
        <Button>加入群组</Button>
      </div>
    </div>
  );
}
