// 工作台 v6 · 三栏 Inbox · 可拖动 · 右栏完整报告
import { Button, Select, Input, Tooltip, DatePicker, Popover } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useNavigate } from 'react-router-dom';
import { useState, useMemo, useRef, useEffect } from 'react';
import { DirectorDashboard } from './DirectorDashboard';
import {
  ArrowRightOutlined, CheckCircleFilled, FileTextOutlined, MonitorOutlined,
  ApartmentOutlined, MedicineBoxOutlined, ReadOutlined, ThunderboltFilled,
  ClockCircleOutlined, WarningFilled, CheckOutlined, RollbackOutlined, StopOutlined,
  SearchOutlined, CalendarOutlined,
} from '@ant-design/icons';
import { todoTasks as mockTodoTasks, currentUser } from '@/mock';
import { detailedPatient as mockDetailedPatient } from '@/mock/patient-detail';
import { useApiQuery } from '@/hooks/useApi';
import { taskApi, dashboardApi } from '@/api/workbench';
import { patientApi } from '@/api/cdr';
import { RiskBadge } from '@/components/ui';
import { useCurrentRole } from '@/stores/role';
import { useUiStore } from '@/stores/ui';
import { DateTimeline } from '@/components/clinical/his';

type TaskType = (typeof mockTodoTasks)[number]['type'];

const typeConf: Record<TaskType, { label: string; color: string }> = {
  prescription_review:  { label: '审方',     color: '#2563eb' },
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

// 匹配模式（药师 ↔ 患者）的视觉编码
const originConf: Record<string, { kind: string; color: string; bg: string }> = {
  ward:           { kind: '病区',     color: '#2563eb', bg: 'rgba(37,99,235,0.10)' },
  dept:           { kind: '科室',     color: '#2563eb', bg: 'rgba(37,99,235,0.10)' },
  physician:      { kind: '医师组',   color: '#16a34a', bg: 'rgba(22,163,74,0.10)' },
  cohort:         { kind: '群组',     color: '#7c3aed', bg: 'rgba(124,58,237,0.10)' },
  drug_specialty: { kind: '药品专管', color: '#d97706', bg: 'rgba(217,119,6,0.10)' },
  dispatch:       { kind: '派单',     color: '#dc2626', bg: 'rgba(220,38,38,0.10)' },
};

// 当前药师的所有归属（mock，未来从后端读）
const myMemberships = [
  { type: 'ward',           label: '分管 RICU',          count: 12 },
  { type: 'dept',           label: '分管心血管内科',     count: 8  },
  { type: 'drug_specialty', label: '抗菌药特殊级专管',   count: 24 },
  { type: 'cohort',         label: 'eGFR<60 + 抗菌药',  count: 8 },
  { type: 'cohort',         label: '心衰高危群组',        count: 5 },
  { type: 'physician',      label: '跟随刘大夫医疗组',     count: '—' },
  { type: 'dispatch',       label: '临时派单',             count: 3 },
] as const;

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

  // L3 工作台 - 后端待办与汇总
  const { data: todoPage } = useApiQuery(['workbench', 'todo-tasks'], () => taskApi.list());
  useApiQuery(['workbench', 'dashboard-summary'], () => dashboardApi.summary());

  const todoTasks = todoPage?.items ?? mockTodoTasks;

  // L4 患者档案 - 右栏当前选中患者（mock 走 detailedPatient）
  const initialPatientId = mockDetailedPatient.id;
  const { data: detailedPatientData } = useApiQuery(
    ['cdr', 'patient', initialPatientId],
    () => patientApi.detail(initialPatientId),
  );
  const detailedPatient = detailedPatientData ?? mockDetailedPatient;

  // 角色变化时重置默认 bucket / filter
  const [bucketKey, setBucketKey] = useState(role.defaultBucket);
  const [riskFilter, setRiskFilter] = useState<string[]>(role.defaultRiskFilter ?? []);
  const [originFilter, setOriginFilter] = useState<string | null>(null);  // 归属来源过滤（单选）
  const [search, setSearch] = useState('');
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([dayjs().startOf('day'), dayjs().endOf('day')]);
  const [selectedId, setSelectedId] = useState<number | null>(todoTasks[0]?.id ?? null);
  const [leftW, setLeftW] = useState(180);
  const [centerW, setCenterW] = useState(280);

  // 右栏 ToC + Header auto-hide
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const [activeSec, setActiveSec] = useState<string>('sec-basic');
  const chromeHidden = useUiStore((s) => s.chromeHidden);
  const setChromeHidden = useUiStore((s) => s.setChromeHidden);

  // 患者档案：住院日 / 区间过滤
  const [selectedDay, setSelectedDay] = useState<'all' | number>('all');
  const [archiveDateRange, setArchiveDateRange] = useState<[Dayjs, Dayjs] | null>(null);

  // 住院日历：D1 = 入院日，...DN = 当前日
  const admissionDate = useMemo(() => new Date(detailedPatient.admittedAt), []);
  const totalDays = Math.max(1, detailedPatient.lengthOfStayDays);
  const days = useMemo(() => Array.from({ length: totalDays }, (_, i) => {
    const d = new Date(admissionDate);
    d.setDate(admissionDate.getDate() + i);
    const dateStr = d.toISOString().slice(0, 10);
    return { day: i + 1, date: dateStr, label: `${d.getMonth() + 1}/${d.getDate()}` };
  }), [admissionDate, totalDays]);

  // 当前过滤范围 [from, to]（YYYY-MM-DD 字符串）
  const archiveFilterRange: [string, string] | null = useMemo(() => {
    if (archiveDateRange) return [archiveDateRange[0].format('YYYY-MM-DD'), archiveDateRange[1].format('YYYY-MM-DD')];
    if (selectedDay !== 'all') {
      const d = days[selectedDay - 1]?.date;
      return d ? [d, d] : null;
    }
    return null;
  }, [archiveDateRange, selectedDay, days]);

  const inArchiveRange = (iso?: string) => {
    if (!iso || !archiveFilterRange) return false;
    const d = iso.slice(0, 10);
    return d >= archiveFilterRange[0] && d <= archiveFilterRange[1];
  };

  // 过滤后的时间序列数据
  const filteredArchiveMeds = useMemo(() => {
    if (!archiveFilterRange) return (detailedPatient.medications ?? []).filter((m) => !m.stoppedAt);
    return (detailedPatient.medications ?? []).filter((m) => {
      const started = m.startedAt?.slice(0, 10);
      const stopped = m.stoppedAt?.slice(0, 10);
      return started <= archiveFilterRange[1] && (!stopped || stopped >= archiveFilterRange[0]);
    });
  }, [archiveFilterRange]);
  const filteredArchiveLabs = useMemo(() => (
    !archiveFilterRange ? (detailedPatient.labResults ?? []) : (detailedPatient.labResults ?? []).filter((p) => inArchiveRange(p.measuredAt))
  ), [archiveFilterRange]);
  const filteredArchiveMicro = useMemo(() => (
    !archiveFilterRange ? (detailedPatient.microbiology ?? []) : (detailedPatient.microbiology ?? []).filter((m) => inArchiveRange(m.collectedAt))
  ), [archiveFilterRange]);
  const filteredArchiveImaging = useMemo(() => (
    !archiveFilterRange ? (detailedPatient.imagings ?? []) : (detailedPatient.imagings ?? []).filter((img) => inArchiveRange(img.examinedAt))
  ), [archiveFilterRange]);
  const filteredArchiveNotes = useMemo(() => (
    !archiveFilterRange ? (detailedPatient.progressNotes ?? []) : (detailedPatient.progressNotes ?? []).filter((n) => inArchiveRange(n.date))
  ), [archiveFilterRange]);
  const filteredArchiveIO = useMemo(() => (
    !archiveFilterRange ? (detailedPatient.intakeOutput ?? []) : (detailedPatient.intakeOutput ?? []).filter((io) => inArchiveRange(io.date))
  ), [archiveFilterRange]);

  useEffect(() => {
    setBucketKey(role.defaultBucket);
    setRiskFilter(role.defaultRiskFilter ?? []);
  }, [role.id]);

  // 监听右栏滚动，高亮当前 section
  useEffect(() => {
    const root = bodyScrollRef.current;
    if (!root) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) setActiveSec(visible[0].target.id);
      },
      { root, rootMargin: '-10% 0px -70% 0px', threshold: [0, 0.25, 0.5, 1] }
    );
    root.querySelectorAll('[id^="sec-"]').forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [selectedId]);

  // 右栏滚动 → 收起 / 展开 顶部 Header
  useEffect(() => {
    const root = bodyScrollRef.current;
    if (!root) return;
    const onScroll = () => {
      const top = root.scrollTop;
      const hidden = useUiStore.getState().chromeHidden;
      if (top > 80 && !hidden) setChromeHidden(true);
      else if (top < 30 && hidden) setChromeHidden(false);
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      root.removeEventListener('scroll', onScroll);
      setChromeHidden(false);
    };
  }, [setChromeHidden]);

  const bucket = buckets.find((b) => b.key === bucketKey) ?? buckets[0];

  const filtered = useMemo(() => {
    return todoTasks
      .filter((t) => bucket.types == null || bucket.types.includes(t.type))
      .filter((t) => riskFilter.length === 0 || (t.riskLevel && riskFilter.includes(t.riskLevel)))
      .filter((t) => {
        if (!originFilter) return true;
        return (t.origins ?? []).some((o) => `${o.type}|${o.label}` === originFilter);
      })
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
  }, [bucketKey, riskFilter, originFilter, search]);

  // 主任角色走 dashboard 模式（所有 hooks 之后才能 early return）
  if (role.layoutMode === 'dashboard') return <DirectorDashboard />;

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
      margin: -24,
      height: chromeHidden ? '100vh' : 'calc(100vh - 52px)',
      transition: 'height 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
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
                  border: 'none', borderLeft: active ? '2px solid #2563eb' : '2px solid transparent',
                  color: active ? '#2563eb' : '#3f3f46', cursor: 'pointer',
                  fontSize: 13, fontWeight: active ? 600 : 400, textAlign: 'left',
                  transition: 'all 120ms',
                }}>
                <span style={{ fontSize: 13, color: active ? '#2563eb' : '#71717a' }}>{b.icon}</span>
                <span style={{ flex: 1 }}>{b.label}</span>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: count > 0 ? (active ? '#2563eb' : '#71717a') : '#cbd5e1' }}>
                  {count}
                </span>
              </button>
            );
          })}

          {/* 我的归属 —— 点击 = 过滤中栏任务（toggle）*/}
          <div style={{ padding: '14px 16px 6px', marginTop: 8, fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1aa' }}>
            我的归属
          </div>
          {myMemberships.map((m) => {
            const key = `${m.type}|${m.label}`;
            const active = originFilter === key;
            const c = originConf[m.type];
            return (
              <button key={key}
                onClick={() => setOriginFilter(active ? null : key)}
                style={{
                  width: '100%', padding: '5px 16px',
                  display: 'flex', alignItems: 'center', gap: 8,
                  background: active ? c.bg : 'transparent',
                  border: 'none', borderLeft: active ? `2px solid ${c.color}` : '2px solid transparent',
                  cursor: 'pointer', textAlign: 'left',
                  fontSize: 12, color: active ? c.color : '#3f3f46', fontWeight: active ? 600 : 400,
                  transition: 'all 120ms',
                }}>
                <span style={{ width: 5, height: 5, borderRadius: 3, background: c.color, flexShrink: 0 }} />
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.label}</span>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: active ? c.color : '#a1a1aa' }}>
                  {m.count}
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

        <Resizer onDrag={(dx) => setLeftW((w) => Math.max(140, Math.min(360, w + dx)))} />

        {/* ─── 中栏 ─── */}
        <div style={{ width: centerW, flexShrink: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{
            padding: '12px 14px 8px', flexShrink: 0,
            display: 'flex', alignItems: 'center',
          }}>
            <Input size="small" prefix={<SearchOutlined style={{ color: '#a1a1aa', fontSize: 11 }} />}
              placeholder="搜索患者 / 床号 / 任务" value={search} onChange={(e) => setSearch(e.target.value)} allowClear
              style={{ flex: 1, minWidth: 0, marginRight: 16 }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
            <Popover
              placement="bottomRight"
              trigger="click"
              content={
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 280 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <Button size="small" type={dateRange[0].isSame(dayjs().startOf('day')) && dateRange[1].isSame(dayjs().endOf('day')) ? 'primary' : 'default'}
                      onClick={() => setDateRange([dayjs().startOf('day'), dayjs().endOf('day')])}>今天</Button>
                    <Button size="small"
                      onClick={() => setDateRange([dayjs().subtract(1, 'day').startOf('day'), dayjs().subtract(1, 'day').endOf('day')])}>昨天</Button>
                    <Button size="small"
                      onClick={() => setDateRange([dayjs().subtract(6, 'day').startOf('day'), dayjs().endOf('day')])}>近 7 天</Button>
                    <Button size="small"
                      onClick={() => setDateRange([dayjs().subtract(29, 'day').startOf('day'), dayjs().endOf('day')])}>近 30 天</Button>
                  </div>
                  <DatePicker.RangePicker
                    size="small" allowClear={false}
                    value={dateRange}
                    onChange={(v) => v && v[0] && v[1] && setDateRange([v[0].startOf('day'), v[1].endOf('day')])}
                  />
                </div>
              }
            >
              <Tooltip title={(() => {
                const isToday = dateRange[0].isSame(dayjs().startOf('day')) && dateRange[1].isSame(dayjs().endOf('day'));
                if (isToday) return '日期过滤（当前：今天）';
                const a = dateRange[0].format('MM/DD');
                const b = dateRange[1].format('MM/DD');
                return `日期过滤（${a}${dateRange[0].isSame(dateRange[1], 'day') ? '' : `–${b}`}）`;
              })()}>
                <Button size="small" type="text" style={{ padding: '0 4px', width: 24 }} icon={<CalendarOutlined style={{
                  color: dateRange[0].isSame(dayjs().startOf('day')) && dateRange[1].isSame(dayjs().endOf('day')) ? '#71717a' : '#2563eb',
                }} />} />
              </Tooltip>
            </Popover>
            <Popover
              placement="bottomRight"
              trigger="click"
              content={
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 160 }}>
                  {[
                    { value: 'high',   label: '高危', color: '#dc2626' },
                    { value: 'medium', label: '中危', color: '#d97706' },
                    { value: 'low',    label: '关注', color: '#2563eb' },
                  ].map((opt) => {
                    const checked = riskFilter.includes(opt.value);
                    return (
                      <div key={opt.value}
                        onClick={() => setRiskFilter(checked ? riskFilter.filter((v) => v !== opt.value) : [...riskFilter, opt.value])}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 8,
                          padding: '6px 8px', borderRadius: 4, cursor: 'pointer', fontSize: 12,
                          background: checked ? 'rgba(37,99,235,0.06)' : 'transparent',
                        }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: opt.color, opacity: checked ? 1 : 0.3 }} />
                        <span style={{ flex: 1 }}>{opt.label}</span>
                        {checked && <CheckOutlined style={{ fontSize: 11, color: '#2563eb' }} />}
                      </div>
                    );
                  })}
                  {riskFilter.length > 0 && (
                    <div onClick={() => setRiskFilter([])}
                      style={{ padding: '6px 8px', fontSize: 11, color: '#71717a', cursor: 'pointer', borderTop: '1px solid #f1f5f9', marginTop: 2, textAlign: 'center' }}>
                      清空
                    </div>
                  )}
                </div>
              }
            >
              <Tooltip title={riskFilter.length > 0 ? `风险（已选 ${riskFilter.length}）` : '风险过滤'}>
                <Button size="small" type="text" style={{ padding: '0 4px', width: 24, marginLeft: -4 }} icon={
                  <WarningFilled style={{ color: riskFilter.length > 0 ? '#dc2626' : '#71717a' }} />
                } />
              </Tooltip>
            </Popover>
            </div>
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
                    margin: '2px 8px',
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: active ? '#eff6ff' : 'transparent',
                    cursor: 'pointer',
                    transition: 'background 120ms',
                  }}
                  onMouseEnter={(e) => { if (!active) (e.currentTarget as HTMLElement).style.background = '#fafafa'; }}
                  onMouseLeave={(e) => { if (!active) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}>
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
                  {/* 溯源徽章：为什么这条任务是我的 */}
                  {(t.origins ?? []).length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                      {t.origins!.map((o, i) => (
                        <Tooltip key={i} title={o.detail}>
                          <span style={{
                            fontSize: 10, padding: '1px 6px', borderRadius: 3,
                            background: originConf[o.type]?.bg, color: originConf[o.type]?.color,
                            display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 500,
                          }}>
                            <span style={{ width: 4, height: 4, borderRadius: 2, background: originConf[o.type]?.color }} />
                            {o.label}
                          </span>
                        </Tooltip>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <Resizer onDrag={(dx) => setCenterW((w) => Math.max(240, Math.min(600, w + dx)))} />

        {/* ─── 右栏：完整任务报告 ─── */}
        <div style={{ flex: 1, minWidth: 480, display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
          {!selected ? (
            <div style={{ padding: 60, textAlign: 'center', color: '#a1a1aa' }}>选择任务查看详情</div>
          ) : (
            <>
              {/* 单据标题条 已删除（顶部仅保留全局 AppHeader） */}
              <div style={{ display: 'none' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: '#09090b', letterSpacing: '-0.005em' }}>
                    住院医嘱审查单
                  </span>
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
                    RPT-{selected.id}
                  </span>
                  <span style={{ fontSize: 10, padding: '2px 7px', background: '#fef2f2', color: '#dc2626', borderRadius: 4, fontWeight: 600, border: '1px solid #fecaca' }}>
                    高风险
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, color: '#71717a' }}>
                  <span>{new Date(selected.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                  <span style={{ color: '#d4d4d8' }}>·</span>
                  <span>医嘱审核 #5 v4.1</span>
                  {selected.link && (
                    <Tooltip title="打开完整审方页">
                      <Button size="small" type="text" icon={<ArrowRightOutlined />} onClick={() => navigate(selected.link!)} />
                    </Tooltip>
                  )}
                </div>
              </div>

              {/* 单据 Body + 右侧 ToC nav —— absolute 浮动不占栏 */}
              <div style={{ flex: 1, position: 'relative', overflow: 'hidden', background: '#f8fafc' }}>
                <div ref={bodyScrollRef} style={{ height: '100%', overflowY: 'auto', padding: '10px 24px 10px 14px', scrollbarGutter: 'stable' }}>
                {/* 住院时间轴 —— 档案顶部过滤栏 */}
                <DateTimeline
                  days={days}
                  selectedDay={selectedDay}
                  setSelectedDay={(v) => { setSelectedDay(v); setArchiveDateRange(null); }}
                  admissionDate={admissionDate}
                  totalDays={totalDays}
                  dateRange={archiveDateRange}
                  setDateRange={(r) => { setArchiveDateRange(r); setSelectedDay('all'); }}
                />
                {/* ─── 病案首页 ─── */}
                <HisBox id="sec-basic" source="HIS" title="病案首页 / 入院信息">
                  <HisGrid items={[
                    { k: '姓名',     v: `${detailedPatient.name} (${detailedPatient.gender === 'male' ? '男' : '女'})`, bold: true },
                    { k: '年龄',     v: `${detailedPatient.age} 岁`        },
                    { k: '病案号',   v: detailedPatient.mrn               },
                    { k: '住院号',   v: detailedPatient.hzNo ?? '—'        },
                    { k: '床位',     v: detailedPatient.bedNo              },
                    { k: '科室',     v: detailedPatient.deptName           },
                    { k: '主治',     v: detailedPatient.attendingPhysician ?? '—' },
                    { k: '住院医师', v: detailedPatient.resident ?? '—'    },
                    { k: '入院日期', v: new Date(detailedPatient.admittedAt).toLocaleDateString('zh-CN') + ` · D${detailedPatient.lengthOfStayDays}` },
                    { k: '入院途径', v: detailedPatient.admissionRoute ?? '—' },
                    { k: '医保',     v: detailedPatient.insuranceType ?? '—' },
                    { k: '紧急联系', v: detailedPatient.emergencyContact ? `${detailedPatient.emergencyContact.name} (${detailedPatient.emergencyContact.relation}) ${detailedPatient.emergencyContact.phone}` : '—', span: 2 },
                  ]} />
                </HisBox>

                {/* ─── 入院体征 ─── */}
                {detailedPatient.vitals && (
                  <HisBox id="sec-vitals" source={["HIS", "护理"]} title="入院体征">
                    <HisGrid cols={3} items={[
                      { k: '体温 T',  v: `${detailedPatient.vitals.t} °C`, danger: (detailedPatient.vitals.t ?? 0) > 37.3 },
                      { k: '脉搏 P',  v: `${detailedPatient.vitals.p} bpm` },
                      { k: '呼吸 R',  v: `${detailedPatient.vitals.r} /min` },
                      { k: '血压 BP', v: `${detailedPatient.vitals.bpSys}/${detailedPatient.vitals.bpDia} mmHg`, warn: (detailedPatient.vitals.bpSys ?? 0) > 140 },
                      { k: '血氧',    v: `${detailedPatient.vitals.spo2}%`, danger: (detailedPatient.vitals.spo2 ?? 100) < 92 },
                      { k: 'BMI',     v: `${detailedPatient.vitals.bmi} (${detailedPatient.vitals.heightCm}cm/${detailedPatient.vitals.weightKg}kg)` },
                    ]} />
                  </HisBox>
                )}

                {/* ─── 病史 ─── */}
                <HisBox id="sec-history" source="EMR" title="病史">
                  <div style={{ padding: '6px 14px 10px', fontSize: 12, lineHeight: 1.75 }}>
                    <BlockLine k="主诉"     v={detailedPatient.chiefComplaint} />
                    <BlockLine k="现病史"   v={detailedPatient.presentIllness} />
                    <BlockLine k="既往史"   v={(detailedPatient.pastHistory ?? []).join('；')} />
                    <BlockLine k="手术外伤" v={(detailedPatient.surgicalHistory ?? []).join('；')} />
                    <BlockLine k="输血史"   v={detailedPatient.bloodTransfusion} />
                    <BlockLine k="家族史"   v={detailedPatient.familyHistory} />
                    <BlockLine k="个人史"   v={`${detailedPatient.socialHistory?.smoking ?? ''}；${detailedPatient.socialHistory?.drinking ?? ''}；${detailedPatient.socialHistory?.occupation ?? ''}`} />
                    <BlockLine k="婚育史"   v={detailedPatient.marriageHistory} />
                  </div>
                </HisBox>

                {/* ─── 过敏史 ─── */}
                <HisBox id="sec-allergy" source={["EMR", "HIS"]} title="过敏史" danger>
                  <div style={{ padding: '6px 14px 10px' }}>
                    {(detailedPatient.allergyDetails ?? []).map((a, i) => (
                      <div key={i} style={{ fontSize: 12, color: '#dc2626', marginBottom: 4 }}>
                        <strong>{a.substance}</strong>
                        <span style={{ color: '#71717a', marginLeft: 8 }}>反应 {a.reaction ?? '—'} · 严重度 {a.severity === 'severe' ? '重' : a.severity === 'moderate' ? '中' : '轻'}</span>
                      </div>
                    ))}
                  </div>
                </HisBox>

                {/* ─── 诊断 ─── */}
                <HisBox id="sec-diagnosis" source="HIS" title="当前诊断">
                  <table className="his-table">
                    <thead><tr><th style={{ width: 40 }}>#</th><th style={{ width: 100 }}>ICD-10</th><th>诊断名称</th><th style={{ width: 60 }}>主诊</th></tr></thead>
                    <tbody>
                      {(detailedPatient.currentDiagnoses ?? []).map((d, i) => (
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

                {/* ─── 在用医嘱 ─── */}
                <HisBox id="sec-meds" source="HIS" title={`当前医嘱（${archiveFilterRange ? '区间内' : '长期'} ${filteredArchiveMeds.length}）`}>
                  <table className="his-table">
                    <thead>
                      <tr>
                        <th style={{ width: 110 }}>药品</th><th style={{ width: 60 }}>剂量</th>
                        <th style={{ width: 50 }}>频次</th><th style={{ width: 60 }}>途径</th>
                        <th style={{ width: 80 }}>起始</th><th>目的</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredArchiveMeds.map((m, i) => (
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

                {/* ─── 实验室结果（按面板分组）─── */}
                {filteredArchiveLabs.map((panel, idx) => (
                  <HisBox key={idx} source="LIS" title={`${panel.panel} · ${new Date(panel.measuredAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}${panel.sampleType ? ' · ' + panel.sampleType : ''}`}>
                    <table className="his-table">
                      <thead><tr><th style={{ width: 130 }}>项目</th><th style={{ width: 90 }}>简称</th><th style={{ width: 110 }}>结果</th><th style={{ width: 80 }}>单位</th><th>参考范围</th></tr></thead>
                      <tbody>
                        {panel.items.map((it, i) => (
                          <tr key={i}>
                            <td>{it.name}</td>
                            <td className="mono" style={{ color: '#71717a' }}>{it.shortName ?? '—'}</td>
                            <td className={
                              it.flag === 'critical' ? 'danger mono' :
                              it.flag === 'high' ? 'warn mono' :
                              it.flag === 'low' ? 'warn mono' : 'mono'
                            }>
                              <strong>{it.value}</strong>
                              {it.flag === 'high' && ' ↑'}
                              {it.flag === 'low' && ' ↓'}
                              {it.flag === 'critical' && ' ↓↓'}
                            </td>
                            <td className="mono" style={{ color: '#71717a' }}>{it.unit}</td>
                            <td className="mono" style={{ color: '#71717a' }}>
                              {it.refLow != null && it.refHigh != null ? `${it.refLow}–${it.refHigh}` :
                               it.refHigh != null ? `≤ ${it.refHigh}` :
                               it.refLow != null ? `≥ ${it.refLow}` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </HisBox>
                ))}

                {/* ─── 微生物 ─── */}
                {filteredArchiveMicro.length > 0 && (
                  <HisBox id="sec-micro" source={["LIS", "Skill"]} title="微生物 / 病原学">
                    <table className="his-table">
                      <thead><tr><th style={{ width: 140 }}>样本</th><th style={{ width: 80 }}>方法</th><th style={{ width: 90 }}>采集</th><th>结果</th></tr></thead>
                      <tbody>
                        {filteredArchiveMicro.map((m, i) => (
                          <tr key={i}>
                            <td><strong>{m.sample}</strong></td>
                            <td>{m.method ?? '—'}</td>
                            <td className="mono">{new Date(m.collectedAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })}</td>
                            <td className={m.result.includes('阳性') || m.result.includes('检出') ? 'danger' : ''}>{m.result}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {(detailedPatient.microbiology?.[0]?.sensitivity ?? []).length > 0 && (
                      <div style={{ padding: '4px 14px 10px' }}>
                        <div style={{ fontSize: 10, color: '#71717a', marginBottom: 4 }}>BALF mNGS 药敏</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {detailedPatient.microbiology![0].sensitivity!.map((s, i) => (
                            <span key={i} style={{
                              fontSize: 11, padding: '2px 8px', borderRadius: 4,
                              background: s.result === 'S' ? '#dcfce7' : s.result === 'I' ? '#fef3c7' : '#fee2e2',
                              color: s.result === 'S' ? '#15803d' : s.result === 'I' ? '#a16207' : '#991b1b',
                              fontFamily: "'JetBrains Mono'",
                            }}>
                              {s.drug} <strong>{s.result}</strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </HisBox>
                )}

                {/* ─── 影像 ─── */}
                {filteredArchiveImaging.length > 0 && (
                  <HisBox id="sec-imaging" source="PACS" title="影像 / 检查报告">
                    {filteredArchiveImaging.map((img, i) => (
                      <div key={i} style={{ padding: '8px 14px', borderBottom: i < filteredArchiveImaging.length - 1 ? '1px dashed #e2e8f0' : 'none' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <strong style={{ fontSize: 12 }}>{img.type} · {img.site}</strong>
                          <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{new Date(img.examinedAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <div style={{ fontSize: 11, color: '#3f3f46', lineHeight: 1.6 }}>{img.finding}</div>
                        <div style={{ fontSize: 11, color: '#0f172a', marginTop: 4 }}>
                          <span style={{ color: '#71717a' }}>结论　</span><strong>{img.conclusion}</strong>
                        </div>
                      </div>
                    ))}
                  </HisBox>
                )}

                {/* ─── 病程记录 ─── */}
                {filteredArchiveNotes.length > 0 && (
                  <HisBox id="sec-progress" source="EMR" title="病程记录">
                    {filteredArchiveNotes.map((n, i) => (
                      <div key={i} style={{ padding: '8px 14px', borderBottom: i < filteredArchiveNotes.length - 1 ? '1px dashed #e2e8f0' : 'none' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <span style={{ fontSize: 12, fontWeight: 600 }}>{n.date} · <span style={{ color: '#2563eb', fontWeight: 500 }}>{n.type}</span></span>
                          <span style={{ fontSize: 11, color: '#71717a' }}>{n.by}</span>
                        </div>
                        <div style={{ fontSize: 11, color: '#3f3f46', lineHeight: 1.65 }}>{n.note}</div>
                      </div>
                    ))}
                  </HisBox>
                )}

                {/* ─── 出入量 ─── */}
                {filteredArchiveIO.length > 0 && (
                  <HisBox id="sec-io" source="护理" title="近期出入量">
                    <table className="his-table">
                      <thead><tr><th style={{ width: 90 }}>日期</th><th>入量</th><th>出量</th><th>尿量</th><th>CRRT</th><th>平衡</th></tr></thead>
                      <tbody>
                        {filteredArchiveIO.map((io, i) => {
                          const bal = io.intake - io.output;
                          return (
                            <tr key={i}>
                              <td className="mono">{io.date}</td>
                              <td className="mono">{io.intake} mL</td>
                              <td className="mono">{io.output} mL</td>
                              <td className="mono">{io.urine ?? '—'} mL</td>
                              <td className="mono">{io.crrt ? `${io.crrt} mL` : '—'}</td>
                              <td className={`mono ${bal > 0 ? 'warn' : bal < -500 ? 'danger' : ''}`}>{bal > 0 ? '+' : ''}{bal} mL</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </HisBox>
                )}

                {/* AI 评估结论 */}
                <HisBox id="sec-ai" source="AI" title="AI 评估结论" danger>
                  <div style={{
                    padding: '10px 14px', fontSize: 12, color: '#3f3f46', lineHeight: 1.7,
                  }}>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6, color: '#dc2626' }}>
                      审查结果：不通过（剂量过高）
                    </div>
                    <div style={{ marginBottom: 4 }}>
                      <span style={{ color: '#71717a' }}>详述　</span>{selected.description}
                    </div>
                    <div>
                      <span style={{ color: '#71717a' }}>依据　</span>Sanford 2024 · TDM 实验室规则 v1.2 · 患者实测 eGFR
                    </div>
                  </div>
                </HisBox>

                {/* 风险点 - 表格 */}
                <HisBox id="sec-risks" source="AI" title="风险点明细（3 项）">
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

                {/* 建议处置 */}
                <HisBox id="sec-plan" source="AI" title="药学建议处置">
                  <div style={{ padding: '10px 14px', fontSize: 12, lineHeight: 1.85, color: '#3f3f46' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#2563eb', marginBottom: 6 }}>
                      建议方案：万古霉素 1g iv q24h
                    </div>
                    <ol style={{ margin: 0, paddingLeft: 18, color: '#3f3f46' }}>
                      <li>首剂 25 mg/kg（按 70kg 计 1.75g）</li>
                      <li>给药 24h 后采血测谷浓度（目标 10-15 mg/L）</li>
                      <li>每 48h 复查肾功能，必要时再调整剂量</li>
                      <li>停用呋塞米或换螺内酯，降低肾毒性叠加</li>
                    </ol>
                  </div>
                </HisBox>

                {/* 药师备注 */}
                <HisBox id="sec-note" title="药师审查意见">
                  <Input.TextArea rows={3} placeholder="写明审查结论（驳回 / 退改时必填，用于归档审计）" style={{ background: '#ffffff' }} />
                </HisBox>
                </div>
                <SectionNav scrollRef={bodyScrollRef} activeId={activeSec} />
              </div>

              {/* 决策按钮 */}
              <div style={{
                padding: '10px 14px', flexShrink: 0,
                background: '#ffffff',
                boxShadow: '0 -4px 12px -8px rgba(15, 23, 42, 0.06)',
                display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'flex-end',
              }}>
                <Button
                  size="small"
                  icon={<StopOutlined />}
                  style={{ color: '#dc2626', borderColor: '#fecaca' }}
                >驳回</Button>
                <Button
                  size="small"
                  icon={<RollbackOutlined />}
                >退改</Button>
                <Button
                  size="small"
                  type="primary"
                  icon={<CheckOutlined />}
                  onClick={() => {
                    const idx = filtered.findIndex((t) => t.id === selected.id);
                    if (idx < filtered.length - 1) setSelectedId(filtered[idx + 1].id);
                  }}
                >通过</Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* Section Box —— 柔化无边框 + anchor + 数据来源徽章 */
type DataSource = 'HIS' | 'LIS' | 'PACS' | 'EMR' | '护理' | 'Skill' | 'AI';
const sourceColor: Record<DataSource, string> = {
  HIS:  '#2563eb',
  LIS:  '#7c3aed',
  PACS: '#0891b2',
  EMR:  '#0369a1',
  '护理': '#16a34a',
  Skill: '#d97706',
  AI:   '#dc2626',
};

function HisBox({ id, title, children, danger, source }: { id?: string; title: string; children: React.ReactNode; danger?: boolean; source?: DataSource | DataSource[] }) {
  const sources = Array.isArray(source) ? source : source ? [source] : [];
  return (
    <div
      id={id}
      style={{
        background: '#ffffff',
        borderRadius: 10,
        marginBottom: 10,
        overflow: 'hidden',
        boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.04)',
        scrollMarginTop: 16,
      }}>
      <div style={{
        padding: '10px 16px 6px',
        color: '#0f172a',
        fontSize: 12, fontWeight: 600,
        letterSpacing: '0.01em',
        display: 'flex', alignItems: 'center', gap: 8,
      }}>
        <span style={{
          width: 3, height: 12,
          background: danger ? '#dc2626' : '#2563eb',
          borderRadius: 2,
        }} />
        <span style={{ flex: 1 }}>{title}</span>
        {sources.map((s) => (
          <span key={s} style={{
            fontSize: 9, padding: '1px 6px', borderRadius: 3,
            background: sourceColor[s] + '14',  // 8% opacity
            color: sourceColor[s],
            fontFamily: "'JetBrains Mono'", fontWeight: 600, letterSpacing: '0.04em',
          }}>
            {s}
          </span>
        ))}
      </div>
      {children}
    </div>
  );
}

/* 右栏 ToC 导航 —— 点击跳转 + 当前位置高亮 */
const navSections = [
  { id: 'sec-basic',     label: '病案首页' },
  { id: 'sec-vitals',    label: '入院体征' },
  { id: 'sec-history',   label: '病史' },
  { id: 'sec-allergy',   label: '过敏' },
  { id: 'sec-diagnosis', label: '诊断' },
  { id: 'sec-meds',      label: '当前医嘱' },
  { id: 'sec-micro',     label: '微生物' },
  { id: 'sec-imaging',   label: '影像' },
  { id: 'sec-progress',  label: '病程' },
  { id: 'sec-io',        label: '出入量' },
  { id: 'sec-ai',        label: 'AI 评估', accent: true },
  { id: 'sec-risks',     label: '风险点',  accent: true },
  { id: 'sec-plan',      label: '建议处置', accent: true },
  { id: 'sec-note',      label: '审查意见' },
];

function SectionNav({ scrollRef, activeId }: { scrollRef: React.RefObject<HTMLDivElement | null>; activeId: string }) {
  return (
    <div style={{
      position: 'absolute',
      top: 120, right: 10,
      width: 78,
      height: 'fit-content',
      maxHeight: 'calc(100% - 136px)',
      padding: '6px 0', overflowY: 'auto', overflowX: 'hidden',
      background: 'rgba(255,255,255,0.22)',
      backdropFilter: 'saturate(180%) blur(16px)',
      WebkitBackdropFilter: 'saturate(180%) blur(16px)',
      borderRadius: 12,
      border: '1px solid rgba(255,255,255,0.4)',
      boxShadow: '0 1px 2px rgba(15,23,42,0.03), 0 6px 20px -12px rgba(15,23,42,0.08)',
      pointerEvents: 'auto',
      zIndex: 5,
    }}>
      {navSections.map((s) => {
        const active = s.id === activeId;
        return (
          <button
            key={s.id}
            onClick={() => {
              const el = scrollRef.current?.querySelector('#' + s.id) as HTMLElement | null;
              if (el && scrollRef.current) {
                scrollRef.current.scrollTo({ top: el.offsetTop - 8, behavior: 'smooth' });
              }
            }}
            style={{
              width: '100%',
              height: 22,
              padding: '0 8px 0 10px',
              display: 'flex', alignItems: 'center', gap: 6,
              border: 'none', background: 'transparent', cursor: 'pointer',
              borderLeft: active ? '2px solid #2563eb' : '2px solid transparent',
              color: active ? '#2563eb' : (s.accent ? '#3f3f46' : '#71717a'),
              fontSize: 11, fontWeight: active ? 600 : 400, textAlign: 'left',
              whiteSpace: 'nowrap', overflow: 'hidden',
              lineHeight: 1,
              transition: 'color 120ms',
            }}
          >
            <span style={{
              width: 4, height: 4, borderRadius: 2, flexShrink: 0,
              background: active ? '#2563eb' : (s.accent ? '#d97706' : '#cbd5e1'),
            }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* 病史长文本行 —— 标签 + 多行 wrap */
function BlockLine({ k, v }: { k: string; v?: string | null }) {
  if (!v || v.trim() === '；；' || v.trim() === '') return null;
  return (
    <div style={{ display: 'flex', gap: 10, marginBottom: 6 }}>
      <span style={{ width: 64, flexShrink: 0, color: '#71717a', fontSize: 11, paddingTop: 1 }}>{k}</span>
      <span style={{ flex: 1, color: '#0f172a' }}>{v}</span>
    </div>
  );
}

/* 信息网格 —— 去单元格 border，靠极浅背景区分 */
function HisGrid({ items, cols = 2 }: {
  items: { k: string; v?: string | null; bold?: boolean; danger?: boolean; warn?: boolean; success?: boolean; span?: number }[];
  cols?: 2 | 3;
}) {
  const labelW = cols === 2 ? '90px' : '76px';
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: cols === 2
        ? `${labelW} 1fr ${labelW} 1fr`
        : `${labelW} 1fr ${labelW} 1fr ${labelW} 1fr`,
      fontSize: 12,
      padding: '4px 8px 10px',
    }}>
      {items.map((it, i) => (
        <div key={i} style={{ display: 'contents' }}>
          <div style={{
            padding: '5px 8px',
            color: '#71717a', fontSize: 11,
            whiteSpace: 'nowrap', display: 'flex', alignItems: 'center',
          }}>
            {it.k}
          </div>
          <div style={{
            padding: '5px 8px',
            color: it.danger ? '#dc2626' : it.warn ? '#d97706' : it.success ? '#16a34a' : '#0f172a',
            fontWeight: it.bold ? 600 : 400,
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
