// 服务费收入 · 15 元/床日 加收记录列表（升级版）
import { Space, Button, Table, Input, Select, DatePicker, Tooltip, Popconfirm, Popover, message } from 'antd';
import {
  ExportOutlined, SearchOutlined, ReloadOutlined, FileSearchOutlined,
  UserSwitchOutlined, ProfileOutlined, RobotOutlined, UserOutlined,
  MedicineBoxOutlined, CheckOutlined, CloseOutlined, FilterOutlined,
} from '@ant-design/icons';
import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { billingCharges as fallbackCharges, billingMonthlyReport as fallbackMonthly } from '@/mock';
import { StatusPill } from '@/components/ui';
import { billingChargeApi } from '@/api/his';
import type { BillingCharge, HisPushStatus, SignoffStatus } from '@/types';

const mono = "ui-monospace, SFMono-Regular, Menlo, monospace";

const HIS_STATUS_CONF: Record<HisPushStatus, { color: string; label: string }> = {
  pending: { color: '#71717a', label: '待发送' },
  sent:    { color: '#2563eb', label: '已发送' },
  acked:   { color: '#16a34a', label: '已确认' },
  failed:  { color: '#dc2626', label: '失败' },
  dead:    { color: '#dc2626', label: '死信' },
};

function HisBadge({ status }: { status: HisPushStatus }) {
  const c = HIS_STATUS_CONF[status];
  return (
    <span style={{
      padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600,
      background: `${c.color}14`, color: c.color, border: `1px solid ${c.color}33`,
      display: 'inline-flex', alignItems: 'center', gap: 4,
    }}>
      {status === 'dead' && <span style={{ fontWeight: 700 }}>!</span>}
      {c.label}
    </span>
  );
}

const fmt = (s?: string) => s ? new Date(s).toLocaleString('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
}) : '—';
const fmtDate = (s?: string) => s ? new Date(s).toLocaleDateString('zh-CN', {
  month: '2-digit', day: '2-digit',
}) : '—';

const SIGNOFF_FILTERS: Array<{ key: SignoffStatus | 'all'; label: string }> = [
  { key: 'all',                 label: '全部' },
  { key: 'ai_flagged',          label: 'AI 已标红' },
  { key: 'pharmacist_decided',  label: '药师已签字' },
  { key: 'physician_replied',   label: '医生已回复' },
  { key: 'signoff_complete',    label: '三方签字齐' },
  { key: 'billing_charged',     label: '已加收' },
  { key: 'writeback_done',      label: '病程已回写' },
  { key: 'closed_no_charge',    label: '未走完' },
];

const HIS_FILTERS: Array<{ value: HisPushStatus | 'all'; label: string }> = [
  { value: 'all',     label: '全部' },
  { value: 'pending', label: '待发送' },
  { value: 'sent',    label: '已发送' },
  { value: 'acked',   label: '已确认' },
  { value: 'failed',  label: '失败' },
  { value: 'dead',    label: '死信' },
];

/* ─── 内联小图表（无外部依赖） ─── */
function Sparkline({ values, color = '#2563eb', width = 88, height = 28 }: {
  values: number[]; color?: string; width?: number; height?: number;
}) {
  if (values.length < 2) return null;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const step = width / (values.length - 1);
  const pts = values.map((v, i) => [i * step, height - 3 - ((v - min) / span) * (height - 6)] as const);
  const path = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${path} L ${pts[pts.length - 1][0]} ${height} L 0 ${height} Z`;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} style={{ display: 'block' }}>
      <path d={area} fill={color} opacity={0.12} />
      <path d={path} stroke={color} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    </svg>
  );
}

/* 内联 5 步签字进度 mini bar */
function MiniSignoffSteps({ b }: { b: BillingCharge }) {
  const states: Array<'done' | 'pending' | 'failed'> = [
    b.aiSigned ? 'done' : 'pending',
    b.pharmacistSigned ? 'done' : 'pending',
    b.physicianSigned ? 'done' : 'pending',
    b.hisPushStatus === 'acked' || b.hisPushStatus === 'sent' ? 'done' : (b.hisPushStatus === 'failed' || b.hisPushStatus === 'dead') ? 'failed' : 'pending',
    b.writebackDoneAt ? 'done' : 'pending',
  ];
  return (
    <div style={{ display: 'flex', gap: 2 }}>
      {states.map((s, i) => (
        <span key={i} style={{
          width: 16, height: 4, borderRadius: 1,
          background: s === 'done' ? '#16a34a' : s === 'failed' ? '#dc2626' : '#e4e4e7',
        }} />
      ))}
    </div>
  );
}

export default function BillingChargeList() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [signoffFilter, setSignoffFilter] = useState<SignoffStatus | 'all'>('all');
  const [hisFilter, setHisFilter] = useState<HisPushStatus | 'all'>('all');
  const [deptFilter, setDeptFilter] = useState<string | undefined>();
  const [physicianFilter, setPhysicianFilter] = useState<string | undefined>();
  const [amountSeg, setAmountSeg] = useState<'all' | 'capped' | 'normal'>('all');
  const [dateRange, setDateRange] = useState<[any, any] | null>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);

  // L16 接通 · 列表 + KPI（mock 兜底）
  const [billingCharges, setBillingCharges] = useState<BillingCharge[]>(fallbackCharges);
  const [monthlySpark, setMonthlySpark] = useState<number[]>(
    fallbackMonthly.dailyTrend.slice(-7).map((d) => d.amount),
  );
  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    let alive = true;
    billingChargeApi.list({ pageSize: 500 }).then((r) => {
      if (!alive) return;
      if (r.items?.length) setBillingCharges(r.items);
    }).catch(() => { /* mock 兜底已在 fallback */ });
    billingChargeApi.stats().then((s) => {
      if (alive && s.monthlySpark?.length) setMonthlySpark(s.monthlySpark);
    }).catch(() => { /* ignore */ });
    return () => { alive = false; };
  }, [reloadKey]);

  // popover 内部草稿（点击应用前不影响列表）
  const [draftDept, setDraftDept] = useState<string | undefined>(deptFilter);
  const [draftPhysician, setDraftPhysician] = useState<string | undefined>(physicianFilter);
  const [draftHis, setDraftHis] = useState<HisPushStatus | 'all'>(hisFilter);
  const [draftAmount, setDraftAmount] = useState<'all' | 'capped' | 'normal'>(amountSeg);
  const [draftDate, setDraftDate] = useState<[any, any] | null>(dateRange);

  const signoffOf = (b: BillingCharge): SignoffStatus | undefined =>
    b.signoffStatus ?? b.signoff?.status;

  const depts = useMemo(() => Array.from(new Set(billingCharges.map((b) => b.deptName))), [billingCharges]);
  const physicians = useMemo(
    () => Array.from(new Set(billingCharges.map((b) => b.attendingPhysician).filter(Boolean))) as string[],
    [billingCharges],
  );

  const filtered = useMemo(() => billingCharges.filter((b) => {
    if (signoffFilter !== 'all' && signoffOf(b) !== signoffFilter) return false;
    if (hisFilter !== 'all' && b.hisPushStatus !== hisFilter) return false;
    if (deptFilter && b.deptName !== deptFilter) return false;
    if (physicianFilter && b.attendingPhysician !== physicianFilter) return false;
    if (amountSeg === 'capped' && !b.cappedReached) return false;
    if (amountSeg === 'normal' && b.cappedReached) return false;
    if (search && !(`${b.patientName}${b.patientMrn}${b.id}`.toLowerCase().includes(search.toLowerCase()))) return false;
    return true;
  }), [billingCharges, search, signoffFilter, hisFilter, deptFilter, physicianFilter, amountSeg]);

  // 各签字进度计数
  const signoffCounts = useMemo(() => {
    const m: Record<string, number> = { all: billingCharges.length };
    for (const b of billingCharges) {
      const s = signoffOf(b);
      if (s) m[s] = (m[s] ?? 0) + 1;
    }
    return m;
  }, [billingCharges]);

  const stats = useMemo(() => {
    const monthRows = billingCharges.filter((b) => b.chargeDate.startsWith('2026-05'));
    const total = monthRows.reduce((s, b) => s + b.amountYuan, 0);
    const received = monthRows.filter((b) => b.hisPushStatus === 'acked').reduce((s, b) => s + b.amountYuan, 0);
    const failed = monthRows.filter((b) => b.hisPushStatus === 'failed' || b.hisPushStatus === 'dead').length;
    const capped = monthRows.filter((b) => b.cappedReached).length;
    const acked = monthRows.filter((b) => b.hisPushStatus === 'acked').length;
    return {
      total, received, failed, capped, acked,
      avgPerBedDay: 15,
      receivedPct: total ? (received / total) * 100 : 0,
    };
  }, [billingCharges]);

  return (
    <div>
      {/* Toolbar */}
      {(() => {
        const moreCount =
          (deptFilter ? 1 : 0)
          + (physicianFilter ? 1 : 0)
          + (hisFilter !== 'all' ? 1 : 0)
          + (amountSeg !== 'all' ? 1 : 0)
          + (dateRange && dateRange[0] && dateRange[1] ? 1 : 0);

        const openPopover = (v: boolean) => {
          setPopoverOpen(v);
          if (v) {
            // 打开时把当前生效值同步到草稿
            setDraftDept(deptFilter);
            setDraftPhysician(physicianFilter);
            setDraftHis(hisFilter);
            setDraftAmount(amountSeg);
            setDraftDate(dateRange);
          }
        };

        const applyDraft = () => {
          setDeptFilter(draftDept);
          setPhysicianFilter(draftPhysician);
          setHisFilter(draftHis);
          setAmountSeg(draftAmount);
          setDateRange(draftDate);
          setPopoverOpen(false);
        };

        const clearDraft = () => {
          setDraftDept(undefined);
          setDraftPhysician(undefined);
          setDraftHis('all');
          setDraftAmount('all');
          setDraftDate(null);
        };

        const popoverContent = (
          <div style={{ width: 320, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <FilterField label="科室">
              <Select size="small" placeholder="科室" allowClear value={draftDept}
                onChange={(v) => setDraftDept(v)} style={{ width: '100%' }}
                options={depts.map((d) => ({ value: d, label: d }))} />
            </FilterField>
            <FilterField label="主治医师">
              <Select size="small" placeholder="主治医师" allowClear value={draftPhysician}
                onChange={(v) => setDraftPhysician(v)} style={{ width: '100%' }}
                options={physicians.map((d) => ({ value: d, label: d }))} />
            </FilterField>
            <FilterField label="HIS 回写">
              <Select size="small" value={draftHis} onChange={(v) => setDraftHis(v)}
                style={{ width: '100%' }}
                options={HIS_FILTERS.map((h) => ({ value: h.value, label: h.label }))} />
            </FilterField>
            <FilterField label="金额段">
              <Select size="small" value={draftAmount} onChange={setDraftAmount} style={{ width: '100%' }}
                options={[
                  { value: 'all',    label: '所有金额' },
                  { value: 'capped', label: '已触顶' },
                  { value: 'normal', label: '未触顶' },
                ]} />
            </FilterField>
            <FilterField label="日期段">
              <DatePicker.RangePicker size="small" placeholder={['开始', '结束']} style={{ width: '100%' }}
                value={draftDate ?? undefined}
                onChange={(r) => setDraftDate(r as any)} />
            </FilterField>
            <div style={{
              display: 'flex', justifyContent: 'flex-end', gap: 6,
              paddingTop: 6, borderTop: '1px solid rgba(9,9,11,0.06)',
            }}>
              <Button size="small" onClick={clearDraft}>清空</Button>
              <Button size="small" type="primary" onClick={applyDraft}>应用</Button>
            </div>
          </div>
        );

        return (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            marginBottom: 16, gap: 12, flexWrap: 'wrap',
          }}>
            <Space size={8} wrap>
              <Input
                size="small" placeholder="搜索患者 / MRN / 编码"
                prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                style={{ width: 240 }} value={search} onChange={(e) => setSearch(e.target.value)}
                allowClear
              />
              <Space.Compact size="small">
                {SIGNOFF_FILTERS.filter((f) => f.key === 'all' || signoffFilter === f.key || (signoffCounts[f.key] ?? 0) > 0).map((f) => {
                  const c = signoffCounts[f.key] ?? 0;
                  const active = signoffFilter === f.key;
                  return (
                    <Button
                      key={f.key}
                      type={active ? 'primary' : 'default'}
                      onClick={() => setSignoffFilter(f.key)}
                    >
                      {f.label}
                      <span style={{
                        marginLeft: 6, fontFamily: mono, fontSize: 10,
                        color: active ? 'rgba(255,255,255,0.85)' : '#94a3b8',
                      }}>{c}</span>
                    </Button>
                  );
                })}
              </Space.Compact>
              <Popover
                trigger="click"
                placement="bottomLeft"
                open={popoverOpen}
                onOpenChange={openPopover}
                content={popoverContent}
              >
                <Button
                  size="small"
                  icon={<FilterOutlined />}
                  type={moreCount > 0 ? 'primary' : 'default'}
                >
                  更多筛选{moreCount > 0 ? ` (${moreCount})` : ''}
                </Button>
              </Popover>
              <span style={{ fontSize: 11, color: '#94a3b8', fontFamily: mono }}>
                {filtered.length} / {billingCharges.length}
              </span>
            </Space>
            <Space size={8}>
              <Button size="small" icon={<ReloadOutlined />} onClick={() => setReloadKey((k) => k + 1)}>刷新</Button>
              <Button size="small" type="primary" icon={<ExportOutlined />}
                onClick={async () => {
                  try {
                    const blob = await billingChargeApi.exportCsv({
                      search, signoffStatus: signoffFilter, hisPushStatus: hisFilter,
                      deptName: deptFilter, attendingPhysician: physicianFilter, amountSeg,
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `billing-charges-${Date.now()}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                    message.success('CSV 已开始下载');
                  } catch {
                    message.error('导出失败');
                  }
                }}>导出 CSV</Button>
            </Space>
          </div>
        );
      })()}

      {/* KPI cards · 6 张 */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: 12, marginBottom: 16,
      }}>
        <KpiCard label="本月应收" value={`¥${stats.total.toLocaleString()}`}
          sub={`${stats.acked + stats.failed + billingCharges.filter((b) => b.chargeDate.startsWith('2026-05') && (b.hisPushStatus === 'sent' || b.hisPushStatus === 'pending')).length} 笔`}
          color="#2563eb" spark={monthlySpark} sparkColor="#2563eb" />
        <KpiCard label="本月实收" value={`¥${stats.received.toLocaleString()}`}
          sub={`占应收 ${stats.receivedPct.toFixed(1)}%`} color="#16a34a" />
        <KpiCard label="本月失败" value={String(stats.failed)}
          sub="待人工重试"
          color={stats.failed >= 10 ? '#dc2626' : stats.failed >= 5 ? '#d97706' : '#16a34a'} />
        <KpiCard label="累计封顶命中" value={String(stats.capped)}
          sub="单患者 7 天封顶" color="#d97706" />
        <KpiCard label="平均床日费用" value={`¥${stats.avgPerBedDay}`}
          sub="规则：固定 15 元 / 床日" color="#7c3aed" />
        <KpiCard label="本月已审通过" value={String(stats.acked)}
          sub="HIS ACKED 笔数" color="#16a34a" />
      </div>

      <div style={{ border: '1px solid rgba(15,23,42,0.06)', borderRadius: 6, overflow: 'hidden' }}>
        <Table
          dataSource={filtered} rowKey="id" size="middle"
          pagination={{ pageSize: 20 }} scroll={{ x: 'max-content' }}
          onRow={(r) => ({
            onClick: () => navigate(`/admin/billing-charges/${r.id}`),
            style: { cursor: 'pointer' },
          })}
          columns={[
            { title: '编码', dataIndex: 'id', width: 156,
              render: (v: string) => <span style={{ fontFamily: mono, fontSize: 11, color: '#2563eb' }}>{v}</span> },
            { title: '患者', width: 160,
              render: (_, b: BillingCharge) => (
                <div style={{ lineHeight: 1.3 }}>
                  <div style={{ fontWeight: 500 }}>{b.patientName} <span style={{ fontSize: 11, color: '#94a3b8' }}>· 床 {b.bedNo}</span></div>
                  <div style={{ fontFamily: mono, fontSize: 11, color: '#71717a' }}>{b.patientMrn} · 入院 {fmtDate(b.admittedDate)}</div>
                </div>
              ) },
            { title: '科室', dataIndex: 'deptName', width: 100 },
            { title: '主治', dataIndex: 'attendingPhysician', width: 80,
              render: (v: string) => <span style={{ fontFamily: mono, fontSize: 12 }}>{v ?? '—'}</span> },
            { title: '当日 / 当月', width: 140,
              render: (_, b: BillingCharge) => (
                <div style={{ lineHeight: 1.3 }}>
                  <span style={{ fontFamily: mono, fontSize: 13, fontWeight: 600, color: '#16a34a' }}>¥{b.amountYuan}</span>
                  <span style={{ fontSize: 11, color: '#94a3b8' }}> / </span>
                  <span style={{ fontFamily: mono, fontSize: 12, color: b.cappedReached ? '#d97706' : '#0f172a' }}>
                    ¥{b.monthlyAccumYuan}
                  </span>
                  {b.cappedReached && (
                    <div><StatusPill tone="warning">触顶</StatusPill></div>
                  )}
                </div>
              ) },
            { title: '签字进度', width: 96, render: (_, b: BillingCharge) => <MiniSignoffSteps b={b} /> },
            { title: '三方签字', width: 90,
              render: (_, b: BillingCharge) => (
                <Space size={2}>
                  <Tooltip title="AI"><RobotOutlined style={{ color: b.aiSigned ? '#16a34a' : '#cbd5e1', fontSize: 13 }} /></Tooltip>
                  <Tooltip title="药师"><UserOutlined style={{ color: b.pharmacistSigned ? '#16a34a' : '#cbd5e1', fontSize: 13 }} /></Tooltip>
                  <Tooltip title="医生"><MedicineBoxOutlined style={{ color: b.physicianSigned ? '#16a34a' : '#cbd5e1', fontSize: 13 }} /></Tooltip>
                </Space>
              ) },
            { title: 'HIS 回写', width: 156,
              render: (_, b: BillingCharge) => (
                <Space size={4}>
                  <Tooltip title="加收"><HisBadge status={b.hisPushStatus} /></Tooltip>
                  <Tooltip title="病程">
                    <HisBadge status={b.writebackDoneAt ? 'acked' : b.hisPushStatus === 'acked' ? 'sent' : 'pending'} />
                  </Tooltip>
                </Space>
              ) },
            { title: '时间链 · 创建 / 签齐 / 回写完成', width: 220,
              render: (_, b: BillingCharge) => (
                <div style={{ fontFamily: mono, fontSize: 11, color: '#64748b', lineHeight: 1.5 }}>
                  <div>C {fmt(b.createdAt)}</div>
                  <div>S {fmt(b.signoffCompleteAt)}</div>
                  <div>W {b.writebackDoneAt ? fmt(b.writebackDoneAt) : <span style={{ color: '#cbd5e1' }}>—</span>}</div>
                </div>
              ) },
            { title: '操作', width: 240, fixed: 'right' as const,
              render: (_, b: BillingCharge) => (
                <Space size={2} onClick={(e) => e.stopPropagation()}>
                  <Tooltip title="详情">
                    <Button size="small" type="text" icon={<FileSearchOutlined />}
                      onClick={() => navigate(`/admin/billing-charges/${b.id}`)} />
                  </Tooltip>
                  {(b.hisPushStatus === 'failed' || b.hisPushStatus === 'dead') && (
                    <Tooltip title="重试回写">
                      <Button size="small" type="text" icon={<ReloadOutlined style={{ color: '#dc2626' }} />}
                        onClick={async () => {
                          try { await billingChargeApi.retry(b.id); message.success(`已加入重试 · ${b.id}`); setReloadKey((k) => k + 1); }
                          catch { /* client 已 toast */ }
                        }} />
                    </Tooltip>
                  )}
                  <Tooltip title="标记人工">
                    <Button size="small" type="text" icon={<UserSwitchOutlined />}
                      onClick={async () => {
                        try { await billingChargeApi.manualResolve(b.id); message.info(`已标记 ${b.id} 为人工处理`); setReloadKey((k) => k + 1); }
                        catch { /* client 已 toast */ }
                      }} />
                  </Tooltip>
                  <Popconfirm
                    title="确认取消该 15 元加收？"
                    description="将不再向 HIS 推送收费请求，记录归档"
                    onConfirm={() => message.success(`已取消加收 · ${b.id}`)}
                    okText="取消加收" cancelText="返回" okButtonProps={{ danger: true }}
                  >
                    <Tooltip title="取消加收">
                      <Button size="small" type="text" icon={<CloseOutlined style={{ color: '#dc2626' }} />} />
                    </Tooltip>
                  </Popconfirm>
                  {b.hisPushStatus === 'acked' && (
                    <Tooltip title="已收"><CheckOutlined style={{ color: '#16a34a', fontSize: 12 }} /></Tooltip>
                  )}
                </Space>
              ) },
          ]}
        />
      </div>
    </div>
  );
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: 11, color: '#71717a', fontWeight: 500 }}>{label}</span>
      {children}
    </div>
  );
}

function KpiCard({ label, value, sub, color, spark, sparkColor }: {
  label: string; value: string; sub: string; color: string;
  spark?: number[]; sparkColor?: string;
}) {
  return (
    <div style={{
      padding: '12px 14px', background: '#ffffff',
      border: '1px solid rgba(9,9,11,0.08)', borderLeft: `3px solid ${color}`,
      borderRadius: 6,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 6 }}>
        <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.06em', color: '#71717a', textTransform: 'uppercase' }}>
          {label}
        </div>
        {spark && <Sparkline values={spark} color={sparkColor ?? color} />}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, color, letterSpacing: '-0.02em', fontFamily: mono, fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </div>
      <div style={{ marginTop: 4, fontSize: 11, color: '#71717a' }}>{sub}</div>
    </div>
  );
}
