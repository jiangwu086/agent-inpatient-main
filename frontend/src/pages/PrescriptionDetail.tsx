import { Card, Row, Col, Descriptions, Tag, Space, Button, Radio, Input, Checkbox, Typography, Alert, Divider, message } from 'antd';
import {
  ArrowLeftOutlined, LeftOutlined, RightOutlined, RobotOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { prescriptionReviews, patients } from '@/mock';
import { RiskTag } from '@/components/RiskTag';
import type { AiFinding } from '@/types';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

export default function PrescriptionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const review = prescriptionReviews.find((r) => r.id === Number(id)) ?? prescriptionReviews[0];
  const patient = patients.find((p) => p.id === review.patientId) ?? patients[0];

  const [decision, setDecision] = useState<'approve' | 'amend' | 'reject'>('amend');
  const [note, setNote] = useState(decision === 'amend' ? '接受 AI 建议' : '');

  const submit = () => {
    message.success('决策已提交');
    setTimeout(() => navigate('/prescription-review'), 500);
  };

  return (
    <div>
      {/* 顶栏 */}
      <Card style={{ marginBottom: 16 }} bodyStyle={{ padding: '8px 16px' }}>
        <Space style={{ width: '100%', justifyContent: 'space-between' }}>
          <Space>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/prescription-review')}>审方工作台</Button>
            <Text type="secondary">第 1 / 12 条</Text>
          </Space>
          <Space>
            <Button icon={<LeftOutlined />} size="small">上一条</Button>
            <Button icon={<RightOutlined />} size="small">下一条</Button>
            <Text type="secondary" style={{ fontSize: 12 }}>⌨ 快捷键: y n r</Text>
          </Space>
        </Space>
      </Card>

      <Row gutter={16}>
        {/* 左 - 患者断面 */}
        <Col span={14}>
          <Card title="👤 患者断面" style={{ marginBottom: 16 }}>
            <Title level={4} style={{ margin: 0 }}>
              {patient.name}
              <Tag style={{ marginLeft: 8 }}>男 {patient.age}</Tag>
              <Tag color="blue">床 {patient.bedNo}</Tag>
              <Tag color="cyan">{patient.deptName}</Tag>
            </Title>
            <Text type="secondary">
              入院 {patient.lengthOfStayDays} 天 · 主诊: {patient.primaryDiagnosis}
            </Text>

            <Divider style={{ margin: '12px 0' }} />

            <div style={{ marginBottom: 12 }}>
              <Text strong>📑 本次医嘱：</Text>
              <div style={{ fontSize: 16, fontWeight: 600, margin: '4px 0' }}>
                {review.drugName} {review.dosageText} × 7d
              </div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                开方 {review.prescriberName} · {new Date(review.submittedAt).toLocaleString('zh-CN')}
              </Text>
            </div>

            <Divider style={{ margin: '12px 0' }} />

            <Text strong>💊 当前在用</Text>
            <ul style={{ margin: '6px 0', paddingLeft: 20 }}>
              {patient.currentMedications?.slice(1).map((m) => (
                <li key={m.id} style={{ fontSize: 13 }}>
                  {m.drugName} {m.dosage} {m.frequency} {m.route}
                </li>
              ))}
            </ul>

            <Divider style={{ margin: '12px 0' }} />

            <Text strong>🚫 过敏：</Text>{' '}
            {patient.allergies?.map((a) => <Tag key={a} color="red">{a}</Tag>)}

            <Divider style={{ margin: '12px 0' }} />

            <Text strong>🧪 关键检验（近 24h）</Text>
            <Descriptions size="small" column={2} style={{ marginTop: 8 }}>
              <Descriptions.Item label="eGFR">
                <span style={{ color: '#f5222d' }}>28 ml/min ⚠️</span>
              </Descriptions.Item>
              <Descriptions.Item label="Scr">285 μmol/L ↑</Descriptions.Item>
              <Descriptions.Item label="K+"><span style={{ color: '#fa8c16' }}>5.1 mmol/L ↑</span></Descriptions.Item>
              <Descriptions.Item label="Hb">128 g/L</Descriptions.Item>
            </Descriptions>

            <Divider style={{ margin: '12px 0' }} />

            <Text strong>📈 eGFR 趋势</Text>
            <div style={{ marginTop: 4, fontSize: 13, fontFamily: 'monospace' }}>
              45 → 42 → 35 → 32 → <span style={{ color: '#f5222d', fontWeight: 600 }}>28 ↓↓</span>
            </div>

            <div style={{ marginTop: 16 }}>
              <Button size="small" onClick={() => navigate(`/patients/${patient.id}`)}>查看完整患者档案 →</Button>
            </div>
          </Card>
        </Col>

        {/* 右 - AI 意见 + 决策 */}
        <Col span={10}>
          <Card
            title={<><RobotOutlined /> AI 审查意见</>}
            extra={<RiskTag level={review.aiRiskLevel} />}
            style={{ marginBottom: 16 }}
          >
            {review.aiFindings.map((f: AiFinding, i: number) => (
              <Alert
                key={i}
                type={f.level === 'high' ? 'error' : f.level === 'medium' ? 'warning' : 'info'}
                showIcon
                style={{ marginBottom: 12 }}
                message={<strong>{f.title}</strong>}
                description={
                  <div>
                    <Paragraph style={{ marginBottom: 6, whiteSpace: 'pre-line' }}>{f.detail}</Paragraph>
                    {f.evidence && (
                      <div style={{ background: '#fafafa', padding: 8, borderLeft: '3px solid #1677ff', fontSize: 12 }}>
                        📎 <strong>{f.evidence.source}</strong>{f.evidence.page && ` · 第 ${f.evidence.page} 页`}
                        <div style={{ fontStyle: 'italic', marginTop: 4 }}>"{f.evidence.quote}"</div>
                      </div>
                    )}
                  </div>
                }
              />
            ))}

            <Card type="inner" size="small" style={{ background: '#f6ffed' }}>
              <Text strong style={{ color: '#52c41a' }}>✅ 建议方案</Text>
              <div style={{ marginTop: 4 }}>{review.aiSuggestion}</div>
            </Card>

            <div style={{ marginTop: 12, fontSize: 11, color: '#999' }}>
              本意见生成耗时 2.3s · 智能体: 抗菌药物审查 v3.2 · 模型: Qwen2.5-32B
            </div>
          </Card>

          {/* 决策面板 */}
          <Card title="⚖️ 我的决策">
            <Radio.Group value={decision} onChange={(e) => setDecision(e.target.value)}>
              <Space direction="vertical">
                <Radio value="approve">通过 <Text type="secondary" style={{ fontSize: 12 }}>(y)</Text></Radio>
                <Radio value="amend">退改 - 接受 AI 建议 <Text type="secondary" style={{ fontSize: 12 }}>(r)</Text></Radio>
                <Radio value="reject">驳回 <Text type="secondary" style={{ fontSize: 12 }}>(n)</Text></Radio>
              </Space>
            </Radio.Group>

            <div style={{ marginTop: 16 }}>
              <Text>备注 {decision !== 'approve' && <Text type="danger">*</Text>}</Text>
              <TextArea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder="决策理由..."
                style={{ marginTop: 6 }}
              />
            </div>

            <Checkbox style={{ marginTop: 12 }} defaultChecked>同时通知开方医师 (短信)</Checkbox>

            <Button type="primary" size="large" block style={{ marginTop: 16 }} onClick={submit}>
              提交决策
            </Button>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
