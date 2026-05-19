// 工作台 v6 · 三栏 Inbox · 可拖动 · 右栏完整报告
import { Button, Select, Input, Tooltip } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useState, useMemo, useRef, useEffect } from 'react';
import { DirectorDashboard } from './DirectorDashboard';
import {
  ArrowRightOutlined, CheckCircleFilled, FileTextOutlined, MonitorOutlined,
  ApartmentOutlined, MedicineBoxOutlined, ReadOutlined, ThunderboltFilled,
  ClockCircleOutlined, WarningFilled, CheckOutlined, RollbackOutlined, StopOutlined,
  SearchOutlined,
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
              {/* 报告头部 —— HIS 风 */}
              <div style={{
                padding: '8px 14px', flexShrink: 0,
                borderBottom: '1px solid rgba(9,9,11,0.12)',
                background: '#ffffff',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#09090b' }}>
                    审方单 · {selected.patientName} · {selected.title}
                  </div>
                  <div style={{ fontSize: 11, color: '#71717a', marginTop: 1 }}>
                    单号 RPT-{selected.id} · 生成 {new Date(selected.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })} · 来源 医嘱审核 #5 v4.1
                  </div>
                </div>
                {selected.link && (
                  <Tooltip title="打开完整审方页">
                    <Button size="small" type="text" icon={<ArrowRightOutlined />} onClick={() => navigate(selected.link!)} />
                  </Tooltip>
                )}
              </div>

              {/* 报告 Body —— HIS 风：区块标题 + 标签值表格 */}
              <div style={{ flex: 1, overflowY: 'auto', background: '#ffffff' }}>
                <HisSection title="基本信息">
                  <HisRow k="姓名 / 性别 / 年龄" v={`${selected.patientName} · 男 · 68`} />
                  <HisRow k="病案号 / 床位"      v={`${selected.patientMrn} · ${selected.bedNo}`} mono />
                  <HisRow k="科室"               v={selected.deptName} />
                  <HisRow k="主治"               v={selected.attendingPhysician} />
                  <HisRow k="主要诊断"           v={selected.primaryDiagnosis} />
                  <HisRow k="入院 / 住院天数"    v="2026-05-15 · D3" mono />
                </HisSection>

                <HisSection title="过敏 / 实验室关键值">
                  <HisRow k="药物过敏"    v="青霉素（皮疹）" danger />
                  <HisRow k="eGFR"        v="28 mL/min ↓ （CKD 3b）" danger mono />
                  <HisRow k="ALT"         v="42 U/L" mono />
                  <HisRow k="K+"          v="4.2 mmol/L" mono />
                  <HisRow k="同期肾毒药"  v="呋塞米 20mg bid（肾毒性叠加）" warn />
                </HisSection>

                <HisSection title="本次医嘱">
                  <HisRow k="药品名称" v="万古霉素" />
                  <HisRow k="剂量频次" v="1g q12h" mono />
                  <HisRow k="给药途径" v="静脉滴注" />
                  <HisRow k="医嘱类型" v="长期医嘱" />
                  <HisRow k="开方医师" v={selected.attendingPhysician} />
                  <HisRow k="开方时间" v={new Date(selected.createdAt).toLocaleString('zh-CN')} mono />
                </HisSection>

                <HisSection title="AI 评估结论">
                  <HisRow k="审查结果" v="不通过" danger bold />
                  <HisRow k="主因"     v="剂量过高（CKD 3b）" danger />
                  <HisRow k="详述"     v={selected.description} />
                  <HisRow k="依据"     v="Sanford 2024；TDM 实验室规则 v1.2；患者实测 eGFR" />
                </HisSection>

                <HisSection title="风险点 · 3 项">
                  {[
                    { level: '高', color: '#dc2626', title: '剂量过高（CKD 3b）',  desc: '总日剂量 2g，按 eGFR 28 应降至 1g/日', src: 'Sanford 2024' },
                    { level: '中', color: '#d97706', title: '需 TDM 监测',         desc: '给药 24h 后采血测谷浓度，目标 10-15 mg/L', src: 'TDM 规则 v1.2' },
                    { level: '低', color: '#2563eb', title: '潜在肾毒性叠加',     desc: '同期呋塞米 20mg bid，注意肾功能动态', src: 'DDI 库' },
                  ].map((r, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8, fontSize: 12, padding: '4px 0', borderBottom: i < 2 ? '1px dashed rgba(9,9,11,0.06)' : 'none' }}>
                      <span style={{ width: 26, color: r.color, fontWeight: 600, flexShrink: 0 }}>{r.level}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div><strong style={{ color: '#09090b' }}>{r.title}</strong></div>
                        <div style={{ color: '#3f3f46', marginTop: 1 }}>{r.desc}</div>
                      </div>
                      <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa', flexShrink: 0 }}>{r.src}</span>
                    </div>
                  ))}
                </HisSection>

                <HisSection title="建议处置">
                  <HisRow k="建议方案" v="万古霉素 1g iv q24h" success bold />
                  <HisRow k="首剂"     v="25 mg/kg（按 70kg 计 1.75g）" mono />
                  <HisRow k="监测 1"   v="给药 24h 后采血测谷浓度（10-15 mg/L）" />
                  <HisRow k="监测 2"   v="每 48h 复查肾功能" />
                  <HisRow k="联用调整" v="停用呋塞米或换螺内酯" warn />
                </HisSection>

                <HisSection title="药师备注">
                  <Input.TextArea rows={3} placeholder="写明决策理由（驳回 / 退改时必填，用于归档审计）" />
                </HisSection>
              </div>

              {/* 决策按钮 + SLA */}
              <div style={{
                padding: '10px 16px', flexShrink: 0,
                background: '#ffffff', borderTop: '1px solid rgba(9,9,11,0.06)',
              }}>
                {selectedSla && (
                  <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    fontSize: 11, color: '#71717a', marginBottom: 8,
                  }}>
                    <span>
                      <ClockCircleOutlined style={{ marginRight: 4, color: selectedSla.tone === 'overdue' ? '#dc2626' : selectedSla.tone === 'urgent' ? '#d97706' : '#71717a' }} />
                      SLA 剩余
                      <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 600, marginLeft: 6, color: selectedSla.tone === 'overdue' ? '#dc2626' : selectedSla.tone === 'urgent' ? '#d97706' : '#09090b' }}>
                        {selectedSla.text}
                      </span>
                    </span>
                    <span style={{ fontFamily: "'JetBrains Mono'" }}>来源 医嘱审核 #5 v4.1</span>
                  </div>
                )}
                <div style={{ display: 'flex', gap: 6 }}>
                  <Button type="primary" icon={<CheckOutlined />} style={{ flex: 1 }}
                    onClick={() => {
                      const idx = filtered.findIndex((t) => t.id === selected.id);
                      if (idx < filtered.length - 1) setSelectedId(filtered[idx + 1].id);
                    }}>通过</Button>
                  <Button icon={<RollbackOutlined />} style={{ flex: 1 }}>退改</Button>
                  <Button danger icon={<StopOutlined />} style={{ flex: 1 }}>驳回</Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* HIS 风：区块标题条 */
function HisSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{
        padding: '4px 14px',
        background: '#f4f4f5',
        borderBottom: '1px solid rgba(9,9,11,0.08)',
        borderTop: '1px solid rgba(9,9,11,0.08)',
        fontSize: 12, fontWeight: 600, color: '#3f3f46',
        letterSpacing: '0.02em',
        borderLeft: '2px solid #0f766e',
      }}>
        {title}
      </div>
      <div style={{ padding: '6px 14px' }}>{children}</div>
    </div>
  );
}

/* HIS 风：标签值行 */
function HisRow({ k, v, danger, warn, success, bold, mono }: {
  k: string; v?: string | null;
  danger?: boolean; warn?: boolean; success?: boolean;
  bold?: boolean; mono?: boolean;
}) {
  const color = danger ? '#dc2626' : warn ? '#d97706' : success ? '#15803d' : '#09090b';
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', fontSize: 12, padding: '2px 0', lineHeight: 1.6 }}>
      <span style={{ width: 110, color: '#71717a', flexShrink: 0 }}>{k}</span>
      <span style={{
        flex: 1, minWidth: 0, color, fontWeight: bold ? 600 : 400,
        fontFamily: mono ? "'JetBrains Mono'" : undefined,
      }}>
        {v ?? '—'}
      </span>
    </div>
  );
}
