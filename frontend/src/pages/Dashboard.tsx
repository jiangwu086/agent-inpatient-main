// 工作台 v6 · 三栏 Inbox · 可拖动 · 右栏完整报告
import { Button, Select, Input, Avatar, Tooltip, Divider } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useState, useMemo, useRef, useEffect } from 'react';
import { DirectorDashboard } from './DirectorDashboard';
import {
  ArrowRightOutlined, CheckCircleFilled, FileTextOutlined, MonitorOutlined,
  ApartmentOutlined, MedicineBoxOutlined, ReadOutlined, ThunderboltFilled,
  ClockCircleOutlined, WarningFilled, CheckOutlined, RollbackOutlined, StopOutlined,
  SearchOutlined, ExperimentOutlined, AlertOutlined, BulbOutlined, BookOutlined,
} from '@ant-design/icons';
import { todoTasks, currentUser } from '@/mock';
import { RiskBadge } from '@/components/ui';
import { useCurrentRole } from '@/stores/role';

type TaskType = (typeof todoTasks)[number]['type'];

const typeConf: Record<TaskType, { label: string; color: string }> = {
  prescription_review:  { label: '审方',     color: '#0f766e' },
  monitoring:           { label: '监护',     color: '#2563eb' },
  consultation:         { label: '会诊',     color: '#7c3aed' },
  mdt:                  { label: 'MDT',      color: '#7c3aed' },
  reconciliation:       { label: '用药重整', color: '#0369a1' },
  individualized:       { label: '方案优化', color: '#0369a1' },
  adr_followup:         { label: 'ADR',      color: '#dc2626' },
  critical_value:       { label: '危急值',   color: '#dc2626' },
  discharge_education:  { label: '出院教育', color: '#d97706' },
  chronic_followup:     { label: '慢病随访', color: '#16a34a' },
  outpatient_consult:   { label: '门诊咨询', color: '#16a34a' },
  pharmacy_clinic:      { label: '药学门诊', color: '#16a34a' },
  report_review:        { label: '审报告',   color: '#0369a1' },
};

const buckets = [
  { key: 'all',       label: '全部',     icon: <ThunderboltFilled />,   types: null as TaskType[] | null },
  { key: 'review',    label: '审方',     icon: <MedicineBoxOutlined />, types: ['prescription_review'] as TaskType[] },
  { key: 'monitor',   label: '用药监护', icon: <MonitorOutlined />,     types: ['monitoring', 'critical_value', 'adr_followup'] as TaskType[] },
  { key: 'ward',      label: '查房会诊', icon: <ApartmentOutlined />,   types: ['consultation', 'mdt'] as TaskType[] },
  { key: 'discharge', label: '出院相关', icon: <FileTextOutlined />,    types: ['discharge_education', 'reconciliation'] as TaskType[] },
  { key: 'report',    label: '审报告',   icon: <ReadOutlined />,        types: ['report_review'] as TaskType[] },
];

function slaText(due?: string) {
  if (!due) return null;
  const mins = Math.floor((new Date(due).getTime() - Date.now()) / 60000);
  if (mins <= 0) return { text: '已超时', tone: 'overdue' as const, mins };
  if (mins < 120) return { text: `${Math.floor(mins / 60)}h${mins % 60}m`, tone: 'urgent' as const, mins };
  return { text: `${Math.floor(mins / 60)}h${mins % 60}m`, tone: 'normal' as const, mins };
}

// 拖动条
function Resizer({ onDrag }: { onDrag: (dx: number) => void }) {
  const dragging = useRef(false);
  const startX = useRef(0);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return;
      onDrag(e.clientX - startX.current);
      startX.current = e.clientX;
    };
    const onUp = () => { dragging.current = false; document.body.style.cursor = ''; document.body.style.userSelect = ''; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, [onDrag]);

  return (
    <div
      onMouseDown={(e) => {
        dragging.current = true; startX.current = e.clientX;
        document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none';
      }}
      style={{
        width: 4, flexShrink: 0, cursor: 'col-resize',
        background: 'transparent', position: 'relative', zIndex: 10,
      }}
      className="col-resizer"
    />
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const role = useCurrentRole();

  // 角色变化时重置默认 bucket / filter
  const [bucketKey, setBucketKey] = useState(role.defaultBucket);
  const [riskFilter, setRiskFilter] = useState<string[]>(role.defaultRiskFilter ?? []);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(todoTasks[0]?.id ?? null);
  const [leftW, setLeftW] = useState(220);
  const [centerW, setCenterW] = useState(380);

  useEffect(() => {
    setBucketKey(role.defaultBucket);
    setRiskFilter(role.defaultRiskFilter ?? []);
  }, [role.id]);

  const bucket = buckets.find((b) => b.key === bucketKey) ?? buckets[0];

  const filtered = useMemo(() => {
    return todoTasks
      .filter((t) => bucket.types == null || bucket.types.includes(t.type))
      .filter((t) => riskFilter.length === 0 || (t.riskLevel && riskFilter.includes(t.riskLevel)))
      .filter((t) => {
        if (!search) return true;
        const s = search.toLowerCase();
        return t.title.toLowerCase().includes(s)
          || (t.patientName ?? '').toLowerCase().includes(s)
          || (t.bedNo ?? '').includes(search);
      })
      .sort((a, b) => {
        const sa = slaText(a.slaDueAt)?.mins ?? Infinity;
        const sb = slaText(b.slaDueAt)?.mins ?? Infinity;
        return sa - sb;
      });
  }, [bucketKey, riskFilter, search]);

  // 主任角色走 dashboard 模式（所有 hooks 之后才能 early return）
  if (role.layoutMode === 'dashboard') return <DirectorDashboard />;

  const greeting = (() => {
    const h = new Date().getHours();
    return h < 11 ? '早上好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好';
  })();

  const selected = todoTasks.find((t) => t.id === selectedId) ?? filtered[0];
  const selectedSla = slaText(selected?.slaDueAt);

  const bucketCount = (b: typeof buckets[number]) =>
    b.types == null
      ? todoTasks.filter((t) => t.status !== 'completed').length
      : todoTasks.filter((t) => b.types!.includes(t.type) && t.status !== 'completed').length;

  const overdueCount = todoTasks.filter((t) => slaText(t.slaDueAt)?.tone === 'overdue').length;
  const urgentCount  = todoTasks.filter((t) => slaText(t.slaDueAt)?.tone === 'urgent').length;

  return (
    <div style={{
      margin: -24, height: 'calc(100vh - 52px)',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
      borderTop: '1px solid rgba(9,9,11,0.06)',
    }}>
      {/* 顶部薄条 */}
      <div style={{
        height: 44, padding: '0 20px', flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: '#fafaf9', borderBottom: '1px solid rgba(9,9,11,0.06)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: '#09090b' }}>
            {greeting}，{currentUser.displayName.replace('张', '')}药师
          </span>
          <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
            {new Date().toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 12 }}>
          {overdueCount > 0 && (
            <span style={{ color: '#dc2626', fontWeight: 500 }}>
              <WarningFilled style={{ marginRight: 4 }} />超时 {overdueCount}
            </span>
          )}
          {urgentCount > 0 && (
            <span style={{ color: '#d97706', fontWeight: 500 }}>
              <ClockCircleOutlined style={{ marginRight: 4 }} />紧急 {urgentCount}
            </span>
          )}
          <span style={{ color: '#71717a' }}>
            本月审方 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>247</strong>
          </span>
          <span style={{ color: '#71717a' }}>
            采纳率 <strong style={{ color: '#16a34a', fontFamily: "'JetBrains Mono'" }}>89%</strong>
          </span>
          <div style={{ width: 1, height: 16, background: 'rgba(9,9,11,0.1)' }} />
          <span style={{ color: '#71717a' }}>
            {role.shortName}
            <span style={{ color: '#a1a1aa', marginLeft: 6 }}>· {role.scope.label}</span>
          </span>
        </div>
      </div>

      {/* 三栏主体 */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* ─── 左栏 ─── */}
        <div style={{
          width: leftW, flexShrink: 0,
          background: '#fafaf9', overflowY: 'auto',
        }}>
          <div style={{ padding: '14px 16px 8px', fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1aa' }}>
            待办
          </div>
          {buckets.filter((b) => role.visibleBuckets.includes(b.key)).map((b) => {
            const active = b.key === bucketKey;
            const count = bucketCount(b);
            return (
              <button key={b.key} onClick={() => setBucketKey(b.key)}
                style={{
                  width: '100%', padding: '7px 16px',
                  display: 'flex', alignItems: 'center', gap: 10,
                  background: active ? '#ffffff' : 'transparent',
                  border: 'none', borderLeft: active ? '2px solid #0f766e' : '2px solid transparent',
                  color: active ? '#0f766e' : '#3f3f46', cursor: 'pointer',
                  fontSize: 13, fontWeight: active ? 600 : 400, textAlign: 'left',
                  transition: 'all 120ms',
                }}>
                <span style={{ fontSize: 13, color: active ? '#0f766e' : '#71717a' }}>{b.icon}</span>
                <span style={{ flex: 1 }}>{b.label}</span>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: count > 0 ? (active ? '#0f766e' : '#71717a') : '#cbd5e1' }}>
                  {count}
                </span>
              </button>
            );
          })}

          <div style={{ padding: '14px 16px 8px', marginTop: 8, fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1aa' }}>SLA</div>
          <div style={{ padding: '4px 16px', display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span style={{ color: '#dc2626' }}><WarningFilled style={{ marginRight: 6, fontSize: 11 }} />超时</span>
            <span style={{ fontFamily: "'JetBrains Mono'", color: overdueCount > 0 ? '#dc2626' : '#cbd5e1', fontWeight: 600 }}>{overdueCount}</span>
          </div>
          <div style={{ padding: '4px 16px', display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span style={{ color: '#d97706' }}><ClockCircleOutlined style={{ marginRight: 6, fontSize: 11 }} />2h 内</span>
            <span style={{ fontFamily: "'JetBrains Mono'", color: urgentCount > 0 ? '#d97706' : '#cbd5e1', fontWeight: 600 }}>{urgentCount}</span>
          </div>

          <div style={{ padding: '14px 16px 8px', marginTop: 8, fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1aa' }}>快捷入口</div>
          {role.quickAccess.map((q) => (
            <button key={q.label} onClick={() => navigate(q.link)}
              style={{ width: '100%', padding: '6px 16px', display: 'flex', justifyContent: 'space-between',
                background: 'transparent', border: 'none', color: '#3f3f46', cursor: 'pointer', fontSize: 13, textAlign: 'left' }}>
              <span>{q.label}</span>
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#a1a1aa' }}>{q.count}</span>
            </button>
          ))}
        </div>

        <Resizer onDrag={(dx) => setLeftW((w) => Math.max(160, Math.min(360, w + dx)))} />

        {/* ─── 中栏 ─── */}
        <div style={{ width: centerW, flexShrink: 0, display: 'flex', flexDirection: 'column', borderLeft: '1px solid rgba(9,9,11,0.06)' }}>
          <div style={{
            padding: '10px 14px', flexShrink: 0,
            borderBottom: '1px solid rgba(9,9,11,0.06)',
            display: 'flex', alignItems: 'center', gap: 6,
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#09090b' }}>{bucket.label}</div>
              <div style={{ fontSize: 11, color: '#71717a' }}>{filtered.length} 条 · 按 SLA 排序</div>
            </div>
            <Select mode="multiple" placeholder="风险" allowClear
              value={riskFilter} onChange={setRiskFilter}
              size="small" style={{ minWidth: 110 }} maxTagCount="responsive"
              options={[
                { value: 'high', label: '高危' },
                { value: 'medium', label: '中危' },
                { value: 'low', label: '关注' },
              ]} />
          </div>

          <div style={{ padding: '8px 14px', flexShrink: 0, borderBottom: '1px solid rgba(9,9,11,0.04)' }}>
            <Input size="small" prefix={<SearchOutlined style={{ color: '#a1a1aa', fontSize: 11 }} />}
              placeholder="搜索患者 / 床号 / 任务" value={search} onChange={(e) => setSearch(e.target.value)} allowClear />
          </div>

          <div style={{ flex: 1, overflowY: 'auto' }}>
            {filtered.length === 0 && (
              <div style={{ padding: 60, textAlign: 'center', color: '#a1a1aa' }}>
                <CheckCircleFilled style={{ fontSize: 28, color: '#d4d4d8', marginBottom: 10 }} />
                <div style={{ fontSize: 13 }}>没有匹配的任务</div>
              </div>
            )}
            {filtered.map((t) => {
              const active = t.id === selected?.id;
              const tc = typeConf[t.type];
              const sla = slaText(t.slaDueAt);
              return (
                <div key={t.id} onClick={() => setSelectedId(t.id)}
                  style={{
                    padding: '10px 14px',
                    borderBottom: '1px solid rgba(9,9,11,0.04)',
                    borderLeft: active ? '3px solid #0f766e' : '3px solid transparent',
                    background: active ? '#f0fdfa' : 'transparent',
                    cursor: 'pointer', transition: 'background 100ms',
                  }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    {t.riskLevel && <RiskBadge level={t.riskLevel} />}
                    <span style={{ fontSize: 11, color: tc.color, fontWeight: 600 }}>{tc.label}</span>
                    {sla && (
                      <span style={{
                        marginLeft: 'auto', fontFamily: "'JetBrains Mono'", fontSize: 11, fontWeight: 500,
                        color: sla.tone === 'overdue' ? '#dc2626' : sla.tone === 'urgent' ? '#d97706' : '#71717a',
                      }}>
                        {sla.tone === 'overdue' && <WarningFilled style={{ marginRight: 3, fontSize: 9 }} />}
                        {sla.text}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#09090b', marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {t.patientName ?? '—'} <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', fontWeight: 400, marginLeft: 4 }}>{t.bedNo}</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#3f3f46', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {t.title}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <Resizer onDrag={(dx) => setCenterW((w) => Math.max(260, Math.min(600, w + dx)))} />

        {/* ─── 右栏：完整任务报告 ─── */}
        <div style={{ flex: 1, minWidth: 480, display: 'flex', flexDirection: 'column', background: '#fafaf9', borderLeft: '1px solid rgba(9,9,11,0.06)' }}>
          {!selected ? (
            <div style={{ padding: 60, textAlign: 'center', color: '#a1a1aa' }}>选择任务查看详情</div>
          ) : (
            <>
              {/* 报告头部 */}
              <div style={{
                padding: '14px 20px', flexShrink: 0,
                borderBottom: '1px solid rgba(9,9,11,0.06)',
                background: '#ffffff',
                display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12,
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>RPT-{selected.id}</code>
                    {selected.riskLevel && <RiskBadge level={selected.riskLevel} />}
                    <span style={{ fontSize: 11, color: typeConf[selected.type].color, fontWeight: 600 }}>
                      {typeConf[selected.type].label}
                    </span>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                    {selected.patientName} · {selected.title}
                  </div>
                  <div style={{ fontSize: 11, color: '#71717a', marginTop: 3 }}>
                    由 <strong>医嘱审核 #5 v4.1</strong> 智能体生成 · {new Date(selected.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                {selected.link && (
                  <Tooltip title="打开完整页面（含历史 / 多药联动）">
                    <Button size="small" type="text" icon={<ArrowRightOutlined />} onClick={() => navigate(selected.link!)} />
                  </Tooltip>
                )}
              </div>

              {/* 报告 Body */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
                {/* 患者信息 */}
                <SectionTitle icon={<ExperimentOutlined />} title="患者关键信息" />
                <div style={{ background: '#ffffff', border: '1px solid rgba(9,9,11,0.06)', borderRadius: 6, padding: 14, marginBottom: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                    <Avatar size={32} style={{ background: 'linear-gradient(135deg, #0f766e, #14b8a6)', fontSize: 13, fontWeight: 600 }}>
                      {selected.patientName?.charAt(0)}
                    </Avatar>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{selected.patientName}</div>
                      <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>
                        MRN {selected.patientMrn} · 床 {selected.bedNo} · 68 男
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 14px', fontSize: 12 }}>
                    <KV k="科室" v={selected.deptName} />
                    <KV k="主治医生" v={selected.attendingPhysician} />
                    <KV k="主要诊断" v={selected.primaryDiagnosis} span />
                    <KV k="过敏史" v="青霉素（皮疹）" vColor="#dc2626" />
                    <KV k="肾功能 eGFR" v="28 mL/min ↓" vColor="#dc2626" />
                    <KV k="肝功能 ALT" v="42 U/L" />
                    <KV k="入院 / 天数" v="2026-05-15 · D3" />
                  </div>
                </div>

                {/* 当前医嘱 */}
                <SectionTitle icon={<MedicineBoxOutlined />} title="本次医嘱" />
                <div style={{ background: '#ffffff', border: '1px solid rgba(9,9,11,0.06)', borderRadius: 6, padding: 14, marginBottom: 16 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#09090b', marginBottom: 6 }}>{selected.title}</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, fontSize: 11 }}>
                    <KV k="开方医师" v={selected.attendingPhysician} />
                    <KV k="开方时间" v={new Date(selected.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })} />
                    <KV k="医嘱类型" v="长期医嘱" />
                    <KV k="给药途径" v="静脉滴注" />
                  </div>
                </div>

                {/* AI 主结论 */}
                <SectionTitle icon={<AlertOutlined />} title="AI 主结论" tone="warn" />
                <div style={{
                  background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6,
                  padding: 14, marginBottom: 16,
                }}>
                  <div style={{ fontSize: 13, color: '#7f1d1d', lineHeight: 1.65, marginBottom: 8, fontWeight: 500 }}>
                    {selected.description}
                  </div>
                  <div style={{ fontSize: 12, color: '#991b1b' }}>
                    依据：患者 eGFR=28 mL/min（CKD 3b），万古霉素剂量应按肌酐清除率调整。当前 1g q12h 总日剂量 2g，
                    根据 Matzke 公式推算的负荷剂量后维持剂量应为 1g q24h，谷浓度目标 10-15 mg/L。
                  </div>
                </div>

                {/* 风险点逐项 */}
                <SectionTitle icon={<WarningFilled />} title="风险点（3 项）" />
                <div style={{ marginBottom: 16 }}>
                  {[
                    { level: 'high', title: '剂量过高（CKD 3b）',  desc: '总日剂量 2g，按 eGFR 28 应降至 1g/日', source: 'Sanford 指南 2024' },
                    { level: 'medium', title: '需 TDM 监测',           desc: '建议给药 24h 后采血测谷浓度，目标 10-15 mg/L', source: 'TDM 实验室规则 v1.2' },
                    { level: 'low',    title: '潜在肾毒性叠加',       desc: '同期使用呋塞米 20mg bid，注意肾功能动态监测', source: 'DDI 数据库' },
                  ].map((r, i) => (
                    <div key={i} style={{
                      background: '#ffffff', border: '1px solid rgba(9,9,11,0.06)', borderRadius: 6,
                      padding: 12, marginBottom: 8, display: 'flex', gap: 10,
                    }}>
                      <div style={{ flexShrink: 0 }}>
                        <RiskBadge level={r.level as any} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#09090b', marginBottom: 3 }}>{r.title}</div>
                        <div style={{ fontSize: 12, color: '#3f3f46', lineHeight: 1.5, marginBottom: 5 }}>{r.desc}</div>
                        <div style={{ fontSize: 10, color: '#a1a1aa', fontFamily: "'JetBrains Mono'" }}>
                          <BookOutlined style={{ marginRight: 4 }} />{r.source}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* AI 建议方案 */}
                <SectionTitle icon={<BulbOutlined />} title="AI 建议方案" tone="success" />
                <div style={{
                  background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 6,
                  padding: 14, marginBottom: 16,
                }}>
                  <div style={{ fontSize: 13, color: '#14532d', fontWeight: 600, marginBottom: 8 }}>
                    建议调整为：万古霉素 1g iv q24h
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: '#166534', lineHeight: 1.7 }}>
                    <li>负荷剂量首剂 25 mg/kg（按 70kg 计 1.75g）</li>
                    <li>给药 24h 后采血测谷浓度（目标 10-15 mg/L）</li>
                    <li>每 48h 复查肾功能，必要时再调整剂量</li>
                    <li>停用呋塞米或换用螺内酯，降低肾毒性叠加</li>
                  </ul>
                </div>

                {/* SLA */}
                {selectedSla && (
                  <div style={{
                    padding: '10px 14px', borderRadius: 6, marginBottom: 16,
                    background: selectedSla.tone === 'overdue' ? '#fef2f2' : selectedSla.tone === 'urgent' ? '#fffbeb' : '#ffffff',
                    border: `1px solid ${selectedSla.tone === 'overdue' ? '#fecaca' : selectedSla.tone === 'urgent' ? '#fde68a' : 'rgba(9,9,11,0.06)'}`,
                    display: 'flex', alignItems: 'center', gap: 10, fontSize: 13,
                  }}>
                    <ClockCircleOutlined style={{ color: selectedSla.tone === 'overdue' ? '#dc2626' : selectedSla.tone === 'urgent' ? '#d97706' : '#71717a', fontSize: 14 }} />
                    <span style={{ color: '#3f3f46' }}>SLA 剩余</span>
                    <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 600, color: selectedSla.tone === 'overdue' ? '#dc2626' : selectedSla.tone === 'urgent' ? '#d97706' : '#09090b' }}>
                      {selectedSla.text}
                    </span>
                  </div>
                )}

                <Divider style={{ margin: '8px 0 16px' }} />

                {/* 备注 */}
                <SectionTitle icon={<FileTextOutlined />} title="药师备注" />
                <Input.TextArea rows={4} placeholder="可选 · 写明决策理由，归档审计" style={{ background: '#ffffff', marginBottom: 16 }} />
              </div>

              {/* 决策按钮 */}
              <div style={{
                padding: '12px 20px', flexShrink: 0,
                background: '#ffffff', borderTop: '1px solid rgba(9,9,11,0.06)',
                display: 'flex', gap: 8,
              }}>
                <Button type="primary" icon={<CheckOutlined />} style={{ flex: 1 }}
                  onClick={() => {
                    const idx = filtered.findIndex((t) => t.id === selected.id);
                    if (idx < filtered.length - 1) setSelectedId(filtered[idx + 1].id);
                  }}>通过</Button>
                <Button icon={<RollbackOutlined />} style={{ flex: 1 }}>退改</Button>
                <Button danger icon={<StopOutlined />} style={{ flex: 1 }}>驳回</Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ icon, title, tone }: { icon: React.ReactNode; title: string; tone?: 'warn' | 'success' }) {
  const c = tone === 'warn' ? '#dc2626' : tone === 'success' ? '#15803d' : '#71717a';
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 6,
      fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase',
      color: c, marginBottom: 8,
    }}>
      {icon}<span>{title}</span>
    </div>
  );
}

function KV({ k, v, vColor, span }: { k: string; v?: string | null; vColor?: string; span?: boolean }) {
  return (
    <div style={span ? { gridColumn: 'span 2' } : undefined}>
      <div style={{ fontSize: 10, color: '#a1a1aa', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 2 }}>{k}</div>
      <div style={{ fontSize: 12, color: vColor ?? '#09090b', fontWeight: vColor ? 500 : 400 }}>{v ?? '—'}</div>
    </div>
  );
}
