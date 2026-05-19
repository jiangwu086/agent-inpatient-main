// 患者详情 v2 · 全量结构化展示 + HIS 风
import { Button, Space, Avatar, Tooltip, Tabs } from 'antd';
import {
  ArrowLeftOutlined, DownloadOutlined, PlayCircleOutlined,
  CheckCircleFilled, ExclamationCircleFilled, ClockCircleOutlined, AlertOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useRef } from 'react';
import { patients, runsByPatient } from '@/mock';
import { stageInfo } from '@/mock/agents';
import { RiskBadge, StatusPill } from '@/components/ui';
import { HisBox, HisGrid, BlockLine, SectionNav, useSectionSpy } from '@/components/clinical/his';
import type { AgentStage, PatientAgentRun } from '@/types';

const statusIconConfig = {
  success:   { icon: <CheckCircleFilled />,       color: '#15803d', label: '已完成' },
  attention: { icon: <ExclamationCircleFilled />, color: '#b45309', label: '需关注' },
  pending:   { icon: <ClockCircleOutlined />,     color: '#0369a1', label: '待确认' },
  failed:    { icon: <AlertOutlined />,           color: '#b91c1c', label: '失败' },
};

const navSections = [
  { id: 'sec-basic',     label: '病案首页' },
  { id: 'sec-vitals',    label: '入院体征' },
  { id: 'sec-history',   label: '病史' },
  { id: 'sec-allergy',   label: '过敏' },
  { id: 'sec-diagnosis', label: '诊断' },
  { id: 'sec-meds',      label: '当前医嘱' },
  { id: 'sec-labs',      label: '化验' },
  { id: 'sec-micro',     label: '微生物' },
  { id: 'sec-imaging',   label: '影像' },
  { id: 'sec-progress',  label: '病程' },
  { id: 'sec-io',        label: '出入量' },
  { id: 'sec-agents',    label: '智能体记录', accent: true },
];

function fmtDate(s?: string) {
  if (!s) return '—';
  return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export default function PatientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const patient = patients.find((p) => p.id === Number(id)) ?? patients[0];
  const allRuns = runsByPatient(patient.id);

  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const [activeSec] = useSectionSpy(bodyScrollRef, 'sec-basic', patient.id);

  return (
    <div style={{
      margin: -24, height: 'calc(100vh - 52px)',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* ─── 顶部 Patient Banner ─── */}
      <div style={{
        flexShrink: 0, padding: '12px 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={12}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} />
          <Avatar size={40} style={{
            background: patient.gender === 'male'
              ? 'linear-gradient(135deg, #2563eb, #3b82f6)'
              : 'linear-gradient(135deg, #be185d, #ec4899)',
            fontSize: 16, fontWeight: 600,
          }}>{patient.name.charAt(0)}</Avatar>
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                {patient.name}
              </h2>
              <span style={{ fontSize: 11, color: '#71717a' }}>
                {patient.gender === 'male' ? '男' : '女'} · {patient.age}岁
              </span>
              <RiskBadge level={patient.riskLevel} />
              {patient.aiAlerts > 0 && (
                <StatusPill tone="warning" dot>{patient.aiAlerts} AI 预警</StatusPill>
              )}
            </div>
            <div style={{ display: 'flex', gap: 12, fontSize: 11, color: '#71717a', marginTop: 2 }}>
              <span style={{ fontFamily: "'JetBrains Mono'" }}>{patient.bedNo} · MRN {patient.mrn}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>{patient.deptName}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>主治 <strong style={{ color: '#3f3f46' }}>{patient.attendingPhysician}</strong></span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>入院 {patient.admittedAt.substring(0, 10)} · D{patient.lengthOfStayDays}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span style={{ color: '#dc2626', fontWeight: 500 }}>{patient.primaryDiagnosis}</span>
            </div>
          </div>
        </Space>
        <Space>
          <Button size="small" icon={<DownloadOutlined />}>导出档案</Button>
          <Button size="small" type="primary" icon={<PlayCircleOutlined />}>运行智能体</Button>
        </Space>
      </div>

      {/* ─── Body + 右侧 ToC ─── */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden', background: '#f8fafc' }}>
        <div ref={bodyScrollRef} style={{
          height: '100%', overflowY: 'auto', padding: '10px 14px', scrollbarGutter: 'stable',
        }}>
          {/* 病案首页 */}
          <HisBox id="sec-basic" source="HIS" title="病案首页 / 入院信息">
            <HisGrid items={[
              { k: '姓名',     v: `${patient.name} (${patient.gender === 'male' ? '男' : '女'})`, bold: true },
              { k: '年龄',     v: `${patient.age} 岁` },
              { k: '病案号',   v: patient.mrn },
              { k: '住院号',   v: patient.hzNo ?? '—' },
              { k: '床位',     v: patient.bedNo },
              { k: '科室',     v: patient.deptName },
              { k: '主治',     v: patient.attendingPhysician ?? '—' },
              { k: '住院医师', v: patient.resident ?? '—' },
              { k: '入院日期', v: `${patient.admittedAt.substring(0, 10)} · D${patient.lengthOfStayDays}` },
              { k: '入院途径', v: patient.admissionRoute ?? '—' },
              { k: '医保',     v: patient.insuranceType ?? '—' },
              { k: '紧急联系', v: patient.emergencyContact ? `${patient.emergencyContact.name} (${patient.emergencyContact.relation}) ${patient.emergencyContact.phone}` : '—', span: 2 },
            ]} />
          </HisBox>

          {/* 入院体征 */}
          {patient.vitals && (
            <HisBox id="sec-vitals" source={['HIS', '护理']} title="入院体征">
              <HisGrid cols={3} items={[
                { k: '体温 T',  v: patient.vitals.t  != null ? `${patient.vitals.t} °C`  : '—', danger: (patient.vitals.t ?? 0) > 37.3 },
                { k: '脉搏 P',  v: patient.vitals.p  != null ? `${patient.vitals.p} bpm` : '—' },
                { k: '呼吸 R',  v: patient.vitals.r  != null ? `${patient.vitals.r} /min` : '—' },
                { k: '血压 BP', v: patient.vitals.bpSys && patient.vitals.bpDia ? `${patient.vitals.bpSys}/${patient.vitals.bpDia} mmHg` : '—', warn: (patient.vitals.bpSys ?? 0) > 140 },
                { k: '血氧',    v: patient.vitals.spo2 != null ? `${patient.vitals.spo2}%` : '—', danger: (patient.vitals.spo2 ?? 100) < 92 },
                { k: 'BMI',     v: patient.vitals.bmi != null ? `${patient.vitals.bmi} (${patient.vitals.heightCm}cm/${patient.vitals.weightKg}kg)` : '—' },
              ]} />
            </HisBox>
          )}

          {/* 病史 */}
          {(patient.chiefComplaint || patient.presentIllness || (patient.pastHistory ?? []).length > 0) && (
            <HisBox id="sec-history" source="EMR" title="病史">
              <div style={{ padding: '6px 14px 10px', fontSize: 12, lineHeight: 1.75 }}>
                <BlockLine k="主诉"     v={patient.chiefComplaint} />
                <BlockLine k="现病史"   v={patient.presentIllness} />
                <BlockLine k="既往史"   v={(patient.pastHistory ?? []).join('；')} />
                <BlockLine k="手术外伤" v={(patient.surgicalHistory ?? []).join('；')} />
                <BlockLine k="输血史"   v={patient.bloodTransfusion} />
                <BlockLine k="家族史"   v={patient.familyHistory} />
                <BlockLine k="个人史"   v={[patient.socialHistory?.smoking, patient.socialHistory?.drinking, patient.socialHistory?.occupation].filter(Boolean).join('；')} />
                <BlockLine k="婚育史"   v={patient.marriageHistory} />
              </div>
            </HisBox>
          )}

          {/* 过敏 */}
          {(patient.allergyDetails ?? []).length > 0 && (
            <HisBox id="sec-allergy" source={['EMR', 'HIS']} title="过敏史" danger>
              <div style={{ padding: '6px 14px 10px' }}>
                {patient.allergyDetails!.map((a, i) => (
                  <div key={i} style={{ fontSize: 12, color: '#dc2626', marginBottom: 4 }}>
                    <strong>{a.substance}</strong>
                    <span style={{ color: '#71717a', marginLeft: 8 }}>
                      反应 {a.reaction ?? '—'} · 严重度 {a.severity === 'severe' ? '重' : a.severity === 'moderate' ? '中' : '轻'}
                    </span>
                  </div>
                ))}
              </div>
            </HisBox>
          )}

          {/* 诊断 */}
          {(patient.currentDiagnoses ?? []).length > 0 && (
            <HisBox id="sec-diagnosis" source="HIS" title="当前诊断">
              <table className="his-table">
                <thead>
                  <tr>
                    <th style={{ width: 40 }}>#</th>
                    <th style={{ width: 100 }}>ICD-10</th>
                    <th>诊断名称</th>
                    <th style={{ width: 60 }}>主诊</th>
                  </tr>
                </thead>
                <tbody>
                  {patient.currentDiagnoses!.map((d, i) => (
                    <tr key={i}>
                      <td style={{ textAlign: 'center', color: '#71717a' }}>{i + 1}</td>
                      <td className="mono">{d.code ?? '—'}</td>
                      <td className={d.primary ? 'danger' : ''}><strong>{d.name}</strong></td>
                      <td style={{ textAlign: 'center' }}>{d.primary ? '✓' : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </HisBox>
          )}

          {/* 当前医嘱 */}
          {(patient.medications ?? []).length > 0 && (
            <HisBox
              id="sec-meds"
              source="HIS"
              title={`当前医嘱（长期 ${(patient.medications ?? []).filter((m) => m.type === 'long_term' && !m.stoppedAt).length}）`}
            >
              <table className="his-table">
                <thead>
                  <tr>
                    <th style={{ width: 110 }}>药品</th>
                    <th style={{ width: 60 }}>剂量</th>
                    <th style={{ width: 50 }}>频次</th>
                    <th style={{ width: 60 }}>途径</th>
                    <th style={{ width: 80 }}>起始</th>
                    <th>目的</th>
                  </tr>
                </thead>
                <tbody>
                  {patient.medications!.filter((m) => !m.stoppedAt).map((m, i) => (
                    <tr key={i}>
                      <td className={m.isHighRisk ? 'danger' : ''}>
                        <strong>{m.drug}</strong>
                        {m.aiFlag === 'high' && <span style={{ fontSize: 9, color: '#dc2626', marginLeft: 4 }}>● AI</span>}
                      </td>
                      <td className="mono">{m.dose}</td>
                      <td className="mono">{m.freq}</td>
                      <td className="mono">{m.route}</td>
                      <td className="mono">{new Date(m.startedAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })}</td>
                      <td style={{ color: '#71717a' }}>{m.purpose ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </HisBox>
          )}

          {/* 化验（多面板）*/}
          {(patient.labResults ?? []).length > 0 && (
            <div id="sec-labs">
              {patient.labResults!.map((panel, idx) => (
                <HisBox key={idx} source="LIS" title={`${panel.panel} · ${fmtDate(panel.measuredAt)}${panel.sampleType ? ' · ' + panel.sampleType : ''}`}>
                  <table className="his-table">
                    <thead>
                      <tr>
                        <th style={{ width: 130 }}>项目</th>
                        <th style={{ width: 90 }}>简称</th>
                        <th style={{ width: 110 }}>结果</th>
                        <th style={{ width: 80 }}>单位</th>
                        <th>参考范围</th>
                      </tr>
                    </thead>
                    <tbody>
                      {panel.items.map((it, i) => (
                        <tr key={i}>
                          <td>{it.name}</td>
                          <td className="mono" style={{ color: '#71717a' }}>{it.shortName ?? '—'}</td>
                          <td className={
                            it.flag === 'critical' ? 'danger mono' :
                            it.flag === 'high'     ? 'warn mono'   :
                            it.flag === 'low'      ? 'warn mono'   : 'mono'
                          }>
                            <strong>{it.value}</strong>
                            {it.flag === 'high'     && ' ↑'}
                            {it.flag === 'low'      && ' ↓'}
                            {it.flag === 'critical' && ' ↓↓'}
                          </td>
                          <td className="mono" style={{ color: '#71717a' }}>{it.unit}</td>
                          <td className="mono" style={{ color: '#71717a' }}>
                            {it.refLow != null && it.refHigh != null ? `${it.refLow}–${it.refHigh}` :
                             it.refHigh != null ? `≤ ${it.refHigh}` :
                             it.refLow != null  ? `≥ ${it.refLow}`  : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </HisBox>
              ))}
            </div>
          )}

          {/* 微生物 */}
          {(patient.microbiology ?? []).length > 0 && (
            <HisBox id="sec-micro" source={['LIS', 'Skill']} title="微生物 / 病原学">
              <table className="his-table">
                <thead>
                  <tr>
                    <th style={{ width: 140 }}>样本</th>
                    <th style={{ width: 80 }}>方法</th>
                    <th style={{ width: 90 }}>采集</th>
                    <th>结果</th>
                  </tr>
                </thead>
                <tbody>
                  {patient.microbiology!.map((m, i) => (
                    <tr key={i}>
                      <td><strong>{m.sample}</strong></td>
                      <td>{m.method ?? '—'}</td>
                      <td className="mono">{new Date(m.collectedAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })}</td>
                      <td className={m.result.includes('阳性') || m.result.includes('检出') ? 'danger' : ''}>{m.result}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {(patient.microbiology![0]?.sensitivity ?? []).length > 0 && (
                <div style={{ padding: '4px 14px 10px' }}>
                  <div style={{ fontSize: 10, color: '#71717a', marginBottom: 4 }}>药敏</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {patient.microbiology![0].sensitivity!.map((s, i) => (
                      <span key={i} style={{
                        fontSize: 11, padding: '2px 8px', borderRadius: 4,
                        background: s.result === 'S' ? '#dcfce7' : s.result === 'I' ? '#fef3c7' : '#fee2e2',
                        color: s.result === 'S' ? '#15803d' : s.result === 'I' ? '#a16207' : '#991b1b',
                        fontFamily: "'JetBrains Mono'",
                      }}>{s.drug} <strong>{s.result}</strong></span>
                    ))}
                  </div>
                </div>
              )}
            </HisBox>
          )}

          {/* 影像 */}
          {(patient.imagings ?? []).length > 0 && (
            <HisBox id="sec-imaging" source="PACS" title="影像 / 检查报告">
              {patient.imagings!.map((img, i) => (
                <div key={i} style={{
                  padding: '8px 14px',
                  borderBottom: i < patient.imagings!.length - 1 ? '1px dashed #e2e8f0' : 'none',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <strong style={{ fontSize: 12 }}>{img.type} · {img.site}</strong>
                    <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
                      {fmtDate(img.examinedAt)}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: '#3f3f46', lineHeight: 1.6 }}>{img.finding}</div>
                  <div style={{ fontSize: 11, color: '#0f172a', marginTop: 4 }}>
                    <span style={{ color: '#71717a' }}>结论　</span><strong>{img.conclusion}</strong>
                  </div>
                </div>
              ))}
            </HisBox>
          )}

          {/* 病程 */}
          {(patient.progressNotes ?? []).length > 0 && (
            <HisBox id="sec-progress" source="EMR" title="病程记录">
              {patient.progressNotes!.map((n, i) => (
                <div key={i} style={{
                  padding: '8px 14px',
                  borderBottom: i < patient.progressNotes!.length - 1 ? '1px dashed #e2e8f0' : 'none',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 12, fontWeight: 600 }}>
                      {n.date} · <span style={{ color: '#2563eb', fontWeight: 500 }}>{n.type}</span>
                    </span>
                    <span style={{ fontSize: 11, color: '#71717a' }}>{n.by}</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#3f3f46', lineHeight: 1.65 }}>{n.note}</div>
                </div>
              ))}
            </HisBox>
          )}

          {/* 出入量 */}
          {(patient.intakeOutput ?? []).length > 0 && (
            <HisBox id="sec-io" source="护理" title="近期出入量">
              <table className="his-table">
                <thead>
                  <tr>
                    <th style={{ width: 90 }}>日期</th>
                    <th>入量</th>
                    <th>出量</th>
                    <th>尿量</th>
                    <th>CRRT</th>
                    <th>平衡</th>
                  </tr>
                </thead>
                <tbody>
                  {patient.intakeOutput!.map((io, i) => {
                    const bal = io.intake - io.output;
                    return (
                      <tr key={i}>
                        <td className="mono">{io.date}</td>
                        <td className="mono">{io.intake} mL</td>
                        <td className="mono">{io.output} mL</td>
                        <td className="mono">{io.urine ?? '—'} mL</td>
                        <td className="mono">{io.crrt ? `${io.crrt} mL` : '—'}</td>
                        <td className={`mono ${bal > 0 ? 'warn' : bal < -500 ? 'danger' : ''}`}>
                          {bal > 0 ? '+' : ''}{bal} mL
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </HisBox>
          )}

          {/* 智能体执行记录（按四阶段 tabs）*/}
          <HisBox id="sec-agents" source="AI" title={`智能体执行记录 · 共 ${allRuns.length} 条`}>
            <div style={{ padding: '0 6px 8px' }}>
              <Tabs
                size="small"
                defaultActiveKey="inpatient"
                items={(['admission', 'inpatient', 'discharge', 'post_discharge'] as AgentStage[]).map((s) => {
                  const sRuns = allRuns.filter((r) => r.stage === s);
                  return {
                    key: s,
                    label: (
                      <span style={{ fontSize: 12 }}>
                        {stageInfo[s].label}
                        {sRuns.length > 0 && (
                          <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#71717a', marginLeft: 4 }}>
                            {sRuns.length}
                          </span>
                        )}
                      </span>
                    ),
                    children: (
                      <AgentRunsTable runs={sRuns} navigate={navigate} />
                    ),
                  };
                })}
              />
            </div>
          </HisBox>
        </div>

        {/* 右侧 ToC */}
        <SectionNav sections={navSections} scrollRef={bodyScrollRef} activeId={activeSec} />
      </div>
    </div>
  );
}

function AgentRunsTable({ runs, navigate }: { runs: PatientAgentRun[]; navigate: any }) {
  if (runs.length === 0) {
    return <div style={{ padding: 24, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>本阶段暂无智能体输出</div>;
  }
  return (
    <table className="his-table" style={{ marginTop: 4 }}>
      <thead>
        <tr>
          <th style={{ width: 90 }}>状态</th>
          <th style={{ width: 110 }}>时间</th>
          <th style={{ width: 60 }}>风险</th>
          <th style={{ width: 140 }}>智能体</th>
          <th>内容</th>
          <th style={{ width: 50 }}></th>
        </tr>
      </thead>
      <tbody>
        {runs.map((r) => (
          <tr key={r.id}>
            <td>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: statusIconConfig[r.status].color }}>
                {statusIconConfig[r.status].icon}
                <span style={{ fontSize: 11 }}>{statusIconConfig[r.status].label}</span>
              </span>
            </td>
            <td className="mono" style={{ color: '#71717a' }}>{fmtDate(r.recordedAt)}</td>
            <td><RiskBadge level={r.riskLevel} /></td>
            <td>
              <div>
                <strong style={{ fontSize: 12 }}>{r.agentName}</strong>
                <div style={{ fontSize: 10, color: '#a1a1aa' }}>{r.agentCategory}</div>
              </div>
            </td>
            <td>
              <div style={{ fontWeight: 500, color: '#0f172a', marginBottom: 2 }}>{r.title}</div>
              <div style={{ fontSize: 11, color: '#71717a', lineHeight: 1.5 }}>{r.summary}</div>
            </td>
            <td style={{ textAlign: 'right' }}>
              <Tooltip title="查看">
                <Button size="small" type="link" onClick={() => navigate(r.title.includes('万古霉素') ? '/prescription-review/5001' : '#')}>
                  查看
                </Button>
              </Tooltip>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
