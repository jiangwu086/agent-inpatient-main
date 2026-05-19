import { Tabs, Table, Space, Button, Empty, Tag, Avatar } from 'antd';
import {
  UserOutlined, ArrowLeftOutlined, PlayCircleOutlined, EyeOutlined,
  FileTextOutlined, CheckCircleOutlined, ExclamationCircleOutlined,
  ClockCircleOutlined, AlertOutlined, DownloadOutlined,
  ArrowUpOutlined, ArrowDownOutlined, WarningOutlined, CheckOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { Line } from '@ant-design/charts';
import { patients, runsByPatient } from '@/mock';
import { stageInfo } from '@/mock/agents';
import { RiskBadge, StatusPill, Surface, Section, KeyValue, HR } from '@/components/ui';
import type { AgentStage, PatientAgentRun } from '@/types';

const statusIconConfig = {
  success:   { icon: <CheckCircleOutlined />,       color: '#15803d', label: '已完成' },
  attention: { icon: <ExclamationCircleOutlined />, color: '#b45309', label: '需关注' },
  pending:   { icon: <ClockCircleOutlined />,       color: '#0369a1', label: '待确认' },
  failed:    { icon: <AlertOutlined />,             color: '#b91c1c', label: '失败' },
};

function fmtTime(s: string) {
  return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function StageRunsTable({ runs, navigate }: { runs: PatientAgentRun[]; navigate: any }) {
  if (runs.length === 0) {
    return (
      <div style={{ padding: '60px 0' }}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={<span style={{ color: '#94a3b8', fontSize: 13 }}>本阶段暂无智能体输出</span>} />
      </div>
    );
  }
  return (
    <Table
      size="middle"
      dataSource={runs}
      rowKey="id"
      pagination={false}
      style={{ marginTop: 8 }}
      columns={[
        {
          title: '状态', dataIndex: 'status', width: 110,
          render: (s: PatientAgentRun['status']) => (
            <Space size={6}>
              <span style={{ color: statusIconConfig[s].color, fontSize: 14, display: 'inline-flex' }}>{statusIconConfig[s].icon}</span>
              <span style={{ fontSize: 12 }}>{statusIconConfig[s].label}</span>
            </Space>
          ),
        },
        {
          title: '时间', dataIndex: 'recordedAt', width: 110,
          render: (v: string) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{fmtTime(v)}</span>,
        },
        {
          title: '风险', dataIndex: 'riskLevel', width: 80,
          render: (l: any) => <RiskBadge level={l} />,
        },
        {
          title: '智能体', dataIndex: 'agentName', width: 180,
          render: (v: string, r: PatientAgentRun) => (
            <Space direction="vertical" size={2}>
              <StatusPill tone="accent">{v}</StatusPill>
              <span style={{ fontSize: 11, color: '#94a3b8' }}>{r.agentCategory}</span>
            </Space>
          ),
        },
        {
          title: '内容',
          render: (_: any, r: PatientAgentRun) => (
            <div>
              <div style={{ fontWeight: 500, color: '#0f172a', marginBottom: 3 }}>{r.title}</div>
              <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.55 }}>{r.summary}</div>
              {r.reviewerName && (
                <div style={{ marginTop: 6, fontSize: 11, color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <CheckOutlined style={{ color: '#15803d' }} />
                  <span>确认 · {r.reviewerName} · {fmtTime(r.reviewedAt!)}</span>
                </div>
              )}
            </div>
          ),
        },
        {
          title: '', width: 120, align: 'right' as const,
          render: (_: any, r: PatientAgentRun) => (
            <Space size={4}>
              {r.status === 'pending' && r.title.includes('万古霉素') && (
                <Button size="small" type="primary" onClick={() => navigate('/prescription-review/5001')}>处理</Button>
              )}
              <Button size="small" type="text" icon={<EyeOutlined />} />
              <Button size="small" type="text" icon={<FileTextOutlined />} />
            </Space>
          ),
        },
      ]}
    />
  );
}

export default function PatientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const patient = patients.find((p) => p.id === Number(id)) ?? patients[0];
  const allRuns = runsByPatient(patient.id);
  const [activeStage, setActiveStage] = useState<AgentStage>('inpatient');

  const stages: AgentStage[] = ['admission', 'inpatient', 'discharge', 'post_discharge'];
  const runsByStage = (s: AgentStage) => allRuns.filter((r) => r.stage === s);

  return (
    <div>
      {/* 患者横幅 - 紧凑而精致 */}
      <Surface padding={20} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} />
            <Avatar size={52} icon={<UserOutlined />} style={{
              background: 'linear-gradient(135deg, #2563eb, #3b82f6)',
              fontWeight: 600,
            }}>{patient.name.charAt(0)}</Avatar>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.01em' }}>
                  {patient.name}
                </h2>
                <StatusPill tone="neutral">{patient.gender === 'male' ? '男' : '女'} · {patient.age}</StatusPill>
                <StatusPill tone="accent">床 {patient.bedNo}</StatusPill>
                <StatusPill tone="neutral">{patient.deptName}</StatusPill>
              </div>
              <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#64748b' }}>
                <span>MRN <span style={{ fontFamily: "'JetBrains Mono'", color: '#0f172a' }}>{patient.mrn}</span></span>
                <span>入院 {patient.admittedAt.substring(0, 10)} ({patient.lengthOfStayDays} 天)</span>
                <span>主诊 <span style={{ color: '#0f172a' }}>{patient.primaryDiagnosis}</span></span>
              </div>
            </div>
          </div>
          <Space>
            <RiskBadge level={patient.riskLevel} />
            <Button icon={<DownloadOutlined />}>导出档案</Button>
            <Button type="primary" icon={<PlayCircleOutlined />}>运行智能体</Button>
          </Space>
        </div>
      </Surface>

      {/* 双栏 */}
      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 16 }}>
        {/* 左：患者断面 */}
        <div>
          <Surface style={{ marginBottom: 16 }}>
            <Section title="基本信息">
              <KeyValue label="身高" mono>{patient.heightCm} cm</KeyValue>
              <KeyValue label="体重" mono>{patient.weightKg} kg</KeyValue>
              <KeyValue label="BMI" mono>{patient.bmi}</KeyValue>
              <KeyValue label="eGFR" mono>
                <span style={{ color: (patient.egfr ?? 0) < 30 ? '#b91c1c' : '#15803d', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {patient.egfr} ml/min
                  {(patient.egfr ?? 0) < 30 && <WarningOutlined style={{ fontSize: 12 }} />}
                </span>
              </KeyValue>
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8 }}>过敏</div>
                <Space size={4} wrap>
                  {patient.allergies?.length
                    ? patient.allergies.map((a) => <StatusPill key={a} tone="danger">{a}</StatusPill>)
                    : <span style={{ fontSize: 12, color: '#94a3b8' }}>无</span>}
                </Space>
              </div>
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8 }}>既往</div>
                <div style={{ fontSize: 12, color: '#0f172a', lineHeight: 1.65 }}>
                  {patient.pastConditions?.join('、') ?? '—'}
                </div>
              </div>
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8 }}>主诉</div>
                <div style={{ fontSize: 12, color: '#0f172a', lineHeight: 1.65 }}>{patient.chiefComplaint ?? '—'}</div>
              </div>
            </Section>
          </Surface>

          <Surface style={{ marginBottom: 16 }}>
            <Section title="当前诊断 · ICD-10">
              {[
                { tag: '主诊', code: 'I21.4', label: '急性 NSTEMI', tone: 'danger' as const },
                { tag: '次诊', code: 'N18.3', label: '慢性肾病 3 期', tone: 'warning' as const },
                { tag: '次诊', code: 'E11.9', label: '2 型糖尿病', tone: 'neutral' as const },
              ].map((d, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: i < 2 ? '1px dashed #f1f5f9' : 'none' }}>
                  <StatusPill tone={d.tone}>{d.tag}</StatusPill>
                  <span style={{ fontFamily: "'JetBrains Mono'", color: '#2563eb', fontWeight: 500 }}>{d.code}</span>
                  <span style={{ fontSize: 12, color: '#475569' }}>{d.label}</span>
                </div>
              ))}
            </Section>
          </Surface>

          <Surface style={{ marginBottom: 16 }}>
            <Section title={`当前在用 · ${patient.currentMedications?.length ?? 0} 种`}>
              {patient.currentMedications?.map((m) => (
                <div key={m.id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '8px 0', borderBottom: '1px dashed #f1f5f9',
                }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 500 }}>{m.drugName}</div>
                    <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b', marginTop: 2 }}>
                      {m.dosage} · {m.frequency} · {m.route}
                    </div>
                  </div>
                  {m.aiFlag ? <RiskBadge level={m.aiFlag} /> : <StatusPill tone="success"><CheckOutlined style={{ fontSize: 10 }} /></StatusPill>}
                </div>
              ))}
            </Section>
          </Surface>

          {patient.observations && (
            <Surface>
              <Section title="关键检验趋势">
                {patient.observations.map((obs, idx) => {
                  const data = obs.values.map((v) => ({ date: v.observedAt.substring(5, 10), value: v.value }));
                  const last = obs.values[obs.values.length - 1];
                  return (
                    <div key={obs.code} style={{ marginBottom: idx < patient.observations!.length - 1 ? 14 : 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                        <span style={{ fontSize: 12, fontWeight: 500 }}>{obs.label}</span>
                        <span style={{
                          fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 500,
                          color: last.abnormal === 'high' || last.abnormal === 'low' ? '#b91c1c' : '#15803d',
                        }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            {last.value} {last.unit}
                            {last.abnormal === 'high' && <ArrowUpOutlined style={{ fontSize: 10 }} />}
                            {last.abnormal === 'low' && <ArrowDownOutlined style={{ fontSize: 10 }} />}
                          </span>
                        </span>
                      </div>
                      <Line
                        data={data} xField="date" yField="value" height={60}
                        smooth point={{ size: 2.5, shape: 'circle' }}
                        color={last.abnormal ? '#b91c1c' : '#2563eb'}
                        xAxis={{ label: null, line: null, tickLine: null }}
                        yAxis={{ label: null, grid: null, line: null, tickLine: null }}
                        tooltip={{ formatter: (d: any) => ({ name: obs.label, value: `${d.value} ${last.unit}` }) }}
                      />
                    </div>
                  );
                })}
              </Section>
            </Surface>
          )}
        </div>

        {/* 右：智能体工作区 */}
        <Surface padding={0}>
          <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 2 }}>
                智能体工作区
              </div>
              <div style={{ fontSize: 13, color: '#64748b' }}>
                共 <strong style={{ color: '#0f172a' }}>{allRuns.length}</strong> 条记录 · 涵盖入院/院中/出院/院外四阶段
              </div>
            </div>
            <Space>
              <Button size="small">导出报告</Button>
              <Button size="small" type="primary" icon={<PlayCircleOutlined />}>新建执行</Button>
            </Space>
          </div>

          <Tabs
            activeKey={activeStage}
            onChange={(k) => setActiveStage(k as AgentStage)}
            tabBarStyle={{ margin: '0 20px', paddingTop: 6 }}
            items={stages.map((s) => {
              const sRuns = runsByStage(s);
              const attentionCount = sRuns.filter((r) => r.riskLevel === 'high' || r.status === 'pending').length;
              return {
                key: s,
                label: (
                  <Space size={6}>
                    <span>{stageInfo[s].label}</span>
                    {sRuns.length > 0 && (
                      <span style={{
                        fontFamily: "'JetBrains Mono'", fontSize: 11,
                        color: attentionCount > 0 ? '#b91c1c' : '#94a3b8',
                      }}>{sRuns.length}</span>
                    )}
                  </Space>
                ),
                children: (
                  <div style={{ padding: '0 20px 20px' }}>
                    <StageRunsTable runs={sRuns} navigate={navigate} />
                  </div>
                ),
              };
            })}
          />
        </Surface>
      </div>
    </div>
  );
}
