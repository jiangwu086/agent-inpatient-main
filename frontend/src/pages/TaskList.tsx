// 任务中心 - 整合所有智能体产生的待办（cards + list 双视图）
import { Space, Button, Select, Input, Tooltip, Table } from 'antd';
import { ArrowRightOutlined, ClockCircleOutlined, ExportOutlined, EyeInvisibleOutlined, SearchOutlined } from '@ant-design/icons';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Surface, PageTitle, StatusPill, RiskBadge, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';

type TaskType =
  | 'prescription_review' | 'monitoring' | 'consultation' | 'mdt'
  | 'reconciliation' | 'individualized' | 'adr_followup' | 'critical_value'
  | 'discharge_education' | 'chronic_followup' | 'outpatient_consult' | 'pharmacy_clinic';

const typeConf: Record<TaskType, { label: string; tone: any; color: string; agent: string }> = {
  prescription_review:  { label: '审方',     tone: 'accent',  color: '#0f766e', agent: '医嘱审核 #5' },
  monitoring:           { label: '监护',     tone: 'info',    color: '#2563eb', agent: '药学监护 #2' },
  consultation:         { label: '会诊',     tone: 'info',    color: '#7c3aed', agent: '药学会诊 #3' },
  mdt:                  { label: 'MDT',      tone: 'info',    color: '#7c3aed', agent: 'MDT 会诊 #4' },
  reconciliation:       { label: '用药重整', tone: 'neutral', color: '#0369a1', agent: '用药重整 #8' },
  individualized:       { label: '方案优化', tone: 'neutral', color: '#0369a1', agent: '个体化 #6 / MTM #7' },
  adr_followup:         { label: 'ADR',      tone: 'danger',  color: '#dc2626', agent: 'ADR 监测 #22' },
  critical_value:       { label: '危急值',   tone: 'danger',  color: '#dc2626', agent: '危急值响应' },
  discharge_education:  { label: '出院教育', tone: 'warning', color: '#d97706', agent: '出院教育 #25' },
  chronic_followup:     { label: '慢病随访', tone: 'success', color: '#16a34a', agent: '慢病管理 #26' },
  outpatient_consult:   { label: '门诊咨询', tone: 'success', color: '#16a34a', agent: '门诊咨询 #24' },
  pharmacy_clinic:      { label: '药学门诊', tone: 'success', color: '#16a34a', agent: '专科门诊 #29' },
};

interface Task {
  id: number; type: TaskType;
  patientName?: string; bedNo?: string;
  riskLevel?: 'high' | 'medium' | 'low' | 'normal';
  title: string; description: string;
  createdAt: string; slaDueAt?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'dismissed';
  assignedTo?: string; link?: string;
}

const allTasks: Task[] = [
  { id: 1001, type: 'prescription_review', patientName: '王某某', bedNo: '02-15', riskLevel: 'high',   title: '万古霉素 1g q12h iv', description: 'eGFR 28，AI 建议剂量调整为 1g q24h', createdAt: '2026-05-19T09:32:00Z', slaDueAt: '2026-05-19T11:32:00Z', status: 'pending', link: '/prescription-review/5001' },
  { id: 1002, type: 'prescription_review', patientName: '李某某', bedNo: '03-08', riskLevel: 'high',   title: '阿司匹林 100mg qd po',   description: '与现有华法林相互作用',         createdAt: '2026-05-19T09:08:00Z', slaDueAt: '2026-05-19T11:08:00Z', status: 'pending', link: '/prescription-review/5002' },
  { id: 1003, type: 'prescription_review', patientName: '赵某某', bedNo: '01-22', riskLevel: 'high',   title: '头孢曲松 2g qd iv',     description: '青霉素过敏史，交叉过敏可能',                 createdAt: '2026-05-19T08:42:00Z', slaDueAt: '2026-05-19T10:42:00Z', status: 'pending', link: '/prescription-review/5003' },
  { id: 2001, type: 'monitoring', patientName: '王某某', bedNo: '02-15', riskLevel: 'high', title: '肾功能恶化趋势预警', description: 'eGFR 进行性下降 (45→28)', createdAt: '2026-05-19T08:00:00Z', status: 'pending' },
  { id: 2002, type: 'monitoring', patientName: '吴某某', bedNo: '03-15', riskLevel: 'medium', title: 'INR 异常升高', description: 'INR 3.8 (目标 2.0-3.0)', createdAt: '2026-05-19T07:45:00Z', status: 'pending' },
  { id: 3001, type: 'consultation', patientName: '孙某某', bedNo: '02-09', riskLevel: 'medium', title: '心内科会诊请求', description: '复杂 ACS 患者抗血小板方案优化', createdAt: '2026-05-19T09:00:00Z', slaDueAt: '2026-05-19T17:00:00Z', status: 'pending', assignedTo: '王主任药师' },
  { id: 3002, type: 'mdt', patientName: '钱某某', bedNo: '04-05', title: 'MDT - 肿瘤化疗方案', description: '心内科 + 肿瘤科 + 营养科 评估', createdAt: '2026-05-19T08:30:00Z', slaDueAt: '2026-05-20T17:00:00Z', status: 'pending' },
  { id: 4001, type: 'reconciliation', patientName: '周某某', bedNo: '05-11', title: '入院用药重整', description: '入院 24h 内 · 既往用药 6 种', createdAt: '2026-05-19T07:30:00Z', status: 'pending' },
  { id: 5001, type: 'individualized', patientName: '王某某', bedNo: '02-15', riskLevel: 'medium', title: '万古霉素 TDM 方案', description: '基于 75kg / eGFR 28 推荐 1g q24h iv', createdAt: '2026-05-19T09:50:00Z', status: 'pending' },
  { id: 6001, type: 'adr_followup', patientName: '孙某某', bedNo: '02-09', riskLevel: 'medium', title: 'ADR 24h 回访', description: '皮疹 + 头孢曲松，24h 内回访', createdAt: '2026-05-18T16:20:00Z', slaDueAt: '2026-05-19T16:20:00Z', status: 'pending' },
  { id: 6002, type: 'critical_value', patientName: '吴某某', bedNo: '03-15', riskLevel: 'high', title: 'K+ 6.2 mmol/L 危急值', description: '高钾血症 + 螺内酯使用中', createdAt: '2026-05-19T09:40:00Z', slaDueAt: '2026-05-19T10:10:00Z', status: 'pending' },
  { id: 7001, type: 'discharge_education', patientName: '钱某某', bedNo: '04-05', title: '出院教育材料待审', description: 'AI 已生成，需药师审核', createdAt: '2026-05-19T08:00:00Z', status: 'pending' },
  { id: 8001, type: 'chronic_followup', patientName: '黄某某', title: '抗凝随访 · 第 30 天', description: '出院后抗凝患者依从性回访', createdAt: '2026-05-19T07:00:00Z', status: 'pending' },
  { id: 9001, type: 'outpatient_consult', patientName: '门诊·张某', title: '抗凝药物相互作用咨询', description: '华法林与新加药物相互作用', createdAt: '2026-05-19T09:55:00Z', status: 'in_progress' },
];

function fmt(s: string) {
  return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function TaskCard({ t, navigate }: { t: Task; navigate: any }) {
  const tc = typeConf[t.type];
  const minsLeft = t.slaDueAt ? Math.floor((new Date(t.slaDueAt).getTime() - Date.now()) / 60000) : null;
  const urgent = minsLeft != null && minsLeft < 120 && minsLeft > 0;
  const overdue = minsLeft != null && minsLeft <= 0;
  return (
    <Surface hoverable onClick={() => t.link && navigate(t.link)} padding={14}
      style={overdue ? { borderColor: 'rgba(220,38,38,0.35)' } : urgent ? { borderColor: 'rgba(217,119,6,0.3)' } : undefined}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
        <StatusPill tone={tc.tone} dot>{tc.label}</StatusPill>
        {t.riskLevel && <RiskBadge level={t.riskLevel} />}
        {overdue && <StatusPill tone="danger" dot>已超时</StatusPill>}
        {urgent && !overdue && <StatusPill tone="warning" dot>SLA 临近</StatusPill>}
        <code style={{ marginLeft: 'auto', fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>#{t.id}</code>
      </div>
      <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em', marginBottom: 4 }}>{t.title}</h3>
      <p style={{ margin: '0 0 10px', fontSize: 12, color: '#71717a', lineHeight: 1.55 }}>{t.description}</p>
      {(t.patientName || t.bedNo) && (
        <div style={{ display: 'flex', gap: 8, padding: 8, background: '#fafaf9', borderRadius: 5, marginBottom: 10 }}>
          {t.patientName && <span style={{ fontSize: 12 }}><span style={{ color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: 10, marginRight: 6 }}>患者</span><strong style={{ color: '#09090b' }}>{t.patientName}</strong></span>}
          {t.bedNo && <span style={{ fontSize: 12 }}><span style={{ color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: 10, marginRight: 6 }}>床</span><span style={{ fontFamily: "'JetBrains Mono'", color: '#09090b' }}>{t.bedNo}</span></span>}
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)' }}>
        <Space size={8} style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
          <Tooltip title={`来源: ${tc.agent}`}><span style={{ color: tc.color }}>{tc.agent}</span></Tooltip>
          <span style={{ color: '#d4d4d8' }}>·</span>
          <span><ClockCircleOutlined style={{ fontSize: 10, marginRight: 3 }} />{fmt(t.createdAt)}</span>
          {t.slaDueAt && <><span style={{ color: '#d4d4d8' }}>·</span><span style={{ color: overdue ? '#dc2626' : urgent ? '#d97706' : '#71717a' }}>SLA {minsLeft != null && minsLeft > 0 ? `${Math.floor(minsLeft / 60)}h${minsLeft % 60}m` : '超时'}</span></>}
        </Space>
        <Space size={4}>
          <Button type="text" size="small" icon={<EyeInvisibleOutlined />} title="忽略" />
          <Button size="small" type={urgent || overdue ? 'primary' : 'default'} icon={<ArrowRightOutlined />}>处理</Button>
        </Space>
      </div>
    </Surface>
  );
}

export default function TaskList() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useViewMode('tasks', 'cards');
  const urlType = params.get('type') as TaskType | null;
  const typeFilter = urlType ?? 'all';

  const setTypeFilter = (t: TaskType | 'all') => {
    const next = new URLSearchParams(params);
    if (t === 'all') next.delete('type'); else next.set('type', t);
    setParams(next);
  };

  const filtered = typeFilter === 'all' ? allTasks : allTasks.filter((t) => t.type === typeFilter);

  const stats = [
    { key: 'all', label: '全部待办', count: allTasks.length, color: '#09090b', sub: '当前在册' },
    { key: 'urgent', label: '紧急 / 超时', count: allTasks.filter((t) => t.slaDueAt && new Date(t.slaDueAt).getTime() - Date.now() < 7200000).length, color: '#dc2626', sub: 'SLA 2h 内' },
    { key: 'high', label: '高风险', count: allTasks.filter((t) => t.riskLevel === 'high').length, color: '#d97706', sub: 'AI 标记' },
    { key: 'today', label: '今日完成', count: 18, color: '#16a34a', sub: '已处置' },
  ];

  const typeStats = Object.entries(typeConf).map(([type, conf]) => ({
    type: type as TaskType, conf,
    count: allTasks.filter((t) => t.type === type).length,
  })).filter((s) => s.count > 0);

  return (
    <div>
      <PageTitle
        eyebrow="实体中心"
        title="任务"
        description="所有智能体产生的待处理事项 · 审方 / 监护 / 会诊 / ADR / 教育 / 随访 等统一聚合"
        action={
          <Space>
            <Button icon={<ExportOutlined />}>导出</Button>
            <Button type="primary">批量分配</Button>
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 16 }}>
        {stats.map((s) => (
          <Surface key={s.key} padding={14}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>{s.label}</span>
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em', color: s.color }}>{s.count}</span>
            </div>
            <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 6 }}>{s.sub}</div>
          </Surface>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid rgba(9,9,11,0.08)', flexWrap: 'wrap', alignItems: 'center' }}>
        <button onClick={() => setTypeFilter('all')}
          style={{ border: typeFilter === 'all' ? '1px solid #0f766e' : '1px solid rgba(9,9,11,0.08)', background: typeFilter === 'all' ? '#f0fdfa' : '#ffffff', color: typeFilter === 'all' ? '#0f766e' : '#3f3f46', padding: '4px 12px', borderRadius: 5, cursor: 'pointer', fontWeight: 500, fontSize: 12 }}>
          全部 <span style={{ fontFamily: "'JetBrains Mono'", marginLeft: 4, color: typeFilter === 'all' ? '#0f766e' : '#a1a1aa' }}>{allTasks.length}</span>
        </button>
        {typeStats.map((s) => {
          const active = typeFilter === s.type;
          return (
            <button key={s.type} onClick={() => setTypeFilter(s.type)}
              style={{ border: active ? `1px solid ${s.conf.color}` : '1px solid rgba(9,9,11,0.08)', background: active ? '#fafaf9' : '#ffffff', color: active ? s.conf.color : '#3f3f46', padding: '4px 12px', borderRadius: 5, cursor: 'pointer', fontWeight: 500, fontSize: 12 }}>
              {s.conf.label} <span style={{ fontFamily: "'JetBrains Mono'", marginLeft: 4, color: active ? s.conf.color : '#a1a1aa' }}>{s.count}</span>
            </button>
          );
        })}
        <div style={{ flex: 1 }} />
        <Space size={8}>
          <Select defaultValue="pending" style={{ width: 110 }} size="small" options={[
            { value: 'pending', label: '待处理' }, { value: 'in_progress', label: '处理中' },
            { value: 'completed', label: '已完成' }, { value: 'dismissed', label: '已忽略' },
          ]} />
          <Input size="small" prefix={<SearchOutlined style={{ color: '#a1a1aa', fontSize: 12 }} />} placeholder="患者 / 床号" style={{ width: 180 }} />
          <ViewToggle value={view} onChange={setView} />
        </Space>
      </div>

      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 条任务
        {typeFilter !== 'all' && <span> · {typeConf[typeFilter].label}</span>}
      </div>

      {view === 'cards' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {filtered.map((t) => <TaskCard key={t.id} t={t} navigate={navigate} />)}
        </div>
      )}

      {view === 'list' && (
        <Surface padding={0}>
          <Table dataSource={filtered} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
            onRow={(t) => ({ onClick: () => t.link && navigate(t.link), style: { cursor: t.link ? 'pointer' : 'default' } })}
            columns={[
              { title: '类型', dataIndex: 'type', width: 100, render: (t: TaskType) => <StatusPill tone={typeConf[t].tone} dot>{typeConf[t].label}</StatusPill> },
              { title: '风险', dataIndex: 'riskLevel', width: 80, render: (r: any) => r ? <RiskBadge level={r} /> : <span style={{ color: '#cbd5e1' }}>—</span> },
              { title: '任务', render: (_, t: Task) => (
                <div><div style={{ fontWeight: 500 }}>{t.title}</div><div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>{t.description}</div></div>
              )},
              { title: '患者', width: 140, render: (_, t: Task) => t.patientName ? <span style={{ fontSize: 12 }}>{t.patientName} {t.bedNo && <span style={{ fontFamily: "'JetBrains Mono'", color: '#71717a' }}>· {t.bedNo}</span>}</span> : <span style={{ color: '#cbd5e1' }}>—</span> },
              { title: '来源', width: 160, render: (_, t: Task) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: typeConf[t.type].color }}>{typeConf[t.type].agent}</span> },
              { title: '创建', dataIndex: 'createdAt', width: 110, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{fmt(v)}</span> },
              { title: 'SLA', width: 110, render: (_, t: Task) => {
                if (!t.slaDueAt) return <span style={{ color: '#cbd5e1' }}>—</span>;
                const mins = Math.floor((new Date(t.slaDueAt).getTime() - Date.now()) / 60000);
                const overdue = mins <= 0;
                const urgent = mins < 120;
                return <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: overdue ? '#dc2626' : urgent ? '#d97706' : '#71717a' }}>{overdue ? '超时' : `${Math.floor(mins / 60)}h${mins % 60}m`}</span>;
              }},
              { title: '', width: 80, align: 'right' as const, render: () => <Button size="small" type="primary" icon={<ArrowRightOutlined />}>处理</Button> },
            ]}
          />
        </Surface>
      )}
    </div>
  );
}
