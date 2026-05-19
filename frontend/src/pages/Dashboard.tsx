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
              {/* 单据标题条（HIS 风深 teal）*/}
              <div style={{
                padding: '6px 14px', flexShrink: 0,
                background: 'linear-gradient(to bottom, #0f766e, #134e4a)',
                color: '#ffffff',
                borderBottom: '2px solid #f59e0b',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.5px' }}>
                    住院医嘱审查单
                  </span>
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#5eead4' }}>
                    单号 RPT-{selected.id}
                  </span>
                  <span style={{ fontSize: 10, padding: '1px 6px', background: '#dc2626', color: '#ffffff', borderRadius: 2, fontWeight: 600, letterSpacing: '0.5px' }}>
                    高风险
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, color: '#a7f3d0' }}>
                  <span>生成 {new Date(selected.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                  <span style={{ opacity: 0.4 }}>|</span>
                  <span>医嘱审核 #5 v4.1</span>
                  {selected.link && (
                    <Tooltip title="打开完整审方页">
                      <Button size="small" type="text" icon={<ArrowRightOutlined style={{ color: '#a7f3d0' }} />} onClick={() => navigate(selected.link!)} />
                    </Tooltip>
                  )}
                </div>
              </div>

              {/* 单据 Body —— 浅灰底 + section box */}
              <div style={{ flex: 1, overflowY: 'auto', background: '#eef2f6', padding: 8 }}>
                {/* 基本信息 - 4 列 grid */}
                <HisBox title="患者基本信息 & 本次入院情况">
                  <HisGrid items={[
                    { k: '姓名',         v: selected.patientName, bold: true },
                    { k: '性别 / 年龄',  v: '男 / 68岁' },
                    { k: '住院号',       v: selected.patientMrn },
                    { k: '床位号',       v: selected.bedNo },
                    { k: '科室',         v: selected.deptName },
                    { k: '主管医师',     v: `${selected.attendingPhysician}（主治医师）` },
                    { k: '主要诊断',     v: selected.primaryDiagnosis, danger: true, bold: true },
                    { k: '入院日期',     v: '2026-05-15 · D3' },
                    { k: '风险评估',     v: '高危 · 入院评估已完成', danger: true, bold: true, span: 2 },
                  ]} />
                </HisBox>

                {/* 实验室关键值 - 表格 */}
                <HisBox title="过敏史 & 实验室关键值">
                  <table className="his-table">
                    <thead>
                      <tr>
                        <th style={{ width: 100 }}>项目</th>
                        <th style={{ width: 140 }}>当前值</th>
                        <th style={{ width: 100 }}>参考范围</th>
                        <th>评估</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr><td>药物过敏</td>          <td className="danger">青霉素</td>            <td>—</td>               <td className="danger">皮疹·重要警示</td></tr>
                      <tr><td>eGFR</td>              <td className="danger mono">28 mL/min ↓↓</td><td className="mono">≥ 60</td><td className="danger">CKD 3b · 显著降低</td></tr>
                      <tr><td>ALT</td>               <td className="mono">42 U/L</td>             <td className="mono">≤ 40</td><td className="warn">轻度升高</td></tr>
                      <tr><td>血钾 K+</td>           <td className="mono">4.2 mmol/L</td>         <td className="mono">3.5-5.5</td><td className="ok">正常</td></tr>
                      <tr><td>同期肾毒性药</td>      <td className="warn">呋塞米 20mg bid</td>    <td>—</td>                <td className="warn">肾毒性叠加</td></tr>
                    </tbody>
                  </table>
                </HisBox>

                {/* 本次医嘱 - grid */}
                <HisBox title="本次医嘱">
                  <HisGrid items={[
                    { k: '药品名称',  v: '万古霉素', bold: true },
                    { k: '剂量频次',  v: '1g q12h' },
                    { k: '给药途径',  v: '静脉滴注' },
                    { k: '医嘱类型',  v: '长期医嘱' },
                    { k: '开方医师',  v: selected.attendingPhysician },
                    { k: '开方时间',  v: new Date(selected.createdAt).toLocaleString('zh-CN') },
                  ]} cols={2} />
                </HisBox>

                {/* AI 评估结论 - 警示框 */}
                <HisBox title="AI 评估结论" danger>
                  <div style={{
                    background: '#fef2f2', borderLeft: '4px solid #c0392b',
                    padding: '8px 12px', fontSize: 12, color: '#7a1a12', lineHeight: 1.7,
                  }}>
                    <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
                      ⚠ 审查结果：不通过（剂量过高）
                    </div>
                    <div style={{ marginBottom: 4 }}>
                      <strong>详述：</strong>{selected.description}
                    </div>
                    <div>
                      <strong>依据：</strong>Sanford 2024 · TDM 实验室规则 v1.2 · 患者实测 eGFR
                    </div>
                  </div>
                </HisBox>

                {/* 风险点 - 表格 */}
                <HisBox title="风险点明细（3 项）">
                  <table className="his-table">
                    <thead>
                      <tr>
                        <th style={{ width: 50 }}>等级</th>
                        <th style={{ width: 160 }}>风险项</th>
                        <th>说明</th>
                        <th style={{ width: 120 }}>证据来源</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr><td className="danger" style={{ fontWeight: 600, textAlign: 'center' }}>高</td><td><strong>剂量过高（CKD 3b）</strong></td><td>总日剂量 2g，按 eGFR 28 应降至 1g/日</td><td className="mono">Sanford 2024</td></tr>
                      <tr><td className="warn"   style={{ fontWeight: 600, textAlign: 'center' }}>中</td><td><strong>需 TDM 监测</strong></td>           <td>给药 24h 后采血测谷浓度，目标 10-15 mg/L</td><td className="mono">TDM 规则 v1.2</td></tr>
                      <tr><td style={{ color: '#2563eb', fontWeight: 600, textAlign: 'center' }}>低</td><td><strong>潜在肾毒性叠加</strong></td>          <td>同期呋塞米 20mg bid，注意肾功能动态</td><td className="mono">DDI 库</td></tr>
                    </tbody>
                  </table>
                </HisBox>

                {/* 建议处置 - 黄底警示框 */}
                <HisBox title="药学建议处置">
                  <div style={{
                    background: '#fff9e6', border: '1px solid #f0c060', borderLeft: '4px solid #e0a000',
                    padding: '10px 12px', fontSize: 12, lineHeight: 1.85, color: '#3a2a00',
                  }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#a05000', marginBottom: 6 }}>
                      💡 建议方案：万古霉素 1g iv q24h
                    </div>
                    <div>① 首剂 25 mg/kg（按 70kg 计 1.75g）</div>
                    <div>② 给药 24h 后采血测谷浓度（目标 10-15 mg/L）</div>
                    <div>③ 每 48h 复查肾功能，必要时再调整剂量</div>
                    <div>④ 停用呋塞米或换螺内酯，降低肾毒性叠加</div>
                  </div>
                </HisBox>

                {/* 药师备注 */}
                <HisBox title="药师审查意见">
                  <Input.TextArea rows={3} placeholder="写明审查结论（驳回 / 退改时必填，用于归档审计）" style={{ background: '#ffffff' }} />
                </HisBox>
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

/* HIS 风 Section Box：白底 + 蓝渐变标题栏 */
function HisBox({ title, children, danger }: { title: string; children: React.ReactNode; danger?: boolean }) {
  return (
    <div style={{
      background: '#ffffff', border: '1px solid #c5d3e2',
      borderRadius: 2, marginBottom: 8, overflow: 'hidden',
    }}>
      <div style={{
        padding: '5px 12px',
        background: danger
          ? 'linear-gradient(to bottom, #c0392b, #922b21)'
          : 'linear-gradient(to bottom, #0f766e, #115e59)',
        color: '#ffffff', fontSize: 12, fontWeight: 700,
        letterSpacing: '0.5px',
      }}>
        {title}
      </div>
      {children}
    </div>
  );
}

/* HIS 风 4 列信息网格 */
function HisGrid({ items, cols = 2 }: {
  items: { k: string; v?: string | null; bold?: boolean; danger?: boolean; warn?: boolean; success?: boolean; span?: number }[];
  cols?: 2 | 3;
}) {
  const labelW = cols === 2 ? '85px' : '70px';
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: cols === 2
        ? `${labelW} 1fr ${labelW} 1fr`
        : `${labelW} 1fr ${labelW} 1fr ${labelW} 1fr`,
      fontSize: 12,
    }}>
      {items.map((it, i) => (
        <div key={i} style={{ display: 'contents' }}>
          <div style={{
            padding: '4px 10px', background: '#dde6ef',
            borderBottom: '1px solid #c5d3e2',
            borderRight: '1px solid #c5d3e2',
            color: '#3a5070', fontSize: 11, fontWeight: 600,
            whiteSpace: 'nowrap', display: 'flex', alignItems: 'center',
          }}>
            {it.k}
          </div>
          <div style={{
            padding: '4px 10px', background: '#ffffff',
            borderBottom: '1px solid #c5d3e2',
            borderRight: '1px solid #c5d3e2',
            color: it.danger ? '#c0392b' : it.warn ? '#c07020' : it.success ? '#1a6a1a' : '#1a2a3a',
            fontWeight: it.bold ? 700 : 400,
            gridColumn: it.span === 2 ? 'span 3' : undefined,
            display: 'flex', alignItems: 'center',
          }}>
            {it.v ?? '—'}
          </div>
        </div>
      ))}
    </div>
  );
}
