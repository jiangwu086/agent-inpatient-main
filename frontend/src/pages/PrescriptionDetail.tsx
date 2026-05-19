import { Space, Button, Radio, Input, Checkbox, message } from 'antd';
import { ArrowLeftOutlined, LeftOutlined, RightOutlined, ArrowUpOutlined, ArrowDownOutlined, WarningOutlined, LinkOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { prescriptionReviews, patients } from '@/mock';
import { RiskBadge, StatusPill, Surface, KeyValue, Section, HR } from '@/components/ui';
import type { AiFinding } from '@/types';

const { TextArea } = Input;

export default function PrescriptionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const review = prescriptionReviews.find((r) => r.id === Number(id)) ?? prescriptionReviews[0];
  const patient = patients.find((p) => p.id === review.patientId) ?? patients[0];
  const [decision, setDecision] = useState<'approve' | 'amend' | 'reject'>('amend');
  const [note, setNote] = useState('接受 AI 建议');

  const submit = () => {
    message.success('决策已提交');
    setTimeout(() => navigate('/prescription-review'), 500);
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Space>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/prescription-review')}>审方工作台</Button>
          <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#64748b' }}>01 / 12</span>
        </Space>
        <Space>
          <Button type="text" icon={<LeftOutlined />} size="small">上一条</Button>
          <Button type="text" icon={<RightOutlined />} size="small">下一条</Button>
          <Space size={4} style={{ marginLeft: 16, fontSize: 11, color: '#94a3b8' }}>
            {['y', 'n', 'r'].map((k) => (
              <kbd key={k} style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                width: 18, height: 18, background: '#f1f5f9', border: '1px solid #cbd5e1',
                borderBottom: '2px solid #cbd5e1', borderRadius: 3,
                fontFamily: "'JetBrains Mono'", fontSize: 10,
              }}>{k}</kbd>
            ))}
          </Space>
        </Space>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 16 }}>
        {/* 左 - 患者断面 */}
        <Surface>
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0f766e', marginBottom: 6 }}>
              患者断面
            </div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#0f172a' }}>
              {patient.name}
              <Space size={6} style={{ marginLeft: 12, fontWeight: 400 }}>
                <StatusPill tone="neutral">男 · {patient.age}</StatusPill>
                <StatusPill tone="accent">床 {patient.bedNo}</StatusPill>
                <StatusPill tone="neutral">{patient.deptName}</StatusPill>
              </Space>
            </h2>
            <div style={{ marginTop: 6, fontSize: 12, color: '#64748b' }}>
              入院 {patient.lengthOfStayDays} 天 · 主诊 {patient.primaryDiagnosis}
            </div>
          </div>

          <HR />

          <Section title="本次医嘱">
            <div style={{
              padding: '14px 16px', background: '#fef3c7', borderRadius: 6,
              border: '1px solid #fde68a',
            }}>
              <div style={{ fontSize: 18, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.005em' }}>
                {review.drugName}
              </div>
              <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 14, color: '#0f172a', marginTop: 4 }}>
                {review.dosageText} × 7d
              </div>
              <div style={{ marginTop: 8, fontSize: 11, color: '#92400e' }}>
                开方 {review.prescriberName} · {new Date(review.submittedAt).toLocaleString('zh-CN')}
              </div>
            </div>
          </Section>

          <Section title="当前在用">
            {patient.currentMedications?.slice(1).map((m) => (
              <div key={m.id} style={{ padding: '6px 0', borderBottom: '1px dashed #f1f5f9', display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 13 }}>{m.drugName}</span>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>
                  {m.dosage} {m.frequency} {m.route}
                </span>
              </div>
            ))}
          </Section>

          <Section title="过敏 / 关键检验">
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 11, color: '#64748b', marginBottom: 6 }}>过敏</div>
              <Space size={4}>
                {patient.allergies?.map((a) => <StatusPill key={a} tone="danger">{a}</StatusPill>)}
              </Space>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 16px' }}>
              <KeyValue label="eGFR" mono>
                <span style={{ color: '#b91c1c', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  28 ml/min <WarningOutlined style={{ fontSize: 11 }} />
                </span>
              </KeyValue>
              <KeyValue label="Scr" mono>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  285 μmol/L <ArrowUpOutlined style={{ fontSize: 10 }} />
                </span>
              </KeyValue>
              <KeyValue label="K+" mono>
                <span style={{ color: '#b45309', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  5.1 mmol/L <ArrowUpOutlined style={{ fontSize: 10 }} />
                </span>
              </KeyValue>
              <KeyValue label="Hb" mono>128 g/L</KeyValue>
            </div>
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4, letterSpacing: '0.05em', textTransform: 'uppercase' }}>eGFR 趋势 · 近 5 天</div>
              <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ color: '#94a3b8' }}>45</span>
                <span style={{ color: '#cbd5e1' }}>›</span>
                <span style={{ color: '#94a3b8' }}>42</span>
                <span style={{ color: '#cbd5e1' }}>›</span>
                <span style={{ color: '#94a3b8' }}>35</span>
                <span style={{ color: '#cbd5e1' }}>›</span>
                <span style={{ color: '#94a3b8' }}>32</span>
                <span style={{ color: '#cbd5e1' }}>›</span>
                <span style={{ color: '#b91c1c', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                  28 <ArrowDownOutlined style={{ fontSize: 10 }} />
                </span>
              </div>
            </div>
          </Section>

          <Button size="small" onClick={() => navigate(`/patients/${patient.id}`)}>查看完整患者档案 →</Button>
        </Surface>

        {/* 右 - AI 意见 + 决策 */}
        <div>
          <Surface style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0f766e' }}>
                  AI 审查意见
                </div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>抗菌药物审查 v3.2 · 耗时 2.3s</div>
              </div>
              <RiskBadge level={review.aiRiskLevel} />
            </div>

            {review.aiFindings.map((f: AiFinding, i: number) => (
              <div key={i} style={{
                marginBottom: 12,
                border: `1px solid ${f.level === 'high' ? '#fecaca' : f.level === 'medium' ? '#fed7aa' : '#e2e8f0'}`,
                borderLeft: `3px solid ${f.level === 'high' ? '#b91c1c' : f.level === 'medium' ? '#b45309' : '#0369a1'}`,
                borderRadius: 4, padding: 14,
                background: f.level === 'high' ? '#fef2f2' : f.level === 'medium' ? '#fffbeb' : '#f8fafc',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <RiskBadge level={f.level} />
                  <strong style={{ fontSize: 14, color: '#0f172a' }}>{f.title}</strong>
                </div>
                <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.65, whiteSpace: 'pre-line', marginBottom: 8 }}>
                  {f.detail}
                </div>
                {f.evidence && (
                  <div style={{ background: '#ffffff', padding: '8px 10px', borderRadius: 3, fontSize: 11, color: '#475569', borderLeft: '2px solid #0f766e' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <LinkOutlined style={{ color: '#0f766e' }} />
                      <strong>{f.evidence.source}</strong>
                      {f.evidence.page && <span style={{ color: '#94a3b8', fontFamily: "'JetBrains Mono'" }}>· p.{f.evidence.page}</span>}
                    </div>
                    <div style={{ fontStyle: 'italic', marginTop: 4, paddingLeft: 18 }}>"{f.evidence.quote}"</div>
                  </div>
                )}
              </div>
            ))}

            <div style={{
              padding: 12, background: '#0f172a', color: '#5eead4', borderRadius: 6,
            }}>
              <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#14b8a6', marginBottom: 4 }}>
                建议方案
              </div>
              <div style={{ fontSize: 13, color: '#f1f5f9', lineHeight: 1.6 }}>{review.aiSuggestion}</div>
            </div>
          </Surface>

          <Surface>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0f766e', marginBottom: 14 }}>
              我的决策
            </div>
            <Radio.Group value={decision} onChange={(e) => setDecision(e.target.value)}>
              <Space direction="vertical">
                <Radio value="approve">
                  通过 <kbd style={{ marginLeft: 6, padding: '0 4px', fontFamily: "'JetBrains Mono'", fontSize: 10, background: '#f1f5f9', borderRadius: 2 }}>y</kbd>
                </Radio>
                <Radio value="amend">
                  退改 · 接受 AI 建议 <kbd style={{ marginLeft: 6, padding: '0 4px', fontFamily: "'JetBrains Mono'", fontSize: 10, background: '#f1f5f9', borderRadius: 2 }}>r</kbd>
                </Radio>
                <Radio value="reject">
                  驳回 <kbd style={{ marginLeft: 6, padding: '0 4px', fontFamily: "'JetBrains Mono'", fontSize: 10, background: '#f1f5f9', borderRadius: 2 }}>n</kbd>
                </Radio>
              </Space>
            </Radio.Group>

            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 12, color: '#475569', marginBottom: 4 }}>
                备注 {decision !== 'approve' && <span style={{ color: '#b91c1c' }}>*</span>}
              </div>
              <TextArea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="决策理由..." />
            </div>

            <Checkbox style={{ marginTop: 14, fontSize: 12 }} defaultChecked>同时通知开方医师（短信）</Checkbox>

            <Button type="primary" size="large" block onClick={submit} style={{ marginTop: 16, fontWeight: 500 }}>
              提交决策
            </Button>
          </Surface>
        </div>
      </div>
    </div>
  );
}
