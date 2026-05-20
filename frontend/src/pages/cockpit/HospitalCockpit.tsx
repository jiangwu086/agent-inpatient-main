// 院领导驾驶舱 · 医院级宏观视角
import { useState } from 'react';
import { useHideChromeOnMount } from '@/stores/ui';
import { cockpitHospital } from '@/mock/cockpit';
import {
  CockpitFrame, CockpitCard, BigNumber, SmallStat,
  Sparkline, PieChart, StatusDot, mono, blue,
} from './_shared';

export default function HospitalCockpit() {
  useHideChromeOnMount();
  const data = cockpitHospital;
  const [range, setRange] = useState<'today' | 'month' | 'quarter'>('today');

  const o = data.ops;
  const ds = data.drugSafety;
  const ai = data.aiValue;

  return (
    <CockpitFrame
      hospital={data.hospital}
      viewName="院领导驾驶舱"
      subtitle={`医院运营总览 · 截至 ${data.asOf}`}
      range={range}
      onRangeChange={setRange}
    >
      {/* Row 1 · 核心运营 6 卡 */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)',
        gap: 12, marginBottom: 12,
      }}>
        <BigNumber label="在院患者"   value={o.inHouse} />
        <BigNumber label="当日入院"   value={o.todayAdmission} accent="success" />
        <BigNumber label="当日出院"   value={o.todayDischarge} />
        <BigNumber label="床位使用率" value={`${(o.bedUseRate * 100).toFixed(1)}%`} accent={o.bedUseRate > 0.95 ? 'warn' : 'success'} />
        <BigNumber label="平均住院日" value={`${o.avgLosDays}`} subline="目标 ≤ 8.5" />
        <BigNumber label="危重患者"   value={o.criticalCount} accent="warn" />
      </div>

      {/* Row 2 · 药品安全 + AI 价值 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.2fr 1fr', gap: 12, marginBottom: 12 }}>
        <CockpitCard title="药品安全 · 今日">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
            <SmallStat label="今日危急值" value={ds.todayCriticalValue} unit="例" tone={ds.todayCriticalValue > 10 ? 'warn' : 'ok'} />
            <SmallStat label="今日 ADR"   value={ds.todayAdr}            unit="例" tone={ds.todayAdr > 3 ? 'warn' : 'ok'} />
            <SmallStat label="高警示药品" value={ds.highAlertUses}        unit="次" />
            <SmallStat label="抗菌药 DDD" value={ds.antibioticsDdd}       unit="DDDs" />
          </div>
        </CockpitCard>

        <CockpitCard title="AI 系统价值 · 本月" hint="药学干预累计">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
            <SmallStat label="节省费用" value={`¥${(ai.monthSavedYuan / 10000).toFixed(1)}万`} tone="ok" />
            <SmallStat label="节省工时" value={ai.monthSavedHours.toLocaleString()} unit="小时" tone="ok" />
            <SmallStat label="智能体调用" value={ai.monthAgentCalls.toLocaleString()} unit="次" />
            <SmallStat label="系统 SLA"  value={`${(ai.systemSla * 100).toFixed(2)}%`} tone="ok" />
          </div>
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${blue.border}` }}>
            <div style={{ fontSize: 10, color: blue.muted, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>
              7d SLA
            </div>
            <Sparkline values={data.health.sla7d.map((x) => x * 1000)} height={42} />
          </div>
        </CockpitCard>

        <CockpitCard title="合规体系">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {(['insurance', 'pricing', 'grade3', 'rxReview'] as const).map((k) => {
              const c = data.compliance[k];
              const color = c.tone === 'ok' ? '#34d399' : c.tone === 'warn' ? '#fbbf24' : '#f87171';
              return (
                <div key={k} style={{
                  background: 'rgba(15,30,58,0.6)',
                  border: `1px solid ${color}33`,
                  borderRadius: 8, padding: 12,
                }}>
                  <div style={{ fontSize: 10, color: blue.muted, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                    {c.label}
                  </div>
                  <div style={{ fontFamily: mono, fontSize: 22, fontWeight: 600, color, marginTop: 4 }}>
                    {c.value}
                  </div>
                </div>
              );
            })}
          </div>
        </CockpitCard>
      </div>

      {/* Row 3 · 科室分布 + 运行健康度 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 12 }}>
        <CockpitCard title="科室药学工作量分布" hint="6 大科室">
          <PieChart slices={data.departments.map((d) => ({ label: d.name, value: d.value }))} size={170} />
        </CockpitCard>

        <CockpitCard title="系统运行健康度" hint={`实时接入 ${data.health.ingestRatePerHour.toLocaleString()} 事件/小时`}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            {data.health.connectors.map((c) => (
              <div key={c.code} style={{
                background: 'rgba(15,30,58,0.6)',
                border: `1px solid ${blue.border}`,
                borderRadius: 8,
                padding: 12,
                display: 'flex', flexDirection: 'column', gap: 6,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 11, color: blue.title, fontWeight: 600 }}>{c.name}</span>
                  <StatusDot status={c.status} />
                </div>
                <div style={{ fontFamily: mono, fontSize: 18, color: c.status === 'error' ? '#f87171' : c.status === 'paused' ? '#94a3b8' : '#bfdbfe' }}>
                  {c.rate.toLocaleString()}
                </div>
                <div style={{ fontSize: 9, color: blue.muted, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                  事件/小时
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${blue.border}` }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: 10, color: blue.muted, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                业务系统 SLA · 近 7 日
              </span>
              <span style={{ fontFamily: mono, fontSize: 12, color: '#34d399' }}>
                {(data.health.sla7d[data.health.sla7d.length - 1] * 100).toFixed(2)}%
              </span>
            </div>
            <Sparkline values={data.health.sla7d.map((x) => x * 10000)} height={50} color="#34d399" />
          </div>
        </CockpitCard>
      </div>
    </CockpitFrame>
  );
}
