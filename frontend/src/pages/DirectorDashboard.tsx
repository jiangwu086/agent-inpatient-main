// 药剂科主任驾驶舱 · 蓝色大屏 · 高信息密度版
// 路由：/cockpit/director · 同名导出兼容 Dashboard.tsx 的 layoutMode=dashboard 分支
import { useState } from 'react';
import { useHideChromeOnMount } from '@/stores/ui';
import { cockpitDirector } from '@/mock/cockpit';
import { useApiQuery } from '@/hooks/useApi';
import { cockpitApi, COCKPIT_STALE_MS } from '@/api/cockpit';
import {
  CockpitFrame, BigNumberDense, DenseCard, DenseTable, KVList,
  Sparkline, Sparkbar, ProgressDot, PulseBadge, DeltaBadge,
  UpdateStamp, DenseSectionTitle, CockpitKeyframes, StatusDot,
  mono, blue,
} from './cockpit/_shared';
import type { DenseTableCol } from './cockpit/_shared';

const grid = (cols: number): React.CSSProperties => ({
  display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 8, marginBottom: 8,
});

const safePct = (part: number, total: number) => (total > 0 ? (part / total) * 100 : 0);
const maxCount = (values: number[]) => Math.max(1, ...values);

export function DirectorDashboard() {
  useHideChromeOnMount();
  const { data: envelope } = useApiQuery(
    ['cockpit', 'director'],
    () => cockpitApi.director(),
    { staleTime: COCKPIT_STALE_MS, gcTime: COCKPIT_STALE_MS },
  );
  // 真接口失败时 envelope=undefined，回退 mock，保证页面始终可用
  const d = envelope?.data ?? cockpitDirector;
  const asOf = envelope?.asOf ?? d.asOf;
  const [range, setRange] = useState<'today' | 'month' | 'quarter'>('today');

  const tr = d.todayReview!;
  const ta = d.todayAgentByType!;
  const sp = d.todaySpecialAbApproval!;
  const td = d.todayTdm!;
  const tcv = d.todayCriticalValue!;
  const tad = d.todayAdr!; void tad;
  const mrr = d.monthRxReview!;
  const msr = d.monthSpecialReviews!;
  const mib = d.monthInterventionBreakdown!;
  const crt = d.criticalRespTrend!;
  const sat = d.severeAdrTimeline!;
  const has = d.highAlertSupervision!;
  const ad = d.agentDetail!;
  const pc = d.promptCanary!;
  const sk = d.skillTop!;
  const op = d.onlinePharmacists!;
  const ws = d.weekSchedule!;
  const tb = d.todayBilling!;
  const riskRows = tr.byRisk.length > 0 ? tr.byRisk : [
    { level: '高危' as const, count: 0 },
    { level: '中危' as const, count: 0 },
    { level: '低危' as const, count: 0 },
    { level: '提示' as const, count: 0 },
  ];
  const highRiskCount = riskRows.find((r) => r.level === '高危')?.count ?? 0;
  const mediumRiskCount = riskRows.find((r) => r.level === '中危')?.count ?? 0;
  const maxRiskCount = maxCount(riskRows.map((r) => r.count));
  const irrationalTop = mrr.irrationalTop3 ?? [];
  const maxIrrationalCount = maxCount(irrationalTop.map((r) => r.count));
  const maxInterventionCount = maxCount(mib.map((r) => r.count));
  const maxPharm = maxCount(d.pharmacists.map((p) => p.monthWorkload));

  // 表格列定义
  const agentCols: DenseTableCol<typeof ad[number]>[] = [
    { key: 'name', title: '智能体', width: '1.4fr' },
    { key: 'calls', title: '调用', width: '64px', align: 'right',
      render: (r) => r.calls.toLocaleString() },
    { key: 'acceptRate', title: '采纳率', width: '64px', align: 'right',
      render: (r) => (
        <span style={{ color: r.acceptRate > 0.9 ? '#34d399' : r.acceptRate > 0.7 ? '#fbbf24' : '#f87171' }}>
          {(r.acceptRate * 100).toFixed(0)}%
        </span>
      ) },
    { key: 'p95Ms', title: 'P95', width: '52px', align: 'right',
      render: (r) => `${r.p95Ms}ms` },
    { key: 'errorRate', title: '错误', width: '52px', align: 'right',
      render: (r) => (
        <span style={{ color: r.errorRate > 0.01 ? '#fbbf24' : '#34d399' }}>
          {(r.errorRate * 100).toFixed(1)}%
        </span>
      ) },
    { key: 'topError', title: 'Top 错误', width: '1fr' },
  ];

  const adrCols: DenseTableCol<typeof sat[number]>[] = [
    { key: 'date', title: '日期', width: '46px' },
    { key: 'patient', title: '患者', width: '78px' },
    { key: 'drug', title: '药物', width: '1fr' },
    { key: 'grade', title: '级', width: '32px', align: 'center',
      render: (r) => <span style={{ color: r.grade >= 4 ? '#f87171' : '#fbbf24' }}>{r.grade}</span> },
    { key: 'outcome', title: '转归', width: '78px',
      render: (r) => <span style={{ color: r.outcome.includes('ICU') || r.outcome.includes('延长') ? '#f87171' : '#cbd5e1' }}>{r.outcome}</span> },
  ];

  const canaryCols: DenseTableCol<typeof pc[number]>[] = [
    { key: 'agent', title: '智能体', width: '1fr' },
    { key: 'version', title: '版本', width: '92px' },
    { key: 'canaryPct', title: '灰度%', width: '50px', align: 'right',
      render: (r) => `${r.canaryPct}%` },
    { key: 'mainAccept', title: '主线', width: '46px', align: 'right',
      render: (r) => `${(r.mainAccept * 100).toFixed(0)}%` },
    { key: 'canaryAccept', title: '灰度', width: '46px', align: 'right',
      render: (r) => <span style={{ color: r.canaryAccept >= r.mainAccept ? '#34d399' : '#f87171' }}>
        {(r.canaryAccept * 100).toFixed(0)}%
      </span> },
    { key: 'delta', title: 'Δ', width: '46px', align: 'right',
      render: (r) => <DeltaBadge delta={(r.canaryAccept - r.mainAccept) * 100} /> },
  ];

  return (
    <CockpitFrame
      hospital={d.hospital}
      viewName="药剂科主任驾驶舱"
      subtitle={`${d.department} · 截至 ${asOf}`}
      range={range}
      onRangeChange={setRange}
    >
      <CockpitKeyframes />

      {/* ═══ Section 1 · 今日实时核心指标 (6 卡) ═══ */}
      <DenseSectionTitle right={<PulseBadge label="实时" tone="ok" />}>
        SECTION 01 · 今日实时
      </DenseSectionTitle>
      <div style={grid(6)}>
        <BigNumberDense
          label="今日审方" value={tr.total} delta={tr.deltaPct}
          spark={[1620, 1684, 1742, 1782, 1810, 1830, 1847]}
          subtitle={`拦截 ${tr.intercepted} (${(tr.interceptRate * 100).toFixed(1)}%)`}
        />
        <BigNumberDense
          label="今日拦截" value={tr.intercepted} tone="warn" delta={6.4}
          subtitle={`高危 ${highRiskCount} · 中危 ${mediumRiskCount}`}
        />
        <BigNumberDense
          label="特殊抗菌审批"
          value={`${sp.approved}/${sp.approved + sp.pending + sp.rejected}`}
          subtitle={`待审 ${sp.pending} · 超时 ${sp.slaTimeout}`}
          tone={sp.slaTimeout > 0 ? 'warn' : 'ok'}
        />
        <BigNumberDense
          label="今日 TDM"
          value={td.reduce((s, x) => s + x.samples, 0)}
          subtitle={`异常 ${td.reduce((s, x) => s + x.abnormal, 0)} · 4 大药物`}
          tone="info"
        />
        <BigNumberDense
          label="危急值响应"
          value={`${tcv.lab + tcv.pharm}`}
          unit="例"
          subtitle={`均时 ${tcv.avgRespMin}m · 超时 ${tcv.timeout}`}
          tone={tcv.timeout > 0 ? 'warn' : 'ok'}
        />
        <BigNumberDense
          label="今日 15 元服务费"
          value={`${tb.chargedCount}/${tb.receivableCount}`}
          subtitle={`失败 ${tb.failedCount} · 已收 ${safePct(tb.chargedCount, tb.receivableCount).toFixed(0)}%`}
          tone={tb.failedCount > 5 ? 'warn' : 'ok'}
        />
      </div>

      {/* ═══ Section 2 · 今日详情 4 卡 ═══ */}
      <div style={grid(4)}>
        <DenseCard title="今日审方风险分布" hint="实时" action={<UpdateStamp time="09:42" />}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {riskRows.map((r) => {
              const tone = r.level === '高危' ? 'danger' : r.level === '中危' ? 'warn' : r.level === '低危' ? 'info' : 'neutral';
              const color = tone === 'danger' ? '#f87171' : tone === 'warn' ? '#fbbf24' : tone === 'info' ? '#60a5fa' : '#94a3b8';
              return (
                <div key={r.level} style={{
                  display: 'grid', gridTemplateColumns: '54px 1fr 48px',
                  alignItems: 'center', gap: 8, fontSize: 11,
                }}>
                  <span style={{ color: '#cbd5e1' }}>
                    <span style={{
                      width: 6, height: 6, borderRadius: 1, background: color,
                      display: 'inline-block', marginRight: 4, verticalAlign: 'middle',
                    }} />
                    {r.level}
                  </span>
                  <div style={{ height: 6, background: 'rgba(96,165,250,0.1)', borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{
                      width: `${safePct(r.count, maxRiskCount)}%`, height: '100%',
                      background: color, opacity: 0.85,
                    }} />
                  </div>
                  <span style={{ fontFamily: mono, color, textAlign: 'right' }}>{r.count}</span>
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px dashed rgba(96,165,250,0.12)', fontSize: 10, color: blue.muted }}>
            合计 {riskRows.reduce((s, x) => s + x.count, 0)} 条 · 占审方 {(tr.interceptRate * 100).toFixed(1)}%
          </div>
        </DenseCard>

        <DenseCard title="今日 AI 智能体调用" hint="按业务类型">
          <DenseTable
            rowHeight={20}
            columns={[
              { key: 'type', title: '类型', width: '1fr' },
              { key: 'calls', title: '调用', width: '46px', align: 'right' },
              { key: 'accepted', title: '采纳', width: '46px', align: 'right',
                render: (r) => <span style={{ color: '#34d399' }}>{r.accepted}</span> },
              { key: 'rejected', title: '驳回', width: '46px', align: 'right',
                render: (r) => <span style={{ color: r.rejected > 20 ? '#fbbf24' : '#cbd5e1' }}>{r.rejected}</span> },
              { key: 'acceptRate', title: '%', width: '40px', align: 'right',
                render: (r) => <span style={{ color: r.acceptRate > 0.9 ? '#34d399' : '#fbbf24' }}>{(r.acceptRate * 100).toFixed(0)}</span> },
            ] as DenseTableCol<typeof ta[number]>[]}
            rows={ta}
          />
        </DenseCard>

        <DenseCard title="今日 TDM 解读" hint="4 大药物">
          <DenseTable
            rowHeight={22}
            columns={[
              { key: 'drug', title: '药物', width: '1fr' },
              { key: 'samples', title: '样本', width: '50px', align: 'right' },
              { key: 'abnormal', title: '异常', width: '50px', align: 'right',
                render: (r) => <span style={{ color: safePct(r.abnormal, r.samples) > 20 ? '#fbbf24' : '#cbd5e1' }}>{r.abnormal}</span> },
              { key: 'avgConc', title: '均浓度', width: '78px', align: 'right' },
            ] as DenseTableCol<typeof td[number]>[]}
            rows={td}
          />
        </DenseCard>

        <DenseCard title="特殊抗菌审批 SLA">
          <KVList items={[
            { label: '待审', value: sp.pending, tone: sp.pending > 5 ? 'warn' : 'info' },
            { label: '已批', value: sp.approved, tone: 'ok' },
            { label: '已退', value: sp.rejected, tone: 'neutral' },
            { label: 'SLA 超时', value: sp.slaTimeout, tone: sp.slaTimeout > 0 ? 'danger' : 'ok' },
            { label: '平均响应', value: `${sp.avgRespMin} 分钟`, tone: sp.avgRespMin > 30 ? 'warn' : 'ok' },
          ]} />
        </DenseCard>
      </div>

      {/* ═══ Section 3 · 当月累计 (6 卡) ═══ */}
      <DenseSectionTitle>SECTION 02 · 当月累计</DenseSectionTitle>
      <div style={grid(6)}>
        <BigNumberDense
          label="月审方" value={d.workload.monthReview}
          delta={8.2}
          spark={[28000, 30200, 31800, 33400, 35200, 36800, 38274]}
          subtitle="目标 40,000"
        />
        <BigNumberDense
          label="月合理率"
          value={`${(mrr.rationalRate * 100).toFixed(1)}%`}
          tone="ok" delta={1.2}
          subtitle={`总计 ${mrr.total.toLocaleString()} 张`}
        />
        <BigNumberDense
          label="抗菌 DDD"
          value={d.antibiotics.intensity.toFixed(1)}
          unit="/100床日"
          delta={-2.0} tone="ok"
          spark={d.antibiotics.trend7d}
          subtitle="WHO 警示 ≤40"
        />
        <BigNumberDense
          label="临床干预"
          value={d.intervention.monthCount}
          delta={12.4} tone="ok"
          subtitle={`接受率 ${(d.intervention.acceptRate * 100).toFixed(1)}%`}
        />
        <BigNumberDense
          label="节省费用"
          value={`¥${(d.intervention.savedCostYuan / 10000).toFixed(1)}万`}
          tone="ok" delta={18.4}
          subtitle="拦截高价 + 退药"
        />
        <BigNumberDense
          label="药师工作量"
          value={d.pharmacists.reduce((s, p) => s + p.monthWorkload, 0).toLocaleString()}
          subtitle={`${d.pharmacists.length} 位药师`}
          delta={6.2}
        />
      </div>

      {/* ═══ Section 4 · 月度详情 4 卡 ═══ */}
      <div style={grid(4)}>
        <DenseCard title="月处方点评 · 不合理 Top3">
          <div style={{ marginBottom: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
              <span style={{ color: blue.muted }}>总点评 / 合理</span>
              <span style={{ fontFamily: mono, color: '#bfdbfe' }}>
                {mrr.total.toLocaleString()} / {(mrr.rationalRate * 100).toFixed(1)}%
              </span>
            </div>
          </div>
          {irrationalTop.map((t, i) => (
            <div key={t.type} style={{
              display: 'grid', gridTemplateColumns: '110px 1fr 36px',
              alignItems: 'center', gap: 6, fontSize: 11, marginBottom: 4,
            }}>
              <span style={{ color: '#cbd5e1' }}>{i + 1}. {t.type}</span>
              <div style={{ height: 6, background: 'rgba(96,165,250,0.1)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{
                  width: `${safePct(t.count, maxIrrationalCount)}%`, height: '100%',
                  background: '#fbbf24', opacity: 0.85,
                }} />
              </div>
              <span style={{ fontFamily: mono, color: '#fbbf24', textAlign: 'right' }}>{t.count}</span>
            </div>
          ))}
        </DenseCard>

        <DenseCard title="月专项点评进度" hint="5 个专项">
          {msr.map((s) => (
            <div key={s.name} style={{
              display: 'grid', gridTemplateColumns: '80px 1fr 60px 38px',
              alignItems: 'center', gap: 6, fontSize: 11, marginBottom: 4,
            }}>
              <span style={{ color: '#cbd5e1' }}>{s.name}</span>
              <div style={{ height: 6, background: 'rgba(96,165,250,0.1)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{
                  width: `${safePct(s.done, s.target)}%`, height: '100%',
                  background: '#60a5fa', opacity: 0.85,
                }} />
              </div>
              <span style={{ fontFamily: mono, fontSize: 10, color: blue.muted, textAlign: 'right' }}>
                {s.done}/{s.target}
              </span>
              <span style={{
                fontFamily: mono, fontSize: 10, textAlign: 'right',
                color: s.irregularRate > 0.1 ? '#fbbf24' : '#34d399',
              }}>
                {(s.irregularRate * 100).toFixed(1)}%
              </span>
            </div>
          ))}
        </DenseCard>

        <DenseCard title="月临床干预分类">
          {mib.map((it) => (
            <div key={it.category} style={{
              display: 'grid', gridTemplateColumns: '78px 1fr 56px 38px',
              alignItems: 'center', gap: 6, fontSize: 11, marginBottom: 4,
            }}>
              <span style={{ color: '#cbd5e1' }}>{it.category}</span>
              <div style={{ height: 6, background: 'rgba(96,165,250,0.1)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{
                  width: `${safePct(it.count, maxInterventionCount)}%`,
                  height: '100%', background: '#60a5fa', opacity: 0.85,
                }} />
              </div>
              <span style={{ fontFamily: mono, fontSize: 10, color: '#bfdbfe', textAlign: 'right' }}>
                {it.count}
              </span>
              <span style={{ fontFamily: mono, fontSize: 10, color: '#34d399', textAlign: 'right' }}>
                {safePct(it.accepted, it.count).toFixed(0)}%
              </span>
            </div>
          ))}
        </DenseCard>

        <DenseCard title="月抗菌药指标" hint="对标三甲均值">
          <KVList items={[
            { label: 'DDD 总值', value: `${d.antibiotics.monthDddTotal.toLocaleString()}` },
            { label: 'DDD/100 床日', value: d.antibiotics.intensity.toFixed(1), tone: d.antibiotics.intensity < 40 ? 'ok' : 'warn' },
            { label: '限制+特殊级占比', value: `${(d.antibiotics.restrictedRatio * 100).toFixed(1)}%`, tone: 'warn' },
            { label: 'WHO 警示线', value: '40', tone: 'neutral' },
            { label: '同级三甲均值', value: '42.4', tone: 'neutral' },
            { label: '院排名', value: '11 / 68', tone: 'ok' },
          ]} />
        </DenseCard>
      </div>

      {/* ═══ Section 5 · 质量与安全 3 卡 ═══ */}
      <DenseSectionTitle right={<PulseBadge label="质量监督" tone="warn" />}>
        SECTION 03 · 质量与安全
      </DenseSectionTitle>
      <div style={grid(3)}>
        <DenseCard title="近 7 天危急值响应" hint="P50 / P95 / 超时">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 6 }}>
            <div>
              <div style={{ fontSize: 10, color: blue.muted }}>P50</div>
              <div style={{ fontFamily: mono, fontSize: 18, color: '#34d399' }}>{crt.p50[crt.p50.length - 1]}m</div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: blue.muted }}>P95</div>
              <div style={{ fontFamily: mono, fontSize: 18, color: '#fbbf24' }}>{crt.p95[crt.p95.length - 1]}m</div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: blue.muted }}>超时</div>
              <div style={{ fontFamily: mono, fontSize: 18, color: '#f87171' }}>{crt.timeouts.reduce((a, b) => a + b, 0)}</div>
            </div>
          </div>
          <Sparkline values={crt.p95} height={36} color="#fbbf24" />
          <div style={{ fontSize: 10, color: blue.muted, marginTop: 4 }}>SLA: ≤30 分钟</div>
        </DenseCard>

        <DenseCard title="近 30 天严重 ADR (≥3 级)" hint={`${sat.length} 例`}>
          <DenseTable
            rowHeight={20}
            maxHeight={166}
            columns={adrCols}
            rows={sat}
          />
        </DenseCard>

        <DenseCard title="高警示药品监督">
          <DenseTable
            rowHeight={22}
            columns={[
              { key: 'drug', title: '药品', width: '1fr' },
              { key: 'uses', title: '使用', width: '50px', align: 'right' },
              { key: 'abnormal', title: '异常', width: '46px', align: 'right',
                render: (r) => (
                  <span style={{ color: r.abnormal === 0 ? '#34d399' : r.abnormal > 5 ? '#f87171' : '#fbbf24' }}>
                    {r.abnormal}
                  </span>
                ) },
              { key: 'rate', title: '%', width: '46px', align: 'right',
                render: (r) => `${safePct(r.abnormal, r.uses).toFixed(1)}%` },
            ] as DenseTableCol<typeof has[number]>[]}
            rows={has}
          />
        </DenseCard>
      </div>

      {/* ═══ Section 6 · AI 表现 3 卡 ═══ */}
      <DenseSectionTitle>SECTION 04 · AI 表现 · 本月</DenseSectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.4fr 1.2fr', gap: 8, marginBottom: 8 }}>
        <DenseCard title="各智能体表现" hint={`${ad.length} 个智能体`}>
          <DenseTable
            rowHeight={22}
            columns={agentCols}
            rows={ad}
          />
        </DenseCard>

        <DenseCard title="Prompt 灰度状态" hint="canary vs main">
          <DenseTable
            rowHeight={22}
            columns={canaryCols}
            rows={pc}
          />
        </DenseCard>

        <DenseCard title="Skill Top10" hint="错误率监控">
          <DenseTable
            rowHeight={20}
            columns={[
              { key: 'name', title: 'Skill', width: '1fr' },
              { key: 'calls', title: '调用', width: '52px', align: 'right',
                render: (r) => r.calls.toLocaleString() },
              { key: 'errorRate', title: '错误', width: '42px', align: 'right',
                render: (r) => (
                  <span style={{ color: r.errorRate > 0.01 ? '#fbbf24' : '#34d399' }}>
                    {(r.errorRate * 100).toFixed(2)}%
                  </span>
                ) },
            ] as DenseTableCol<typeof sk[number]>[]}
            rows={sk}
          />
        </DenseCard>
      </div>

      {/* ═══ Section 7 · 团队 2 卡 ═══ */}
      <DenseSectionTitle>SECTION 05 · 团队</DenseSectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr', gap: 8 }}>
        <DenseCard title="药师工作量排行 · 本月" hint={`${d.pharmacists.length} 位`}>
          {d.pharmacists.map((p) => (
            <div key={p.name} style={{
              display: 'grid', gridTemplateColumns: '54px 64px 1fr 56px 38px',
              alignItems: 'center', gap: 8, fontSize: 11, marginBottom: 3,
            }}>
              <span style={{ color: '#e2e8f0' }}>{p.name}</span>
              <span style={{ fontSize: 10, color: blue.muted }}>{p.dept}</span>
              <div style={{ height: 6, background: 'rgba(96,165,250,0.1)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{
                  width: `${(p.monthWorkload / maxPharm) * 100}%`, height: '100%',
                  background: `linear-gradient(90deg, ${blue.line}, #93c5fd)`,
                }} />
              </div>
              <span style={{ fontFamily: mono, color: blue.line, textAlign: 'right' }}>{p.monthWorkload}</span>
              <span style={{
                fontFamily: mono, color: p.acceptRate > 0.9 ? '#34d399' : '#fbbf24', textAlign: 'right',
              }}>
                {(p.acceptRate * 100).toFixed(0)}%
              </span>
            </div>
          ))}
        </DenseCard>

        <DenseCard title="在线药师" hint="今日值班">
          {op.map((p) => (
            <div key={p.name} style={{
              display: 'grid', gridTemplateColumns: '14px 54px 64px 1fr 36px 36px',
              alignItems: 'center', gap: 6, fontSize: 11, marginBottom: 4,
            }}>
              <StatusDot status={p.status === 'online' ? 'active' : p.status === 'busy' ? 'paused' : 'error'} />
              <span style={{ color: '#e2e8f0' }}>{p.name}</span>
              <span style={{ fontSize: 10, color: blue.muted }}>{p.dept}</span>
              <Sparkbar values={genSpark(p.todayDone)} height={18} color="#60a5fa" />
              <span style={{ fontFamily: mono, color: p.pending > 5 ? '#fbbf24' : '#cbd5e1', textAlign: 'right' }}>
                {p.pending}
              </span>
              <span style={{ fontFamily: mono, color: '#34d399', textAlign: 'right' }}>
                {p.todayDone}
              </span>
            </div>
          ))}
          <div style={{ fontSize: 10, color: blue.muted, marginTop: 6, paddingTop: 4, borderTop: '1px dashed rgba(96,165,250,0.12)' }}>
            列：状态 · 姓名 · 科室 · 今日趋势 · 待处理 · 今日完成
          </div>
        </DenseCard>

        <DenseCard title="周排班概览" hint="一 · 二 · 三 · 四 · 五 · 六 · 日">
          <div style={{ display: 'grid', gridTemplateColumns: '54px repeat(7, 1fr)', gap: 2 }}>
            <span />
            {['一', '二', '三', '四', '五', '六', '日'].map((d) => (
              <span key={d} style={{ textAlign: 'center', fontSize: 9, color: blue.muted }}>{d}</span>
            ))}
            {ws.map((row) => (
              <RoleRow key={row.pharmacist} name={row.pharmacist} shifts={row.shifts} />
            ))}
          </div>
        </DenseCard>
      </div>
    </CockpitFrame>
  );
}

function RoleRow({ name, shifts }: { name: string; shifts: ('早' | '中' | '晚' | '休' | '夜')[] }) {
  const colorFor = (s: string) =>
    s === '早' ? '#34d399' :
    s === '中' ? '#60a5fa' :
    s === '晚' ? '#a78bfa' :
    s === '夜' ? '#fbbf24' :
                  '#475569';
  return (
    <>
      <span style={{ fontSize: 11, color: '#e2e8f0', display: 'flex', alignItems: 'center' }}>{name}</span>
      {shifts.map((s, i) => (
        <span key={i} style={{
          background: colorFor(s) + '33', color: colorFor(s),
          textAlign: 'center', fontFamily: mono, fontSize: 10,
          padding: '4px 0', borderRadius: 3, border: `1px solid ${colorFor(s)}55`,
        }}>
          {s}
        </span>
      ))}
    </>
  );
}

function genSpark(seed: number): number[] {
  const arr: number[] = [];
  let s = seed || 1;
  for (let i = 0; i < 7; i++) {
    s = (s * 9301 + 49297) % 233280;
    arr.push(8 + Math.round((s / 233280) * 12));
  }
  return arr;
}

export default DirectorDashboard;
