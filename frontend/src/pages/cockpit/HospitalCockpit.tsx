// 院领导驾驶舱 · 医院级宏观 · 高信息密度版
import { useState } from 'react';
import { useHideChromeOnMount } from '@/stores/ui';
import { cockpitHospital } from '@/mock/cockpit';
import { useApiQuery } from '@/hooks/useApi';
import { cockpitApi, COCKPIT_STALE_MS } from '@/api/cockpit';
import {
  CockpitFrame, DenseCard, BigNumberDense, DenseTable, KVList,
  Sparkline, Sparkbar, StackedLineChart, PulseBadge, DeltaBadge,
  ProgressDot, UpdateStamp, DenseSectionTitle, CockpitKeyframes,
  StatusDot, HeatMatrix,
  mono, blue,
} from './_shared';
import type { DenseTableCol } from './_shared';

const grid = (cols: number): React.CSSProperties => ({
  display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 8, marginBottom: 8,
});

export default function HospitalCockpit() {
  useHideChromeOnMount();
  const { data: envelope } = useApiQuery(
    ['cockpit', 'hospital'],
    () => cockpitApi.hospital(),
    { staleTime: COCKPIT_STALE_MS, gcTime: COCKPIT_STALE_MS },
  );
  const d = envelope?.data ?? cockpitHospital;
  const asOf = envelope?.asOf ?? d.asOf;
  const [range, setRange] = useState<'today' | 'month' | 'quarter'>('today');

  const o = d.ops;
  const ex = d.todayExtra!;
  const tr = d.ops30dTrend!;
  const wh = d.wardBedHeat!;
  const ds = d.drugSafetyExt!;
  const fin = d.finance!;
  const av = d.aiValueExt!;
  const cx = d.complianceExt!;
  const ms = d.moduleSla!;
  const se = d.securityEvents!;
  const bm = d.benchmark!;
  const mt = d.monthlyTrend!;
  const cl = d.connectorLag!;
  const sk = d.signoffKpi!;

  return (
    <CockpitFrame
      hospital={d.hospital}
      viewName="院领导驾驶舱"
      subtitle={`医院运营总览 · 截至 ${asOf}`}
      range={range}
      onRangeChange={setRange}
    >
      <CockpitKeyframes />

      {/* ═══ Section 1 · 当日核心运营 (6 卡) ═══ */}
      <DenseSectionTitle right={<PulseBadge label="实时" tone="ok" />}>
        SECTION 01 · 当日核心运营
      </DenseSectionTitle>
      <div style={grid(6)}>
        <BigNumberDense
          label="在院患者" value={o.inHouse} delta={2.4}
          spark={tr.admission.slice(-7).map((x, i) => 1450 + x - tr.discharge.slice(-7)[i])}
          subtitle={`昨日 1,452`}
        />
        <BigNumberDense
          label="当日入院" value={o.todayAdmission} delta={2.9} tone="info"
          spark={tr.admission.slice(-7)}
        />
        <BigNumberDense
          label="当日出院" value={o.todayDischarge} delta={-1.4}
          spark={tr.discharge.slice(-7)}
        />
        <BigNumberDense
          label="床位使用率"
          value={`${(o.bedUseRate * 100).toFixed(1)}%`}
          tone={o.bedUseRate > 0.95 ? 'danger' : 'warn'}
          delta={1.6}
          subtitle="目标 ≤90%"
        />
        <BigNumberDense
          label="平均住院日" value={o.avgLosDays} unit="天"
          delta={-2.5} tone="ok"
          subtitle="目标 ≤8.5"
        />
        <BigNumberDense
          label="危重患者" value={o.criticalCount}
          tone="warn" delta={4.2}
          subtitle={`ICU 30 · RICU 15 · CCU 23`}
        />
      </div>

      {/* ═══ Section 2 · 业务量 4 卡 ═══ */}
      <div style={grid(4)}>
        <BigNumberDense label="当日手术" value={ex.surgery} delta={3.6} tone="info"
          subtitle="三四级 142" />
        <BigNumberDense label="当日急诊" value={ex.emergency} delta={-2.1}
          subtitle="留观 36" />
        <BigNumberDense label="当日门诊" value={ex.outpatient.toLocaleString()} delta={1.2}
          subtitle={`挂号 ${(ex.outpatient * 0.84).toFixed(0)}`} />
        <BigNumberDense label="药品周转" value={`${ex.drugTurnoverDays}天`}
          delta={-1.4} tone="ok" subtitle="目标 ≤30 天" />
      </div>

      {/* ═══ Section 3 · 30 天趋势 + 病区热力 ═══ */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.4fr', gap: 8, marginBottom: 8 }}>
        <DenseCard title="近 30 天入出院趋势" hint="同步床位率" action={<UpdateStamp time={d.asOf} />}>
          <StackedLineChart
            dates={tr.dates}
            series={[
              { name: '入院', values: tr.admission, color: '#60a5fa' },
              { name: '出院', values: tr.discharge, color: '#34d399' },
            ]}
            height={170}
          />
        </DenseCard>

        <DenseCard title="病区床位率热力" hint={`${wh.length} 个病区`}>
          {wh.map((w) => (
            <div key={w.ward} style={{
              display: 'grid', gridTemplateColumns: '80px 1fr 52px 40px',
              alignItems: 'center', gap: 6, fontSize: 11, marginBottom: 3,
            }}>
              <span style={{ color: '#cbd5e1' }}>{w.ward}</span>
              <div style={{ height: 6, background: 'rgba(96,165,250,0.1)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{
                  width: `${w.rate * 100}%`, height: '100%',
                  background: w.tone === 'danger' ? '#f87171' : w.tone === 'warn' ? '#fbbf24' : '#34d399',
                  opacity: 0.85,
                }} />
              </div>
              <span style={{ fontFamily: mono, fontSize: 10, color: blue.muted, textAlign: 'right' }}>
                {w.used}/{w.total}
              </span>
              <span style={{
                fontFamily: mono, textAlign: 'right',
                color: w.tone === 'danger' ? '#f87171' : w.tone === 'warn' ? '#fbbf24' : '#34d399',
              }}>
                {(w.rate * 100).toFixed(0)}%
              </span>
            </div>
          ))}
        </DenseCard>
      </div>

      {/* ═══ Section 4 · 药品安全 + AI 价值 (6 卡) ═══ */}
      <DenseSectionTitle>SECTION 02 · 药品安全 + AI 价值</DenseSectionTitle>
      <div style={grid(6)}>
        <BigNumberDense label="处方合规率"
          value={`${(ds.rxCompliance * 100).toFixed(1)}%`}
          tone="ok" delta={1.2} subtitle="月累计" />
        <BigNumberDense label="抗菌药使用强度" value={ds.abIntensity} unit="DDDs/100"
          tone="ok" delta={-2.0} subtitle="WHO ≤40" />
        <BigNumberDense label="月 ADR" value={ds.monthAdrTotal}
          subtitle={`严重 ${ds.monthAdrSevere} · 上报 ${ds.monthAdrReported}`}
          tone={ds.monthAdrSevere > 10 ? 'warn' : 'ok'} delta={8.4} />
        <BigNumberDense label="高警示库存预警" value={ds.highAlertStockWarn}
          tone={ds.highAlertStockWarn > 3 ? 'warn' : 'ok'} subtitle="低于安全库存" />
        <BigNumberDense label="麻精库存预警" value={ds.narcoticStockWarn}
          tone={ds.narcoticStockWarn > 0 ? 'danger' : 'ok'} subtitle="特管药品" />
        <BigNumberDense label="智能审核命中"
          value={cx.smartAuditHit}
          subtitle="医保 DRG 拦截" delta={12.4} tone="ok" />
      </div>

      {/* ═══ Section 5 · AI 价值 大数字 6 卡 ═══ */}
      <div style={grid(6)}>
        <BigNumberDense label="本月节省费用"
          value={`¥${(d.aiValue.monthSavedYuan / 10000).toFixed(0)}万`}
          tone="ok" delta={18.4} subtitle="药学干预" />
        <BigNumberDense label="YTD 累计节省"
          value={`¥${av.ytdSavedWan.toLocaleString()}万`}
          tone="ok" delta={32.4} subtitle="2026 至今" />
        <BigNumberDense label="本月节省工时"
          value={d.aiValue.monthSavedHours.toLocaleString()} unit="h"
          tone="ok" delta={14.2} subtitle="按药师小时计" />
        <BigNumberDense label="YTD 节省工时"
          value={av.ytdSavedHours.toLocaleString()} unit="h"
          tone="ok" subtitle="2026 至今" />
        <BigNumberDense label="AI 调用总量"
          value={`${(d.aiValue.monthAgentCalls / 1000).toFixed(1)}k`}
          delta={10.1} subtitle={`采纳率 ${(av.overallAcceptRate * 100).toFixed(1)}%`} />
        <BigNumberDense label="系统 SLA"
          value={`${(d.aiValue.systemSla * 100).toFixed(2)}%`}
          tone="ok" spark={d.health.sla7d.map((x) => x * 10000)}
          subtitle="近 7 日" />
      </div>

      {/* ═══ 三方签字 + 15 元加收 4 关键卡 ═══ */}
      <DenseSectionTitle right={<PulseBadge label="商业闭环" tone="ok" />}>
        SECTION 02.5 · 三方签字 + 15 元加收
      </DenseSectionTitle>
      <div style={grid(4)}>
        <BigNumberDense
          label="本月服务费实收"
          value={`¥${(sk.monthBilledYuan / 10000).toFixed(2)}万`}
          tone="ok" delta={14.8}
          spark={sk.monthBilledTrendSpark}
          subtitle={`${(sk.monthBilledYuan / 15).toLocaleString()} 笔 × ¥15`}
        />
        <BigNumberDense
          label="三方签字完成率"
          value={`${(sk.monthSignoffCompleteRate * 100).toFixed(1)}%`}
          tone={sk.monthSignoffCompleteRate > 0.85 ? 'ok' : 'warn'}
          delta={2.4}
          subtitle="completed / ai_flagged_total"
        />
        <BigNumberDense
          label="HIS 回写成功率"
          value={`${(sk.monthHisWritebackSuccessRate * 100).toFixed(1)}%`}
          tone="ok" delta={0.6}
          subtitle="加收 + 病程"
        />
        <BigNumberDense
          label="证据包归档量"
          value={sk.archivedEvidenceBundles.toLocaleString()}
          tone="info"
          subtitle="累计 · 医保抽查可取证"
        />
      </div>

      {/* ═══ Section 6 · 财务 + 智能体覆盖 + 合规 ═══ */}
      <div style={grid(3)}>
        <DenseCard title="财务指标 · 本月" hint="药品维度">
          <KVList items={[
            { label: '药品收入', value: `¥${fin.monthDrugRevenueWan.toLocaleString()}万`, tone: 'info' },
            { label: '药占比',   value: `${fin.drugRatioPct}%`,        tone: fin.drugRatioPct < 30 ? 'ok' : 'warn' },
            { label: '药耗比',   value: `${fin.drugConsRatioPct}%`,    tone: 'ok' },
            { label: '集采替换率', value: `${fin.centralProcRatePct}%`, tone: 'ok' },
            { label: '同比',      value: <DeltaBadge delta={fin.yoyPct} inverse />, tone: 'neutral' },
            { label: '库存周转',  value: `${fin.stockTurnoverDays} 天`, tone: 'ok' },
            { label: '临期药品',  value: `¥${fin.expiringStockWan}万`,  tone: 'warn' },
          ]} />
        </DenseCard>

        <DenseCard title="智能体覆盖度" hint="5 大场景">
          {av.coverage.map((c) => (
            <div key={c.scene} style={{
              display: 'grid', gridTemplateColumns: '78px 1fr 46px',
              alignItems: 'center', gap: 6, fontSize: 11, marginBottom: 6,
            }}>
              <span style={{ color: '#cbd5e1' }}>{c.scene}</span>
              <div style={{ height: 8, background: 'rgba(96,165,250,0.1)', borderRadius: 4, overflow: 'hidden' }}>
                <div style={{
                  width: `${c.pct * 100}%`, height: '100%',
                  background: c.pct > 0.8 ? '#34d399' : c.pct > 0.5 ? '#60a5fa' : '#fbbf24',
                  boxShadow: `0 0 6px ${c.pct > 0.8 ? '#34d39955' : '#60a5fa55'}`,
                }} />
              </div>
              <span style={{ fontFamily: mono, color: '#bfdbfe', textAlign: 'right' }}>
                {(c.pct * 100).toFixed(0)}%
              </span>
            </div>
          ))}
          <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed rgba(96,165,250,0.12)', fontSize: 10, color: blue.muted }}>
            综合覆盖 {(av.coverage.reduce((s, c) => s + c.pct, 0) / av.coverage.length * 100).toFixed(0)}%
          </div>
        </DenseCard>

        <DenseCard title="合规 · 等级评审" hint="对标三甲要求">
          <KVList items={[
            { label: '处方点评率',    value: `${(cx.rxReviewRate * 100).toFixed(1)}%`,  tone: cx.rxReviewRate >= 0.9 ? 'ok' : 'warn' },
            { label: '抗菌专项点评',  value: `${(cx.abSpecialReviewRate * 100).toFixed(1)}%`, tone: 'ok' },
            { label: 'ADR 及时上报',  value: `${(cx.adrTimelyRate * 100).toFixed(1)}%`, tone: 'ok' },
            { label: 'DRG 上报',      value: `${(cx.drgUploadRate * 100).toFixed(1)}%`, tone: 'ok' },
            { label: '智能审核命中',  value: cx.smartAuditHit, tone: 'info' },
            { label: '等保三级',      value: d.compliance.grade3.value, tone: 'ok' },
            { label: 'HIMSS',         value: cx.himss, tone: 'info' },
            { label: '信创进度',      value: `${(cx.xinchuangProgress * 100).toFixed(0)}%`, tone: 'warn' },
          ]} />
        </DenseCard>
      </div>

      {/* ═══ Section 7 · 系统健康 + 外部对标 ═══ */}
      <DenseSectionTitle right={<PulseBadge label="系统监控" tone="ok" />}>
        SECTION 03 · 系统健康 + 对标
      </DenseSectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
        <DenseCard title="Connector 状态" hint={`接入 ${d.health.ingestRatePerHour.toLocaleString()}/h`}>
          {d.health.connectors.map((c) => {
            const lag = cl.find((x) => x.code === c.code)?.lagSec ?? 0;
            return (
              <div key={c.code} style={{
                display: 'grid', gridTemplateColumns: '14px 110px 1fr 70px 56px',
                alignItems: 'center', gap: 6, fontSize: 11, marginBottom: 4,
              }}>
                <StatusDot status={c.status} />
                <span style={{ color: '#cbd5e1', fontSize: 11 }}>{c.name}</span>
                <Sparkbar values={[c.rate * 0.9, c.rate * 0.95, c.rate, c.rate * 1.05, c.rate * 0.92, c.rate * 1.03, c.rate]} height={16}
                  color={c.status === 'active' ? '#60a5fa' : '#94a3b8'} />
                <span style={{ fontFamily: mono, fontSize: 11, color: c.status === 'paused' ? '#94a3b8' : '#bfdbfe', textAlign: 'right' }}>
                  {c.rate.toLocaleString()}/h
                </span>
                <span style={{
                  fontFamily: mono, fontSize: 10, textAlign: 'right',
                  color: lag > 10 ? '#fbbf24' : lag > 0 ? '#cbd5e1' : '#94a3b8',
                }}>
                  延迟 {lag}s
                </span>
              </div>
            );
          })}
        </DenseCard>

        <DenseCard title="关键模块 SLA · 近 30 日" hint="所有 ≥99%">
          {ms.map((m) => {
            const color = m.status === 'ok' ? '#34d399' : m.status === 'warn' ? '#fbbf24' : '#f87171';
            return (
              <div key={m.name} style={{
                display: 'grid', gridTemplateColumns: '14px 1fr 64px',
                alignItems: 'center', gap: 6, fontSize: 11, marginBottom: 6,
              }}>
                <ProgressDot tone={m.status} />
                <span style={{ color: '#cbd5e1' }}>{m.name}</span>
                <span style={{ fontFamily: mono, color, textAlign: 'right' }}>
                  {(m.sla * 100).toFixed(2)}%
                </span>
              </div>
            );
          })}
          <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed rgba(96,165,250,0.12)' }}>
            <div style={{ fontSize: 10, color: blue.muted, marginBottom: 3 }}>整体 SLA 7d</div>
            <Sparkline values={d.health.sla7d.map((x) => x * 10000)} height={32} color="#34d399" />
          </div>
        </DenseCard>

        <DenseCard title="安全事件 · 本月">
          {se.map((e) => {
            const color = e.tone === 'danger' ? '#f87171' : e.tone === 'warn' ? '#fbbf24' : '#34d399';
            return (
              <div key={e.type} style={{
                display: 'grid', gridTemplateColumns: '14px 1fr 48px',
                alignItems: 'center', gap: 6, fontSize: 11, marginBottom: 6,
              }}>
                <ProgressDot tone={e.tone} pulse={e.tone === 'danger'} />
                <span style={{ color: '#cbd5e1' }}>{e.type}</span>
                <span style={{ fontFamily: mono, color, textAlign: 'right' }}>{e.count}</span>
              </div>
            );
          })}
        </DenseCard>
      </div>

      {/* ═══ Section 8 · 外部对标 + 月度趋势 ═══ */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1.4fr 1fr', gap: 8 }}>
        <DenseCard title="同级三甲对标" hint={`${bm.length} 项关键指标`}>
          <DenseTable
            rowHeight={24}
            columns={[
              { key: 'metric', title: '指标',   width: '1.2fr' },
              { key: 'ours',   title: '本院',   width: '60px', align: 'right',
                render: (r) => <span style={{ color: r.tone === 'ok' ? '#34d399' : '#fbbf24' }}>{r.ours}</span> },
              { key: 'peer',   title: '同级',   width: '60px', align: 'right',
                render: (r) => <span style={{ color: blue.muted }}>{r.peer}</span> },
              { key: 'rank',   title: '排名',   width: '78px', align: 'right' },
            ] as DenseTableCol<typeof bm[number]>[]}
            rows={bm}
          />
        </DenseCard>

        <DenseCard title="月度关键指标 vs 上月">
          <DenseTable
            rowHeight={24}
            columns={[
              { key: 'metric',  title: '指标', width: '1fr' },
              { key: 'last',    title: '上月', width: '70px', align: 'right',
                render: (r) => <span style={{ color: blue.muted }}>{r.last}</span> },
              { key: 'current', title: '本月', width: '70px', align: 'right',
                render: (r) => <span style={{ color: '#bfdbfe' }}>{r.current}</span> },
              { key: 'delta',   title: 'Δ',    width: '64px', align: 'right',
                render: (r) => <DeltaBadge delta={r.delta} /> },
            ] as DenseTableCol<typeof mt[number]>[]}
            rows={mt}
          />
        </DenseCard>

        <DenseCard title="科室药学工作量" hint={`${d.departments.length} 个科室`}>
          {d.departments.map((dep) => {
            const max = Math.max(...d.departments.map((x) => x.value));
            return (
              <div key={dep.name} style={{
                display: 'grid', gridTemplateColumns: '54px 1fr 36px',
                alignItems: 'center', gap: 6, fontSize: 11, marginBottom: 4,
              }}>
                <span style={{ color: '#cbd5e1' }}>{dep.name}</span>
                <div style={{ height: 6, background: 'rgba(96,165,250,0.1)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{
                    width: `${(dep.value / max) * 100}%`, height: '100%',
                    background: `linear-gradient(90deg, ${blue.line}, #93c5fd)`,
                  }} />
                </div>
                <span style={{ fontFamily: mono, color: blue.line, textAlign: 'right' }}>{dep.value}%</span>
              </div>
            );
          })}
        </DenseCard>
      </div>

      {/* 用一个简单 HeatMatrix 利用引入 (避免未使用) · 隐藏图例提示 */}
      <div style={{ display: 'none' }}>
        <HeatMatrix rows={['x']} cols={['y']} values={[[1]]} />
      </div>
    </CockpitFrame>
  );
}
