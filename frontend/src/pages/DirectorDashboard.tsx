// 药剂科主任驾驶舱 · 蓝色大屏风格
// 路由：/cockpit/director · 同名导出兼容 Dashboard.tsx 的 layoutMode=dashboard 分支
import { useState } from 'react';
import { useHideChromeOnMount } from '@/stores/ui';
import { cockpitDirector } from '@/mock/cockpit';
import {
  CockpitFrame, CockpitCard, BigNumber, SmallStat,
  Sparkline, BarRow, Donut, mono, blue,
} from './cockpit/_shared';

export function DirectorDashboard() {
  useHideChromeOnMount();
  const data = cockpitDirector;
  const [range, setRange] = useState<'today' | 'month' | 'quarter'>('month');

  const w = data.workload;
  const a = data.antibiotics;
  const ag = data.agents;
  const maxPharm = Math.max(...data.pharmacists.map((p) => p.monthWorkload));

  return (
    <CockpitFrame
      hospital={data.hospital}
      viewName="药剂科主任驾驶舱"
      subtitle={`${data.department} · 截至 ${data.asOf}`}
      range={range}
      onRangeChange={setRange}
    >
      {/* Row 1 · 工作量 6 数字 */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)',
        gap: 12, marginBottom: 12,
      }}>
        <BigNumber label="今日审方"  value={w.todayReview}   subline={`本月 ${w.monthReview.toLocaleString()}`} />
        <BigNumber label="今日查房"  value={w.todayRound}    subline={`本月 ${w.monthRound}`} />
        <BigNumber label="今日会诊"  value={w.todayConsult}  subline={`本月 ${w.monthConsult}`} />
        <BigNumber label="今日教育"  value={w.todayEducation} subline={`本月 ${w.monthEducation}`} />
        <BigNumber label="临床干预"  value={data.intervention.monthCount.toLocaleString()} subline={`接受率 ${(data.intervention.acceptRate * 100).toFixed(1)}%`} accent="success" />
        <BigNumber label="节省费用"  value={`¥${(data.intervention.savedCostYuan / 10000).toFixed(1)}万`} subline={`本月估算`} accent="success" />
      </div>

      {/* Row 2 · 抗菌药 + AI 智能体 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
        <CockpitCard title="抗菌药物指标 · 本月" hint="DDDs/100 床日">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, marginBottom: 16 }}>
            <SmallStat label="月 DDD 总值" value={a.monthDddTotal.toLocaleString()} unit="DDDs" />
            <SmallStat label="使用强度"   value={a.intensity.toFixed(1)} unit="DDDs/100" />
            <SmallStat label="限制+特殊级" value={`${(a.restrictedRatio * 100).toFixed(1)}%`} tone={a.restrictedRatio > 0.3 ? 'warn' : 'ok'} />
            <SmallStat label="拦截高危用药" value={data.intervention.highRiskBlocked} unit="次" />
          </div>
          <div style={{ fontSize: 10, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
            近 7 日强度趋势
          </div>
          <Sparkline values={a.trend7d} height={56} showAxis />
        </CockpitCard>

        <CockpitCard title="AI 智能体表现 · 本月" hint="按调用量排序">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, marginBottom: 16 }}>
            <SmallStat label="本月调用量" value={ag.monthCalls.toLocaleString()} unit="次" />
            <SmallStat label="总采纳率"   value={`${(ag.overallAcceptRate * 100).toFixed(1)}%`} tone="ok" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {ag.top5.map((t) => (
              <BarRow
                key={t.name}
                label={t.name}
                value={t.calls}
                max={ag.top5[0].calls}
                rightText={`${(t.acceptRate * 100).toFixed(0)}%`}
                rightTone={t.acceptRate > 0.9 ? 'ok' : 'neutral'}
              />
            ))}
          </div>
        </CockpitCard>
      </div>

      {/* Row 3 · 药师排行 + 质量警报 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 12 }}>
        <CockpitCard title="药师工作量排行 · 本月" hint={`${data.pharmacists.length} 位药师`}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {data.pharmacists.map((p) => (
              <div key={p.name} style={{
                display: 'grid', gridTemplateColumns: '64px 48px 1fr 56px',
                alignItems: 'center', gap: 12,
              }}>
                <div style={{ fontSize: 13, color: '#e2e8f0', fontWeight: 500 }}>{p.name}</div>
                <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.06em' }}>{p.dept}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ flex: 1, height: 6, background: 'rgba(96,165,250,0.15)', borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{
                      width: `${(p.monthWorkload / maxPharm) * 100}%`, height: '100%',
                      background: `linear-gradient(90deg, ${blue.line} 0%, #93c5fd 100%)`,
                    }} />
                  </div>
                  <span style={{ fontFamily: mono, fontSize: 12, color: blue.line, minWidth: 40, textAlign: 'right' }}>
                    {p.monthWorkload}
                  </span>
                </div>
                <span style={{
                  fontFamily: mono, fontSize: 11, textAlign: 'right',
                  color: p.acceptRate > 0.9 ? '#34d399' : '#fbbf24',
                }}>
                  {(p.acceptRate * 100).toFixed(0)}%
                </span>
              </div>
            ))}
          </div>
        </CockpitCard>

        <CockpitCard title="质量警报 · 本月">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <AlertRow tone="warn"   label="不合理处方"      value={data.quality.irrationalRx}        unit="张" />
            <AlertRow tone="info"   label="ADR 上报"        value={data.quality.adrReports}          unit="例" />
            <AlertRow tone="ok"     label="危急值响应均时"   value={data.quality.criticalValueAvgMin} unit="分钟" />
            <AlertRow tone="ok"     label="干预接受率"      value={`${(data.intervention.acceptRate * 100).toFixed(1)}%`} />
            <AlertRow tone="danger" label="拦截高危"        value={data.intervention.highRiskBlocked} unit="次" />
          </div>
          <div style={{ marginTop: 18, paddingTop: 12, borderTop: '1px solid rgba(96,165,250,0.15)' }}>
            <div style={{ fontSize: 10, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
              智能体覆盖率
            </div>
            <Donut value={ag.overallAcceptRate} label="采纳" />
          </div>
        </CockpitCard>
      </div>
    </CockpitFrame>
  );
}

// 默认导出供路由 import
export default DirectorDashboard;

function AlertRow({ tone, label, value, unit }: {
  tone: 'ok' | 'warn' | 'danger' | 'info';
  label: string;
  value: number | string;
  unit?: string;
}) {
  const color =
    tone === 'ok'     ? '#34d399' :
    tone === 'warn'   ? '#fbbf24' :
    tone === 'danger' ? '#f87171' :
                        '#60a5fa';
  return (
    <div style={{
      display: 'flex', alignItems: 'baseline', justifyContent: 'space-between',
      paddingBottom: 10, borderBottom: '1px dashed rgba(96,165,250,0.12)',
    }}>
      <div>
        <div style={{ fontSize: 11, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{label}</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontFamily: mono, fontSize: 28, fontWeight: 600, color }}>{value}</span>
        {unit && <span style={{ fontSize: 11, color: '#94a3b8' }}>{unit}</span>}
      </div>
    </div>
  );
}

