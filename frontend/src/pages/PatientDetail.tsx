// 患者详情 v3 · 核心是 AI 报告 + 可执行智能体，档案次要
import { Button, Space, Avatar, Tabs, Input, Tooltip, Segmented, Checkbox } from 'antd';
import {
  ArrowLeftOutlined, DownloadOutlined, PlayCircleOutlined,
  CheckCircleFilled, ExclamationCircleFilled, ClockCircleOutlined, AlertOutlined,
  ThunderboltFilled, FileTextOutlined, RightOutlined,
  CheckOutlined, RollbackOutlined, StopOutlined,
  AppstoreOutlined, UnorderedListOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useRef, useState, useMemo } from 'react';
import { patients, runsByPatient, agents } from '@/mock';
import { stageInfo } from '@/mock/agents';
import { RiskBadge, StatusPill } from '@/components/ui';
import { HisBox, HisGrid, BlockLine, SectionNav, useSectionSpy } from '@/components/clinical/his';
import type { AgentStage, AgentItem, PatientAgentRun } from '@/types';

const statusConf = {
  success:   { icon: <CheckCircleFilled />,       color: '#15803d', label: '已确认', tone: 'success' as const },
  attention: { icon: <ExclamationCircleFilled />, color: '#dc2626', label: '需处理', tone: 'danger'  as const },
  pending:   { icon: <ClockCircleOutlined />,     color: '#d97706', label: '待审',   tone: 'warning' as const },
  failed:    { icon: <AlertOutlined />,           color: '#b91c1c', label: '失败',   tone: 'danger'  as const },
};

const archiveSections = [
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
];

function fmtDate(s?: string) {
  if (!s) return '—';
  return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function timeAgo(s: string) {
  const ms = Date.now() - new Date(s).getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return '刚刚';
  if (mins < 60) return `${mins} 分钟前`;
  if (mins < 1440) return `${Math.floor(mins / 60)} 小时前`;
  return `${Math.floor(mins / 1440)} 天前`;
}

export default function PatientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const patient = patients.find((p) => p.id === Number(id)) ?? patients[0];
  const allRuns = useMemo(() => runsByPatient(patient.id).sort(
    (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
  ), [patient.id]);

  const [view, setView] = useState<'reports' | 'archive'>('archive');
  const [statusTab, setStatusTab] = useState<'all' | 'attention' | 'pending' | 'success'>('all');
  const [reportView, setReportView] = useState<'cards' | 'list'>('cards');
  const [expandedRun, setExpandedRun] = useState<number | null>(null);

  const archiveScrollRef = useRef<HTMLDivElement>(null);
  const [activeArchive] = useSectionSpy(archiveScrollRef, 'sec-basic', `${patient.id}-${view}`);

  // 按 Tab 过滤报告
  const filteredRuns = allRuns.filter((r) => {
    if (statusTab === 'all') return true;
    return r.status === statusTab;
  });

  const counts = {
    all: allRuns.length,
    attention: allRuns.filter((r) => r.status === 'attention').length,
    pending: allRuns.filter((r) => r.status === 'pending').length,
    success: allRuns.filter((r) => r.status === 'success').length,
  };

  // 推荐执行的智能体（住院期间 P0/P1）
  const recommendedAgents = agents
    .filter((a) => a.stages.includes('inpatient'))
    .filter((a) => a.status === 'active' || a.status === 'canary')
    .sort((a, b) => (a.priority === 'P0' ? 0 : 1) - (b.priority === 'P0' ? 0 : 1))
    .slice(0, 6);

  return (
    <div style={{
      margin: -24, height: 'calc(100vh - 52px)',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* ─── Patient Banner ─── */}
      <div style={{
        flexShrink: 0, padding: '10px 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={12}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} />
          <Avatar size={36} style={{
            background: patient.gender === 'male'
              ? 'linear-gradient(135deg, #2563eb, #3b82f6)'
              : 'linear-gradient(135deg, #be185d, #ec4899)',
            fontSize: 14, fontWeight: 600,
          }}>{patient.name.charAt(0)}</Avatar>
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                {patient.name}
              </h2>
              <span style={{ fontSize: 11, color: '#71717a' }}>{patient.gender === 'male' ? '男' : '女'} · {patient.age}岁</span>
              <RiskBadge level={patient.riskLevel} />
              {patient.aiAlerts > 0 && <StatusPill tone="warning" dot>{patient.aiAlerts} AI 预警</StatusPill>}
            </div>
            <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
              <span style={{ fontFamily: "'JetBrains Mono'" }}>{patient.bedNo} · MRN {patient.mrn}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>{patient.deptName}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>主治 <strong style={{ color: '#3f3f46' }}>{patient.attendingPhysician}</strong></span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>D{patient.lengthOfStayDays}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span style={{ color: '#dc2626', fontWeight: 500 }}>{patient.primaryDiagnosis}</span>
            </div>
          </div>
        </Space>
        <Space size={6}>
          <div style={{
            display: 'inline-flex', padding: 3, borderRadius: 8,
            background: '#f1f5f9', gap: 2,
          }}>
            {(['archive', 'reports'] as const).map((v) => {
              const active = view === v;
              const isReports = v === 'reports';
              return (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  style={{
                    padding: '6px 16px', borderRadius: 6, border: 'none', cursor: 'pointer',
                    fontSize: 13, fontWeight: active ? 600 : 500,
                    background: active ? '#ffffff' : 'transparent',
                    color: active ? '#0f172a' : '#71717a',
                    boxShadow: active ? '0 1px 2px rgba(15,23,42,0.06), 0 0 0 1px rgba(15,23,42,0.04)' : 'none',
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    transition: 'all 120ms',
                  }}
                >
                  {isReports
                    ? <><FileTextOutlined style={{ fontSize: 13 }} /> AI 报告 <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: counts.attention > 0 && !active ? '#dc2626' : (active ? '#2563eb' : '#a1a1aa') }}>{counts.all}</span></>
                    : <>患者档案</>}
                </button>
              );
            })}
          </div>
          <Button size="small" icon={<DownloadOutlined />}>导出</Button>
        </Space>
      </div>

      {/* ─── Body: 主区 + 右侧栏 ─── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', background: '#f8fafc' }}>
        {/* 左主区（含 ToC absolute 浮岛）*/}
        <div style={{
          flex: 1, minWidth: 0, position: 'relative', overflow: 'hidden',
          display: 'flex', flexDirection: 'column',
        }}>
          {view === 'reports' ? (
            <ReportsView
              runs={filteredRuns}
              counts={counts}
              statusTab={statusTab}
              setStatusTab={setStatusTab}
              expandedRun={expandedRun}
              setExpandedRun={setExpandedRun}
              viewMode={reportView}
              setViewMode={setReportView}
              navigate={navigate}
            />
          ) : (
            <>
              <ArchiveView patient={patient} scrollRef={archiveScrollRef} />
              <SectionNav sections={archiveSections} scrollRef={archiveScrollRef} activeId={activeArchive} />
            </>
          )}
        </div>

        {/* 右侧栏：可执行智能体 + 档案摘要 */}
        <SidePanel
          patient={patient}
          recommendedAgents={recommendedAgents}
          onViewArchive={() => setView('archive')}
        />
      </div>
    </div>
  );
}

/* ─── 左主区：AI 报告时间轴 ─── */
function ReportsView({
  runs, counts, statusTab, setStatusTab,
  expandedRun, setExpandedRun, viewMode, setViewMode, navigate,
}: {
  runs: PatientAgentRun[];
  counts: { all: number; attention: number; pending: number; success: number };
  statusTab: string; setStatusTab: (v: any) => void;
  expandedRun: number | null; setExpandedRun: (v: number | null) => void;
  viewMode: 'cards' | 'list'; setViewMode: (v: 'cards' | 'list') => void;
  navigate: any;
}) {
  return (
    <>
      <div style={{
        padding: '10px 16px 0', flexShrink: 0,
        background: '#f8fafc',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <Tabs
          size="small"
          activeKey={statusTab}
          onChange={setStatusTab}
          tabBarStyle={{ margin: 0 }}
          items={[
            { key: 'all',       label: <span>全部 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{counts.all}</span></span> },
            { key: 'attention', label: <span style={{ color: counts.attention > 0 ? '#dc2626' : undefined }}>需处理 <span style={{ fontFamily: "'JetBrains Mono'", marginLeft: 4 }}>{counts.attention}</span></span> },
            { key: 'pending',   label: <span>待审 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{counts.pending}</span></span> },
            { key: 'success',   label: <span>已确认 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{counts.success}</span></span> },
          ]}
        />
        <Segmented
          size="small"
          value={viewMode}
          onChange={(v) => setViewMode(v as any)}
          options={[
            { value: 'cards', icon: <AppstoreOutlined /> },
            { value: 'list',  icon: <UnorderedListOutlined /> },
          ]}
        />
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 16px 16px', scrollbarGutter: 'stable' }}>
        {runs.length === 0 ? (
          <div style={{ padding: '60px 20px', textAlign: 'center', color: '#a1a1aa' }}>
            <FileTextOutlined style={{ fontSize: 28, color: '#d4d4d8', marginBottom: 10 }} />
            <div style={{ fontSize: 13 }}>暂无报告</div>
          </div>
        ) : viewMode === 'cards' ? (
          runs.map((r) => (
            <ReportCard
              key={r.id}
              run={r}
              expanded={expandedRun === r.id}
              onToggle={() => setExpandedRun(expandedRun === r.id ? null : r.id)}
            />
          ))
        ) : (
          <ReportListTable runs={runs} navigate={navigate} />
        )}
      </div>
    </>
  );
}

function ReportListTable({ runs, navigate }: { runs: PatientAgentRun[]; navigate: any }) {
  return (
    <div style={{ background: '#ffffff', borderRadius: 8, boxShadow: '0 0 0 1px rgba(15,23,42,0.04)', overflow: 'hidden' }}>
      <table className="his-table">
        <thead>
          <tr>
            <th style={{ width: 80 }}>状态</th>
            <th style={{ width: 60 }}>风险</th>
            <th>标题</th>
            <th style={{ width: 140 }}>智能体</th>
            <th style={{ width: 100 }}>时间</th>
            <th style={{ width: 90 }}>审核人</th>
            <th style={{ width: 60, textAlign: 'right' }}>操作</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => {
            const sc = statusConf[r.status];
            return (
              <tr key={r.id} style={{ cursor: 'pointer' }}>
                <td>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: sc.color, fontSize: 11 }}>
                    {sc.icon}<span>{sc.label}</span>
                  </span>
                </td>
                <td><RiskBadge level={r.riskLevel} /></td>
                <td>
                  <div style={{ fontWeight: 500, color: '#0f172a' }}>{r.title}</div>
                  <div style={{ fontSize: 10, color: '#71717a', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 400 }}>{r.summary}</div>
                </td>
                <td>
                  <div style={{ fontSize: 12 }}>{r.agentName}</div>
                  <div style={{ fontSize: 10, color: '#a1a1aa' }}>{r.agentCategory}</div>
                </td>
                <td className="mono" style={{ color: '#71717a' }}>{fmtDate(r.recordedAt)}</td>
                <td style={{ color: r.reviewerName ? '#15803d' : '#cbd5e1' }}>{r.reviewerName ?? '—'}</td>
                <td style={{ textAlign: 'right' }}>
                  <a onClick={() => navigate(r.title.includes('万古霉素') ? '/prescription-review/5001' : '#')} style={{ color: '#2563eb' }}>查看</a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ─── 报告卡片 ─── */
function ReportCard({ run, expanded, onToggle }: { run: PatientAgentRun; expanded: boolean; onToggle: () => void }) {
  const sc = statusConf[run.status];
  return (
    <div style={{
      background: '#ffffff', borderRadius: 8, marginBottom: 8,
      boxShadow: '0 0 0 1px rgba(15,23,42,0.04)',
      overflow: 'hidden',
      transition: 'box-shadow 120ms',
    }}>
      <div
        onClick={onToggle}
        style={{
          padding: '12px 14px', cursor: 'pointer',
          display: 'flex', alignItems: 'flex-start', gap: 10,
        }}
      >
        <span style={{ color: sc.color, fontSize: 16, marginTop: 2, flexShrink: 0 }}>{sc.icon}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: '#0f172a' }}>{run.title}</span>
            <RiskBadge level={run.riskLevel} />
            <StatusPill tone={sc.tone}>{sc.label}</StatusPill>
          </div>
          <div style={{ fontSize: 12, color: '#3f3f46', lineHeight: 1.55, marginBottom: 6 }}>
            {run.summary}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#71717a' }}>
            <Space size={4}>
              <FileTextOutlined style={{ fontSize: 10 }} />
              <span>{run.agentName}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>{run.agentCategory}</span>
            </Space>
            <Space size={4}>
              <ClockCircleOutlined style={{ fontSize: 10 }} />
              <Tooltip title={fmtDate(run.recordedAt)}><span>{timeAgo(run.recordedAt)}</span></Tooltip>
              {run.reviewerName && (
                <>
                  <span style={{ color: '#d4d4d8' }}>·</span>
                  <span style={{ color: '#15803d' }}>{run.reviewerName} 已确认</span>
                </>
              )}
            </Space>
          </div>
        </div>
        <RightOutlined style={{
          fontSize: 10, color: '#a1a1aa', marginTop: 6,
          transform: expanded ? 'rotate(90deg)' : 'none', transition: 'transform 120ms',
        }} />
      </div>

      {expanded && (
        <div style={{
          padding: '12px 14px 14px', borderTop: '1px solid rgba(15,23,42,0.04)',
          background: '#fafaf9',
        }}>
          {/* 详细信息：AI 评估 / 风险点 / 建议 */}
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 4 }}>
              AI 评估
            </div>
            <div style={{ fontSize: 12, color: '#0f172a', lineHeight: 1.7 }}>
              {run.summary}
            </div>
          </div>
          {run.status === 'attention' && (
            <Space size={6}>
              <Button size="small" type="primary" icon={<CheckOutlined />}>通过</Button>
              <Button size="small" icon={<RollbackOutlined />}>退改</Button>
              <Button size="small" danger icon={<StopOutlined />}>驳回</Button>
              <Button size="small" type="link">查看完整审方</Button>
            </Space>
          )}
          {run.status === 'pending' && (
            <Space size={6}>
              <Button size="small" type="primary">审核确认</Button>
              <Button size="small" type="link">查看详情</Button>
            </Space>
          )}
          {run.status === 'success' && run.reviewerName && (
            <div style={{ fontSize: 11, color: '#71717a' }}>
              已于 {fmtDate(run.reviewedAt)} 由 <strong>{run.reviewerName}</strong> 确认
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── 左主区（档案视图）─── */
function ArchiveView({ patient, scrollRef }: { patient: any; scrollRef: React.MutableRefObject<HTMLDivElement | null> }) {
  return (
    <div ref={scrollRef as any} style={{
      flex: 1, overflowY: 'auto', padding: '10px 14px',
      scrollbarGutter: 'stable',
    }}>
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

      {patient.vitals && (
        <HisBox id="sec-vitals" source={['HIS', '护理']} title="入院体征">
          <HisGrid cols={3} items={[
            { k: '体温 T',  v: patient.vitals.t != null ? `${patient.vitals.t} °C` : '—', danger: (patient.vitals.t ?? 0) > 37.3 },
            { k: '脉搏 P',  v: patient.vitals.p != null ? `${patient.vitals.p} bpm` : '—' },
            { k: '呼吸 R',  v: patient.vitals.r != null ? `${patient.vitals.r} /min` : '—' },
            { k: '血压 BP', v: patient.vitals.bpSys && patient.vitals.bpDia ? `${patient.vitals.bpSys}/${patient.vitals.bpDia} mmHg` : '—', warn: (patient.vitals.bpSys ?? 0) > 140 },
            { k: '血氧',    v: patient.vitals.spo2 != null ? `${patient.vitals.spo2}%` : '—', danger: (patient.vitals.spo2 ?? 100) < 92 },
            { k: 'BMI',     v: patient.vitals.bmi != null ? `${patient.vitals.bmi}` : '—' },
          ]} />
        </HisBox>
      )}

      {(patient.chiefComplaint || (patient.pastHistory ?? []).length > 0) && (
        <HisBox id="sec-history" source="EMR" title="病史">
          <div style={{ padding: '6px 14px 10px', fontSize: 12, lineHeight: 1.75 }}>
            <BlockLine k="主诉"     v={patient.chiefComplaint} />
            <BlockLine k="现病史"   v={patient.presentIllness} />
            <BlockLine k="既往史"   v={(patient.pastHistory ?? []).join('；')} />
            <BlockLine k="手术外伤" v={(patient.surgicalHistory ?? []).join('；')} />
            <BlockLine k="家族史"   v={patient.familyHistory} />
            <BlockLine k="个人史"   v={[patient.socialHistory?.smoking, patient.socialHistory?.drinking, patient.socialHistory?.occupation].filter(Boolean).join('；')} />
          </div>
        </HisBox>
      )}

      {(patient.allergyDetails ?? []).length > 0 && (
        <HisBox id="sec-allergy" source={['EMR', 'HIS']} title="过敏史" danger>
          <div style={{ padding: '6px 14px 10px' }}>
            {patient.allergyDetails!.map((a: any, i: number) => (
              <div key={i} style={{ fontSize: 12, color: '#dc2626', marginBottom: 4 }}>
                <strong>{a.substance}</strong>
                <span style={{ color: '#71717a', marginLeft: 8 }}>反应 {a.reaction ?? '—'} · 严重度 {a.severity === 'severe' ? '重' : a.severity === 'moderate' ? '中' : '轻'}</span>
              </div>
            ))}
          </div>
        </HisBox>
      )}

      {(patient.currentDiagnoses ?? []).length > 0 && (
        <HisBox id="sec-diagnosis" source="HIS" title="当前诊断">
          <table className="his-table">
            <thead><tr><th style={{ width: 40 }}>#</th><th style={{ width: 100 }}>ICD-10</th><th>诊断名称</th><th style={{ width: 60 }}>主诊</th></tr></thead>
            <tbody>
              {patient.currentDiagnoses!.map((d: any, i: number) => (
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

      {(patient.medications ?? []).length > 0 && (
        <HisBox id="sec-meds" source="HIS" title={`当前医嘱（${(patient.medications ?? []).filter((m: any) => !m.stoppedAt).length}）`}>
          <table className="his-table">
            <thead><tr><th style={{ width: 110 }}>药品</th><th style={{ width: 60 }}>剂量</th><th style={{ width: 50 }}>频次</th><th style={{ width: 60 }}>途径</th><th style={{ width: 80 }}>起始</th><th>目的</th></tr></thead>
            <tbody>
              {patient.medications!.filter((m: any) => !m.stoppedAt).map((m: any, i: number) => (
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

      {(patient.labResults ?? []).length > 0 && (
        <div id="sec-labs">
          {patient.labResults!.map((panel: any, idx: number) => (
            <HisBox key={idx} source="LIS" title={`${panel.panel} · ${fmtDate(panel.measuredAt)}${panel.sampleType ? ' · ' + panel.sampleType : ''}`}>
              <table className="his-table">
                <thead><tr><th style={{ width: 130 }}>项目</th><th style={{ width: 90 }}>简称</th><th style={{ width: 110 }}>结果</th><th style={{ width: 80 }}>单位</th><th>参考</th></tr></thead>
                <tbody>
                  {panel.items.map((it: any, i: number) => (
                    <tr key={i}>
                      <td>{it.name}</td>
                      <td className="mono" style={{ color: '#71717a' }}>{it.shortName ?? '—'}</td>
                      <td className={it.flag === 'critical' ? 'danger mono' : it.flag === 'high' || it.flag === 'low' ? 'warn mono' : 'mono'}>
                        <strong>{it.value}</strong>
                        {it.flag === 'high' && ' ↑'}{it.flag === 'low' && ' ↓'}{it.flag === 'critical' && ' ↓↓'}
                      </td>
                      <td className="mono" style={{ color: '#71717a' }}>{it.unit}</td>
                      <td className="mono" style={{ color: '#71717a' }}>{it.refLow != null && it.refHigh != null ? `${it.refLow}–${it.refHigh}` : it.refHigh != null ? `≤ ${it.refHigh}` : it.refLow != null ? `≥ ${it.refLow}` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </HisBox>
          ))}
        </div>
      )}

      {(patient.microbiology ?? []).length > 0 && (
        <HisBox id="sec-micro" source={['LIS', 'Skill']} title="微生物 / 病原学">
          <table className="his-table">
            <thead><tr><th style={{ width: 140 }}>样本</th><th style={{ width: 80 }}>方法</th><th style={{ width: 90 }}>采集</th><th>结果</th></tr></thead>
            <tbody>
              {patient.microbiology!.map((m: any, i: number) => (
                <tr key={i}>
                  <td><strong>{m.sample}</strong></td>
                  <td>{m.method ?? '—'}</td>
                  <td className="mono">{new Date(m.collectedAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })}</td>
                  <td className={m.result.includes('阳性') || m.result.includes('检出') ? 'danger' : ''}>{m.result}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </HisBox>
      )}

      {(patient.imagings ?? []).length > 0 && (
        <HisBox id="sec-imaging" source="PACS" title="影像 / 检查报告">
          {patient.imagings!.map((img: any, i: number) => (
            <div key={i} style={{ padding: '8px 14px', borderBottom: i < patient.imagings!.length - 1 ? '1px dashed #e2e8f0' : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <strong style={{ fontSize: 12 }}>{img.type} · {img.site}</strong>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmtDate(img.examinedAt)}</span>
              </div>
              <div style={{ fontSize: 11, color: '#3f3f46', lineHeight: 1.6 }}>{img.finding}</div>
              <div style={{ fontSize: 11, color: '#0f172a', marginTop: 4 }}><span style={{ color: '#71717a' }}>结论　</span><strong>{img.conclusion}</strong></div>
            </div>
          ))}
        </HisBox>
      )}

      {(patient.progressNotes ?? []).length > 0 && (
        <HisBox id="sec-progress" source="EMR" title="病程记录">
          {patient.progressNotes!.map((n: any, i: number) => (
            <div key={i} style={{ padding: '8px 14px', borderBottom: i < patient.progressNotes!.length - 1 ? '1px dashed #e2e8f0' : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 12, fontWeight: 600 }}>{n.date} · <span style={{ color: '#2563eb', fontWeight: 500 }}>{n.type}</span></span>
                <span style={{ fontSize: 11, color: '#71717a' }}>{n.by}</span>
              </div>
              <div style={{ fontSize: 11, color: '#3f3f46', lineHeight: 1.65 }}>{n.note}</div>
            </div>
          ))}
        </HisBox>
      )}

      {(patient.intakeOutput ?? []).length > 0 && (
        <HisBox id="sec-io" source="护理" title="近期出入量">
          <table className="his-table">
            <thead><tr><th style={{ width: 90 }}>日期</th><th>入量</th><th>出量</th><th>尿量</th><th>平衡</th></tr></thead>
            <tbody>
              {patient.intakeOutput!.map((io: any, i: number) => {
                const bal = io.intake - io.output;
                return (
                  <tr key={i}>
                    <td className="mono">{io.date}</td>
                    <td className="mono">{io.intake} mL</td>
                    <td className="mono">{io.output} mL</td>
                    <td className="mono">{io.urine ?? '—'} mL</td>
                    <td className={`mono ${bal > 0 ? 'warn' : bal < -500 ? 'danger' : ''}`}>{bal > 0 ? '+' : ''}{bal} mL</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </HisBox>
      )}
    </div>
  );
}

/* ─── 右侧栏：智能体 + 档案摘要 ─── */
function SidePanel({ patient, recommendedAgents, onViewArchive }: {
  patient: any;
  recommendedAgents: AgentItem[];
  onViewArchive: () => void;
}) {
  const navigate = useNavigate();
  const [agentSearch, setAgentSearch] = useState('');
  const [selectedAgents, setSelectedAgents] = useState<number[]>([]);
  const filteredAgents = agentSearch
    ? recommendedAgents.filter((a) => a.name.includes(agentSearch) || a.code.includes(agentSearch))
    : recommendedAgents;

  const toggleAgent = (id: number) =>
    setSelectedAgents((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]);
  const allSelected = filteredAgents.length > 0 && filteredAgents.every((a) => selectedAgents.includes(a.id));
  const toggleAll = () =>
    setSelectedAgents(allSelected ? [] : filteredAgents.map((a) => a.id));
  const runBatch = () => {
    const ids = selectedAgents.join(',');
    navigate(`/runs/new?patients=${patient.id}&agents=${ids}`);
  };

  const abnormalLabs = (patient.labResults ?? [])
    .flatMap((p: any) => p.items.filter((it: any) => it.flag && it.flag !== 'normal'))
    .slice(0, 4);

  return (
    <div style={{
      width: 320, flexShrink: 0, display: 'flex', flexDirection: 'column',
      borderLeft: '1px solid rgba(15,23,42,0.04)',
      background: '#ffffff',
      overflowY: 'auto',
    }}>
      {/* 推荐执行 */}
      <div style={{ padding: '12px 14px 8px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <ThunderboltFilled style={{ color: '#2563eb' }} />
            可执行智能体
          </div>
          <Button size="small" type="link" onClick={() => navigate('/agents')} style={{ padding: 0, fontSize: 11 }}>
            全部 <RightOutlined style={{ fontSize: 9 }} />
          </Button>
        </div>
        <Input size="small" placeholder="搜索智能体" value={agentSearch} onChange={(e) => setAgentSearch(e.target.value)} style={{ marginBottom: 6 }} allowClear />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 4px 6px', fontSize: 11 }}>
          <Checkbox
            checked={allSelected}
            indeterminate={selectedAgents.length > 0 && !allSelected}
            onChange={toggleAll}
          >
            <span style={{ color: '#71717a' }}>全选</span>
          </Checkbox>
          <span style={{ color: selectedAgents.length > 0 ? '#2563eb' : '#a1a1aa', fontFamily: "'JetBrains Mono'" }}>
            已选 {selectedAgents.length} / {filteredAgents.length}
          </span>
        </div>
        {filteredAgents.map((a) => {
          const checked = selectedAgents.includes(a.id);
          return (
            <div key={a.id} style={{
              padding: '8px 10px', marginBottom: 6,
              background: checked ? '#eff6ff' : '#fafaf9', borderRadius: 6,
              border: checked ? '1px solid #2563eb' : '1px solid transparent',
              display: 'flex', alignItems: 'center', gap: 8,
              transition: 'all 100ms',
            }}>
              <Checkbox checked={checked} onChange={() => toggleAgent(a.id)} />
              <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => toggleAgent(a.id)}>
                <div style={{ fontSize: 12, fontWeight: 500, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                  {a.name}
                  {a.priority === 'P0' && <span style={{ fontSize: 9, padding: '0 4px', background: '#fef2f2', color: '#dc2626', borderRadius: 2, fontWeight: 600 }}>P0</span>}
                </div>
                <div style={{ fontSize: 10, color: '#71717a', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {a.category}
                </div>
              </div>
              <Tooltip title="立即运行单个">
                <Button size="small" type="text" icon={<PlayCircleOutlined />}
                  onClick={() => navigate(`/runs/new?patients=${patient.id}&agents=${a.id}`)} />
              </Tooltip>
            </div>
          );
        })}
      </div>

      {/* 批量运行 sticky 底部 */}
      {selectedAgents.length > 0 && (
        <div style={{
          position: 'sticky', bottom: 0, marginTop: 'auto',
          padding: '10px 14px',
          background: '#ffffff',
          borderTop: '1px solid rgba(15,23,42,0.08)',
          boxShadow: '0 -4px 12px -8px rgba(15, 23, 42, 0.10)',
        }}>
          <Button
            type="primary"
            icon={<PlayCircleOutlined />}
            block
            onClick={runBatch}
          >
            对该患者运行 {selectedAgents.length} 个智能体
          </Button>
          <div style={{ fontSize: 10, color: '#71717a', textAlign: 'center', marginTop: 4 }}>
            将进入执行向导确认参数
          </div>
        </div>
      )}

      {/* 档案摘要 */}
      <div style={{ padding: '8px 14px 14px', borderTop: '1px solid rgba(15,23,42,0.04)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
            档案摘要
          </div>
          <Button size="small" type="link" onClick={onViewArchive} style={{ padding: 0, fontSize: 11 }}>
            完整档案 <RightOutlined style={{ fontSize: 9 }} />
          </Button>
        </div>

        <SummaryRow label="主要诊断" value={patient.primaryDiagnosis} danger />
        <SummaryRow label="过敏" value={(patient.allergies ?? patient.allergyDetails?.map((a: any) => a.substance) ?? []).join('、') || '无'} danger={(patient.allergies?.length ?? 0) > 0} />
        <SummaryRow label="既往" value={(patient.pastHistory ?? patient.pastConditions ?? []).slice(0, 2).join('；') || '—'} />
        <SummaryRow label="在用医嘱" value={`${(patient.medications ?? []).filter((m: any) => !m.stoppedAt).length} 种`} />
        <SummaryRow label="异常化验" value={`${abnormalLabs.length} 项`} warn={abnormalLabs.length > 0} />
        {abnormalLabs.length > 0 && (
          <div style={{ fontSize: 10, color: '#71717a', paddingLeft: 70, marginTop: -2 }}>
            {abnormalLabs.slice(0, 3).map((it: any) => (
              <span key={it.name} style={{ marginRight: 8, fontFamily: "'JetBrains Mono'" }}>
                {it.shortName ?? it.name}{' '}
                <strong style={{ color: it.flag === 'critical' ? '#dc2626' : '#d97706' }}>{it.value}{it.flag === 'high' ? '↑' : '↓'}</strong>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryRow({ label, value, danger, warn }: { label: string; value: string; danger?: boolean; warn?: boolean }) {
  const color = danger ? '#dc2626' : warn ? '#d97706' : '#0f172a';
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', fontSize: 12, padding: '4px 0', lineHeight: 1.55 }}>
      <span style={{ width: 70, flexShrink: 0, color: '#71717a', fontSize: 11 }}>{label}</span>
      <span style={{ flex: 1, minWidth: 0, color, fontWeight: danger || warn ? 500 : 400 }}>{value}</span>
    </div>
  );
}
