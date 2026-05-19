// 工作台 v4 · 合并任务 · 一站式工作中心
import { Button, Tabs, Tooltip, Table, Select } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import {
  ArrowRightOutlined, ClockCircleOutlined,
  CheckCircleFilled, FileTextOutlined,
  PlayCircleOutlined, ReadOutlined, MonitorOutlined,
  ApartmentOutlined, MedicineBoxOutlined, ExportOutlined, EyeInvisibleOutlined,
} from '@ant-design/icons';
import { todoTasks, currentUser, executionBatches, reports } from '@/mock';
import { Surface, StatusPill, RiskBadge, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';

// ── Task 类型配置 ──
type TaskType =
  | 'prescription_review' | 'monitoring' | 'consultation' | 'mdt'
  | 'reconciliation' | 'individualized' | 'adr_followup' | 'critical_value'
  | 'discharge_education' | 'chronic_followup' | 'outpatient_consult' | 'pharmacy_clinic'
  | 'report_review';

const typeConf: Record<TaskType, { label: string; tone: any; color: string; agent: string }> = {
  prescription_review:  { label: '审方',     tone: 'accent',  color: '#0f766e', agent: '医嘱审核 #5' },
  monitoring:           { label: '监护',     tone: 'info',    color: '#2563eb', agent: '药学监护 #2' },
  consultation:         { label: '会诊',     tone: 'info',    color: '#7c3aed', agent: '药学会诊 #3' },
  mdt:                  { label: 'MDT',      tone: 'info',    color: '#7c3aed', agent: 'MDT 会诊 #4' },
  reconciliation:       { label: '用药重整', tone: 'neutral', color: '#0369a1', agent: '用药重整 #8' },
  individualized:       { label: '方案优化', tone: 'neutral', color: '#0369a1', agent: '个体化 #6' },
  adr_followup:         { label: 'ADR',      tone: 'danger',  color: '#dc2626', agent: 'ADR #22' },
  critical_value:       { label: '危急值',   tone: 'danger',  color: '#dc2626', agent: '危急值响应' },
  discharge_education:  { label: '出院教育', tone: 'warning', color: '#d97706', agent: '出院教育 #25' },
  chronic_followup:     { label: '慢病随访', tone: 'success', color: '#16a34a', agent: '慢病管理 #26' },
  outpatient_consult:   { label: '门诊咨询', tone: 'success', color: '#16a34a', agent: '门诊咨询 #24' },
  pharmacy_clinic:      { label: '药学门诊', tone: 'success', color: '#16a34a', agent: '专科门诊 #29' },
  report_review:        { label: '审报告',   tone: 'accent',  color: '#0f766e', agent: 'AI 生成报告待审' },
};

function fmt(s: string) {
  return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('dashboard-tasks', 'cards');
  const [tab, setTab] = useState<'today' | 'all' | 'done'>('today');
  const [selectedFilters, setSelectedFilters] = useState<Record<string, string[]>>({});

  const today = new Date();
  const hour = today.getHours();
  const greeting = hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好';

  // 紧急任务
  const urgent = todoTasks.filter((t) => {
    if (!t.slaDueAt) return false;
    return new Date(t.slaDueAt).getTime() - Date.now() < 7200000;
  });
  const firstUrgent = urgent[0];

  // 我的一天
  const dayFlow = [
    { time: '08:00', icon: <ReadOutlined />,        label: '晨间扫描',  done: 47, total: 47, color: '#16a34a' },
    { time: '09:00', icon: <MedicineBoxOutlined />, label: '审方',     done: 3, total: 8, color: '#dc2626', filter: { key: 'type', val: 'prescription_review' } },
    { time: '10:00', icon: <MonitorOutlined />,     label: '用药监护', done: 2, total: 6, color: '#d97706', filter: { key: 'type', val: 'monitoring' } },
    { time: '14:00', icon: <ApartmentOutlined />,   label: '查房会诊', done: 0, total: 4, color: '#2563eb', filter: { key: 'type', val: 'consultation' } },
    { time: '16:00', icon: <FileTextOutlined />,    label: '出院教育', done: 0, total: 4, color: '#7c3aed', filter: { key: 'type', val: 'discharge_education' } },
  ];
  const totalDone = dayFlow.reduce((s, d) => s + d.done, 0);
  const totalAll = dayFlow.reduce((s, d) => s + d.total, 0);

  // ── Filter ──
  const filteredTasks = todoTasks.filter((t) => {
    const types = selectedFilters.type ?? [];
    if (types.length > 0 && !types.includes(t.type)) return false;
    const risks = selectedFilters.risk ?? [];
    if (risks.length > 0 && (!t.riskLevel || !risks.includes(t.riskLevel))) return false;
    return true;
  });

  // 按 tab 切换
  const tasksForTab = tab === 'today'
    ? filteredTasks.filter((t) => t.status === 'pending')
    : tab === 'all'
      ? filteredTasks
      : filteredTasks.filter((t) => t.status === 'completed');

  const typeCounts = Object.entries(typeConf).map(([type, conf]) => ({
    type: type as TaskType,
    conf,
    count: todoTasks.filter((t) => t.type === type).length,
  })).filter((s) => s.count > 0);

  return (
    <div>
      {/* ========== Hero 区 ========== */}
      <div style={{
        marginBottom: 16, padding: '24px 28px',
        background: 'linear-gradient(135deg, #0f766e 0%, #134e4a 100%)',
        borderRadius: 10, color: '#ffffff',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#5eead4', marginBottom: 6 }}>
            {today.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
          </div>
          <div style={{ fontSize: 26, fontWeight: 600, letterSpacing: '-0.02em', marginBottom: 8 }}>
            {greeting}，{currentUser.displayName.replace('张', '')}药师
          </div>
          {urgent.length > 0 ? (
            <div style={{ fontSize: 15, color: '#a7f3d0' }}>
              你有 <strong style={{ color: '#ffffff', fontFamily: "'JetBrains Mono'" }}>{urgent.length}</strong> 件紧急任务待处理
              {firstUrgent && <span> · 最紧急的是 <strong style={{ color: '#ffffff' }}>{firstUrgent.patientName} 的{firstUrgent.title}</strong></span>}
            </div>
          ) : (
            <div style={{ fontSize: 15, color: '#a7f3d0' }}>
              <CheckCircleFilled style={{ marginRight: 6 }} />
              今日紧急任务已全部完成
            </div>
          )}
        </div>
        {firstUrgent && (
          <Button size="large" type="primary" onClick={() => firstUrgent.link && navigate(firstUrgent.link)}
            style={{
              background: '#ffffff', color: '#0f766e', border: 'none',
              fontWeight: 600, height: 44, padding: '0 24px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            }}
            icon={<PlayCircleOutlined />}>
            立即处理最紧急的
          </Button>
        )}
      </div>

      {/* ========== 我的一天 时间轴 ========== */}
      <Surface padding={0} style={{ marginBottom: 16 }}>
        <div style={{ padding: '12px 20px', borderBottom: '1px solid rgba(9,9,11,0.06)', display: 'flex', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0f766e', marginBottom: 2 }}>
              我的一天
            </div>
            <div style={{ fontSize: 12, color: '#71717a' }}>
              当前 <span style={{ fontFamily: "'JetBrains Mono'", color: '#09090b', fontWeight: 500 }}>
                {today.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
              </span>
              {' · 进度 '}
              <span style={{ fontFamily: "'JetBrains Mono'", color: '#16a34a' }}>{totalDone}</span>
              {' / '}
              <span style={{ fontFamily: "'JetBrains Mono'" }}>{totalAll}</span>
              {' · 点击时段直接过滤下方任务列表'}
            </div>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${dayFlow.length}, 1fr)`, gap: 0 }}>
          {dayFlow.map((d, i) => {
            const pct = d.total > 0 ? Math.round((d.done / d.total) * 100) : 0;
            const remaining = d.total - d.done;
            const isNow = i === 1;
            const filterActive = d.filter && (selectedFilters[d.filter.key] ?? []).includes(d.filter.val);
            return (
              <div key={d.time}
                onClick={() => {
                  if (!d.filter) return;
                  // 切换 filter
                  const cur = selectedFilters[d.filter.key] ?? [];
                  const next = filterActive ? cur.filter((x) => x !== d.filter!.val) : [...cur, d.filter.val];
                  setSelectedFilters({ ...selectedFilters, [d.filter.key]: next });
                }}
                style={{
                  padding: '16px 14px',
                  borderRight: i < dayFlow.length - 1 ? '1px solid rgba(9,9,11,0.04)' : 'none',
                  cursor: d.filter ? 'pointer' : 'default',
                  transition: 'background 120ms cubic-bezier(0.2,0.8,0.2,1)',
                  background: filterActive ? '#f0fdfa' : (isNow ? '#fffbeb' : 'transparent'),
                  position: 'relative',
                }}>
                {isNow && (
                  <div style={{ position: 'absolute', top: 6, right: 8, fontSize: 9, fontWeight: 600, letterSpacing: '0.08em', color: '#d97706', textTransform: 'uppercase' }}>NOW</div>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <div style={{
                    width: 26, height: 26, borderRadius: 5,
                    background: pct === 100 ? '#dcfce7' : '#fafaf9',
                    color: pct === 100 ? '#16a34a' : d.color,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 12, flexShrink: 0,
                  }}>{pct === 100 ? <CheckCircleFilled /> : d.icon}</div>
                  <div>
                    <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>{d.time}</div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#09090b' }}>{d.label}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 3, marginBottom: 5 }}>
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 16, fontWeight: 600, color: pct === 100 ? '#16a34a' : '#09090b' }}>{d.done}</span>
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#a1a1aa' }}>/ {d.total}</span>
                </div>
                <div style={{ height: 3, background: '#f4f4f5', borderRadius: 2, overflow: 'hidden' }}>
                  <div style={{
                    width: `${pct}%`, height: '100%',
                    background: pct === 100 ? '#16a34a' : d.color,
                    transition: 'width 400ms cubic-bezier(0.2,0.8,0.2,1)',
                  }} />
                </div>
                <div style={{ marginTop: 5, fontSize: 10, color: '#71717a' }}>
                  {pct === 100 ? '✓ 完成' : `${remaining} 待处理`}
                </div>
              </div>
            );
          })}
        </div>
      </Surface>

      {/* ========== 任务列表区（合并自原 /tasks）========== */}
      <Surface padding={0}>
        {/* Tab 切换 + ViewToggle */}
        <div style={{
          padding: '8px 20px', borderBottom: '1px solid rgba(9,9,11,0.06)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <Tabs
            activeKey={tab}
            onChange={(k) => setTab(k as any)}
            tabBarStyle={{ margin: 0 }}
            items={[
              { key: 'today', label: <>今日待办 <span style={{ fontFamily: "'JetBrains Mono'", color: '#dc2626', marginLeft: 4 }}>{todoTasks.filter((t) => t.status === 'pending').length}</span></> },
              { key: 'all',   label: <>全部任务 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{todoTasks.length}</span></> },
              { key: 'done',  label: <>已完成 <span style={{ fontFamily: "'JetBrains Mono'", color: '#16a34a', marginLeft: 4 }}>18</span></> },
            ]}
          />
          <ViewToggle value={view} onChange={setView} />
        </div>

        {/* Filter 下拉 (多选 AND) */}
        <div style={{ padding: '12px 20px', borderBottom: '1px solid rgba(9,9,11,0.06)', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <Select
            mode="multiple" allowClear placeholder="类型"
            value={selectedFilters.type ?? []}
            onChange={(v) => setSelectedFilters({ ...selectedFilters, type: v })}
            style={{ minWidth: 180 }} maxTagCount="responsive"
            options={typeCounts.map((s) => ({ value: s.type, label: `${s.conf.label} (${s.count})` }))}
          />
          <Select
            mode="multiple" allowClear placeholder="风险"
            value={selectedFilters.risk ?? []}
            onChange={(v) => setSelectedFilters({ ...selectedFilters, risk: v })}
            style={{ minWidth: 160 }} maxTagCount="responsive"
            options={[
              { value: 'high',   label: `高危 (${todoTasks.filter((t) => t.riskLevel === 'high').length})` },
              { value: 'medium', label: `中危 (${todoTasks.filter((t) => t.riskLevel === 'medium').length})` },
              { value: 'low',    label: `关注 (${todoTasks.filter((t) => t.riskLevel === 'low').length})` },
            ]}
          />
        </div>

        {/* 任务列表 */}
        <div style={{ padding: 14 }}>
          <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
            显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{tasksForTab.length}</strong> 条任务
            {Object.values(selectedFilters).flat().length > 0 && (
              <span style={{ marginLeft: 8 }}>
                · 已过滤
                <button
                  onClick={() => setSelectedFilters({})}
                  style={{
                    marginLeft: 8, border: 'none', background: 'transparent',
                    color: '#0f766e', cursor: 'pointer', fontWeight: 500, fontSize: 12,
                  }}
                >清空筛选</button>
              </span>
            )}
          </div>

          {view === 'cards' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
              {tasksForTab.map((t) => {
                const tc = typeConf[t.type as TaskType];
                const minsLeft = t.slaDueAt ? Math.floor((new Date(t.slaDueAt).getTime() - Date.now()) / 60000) : null;
                const urgentT = minsLeft != null && minsLeft < 120 && minsLeft > 0;
                const overdue = minsLeft != null && minsLeft <= 0;
                return (
                  <Surface key={t.id} hoverable onClick={() => t.link && navigate(t.link)} padding={12}
                    style={overdue ? { borderColor: 'rgba(220,38,38,0.35)' } : urgentT ? { borderColor: 'rgba(217,119,6,0.3)' } : undefined}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                      <StatusPill tone={tc?.tone} dot>{tc?.label ?? t.type}</StatusPill>
                      {t.riskLevel && <RiskBadge level={t.riskLevel} />}
                      {overdue && <StatusPill tone="danger" dot>已超时</StatusPill>}
                      {urgentT && !overdue && <StatusPill tone="warning" dot>SLA 临近</StatusPill>}
                      <code style={{ marginLeft: 'auto', fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>#{t.id}</code>
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#09090b', marginBottom: 3 }}>{t.title}</div>
                    <p style={{ margin: '0 0 8px', fontSize: 12, color: '#71717a', lineHeight: 1.5 }}>{t.description}</p>
                    {(t.patientName || t.bedNo) && (
                      <div style={{ display: 'flex', gap: 8, padding: '6px 8px', background: '#fafaf9', borderRadius: 4, marginBottom: 8, fontSize: 11 }}>
                        {t.patientName && <span><strong>{t.patientName}</strong></span>}
                        {t.bedNo && <span style={{ fontFamily: "'JetBrains Mono'", color: '#71717a' }}>床 {t.bedNo}</span>}
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTop: '1px solid rgba(9,9,11,0.04)' }}>
                      <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
                        <ClockCircleOutlined style={{ fontSize: 10, marginRight: 3 }} />{fmt(t.createdAt)}
                        {t.slaDueAt && minsLeft != null && (
                          <span style={{ marginLeft: 8, color: overdue ? '#dc2626' : urgentT ? '#d97706' : '#71717a' }}>
                            SLA {minsLeft > 0 ? `${Math.floor(minsLeft / 60)}h${minsLeft % 60}m` : '超时'}
                          </span>
                        )}
                      </span>
                      <Button size="small" type={urgentT || overdue ? 'primary' : 'default'} icon={<ArrowRightOutlined />}>处理</Button>
                    </div>
                  </Surface>
                );
              })}
            </div>
          )}

          {view === 'list' && (
            <Table dataSource={tasksForTab} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
              onRow={(t) => ({ onClick: () => t.link && navigate(t.link), style: { cursor: t.link ? 'pointer' : 'default' } })}
              columns={[
                { title: '类型', dataIndex: 'type', width: 90, render: (t) => <StatusPill tone={typeConf[t as TaskType]?.tone} dot>{typeConf[t as TaskType]?.label ?? t}</StatusPill> },
                { title: '风险', dataIndex: 'riskLevel', width: 70, render: (r: any) => r ? <RiskBadge level={r} /> : <span style={{ color: '#cbd5e1' }}>—</span> },
                {
                  title: '任务 / 描述', width: 280, ellipsis: true,
                  render: (_, t: any) => (
                    <div>
                      <div style={{ fontWeight: 500, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.title}</div>
                      <div style={{ fontSize: 11, color: '#71717a', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.description}</div>
                    </div>
                  ),
                },
                {
                  title: '患者', width: 130,
                  render: (_, t: any) => t.patientName ? (
                    <div>
                      <div style={{ fontWeight: 500, fontSize: 12 }}>{t.patientName}</div>
                      {t.bedNo && <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>床 {t.bedNo} · MRN {t.patientMrn}</div>}
                    </div>
                  ) : <span style={{ color: '#cbd5e1' }}>—</span>,
                },
                { title: '科室', dataIndex: 'deptName', width: 130, ellipsis: true, render: (v) => v ? <span style={{ fontSize: 12 }}>{v}</span> : <span style={{ color: '#cbd5e1' }}>—</span> },
                { title: '诊断', dataIndex: 'primaryDiagnosis', width: 140, ellipsis: true, render: (v) => v ? <span style={{ fontSize: 12, color: '#3f3f46' }}>{v}</span> : <span style={{ color: '#cbd5e1' }}>—</span> },
                { title: '主治', dataIndex: 'attendingPhysician', width: 70, render: (v) => v ?? <span style={{ color: '#cbd5e1' }}>—</span> },
                {
                  title: 'SLA', width: 90, render: (_, t: any) => {
                    if (!t.slaDueAt) return <span style={{ color: '#cbd5e1' }}>—</span>;
                    const mins = Math.floor((new Date(t.slaDueAt).getTime() - Date.now()) / 60000);
                    const overdue = mins <= 0;
                    const urgentT = mins < 120;
                    return <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: overdue ? '#dc2626' : urgentT ? '#d97706' : '#71717a' }}>{overdue ? '超时' : `${Math.floor(mins / 60)}h${mins % 60}m`}</span>;
                  },
                },
                {
                  title: '操作', width: 60, align: 'right' as const,
                  render: (_, t: any) => (
                    <a onClick={(e) => { e.stopPropagation(); if (t.link) navigate(t.link); }} style={{ color: '#0f766e' }}>查看</a>
                  ),
                },
              ]}
            />
          )}

          {tasksForTab.length === 0 && view === 'cards' && (
            <div style={{ padding: '60px 20px', textAlign: 'center' }}>
              <CheckCircleFilled style={{ fontSize: 28, color: '#d4d4d8', marginBottom: 10 }} />
              <div style={{ fontSize: 13, color: '#71717a' }}>
                {tab === 'today' ? '今日暂无待办' : '暂无数据'}
              </div>
            </div>
          )}

          {/* _legacy hidden - was prompt panel, simplified */}
          {false && tasksForTab.length === 0 && (
            <div style={{ padding: '60px 20px', textAlign: 'center' }}>
              {tab === 'today' && (
                <div style={{ fontSize: 13, color: '#71717a', marginBottom: 20 }}>
                  没有紧急任务了，你可以：
                </div>
              )}
              {tab === 'today' && (
                <div style={{ display: 'inline-flex', gap: 8 }}>
                  <Button onClick={() => navigate('/reports')} icon={<FileTextOutlined />}>查看本周报告</Button>
                  <Button onClick={() => navigate('/patients')}>巡查我的患者</Button>
                  <Button type="primary" onClick={() => navigate('/runs/new')} icon={<PlayCircleOutlined />}>新建执行批次</Button>
                </div>
              )}
            </div>
          )}
        </div>
      </Surface>

      {/* ========== 底部统计 ========== */}
      <Surface inset padding={16} style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', flexWrap: 'wrap', gap: 16 }}>
          <Stat label="今日完成" value="18" color="#16a34a" />
          <Div />
          <Stat label="本周采纳率" value="89%" color="#16a34a" sub="↑ 3% vs 上周" />
          <Div />
          <Stat label="本月审方" value="247" sub="科室前 12%" />
          <Div />
          <Stat label="本月报告" value={`${reports.length}`} sub="智能体生成" />
          <Div />
          <Stat label="运行中批次" value={`${executionBatches.filter((b) => b.status === 'running').length}`} sub="后台异步" />
        </div>
      </Surface>
    </div>
  );
}

function Stat({ label, value, sub, color }: { label: string; value: string | number; sub?: string; color?: string }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 4 }}>{label}</div>
      <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 20, fontWeight: 600, letterSpacing: '-0.02em', color: color ?? '#09090b' }}>{value}</div>
      {sub && <div style={{ fontSize: 10, color: '#a1a1aa', marginTop: 3 }}>{sub}</div>}
    </div>
  );
}

function Div() {
  return <div style={{ width: 1, height: 28, background: 'rgba(9,9,11,0.08)' }} />;
}
