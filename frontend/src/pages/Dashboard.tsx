// 工作台 v5 · 三栏 Inbox · 药师全天的主战场
import { Button, Select, Input, Avatar, Tooltip } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useState, useEffect, useMemo } from 'react';
import {
  ArrowRightOutlined, CheckCircleFilled, FileTextOutlined, MonitorOutlined,
  ApartmentOutlined, MedicineBoxOutlined, ReadOutlined, ThunderboltFilled,
  ClockCircleOutlined, WarningFilled, CloseOutlined, EditOutlined, CheckOutlined,
  RollbackOutlined, StopOutlined, SearchOutlined,
} from '@ant-design/icons';
import { todoTasks, currentUser } from '@/mock';
import { StatusPill, RiskBadge } from '@/components/ui';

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

export default function Dashboard() {
  const navigate = useNavigate();
  const [bucketKey, setBucketKey] = useState('all');
  const [riskFilter, setRiskFilter] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(todoTasks[0]?.id ?? null);

  const greeting = (() => {
    const h = new Date().getHours();
    return h < 11 ? '早上好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好';
  })();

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

  const selected = todoTasks.find((t) => t.id === selectedId) ?? filtered[0];
  const selectedSla = slaText(selected?.slaDueAt);

  // 键盘快捷键 j/k 上下移动选中项
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      const idx = filtered.findIndex((t) => t.id === selectedId);
      if (e.key === 'j' && idx < filtered.length - 1) setSelectedId(filtered[idx + 1].id);
      if (e.key === 'k' && idx > 0) setSelectedId(filtered[idx - 1].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, filtered]);

  const bucketCount = (b: typeof buckets[number]) =>
    b.types == null
      ? todoTasks.filter((t) => t.status !== 'completed').length
      : todoTasks.filter((t) => b.types!.includes(t.type) && t.status !== 'completed').length;

  const overdueCount = todoTasks.filter((t) => {
    const s = slaText(t.slaDueAt);
    return s?.tone === 'overdue';
  }).length;
  const urgentCount = todoTasks.filter((t) => {
    const s = slaText(t.slaDueAt);
    return s?.tone === 'urgent';
  }).length;

  return (
    <div style={{
      margin: -24,  // 抵消 AppLayout 的 padding，三栏铺满
      height: 'calc(100vh - 52px)',  // 减去顶部 header 高度
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
      borderTop: '1px solid rgba(9,9,11,0.06)',
    }}>
      {/* ===== 顶部薄条 hero ===== */}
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
        </div>
      </div>

      {/* ===== 三栏主体 ===== */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* ─── 左栏：分类导航 ─── */}
        <div style={{
          width: 220, flexShrink: 0,
          borderRight: '1px solid rgba(9,9,11,0.06)',
          background: '#fafaf9',
          overflowY: 'auto',
        }}>
          <div style={{ padding: '14px 16px 8px', fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1aa' }}>
            待办
          </div>
          {buckets.map((b) => {
            const active = b.key === bucketKey;
            const count = bucketCount(b);
            return (
              <button
                key={b.key}
                onClick={() => setBucketKey(b.key)}
                style={{
                  width: '100%', padding: '7px 16px',
                  display: 'flex', alignItems: 'center', gap: 10,
                  background: active ? '#ffffff' : 'transparent',
                  border: 'none', borderLeft: active ? '2px solid #0f766e' : '2px solid transparent',
                  color: active ? '#0f766e' : '#3f3f46', cursor: 'pointer',
                  fontSize: 13, fontWeight: active ? 600 : 400,
                  textAlign: 'left',
                  transition: 'all 120ms',
                }}
              >
                <span style={{ fontSize: 13, color: active ? '#0f766e' : '#71717a' }}>{b.icon}</span>
                <span style={{ flex: 1 }}>{b.label}</span>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: count > 0 ? (active ? '#0f766e' : '#71717a') : '#cbd5e1' }}>
                  {count}
                </span>
              </button>
            );
          })}

          <div style={{ padding: '14px 16px 8px', marginTop: 8, fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1aa' }}>
            SLA
          </div>
          <div style={{ padding: '4px 16px', display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span style={{ color: '#dc2626' }}><WarningFilled style={{ marginRight: 6, fontSize: 11 }} />超时</span>
            <span style={{ fontFamily: "'JetBrains Mono'", color: overdueCount > 0 ? '#dc2626' : '#cbd5e1', fontWeight: 600 }}>{overdueCount}</span>
          </div>
          <div style={{ padding: '4px 16px', display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span style={{ color: '#d97706' }}><ClockCircleOutlined style={{ marginRight: 6, fontSize: 11 }} />2h 内</span>
            <span style={{ fontFamily: "'JetBrains Mono'", color: urgentCount > 0 ? '#d97706' : '#cbd5e1', fontWeight: 600 }}>{urgentCount}</span>
          </div>

          <div style={{ padding: '14px 16px 8px', marginTop: 8, fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1aa' }}>
            快捷入口
          </div>
          {[
            { label: '我的患者', count: 8, link: '/patients' },
            { label: '我的群组', count: 5, link: '/cohorts' },
            { label: '本周报告', count: 12, link: '/reports' },
            { label: '执行历史', count: '—', link: '/agents/execution-history' },
          ].map((q) => (
            <button key={q.label}
              onClick={() => navigate(q.link)}
              style={{
                width: '100%', padding: '6px 16px',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: 'transparent', border: 'none',
                color: '#3f3f46', cursor: 'pointer', fontSize: 13, textAlign: 'left',
              }}
            >
              <span>{q.label}</span>
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#a1a1aa' }}>{q.count}</span>
            </button>
          ))}
        </div>

        {/* ─── 中栏：任务列表 ─── */}
        <div style={{ flex: 1, minWidth: 380, display: 'flex', flexDirection: 'column', borderRight: '1px solid rgba(9,9,11,0.06)' }}>
          {/* List toolbar */}
          <div style={{
            padding: '10px 16px', flexShrink: 0,
            borderBottom: '1px solid rgba(9,9,11,0.06)',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#09090b' }}>{bucket.label}</div>
              <div style={{ fontSize: 11, color: '#71717a' }}>
                {filtered.length} 条 · 按 SLA 排序
              </div>
            </div>
            <Select
              mode="multiple" placeholder="风险" allowClear
              value={riskFilter} onChange={setRiskFilter}
              size="small" style={{ minWidth: 130 }} maxTagCount="responsive"
              options={[
                { value: 'high', label: '高危' },
                { value: 'medium', label: '中危' },
                { value: 'low', label: '关注' },
              ]}
            />
            <Input size="small" prefix={<SearchOutlined style={{ color: '#a1a1aa', fontSize: 11 }} />}
              placeholder="搜索" value={search} onChange={(e) => setSearch(e.target.value)}
              style={{ width: 140 }} allowClear />
          </div>

          {/* List body */}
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
                <div key={t.id}
                  onClick={() => setSelectedId(t.id)}
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid rgba(9,9,11,0.04)',
                    borderLeft: active ? '3px solid #0f766e' : '3px solid transparent',
                    background: active ? '#f0fdfa' : 'transparent',
                    cursor: 'pointer',
                    transition: 'background 100ms',
                  }}
                >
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
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#09090b', marginBottom: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {t.title}
                  </div>
                  <div style={{ fontSize: 11, color: '#71717a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: 4 }}>
                    {t.description}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
                    {t.patientName && (
                      <>
                        <Avatar size={16} style={{ background: 'linear-gradient(135deg, #0f766e, #14b8a6)', fontSize: 9 }}>{t.patientName.charAt(0)}</Avatar>
                        <span style={{ color: '#09090b', fontWeight: 500 }}>{t.patientName}</span>
                      </>
                    )}
                    {t.bedNo && <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa' }}>{t.bedNo}</span>}
                    {t.deptName && <span style={{ color: '#a1a1aa', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>· {t.deptName}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ─── 右栏：任务详情 + 处理 ─── */}
        <div style={{ width: 460, flexShrink: 0, display: 'flex', flexDirection: 'column', background: '#fafaf9' }}>
          {!selected ? (
            <div style={{ padding: 60, textAlign: 'center', color: '#a1a1aa' }}>
              <div style={{ fontSize: 13 }}>选择任务查看详情</div>
            </div>
          ) : (
            <>
              {/* 详情 Header */}
              <div style={{
                padding: '14px 18px', flexShrink: 0,
                borderBottom: '1px solid rgba(9,9,11,0.06)',
                background: '#ffffff',
                display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12,
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    {selected.riskLevel && <RiskBadge level={selected.riskLevel} />}
                    <span style={{ fontSize: 11, color: typeConf[selected.type].color, fontWeight: 600 }}>
                      {typeConf[selected.type].label}
                    </span>
                    <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa', marginLeft: 4 }}>#{selected.id}</code>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#09090b' }}>{selected.title}</div>
                </div>
                {selected.link && (
                  <Tooltip title="打开完整页面">
                    <Button size="small" type="text" icon={<ArrowRightOutlined />} onClick={() => navigate(selected.link!)} />
                  </Tooltip>
                )}
              </div>

              {/* 详情 Body（可滚动） */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '14px 18px' }}>
                {/* 患者要点 */}
                {selected.patientName && (
                  <div style={{
                    background: '#ffffff', borderRadius: 6, padding: 12, marginBottom: 12,
                    border: '1px solid rgba(9,9,11,0.06)',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <Avatar size={28} style={{ background: 'linear-gradient(135deg, #0f766e, #14b8a6)', fontSize: 12, fontWeight: 600 }}>
                        {selected.patientName.charAt(0)}
                      </Avatar>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{selected.patientName}</div>
                        <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>
                          MRN {selected.patientMrn} · 床 {selected.bedNo}
                        </div>
                      </div>
                      {selected.link && (
                        <Button size="small" type="link" onClick={() => navigate(`/patients/1`)} style={{ padding: 0 }}>患者详情</Button>
                      )}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 11 }}>
                      <div>
                        <div style={{ color: '#a1a1aa', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>科室</div>
                        <div style={{ color: '#09090b', marginTop: 2 }}>{selected.deptName}</div>
                      </div>
                      <div>
                        <div style={{ color: '#a1a1aa', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>主治</div>
                        <div style={{ color: '#09090b', marginTop: 2 }}>{selected.attendingPhysician ?? '—'}</div>
                      </div>
                      <div style={{ gridColumn: 'span 2' }}>
                        <div style={{ color: '#a1a1aa', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>主要诊断</div>
                        <div style={{ color: '#09090b', marginTop: 2 }}>{selected.primaryDiagnosis ?? '—'}</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* AI 判断（核心区） */}
                <div style={{
                  background: '#ffffff', borderRadius: 6, marginBottom: 12,
                  border: '1px solid rgba(9,9,11,0.06)', overflow: 'hidden',
                }}>
                  <div style={{
                    padding: '8px 12px',
                    background: selected.riskLevel === 'high' ? 'linear-gradient(90deg, #fef2f2 0%, #ffffff 100%)' : '#fafaf9',
                    borderBottom: '1px solid rgba(9,9,11,0.04)',
                    fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
                    color: selected.riskLevel === 'high' ? '#991b1b' : '#71717a',
                  }}>
                    AI 判断
                  </div>
                  <div style={{ padding: 12 }}>
                    <div style={{ fontSize: 13, color: '#09090b', lineHeight: 1.6, marginBottom: 10 }}>
                      {selected.description}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', gap: 8, fontSize: 12 }}>
                        <span style={{ color: '#a1a1aa', minWidth: 50 }}>证据</span>
                        <span style={{ color: '#3f3f46' }}>实验室 eGFR、过敏史、相互作用规则库 v2.3</span>
                      </div>
                      <div style={{ display: 'flex', gap: 8, fontSize: 12 }}>
                        <span style={{ color: '#a1a1aa', minWidth: 50 }}>建议</span>
                        <span style={{ color: '#3f3f46' }}>剂量调整为 1g q24h，监测谷浓度 24h 后</span>
                      </div>
                      <div style={{ display: 'flex', gap: 8, fontSize: 12 }}>
                        <span style={{ color: '#a1a1aa', minWidth: 50 }}>来源</span>
                        <span style={{ fontFamily: "'JetBrains Mono'", color: '#3f3f46' }}>医嘱审核 #5 v4.1</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* SLA 提示 */}
                {selectedSla && (
                  <div style={{
                    padding: '8px 12px', borderRadius: 6, marginBottom: 12,
                    background: selectedSla.tone === 'overdue' ? '#fef2f2' : selectedSla.tone === 'urgent' ? '#fffbeb' : '#fafaf9',
                    border: `1px solid ${selectedSla.tone === 'overdue' ? '#fecaca' : selectedSla.tone === 'urgent' ? '#fde68a' : 'rgba(9,9,11,0.06)'}`,
                    display: 'flex', alignItems: 'center', gap: 8, fontSize: 12,
                  }}>
                    <ClockCircleOutlined style={{ color: selectedSla.tone === 'overdue' ? '#dc2626' : selectedSla.tone === 'urgent' ? '#d97706' : '#71717a' }} />
                    <span style={{ color: '#3f3f46' }}>SLA 剩余</span>
                    <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 600, color: selectedSla.tone === 'overdue' ? '#dc2626' : selectedSla.tone === 'urgent' ? '#d97706' : '#09090b' }}>
                      {selectedSla.text}
                    </span>
                  </div>
                )}

                {/* 备注 */}
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 11, color: '#71717a', marginBottom: 6 }}>药师备注</div>
                  <Input.TextArea rows={3} placeholder="可选 · 写明决策理由" style={{ background: '#ffffff' }} />
                </div>
              </div>

              {/* 决策按钮（粘性底部） */}
              <div style={{
                padding: '12px 18px', flexShrink: 0,
                background: '#ffffff',
                borderTop: '1px solid rgba(9,9,11,0.06)',
              }}>
                <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                  <Button type="primary" icon={<CheckOutlined />} style={{ flex: 1 }}
                    onClick={() => {
                      const idx = filtered.findIndex((t) => t.id === selected.id);
                      if (idx < filtered.length - 1) setSelectedId(filtered[idx + 1].id);
                    }}>
                    通过 <kbd style={kbdStyle}>y</kbd>
                  </Button>
                  <Button icon={<RollbackOutlined />} style={{ flex: 1 }}>
                    退改 <kbd style={kbdStyle}>r</kbd>
                  </Button>
                  <Button danger icon={<StopOutlined />} style={{ flex: 1 }}>
                    驳回 <kbd style={kbdStyle}>n</kbd>
                  </Button>
                </div>
                <div style={{ fontSize: 10, color: '#a1a1aa', textAlign: 'center', letterSpacing: '0.04em' }}>
                  键盘 <kbd style={kbdStyle}>j</kbd>/<kbd style={kbdStyle}>k</kbd> 上下移动 · 决策后自动跳到下一条
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const kbdStyle: React.CSSProperties = {
  padding: '1px 4px', fontSize: 9, fontFamily: "'JetBrains Mono'",
  color: '#71717a', background: '#fafaf9', borderRadius: 2,
  border: '1px solid rgba(9,9,11,0.08)', marginLeft: 4,
};
