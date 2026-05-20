// 业务运营驾驶舱 · 智能体 / 系统运营
import { useState } from 'react';
import { useHideChromeOnMount } from '@/stores/ui';
import { cockpitOperations } from '@/mock/cockpit';
import {
  CockpitFrame, CockpitCard, BigNumber,
  Sparkline, PieChart, StackedLineChart, HBarChart, mono, blue,
} from './_shared';

export default function OperationsCockpit() {
  useHideChromeOnMount();
  const data = cockpitOperations;
  const [range, setRange] = useState<'today' | 'month' | 'quarter'>('month');

  const top10 = data.agentAccept.slice(0, 10);
  const bottom5 = data.agentAccept.slice(-5);
  const maxCalls = Math.max(...data.skillTop.map((s) => s.calls));

  const totalCalls30d = data.callTrend30d.series.reduce(
    (sum, s) => sum + s.values.reduce((a, b) => a + b, 0),
    0,
  );

  return (
    <CockpitFrame
      hospital={data.hospital}
      viewName="业务运营驾驶舱"
      subtitle={`AI 智能体 · 数据接入 · 模型消耗 · 截至 ${data.asOf}`}
      range={range}
      onRangeChange={setRange}
    >
      {/* Row 1 · 顶部 5 大数字 */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)',
        gap: 12, marginBottom: 12,
      }}>
        <BigNumber label="30 日总调用"   value={totalCalls30d} subline="智能体合计" />
        <BigNumber label="月输入 Token"  value={`${(data.token.monthInput / 1_000_000).toFixed(1)}M`} subline={`日均 ${(data.token.dailyAvg / 1_000_000).toFixed(2)}M`} />
        <BigNumber label="月输出 Token"  value={`${(data.token.monthOutput / 1_000_000).toFixed(1)}M`} accent="success" />
        <BigNumber label="P0 告警"       value={data.alerts.p0} accent={data.alerts.p0 > 0 ? 'danger' : 'success'} subline={`P1 ${data.alerts.p1} · P2 ${data.alerts.p2}`} />
        <BigNumber label="智能体数"      value={data.callTrend30d.series.length} subline="活跃" />
      </div>

      {/* Row 2 · 30d 趋势大图 */}
      <CockpitCard
        title="智能体调用量 · 30 天趋势"
        hint="按智能体堆叠"
        style={{ marginBottom: 12 }}
      >
        <StackedLineChart
          dates={data.callTrend30d.dates}
          series={data.callTrend30d.series.map((s) => ({ name: s.agent, values: s.values }))}
          height={240}
        />
      </CockpitCard>

      {/* Row 3 · 采纳率 + Skill Top10 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 12, marginBottom: 12 }}>
        <CockpitCard title="智能体采纳率 · 本月" hint="Top10 + Bottom5">
          <div style={{ fontSize: 10, color: blue.muted, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 6 }}>
            Top 10
          </div>
          <HBarChart items={top10.map((a) => ({
            label: a.name,
            value: a.acceptRate,
            max: 1,
            tone: a.acceptRate > 0.9 ? 'ok' : a.acceptRate > 0.8 ? 'neutral' : 'warn',
            right: `${(a.acceptRate * 100).toFixed(0)}%`,
          }))} />
          <div style={{ fontSize: 10, color: blue.muted, letterSpacing: '0.08em', textTransform: 'uppercase', margin: '14px 0 6px' }}>
            Bottom 5 · 需优化
          </div>
          <HBarChart items={bottom5.map((a) => ({
            label: a.name,
            value: a.acceptRate,
            max: 1,
            tone: 'danger',
            right: `${(a.acceptRate * 100).toFixed(0)}%`,
          }))} />
        </CockpitCard>

        <CockpitCard title="Skill 调用 Top 10 · 本月" hint="错误率监控">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {data.skillTop.map((s) => (
              <div key={s.name} style={{
                display: 'grid', gridTemplateColumns: '1.4fr 1fr 60px 56px',
                alignItems: 'center', gap: 8, fontSize: 11,
              }}>
                <span style={{
                  fontFamily: mono, color: '#cbd5e1',
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                }}>
                  {s.name}
                </span>
                <div style={{ height: 6, background: 'rgba(96,165,250,0.12)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{
                    width: `${(s.calls / maxCalls) * 100}%`, height: '100%',
                    background: `linear-gradient(90deg, ${blue.line} 0%, #93c5fd 100%)`,
                  }} />
                </div>
                <span style={{ fontFamily: mono, color: blue.line, textAlign: 'right' }}>
                  {s.calls.toLocaleString()}
                </span>
                <span style={{
                  fontFamily: mono, textAlign: 'right',
                  color: s.errorRate > 0.01 ? '#fbbf24' : '#34d399',
                }}>
                  {(s.errorRate * 100).toFixed(2)}%
                </span>
              </div>
            ))}
          </div>
        </CockpitCard>
      </div>

      {/* Row 4 · Token 趋势 + 模型分布 + Connector sparklines */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.4fr', gap: 12 }}>
        <CockpitCard title="Token 消耗 · 7 日趋势" hint="百万 Token / 日">
          <div style={{ display: 'flex', gap: 18, marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 10, color: blue.muted, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                月输入
              </div>
              <div style={{ fontFamily: mono, fontSize: 22, color: '#bfdbfe', fontWeight: 600 }}>
                {(data.token.monthInput / 1_000_000).toFixed(1)}M
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: blue.muted, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                月输出
              </div>
              <div style={{ fontFamily: mono, fontSize: 22, color: '#34d399', fontWeight: 600 }}>
                {(data.token.monthOutput / 1_000_000).toFixed(1)}M
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: blue.muted, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                日均
              </div>
              <div style={{ fontFamily: mono, fontSize: 22, color: '#93c5fd', fontWeight: 600 }}>
                {(data.token.dailyAvg / 1_000_000).toFixed(2)}M
              </div>
            </div>
          </div>
          <Sparkline values={data.token.trend7d.map((v) => v / 1_000_000)} height={100} showAxis />
        </CockpitCard>

        <CockpitCard title="LLM 模型分布 · 本月" hint="按调用量">
          <PieChart slices={data.modelDist.map((m) => ({ label: m.model, value: m.calls }))} size={150} />
        </CockpitCard>

        <CockpitCard title="数据接入 · 6 个 Connector" hint="近 7 日速率">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {data.connectors.map((c) => {
              const isDown = c.ratePerHour === 0;
              return (
                <div key={c.code} style={{
                  background: 'rgba(15,30,58,0.6)',
                  border: `1px solid ${isDown ? '#f8717155' : blue.border}`,
                  borderRadius: 8, padding: 10,
                }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 11, color: blue.title, fontWeight: 600 }}>{c.name}</span>
                    <span style={{ fontFamily: mono, fontSize: 12, color: isDown ? '#f87171' : '#bfdbfe' }}>
                      {c.ratePerHour.toLocaleString()}/h
                    </span>
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <Sparkline values={c.series} height={32} color={isDown ? '#f87171' : blue.line} />
                  </div>
                </div>
              );
            })}
          </div>
        </CockpitCard>
      </div>
    </CockpitFrame>
  );
}
