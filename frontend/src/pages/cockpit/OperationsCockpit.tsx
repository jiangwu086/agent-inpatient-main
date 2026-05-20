// 业务运营驾驶舱 · 智能体 / 系统运营 · 高信息密度版
import { useState } from 'react';
import { useHideChromeOnMount } from '@/stores/ui';
import { cockpitOperations } from '@/mock/cockpit';
import { useApiQuery } from '@/hooks/useApi';
import { cockpitApi, COCKPIT_STALE_MS } from '@/api/cockpit';
import {
  CockpitFrame, DenseCard, BigNumberDense, DenseTable, KVList,
  Sparkline, Sparkbar, StackedLineChart, PulseBadge, DeltaBadge,
  ProgressDot, UpdateStamp, DenseSectionTitle, CockpitKeyframes,
  mono, blue,
} from './_shared';
import type { DenseTableCol } from './_shared';

const grid = (cols: number): React.CSSProperties => ({
  display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 8, marginBottom: 8,
});

export default function OperationsCockpit() {
  useHideChromeOnMount();
  const { data: envelope } = useApiQuery(
    ['cockpit', 'operations'],
    () => cockpitApi.operations(),
    { staleTime: COCKPIT_STALE_MS, gcTime: COCKPIT_STALE_MS },
  );
  const d = envelope?.data ?? cockpitOperations;
  const asOf = envelope?.asOf ?? d.asOf;
  const [range, setRange] = useState<'today' | 'month' | 'quarter'>('month');

  const aa = d.allAgents!;
  const ca = d.canaryAgents!;
  const an = d.anomalyAgents!;
  const na = d.newAgents!;
  const sk = d.skillTop20!;
  const sa = d.skillAnomalies!;
  const rag = d.rag!;
  const t30 = d.token30d!;
  const gpu = d.gpu!;
  const mc = d.modelCost!;
  const cs = d.connectorStats!;
  const dm = d.dictMatch!;
  const al = d.alertList!;
  const sla = d.sla30d!;
  const et = d.exportTop!;
  const ua = d.userActivity!;

  const totalCalls30d = d.callTrend30d.series.reduce(
    (sum, s) => sum + s.values.reduce((a, b) => a + b, 0), 0,
  );

  // 智能体表格列：name 限宽，spark 列吃掉剩余空间（趋势条变宽更易读）
  const agentCols: DenseTableCol<typeof aa[number]>[] = [
    { key: 'status', title: '', width: '14px', render: (r) =>
      <ProgressDot tone={r.status === 'danger' ? 'danger' : r.status === 'warn' ? 'warn' : r.status === 'pilot' ? 'warn' : 'ok'} pulse={r.status === 'danger'} /> },
    { key: 'name', title: '智能体', width: 'minmax(140px, 220px)' },
    { key: 'type', title: '类型', width: '64px',
      render: (r) => <span style={{ color: blue.muted, fontSize: 10 }}>{r.type}</span> },
    { key: 'calls7d', title: '7d 调用', width: '72px', align: 'right',
      render: (r) => Math.round(r.calls7d).toLocaleString() },
    { key: 'spark', title: '趋势', width: 'minmax(120px, 1fr)',
      render: (r) => <Sparkbar values={r.spark} height={14} color={r.status === 'danger' ? '#f87171' : r.status === 'warn' ? '#fbbf24' : '#60a5fa'} /> },
    { key: 'acceptRate', title: '采纳', width: '54px', align: 'right',
      render: (r) => <span style={{ color: r.acceptRate > 0.9 ? '#34d399' : r.acceptRate > 0.7 ? '#fbbf24' : '#f87171' }}>
        {(r.acceptRate * 100).toFixed(0)}%
      </span> },
    { key: 'errorRate', title: '错误', width: '54px', align: 'right',
      render: (r) => <span style={{ color: r.errorRate > 0.05 ? '#f87171' : r.errorRate > 0.01 ? '#fbbf24' : '#34d399' }}>
        {(r.errorRate * 100).toFixed(1)}%
      </span> },
    { key: 'p95Ms', title: 'P95', width: '64px', align: 'right',
      render: (r) => <span style={{ color: r.p95Ms > 3000 ? '#fbbf24' : '#cbd5e1' }}>{r.p95Ms}ms</span> },
  ];

  return (
    <CockpitFrame
      hospital={d.hospital}
      viewName="业务运营驾驶舱"
      subtitle={`AI 智能体 · Skill · Token · 接入 · 告警 · 截至 ${asOf}`}
      range={range}
      onRangeChange={setRange}
    >
      <CockpitKeyframes />

      {/* ═══ Section 1 · 头部 6 大数字 ═══ */}
      <DenseSectionTitle right={<PulseBadge label="运营监控" tone={d.alerts.p0 > 0 ? 'danger' : 'ok'} />}>
        SECTION 01 · 总览
      </DenseSectionTitle>
      <div style={grid(6)}>
        <BigNumberDense label="30 日总调用" value={totalCalls30d.toLocaleString()}
          delta={10.1} subtitle={`日均 ${Math.round(totalCalls30d / 30).toLocaleString()}`}
          spark={d.callTrend30d.series[0].values.slice(-14)} />
        <BigNumberDense label="活跃智能体"
          value={aa.length}
          subtitle={`异常 ${an.length} · 试点 ${na.length}`}
          tone={an.filter((x) => x.errorRate > 0.05).length > 0 ? 'warn' : 'ok'} />
        <BigNumberDense label="月输入 Token"
          value={`${(d.token.monthInput / 1_000_000).toFixed(1)}M`}
          delta={8.4}
          spark={t30.input.slice(-7).map((v) => v / 1_000_000)} />
        <BigNumberDense label="月输出 Token"
          value={`${(d.token.monthOutput / 1_000_000).toFixed(1)}M`}
          tone="info" delta={6.2}
          spark={t30.output.slice(-7).map((v) => v / 1_000_000)} />
        <BigNumberDense label="月成本"
          value={`¥${mc.monthCostWan}万`}
          subtitle={`自建省 ${mc.selfHostedSaveWan}万`}
          tone="ok" delta={-4.2} />
        <BigNumberDense label="未处置告警"
          value={d.alerts.p0 + d.alerts.p1}
          tone={d.alerts.p0 > 0 ? 'danger' : 'warn'}
          subtitle={`P0 ${d.alerts.p0} · P1 ${d.alerts.p1} · P2 ${d.alerts.p2}`} />
      </div>

      {/* ═══ Section 2 · 智能体详情大表 ═══ */}
      <DenseSectionTitle>SECTION 02 · 智能体维度</DenseSectionTitle>
      <DenseCard title="全部智能体清单 · 7d 表现" hint={`${aa.length} 个智能体`}
        action={<UpdateStamp time={d.asOf} />} style={{ marginBottom: 8 }}>
        <DenseTable
          rowHeight={22}
          maxHeight={none(false)}
          columns={agentCols}
          rows={aa}
        />
      </DenseCard>

      {/* ═══ Section 3 · 灰度 + 异常 + 新上线 ═══ */}
      <div style={grid(3)}>
        <DenseCard title="Prompt 灰度状态" hint={`${ca.length} 个灰度版本 · M=主线采纳率 / C=灰度采纳率`}>
          <DenseTable
            rowHeight={22}
            columns={[
              { key: 'agent', title: '智能体', width: 'minmax(120px, 1fr)' },
              { key: 'version', title: '版本', width: '92px',
                render: (r) => <span style={{ fontSize: 10, color: '#a5b4fc' }}>{r.version}</span> },
              { key: 'canaryPct', title: '灰度比例', width: '64px', align: 'right',
                render: (r) => `${r.canaryPct}%` },
              { key: 'mainAccept', title: '主线采纳', width: '64px', align: 'right',
                render: (r) => `${(r.mainAccept * 100).toFixed(0)}%` },
              { key: 'canaryAccept', title: '灰度采纳', width: '64px', align: 'right',
                render: (r) => <span style={{ color: r.canaryAccept >= r.mainAccept ? '#34d399' : '#f87171' }}>
                  {(r.canaryAccept * 100).toFixed(0)}%
                </span> },
              { key: 'delta', title: '差值', width: '56px', align: 'right',
                render: (r) => <DeltaBadge delta={r.delta} /> },
            ] as DenseTableCol<typeof ca[number]>[]}
            rows={ca}
          />
        </DenseCard>

        <DenseCard title="异常智能体 Top" hint="错误率 > 1%">
          {an.map((a) => (
            <div key={a.name} style={{
              display: 'grid', gridTemplateColumns: '14px 1fr 60px',
              alignItems: 'center', gap: 6, fontSize: 11, marginBottom: 5,
              paddingBottom: 5, borderBottom: '1px dashed rgba(96,165,250,0.08)',
            }}>
              <ProgressDot
                tone={a.errorRate > 0.05 ? 'danger' : a.errorRate > 0.02 ? 'warn' : 'warn'}
                pulse={a.errorRate > 0.05}
              />
              <div>
                <div style={{ color: '#e2e8f0' }}>{a.name}</div>
                <div style={{ fontSize: 9, color: blue.muted }}>{a.msg}</div>
              </div>
              <span style={{
                fontFamily: mono, textAlign: 'right',
                color: a.errorRate > 0.05 ? '#f87171' : '#fbbf24',
              }}>
                {(a.errorRate * 100).toFixed(1)}%
              </span>
            </div>
          ))}
        </DenseCard>

        <DenseCard title="新上线智能体" hint="试点中">
          <DenseTable
            rowHeight={24}
            columns={[
              { key: 'name', title: '智能体', width: '1fr' },
              { key: 'pilotDept', title: '科室', width: '54px',
                render: (r) => <span style={{ fontSize: 10, color: blue.muted }}>{r.pilotDept}</span> },
              { key: 'daysLive', title: 'D', width: '34px', align: 'right',
                render: (r) => `${r.daysLive}d` },
              { key: 'acceptRate', title: '采纳', width: '46px', align: 'right',
                render: (r) => <span style={{ color: r.acceptRate > 0.8 ? '#34d399' : r.acceptRate > 0.5 ? '#fbbf24' : '#f87171' }}>
                  {(r.acceptRate * 100).toFixed(0)}%
                </span> },
            ] as DenseTableCol<typeof na[number]>[]}
            rows={na}
          />
        </DenseCard>
      </div>

      {/* ═══ Section 4 · Skill / RAG ═══ */}
      <DenseSectionTitle>SECTION 03 · Skill + RAG</DenseSectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
        <DenseCard title="Skill Top20 · 本月" hint="按调用量 · 关注错误率">
          <DenseTable
            rowHeight={22}
            columns={[
              { key: 'name', title: 'Skill', width: '1.4fr',
                render: (r) => <span style={{ fontFamily: mono, color: '#cbd5e1' }}>{r.name}</span> },
              { key: 'type', title: '类型', width: '40px',
                render: (r) => <span style={{ fontSize: 9, color: blue.muted }}>{r.type}</span> },
              { key: 'calls', title: '调用', width: '60px', align: 'right',
                render: (r) => r.calls.toLocaleString() },
              { key: 'errorRate', title: '错误', width: '50px', align: 'right',
                render: (r) => <span style={{ color: r.errorRate > 0.02 ? '#f87171' : r.errorRate > 0.005 ? '#fbbf24' : '#34d399' }}>
                  {(r.errorRate * 100).toFixed(2)}%
                </span> },
              { key: 'avgMs', title: '均时', width: '54px', align: 'right',
                render: (r) => `${r.avgMs}ms` },
              { key: 'avgToken', title: 'Token', width: '50px', align: 'right',
                render: (r) => r.avgToken.toLocaleString() },
            ] as DenseTableCol<typeof sk[number]>[]}
            rows={sk}
          />
        </DenseCard>

        <DenseCard title="Skill 异常警示" hint="按级别">
          {sa.map((s, i) => {
            const tone = s.level === 'P0' ? 'danger' : s.level === 'P1' ? 'warn' : 'warn';
            const color = tone === 'danger' ? '#f87171' : '#fbbf24';
            return (
              <div key={i} style={{
                display: 'grid', gridTemplateColumns: '36px 1fr',
                gap: 6, fontSize: 11, marginBottom: 6,
                paddingBottom: 6, borderBottom: '1px dashed rgba(96,165,250,0.08)',
              }}>
                <span style={{
                  fontFamily: mono, fontSize: 10, color, fontWeight: 600,
                  padding: '2px 4px', borderRadius: 3,
                  background: `${color}1c`, border: `1px solid ${color}55`,
                  textAlign: 'center', height: 18, lineHeight: '14px',
                }}>
                  {s.level}
                </span>
                <div>
                  <div style={{ color: '#e2e8f0', fontFamily: mono }}>{s.name}</div>
                  <div style={{ fontSize: 10, color: blue.muted, marginTop: 2 }}>{s.msg}</div>
                </div>
              </div>
            );
          })}
        </DenseCard>

        <DenseCard title="RAG 检索" hint={`${rag.qps} QPS`}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
            <div>
              <div style={{ fontSize: 10, color: blue.muted }}>QPS</div>
              <div style={{ fontFamily: mono, fontSize: 18, color: '#bfdbfe' }}>{rag.qps}</div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: blue.muted }}>均得分</div>
              <div style={{ fontFamily: mono, fontSize: 18, color: '#34d399' }}>{rag.avgScore.toFixed(2)}</div>
            </div>
          </div>
          <div style={{ fontSize: 10, color: blue.muted, marginBottom: 4 }}>Top KB</div>
          {rag.topKbs.slice(0, 5).map((k) => (
            <div key={k.name} style={{
              display: 'flex', justifyContent: 'space-between', fontSize: 10, marginBottom: 3,
            }}>
              <span style={{ color: '#cbd5e1' }}>{k.name}</span>
              <span style={{ fontFamily: mono, color: blue.line }}>{k.refs.toLocaleString()}</span>
            </div>
          ))}
        </DenseCard>
      </div>

      {/* ═══ Section 5 · 热门 RAG 查询 ═══ */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 8, marginBottom: 8 }}>
        <DenseCard title="Top RAG 查询 · 本月" hint="医学问题热度">
          <DenseTable
            rowHeight={20}
            columns={[
              { key: 'query', title: '查询', width: '1fr' },
              { key: 'count', title: '次数', width: '60px', align: 'right',
                render: (r) => <span style={{ color: blue.line }}>{r.count.toLocaleString()}</span> },
            ] as DenseTableCol<typeof rag.topQueries[number]>[]}
            rows={rag.topQueries}
          />
        </DenseCard>

        <DenseCard title="知识库引用 Top10" hint="月度引用">
          <DenseTable
            rowHeight={20}
            columns={[
              { key: 'name', title: '知识库', width: '1fr' },
              { key: 'refs', title: '引用', width: '60px', align: 'right',
                render: (r) => <span style={{ color: blue.line }}>{r.refs.toLocaleString()}</span> },
            ] as DenseTableCol<typeof rag.topKbs[number]>[]}
            rows={rag.topKbs}
          />
        </DenseCard>
      </div>

      {/* ═══ Section 6 · LLM 资源 ═══ */}
      <DenseSectionTitle right={<PulseBadge label="GPU 监控" tone="warn" />}>
        SECTION 04 · LLM 资源
      </DenseSectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
        <DenseCard title="30d Token 消耗" hint={`月预算 ${t30.monthBudgetWan} 万元`}>
          <div style={{ display: 'flex', gap: 14, marginBottom: 6 }}>
            <div>
              <div style={{ fontSize: 10, color: blue.muted }}>月预算消耗</div>
              <div style={{ fontFamily: mono, fontSize: 22, color: t30.monthUsedPct > 0.9 ? '#f87171' : '#fbbf24', fontWeight: 600 }}>
                {(t30.monthUsedPct * 100).toFixed(0)}%
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: blue.muted }}>月输入</div>
              <div style={{ fontFamily: mono, fontSize: 20, color: '#bfdbfe' }}>
                {(d.token.monthInput / 1_000_000).toFixed(1)}M
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: blue.muted }}>月输出</div>
              <div style={{ fontFamily: mono, fontSize: 20, color: '#34d399' }}>
                {(d.token.monthOutput / 1_000_000).toFixed(1)}M
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: blue.muted }}>单调用</div>
              <div style={{ fontFamily: mono, fontSize: 20, color: '#93c5fd' }}>
                ¥{mc.perCallYuan.toFixed(4)}
              </div>
            </div>
          </div>
          <StackedLineChart
            dates={t30.dates}
            series={[
              { name: '输入', values: t30.input.map((v) => Math.round(v / 1e6)),  color: '#60a5fa' },
              { name: '输出', values: t30.output.map((v) => Math.round(v / 1e6)), color: '#34d399' },
            ]}
            height={110}
          />
        </DenseCard>

        <DenseCard title="LLM 模型分布" hint="按调用量">
          {d.modelDist.map((m) => {
            const max = Math.max(...d.modelDist.map((x) => x.pct));
            return (
              <div key={m.model} style={{
                display: 'grid', gridTemplateColumns: '1fr 50px 44px',
                alignItems: 'center', gap: 6, fontSize: 11, marginBottom: 4,
              }}>
                <span style={{ color: '#cbd5e1', fontSize: 11 }}>{m.model}</span>
                <div style={{ height: 6, background: 'rgba(96,165,250,0.1)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{
                    width: `${(m.pct / max) * 100}%`, height: '100%',
                    background: blue.line, opacity: 0.85,
                  }} />
                </div>
                <span style={{ fontFamily: mono, color: blue.line, textAlign: 'right' }}>
                  {(m.pct * 100).toFixed(0)}%
                </span>
              </div>
            );
          })}
          <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed rgba(96,165,250,0.12)', fontSize: 10, color: blue.muted }}>
            合计 {d.modelDist.reduce((s, x) => s + x.calls, 0).toLocaleString()} 次调用
          </div>
        </DenseCard>

        <DenseCard title="vLLM GPU 集群" hint="4 × A100">
          {gpu.map((g) => (
            <div key={g.name} style={{
              display: 'grid', gridTemplateColumns: '78px 1fr 36px 36px',
              alignItems: 'center', gap: 6, fontSize: 11, marginBottom: 5,
            }}>
              <span style={{ color: '#cbd5e1', fontSize: 10 }}>{g.name}</span>
              <div style={{ height: 8, background: 'rgba(96,165,250,0.1)', borderRadius: 4, overflow: 'hidden' }}>
                <div style={{
                  width: `${g.util * 100}%`, height: '100%',
                  background: g.util > 0.9 ? '#f87171' : g.util > 0.7 ? '#fbbf24' : '#34d399',
                  boxShadow: '0 0 6px rgba(96,165,250,0.4)',
                }} />
              </div>
              <span style={{ fontFamily: mono, color: g.queue > 10 ? '#fbbf24' : '#cbd5e1', textAlign: 'right' }}>
                Q{g.queue}
              </span>
              <span style={{ fontFamily: mono, color: blue.line, textAlign: 'right' }}>
                {g.latencyMs}
              </span>
            </div>
          ))}
          <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed rgba(96,165,250,0.12)', fontSize: 10, color: blue.muted }}>
            列：GPU · 利用率 · 队列 · 推理 ms
          </div>
        </DenseCard>
      </div>

      {/* ═══ Section 7 · 数据接入 ═══ */}
      <DenseSectionTitle>SECTION 05 · 数据接入</DenseSectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1.4fr 1fr', gap: 8, marginBottom: 8 }}>
        <DenseCard title="Connector 实时入库速率" hint="近 7 日">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {d.connectors.map((c) => {
              const isDown = c.ratePerHour === 0;
              return (
                <div key={c.code} style={{
                  background: 'rgba(15,30,58,0.6)',
                  border: `1px solid ${isDown ? '#f8717155' : blue.border}`,
                  borderRadius: 6, padding: '6px 8px',
                }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 11, color: blue.title, fontWeight: 600 }}>{c.name}</span>
                    <span style={{ fontFamily: mono, fontSize: 11, color: isDown ? '#f87171' : '#bfdbfe' }}>
                      {c.ratePerHour.toLocaleString()}/h
                    </span>
                  </div>
                  <div style={{ marginTop: 3 }}>
                    <Sparkline values={c.series} height={22} color={isDown ? '#f87171' : blue.line} />
                  </div>
                </div>
              );
            })}
          </div>
        </DenseCard>

        <DenseCard title="Connector 累计统计" hint="月度">
          <DenseTable
            rowHeight={22}
            columns={[
              { key: 'code', title: 'Code', width: '74px',
                render: (r) => <span style={{ fontSize: 10, color: blue.muted }}>{r.code}</span> },
              { key: 'totalIngested', title: '累计', width: '78px', align: 'right',
                render: (r) => r.totalIngested.toLocaleString() },
              { key: 'errors', title: '错误', width: '50px', align: 'right',
                render: (r) => <span style={{ color: r.errors > 100 ? '#f87171' : r.errors > 50 ? '#fbbf24' : '#34d399' }}>{r.errors}</span> },
              { key: 'completeness', title: '完整度', width: '60px', align: 'right',
                render: (r) => <span style={{ color: r.completeness > 0.99 ? '#34d399' : r.completeness > 0.95 ? '#fbbf24' : '#f87171' }}>
                  {(r.completeness * 100).toFixed(1)}%
                </span> },
            ] as DenseTableCol<typeof cs[number]>[]}
            rows={cs}
          />
        </DenseCard>

        <DenseCard title="字典匹配" hint="数据治理">
          <KVList items={[
            { label: '总匹配率', value: `${(dm.matchRate * 100).toFixed(1)}%`, tone: dm.matchRate > 0.95 ? 'ok' : 'warn' },
            { label: '待人工字典', value: dm.pendingManual, tone: 'warn' },
          ]} />
          <div style={{ fontSize: 10, color: blue.muted, margin: '8px 0 4px' }}>异常字段 Top</div>
          {dm.topAbnormalFields.map((f) => (
            <div key={f.field} style={{
              display: 'flex', justifyContent: 'space-between',
              fontSize: 10, fontFamily: mono, marginBottom: 3,
            }}>
              <span style={{ color: '#cbd5e1' }}>{f.field}</span>
              <span style={{ color: '#fbbf24' }}>{f.count}</span>
            </div>
          ))}
        </DenseCard>
      </div>

      {/* ═══ Section 8 · 告警 + SLA ═══ */}
      <DenseSectionTitle right={<PulseBadge label={`未处置 ${d.alerts.p0 + d.alerts.p1}`} tone={d.alerts.p0 > 0 ? 'danger' : 'warn'} />}>
        SECTION 06 · 告警 + 运维
      </DenseSectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
        <DenseCard title="最近 20 条告警" hint={`P0:${d.alerts.p0} P1:${d.alerts.p1} P2:${d.alerts.p2}`}>
          <DenseTable
            rowHeight={22}
            maxHeight={460}
            columns={[
              { key: 'time', title: '时间', width: '54px',
                render: (r) => <span style={{ fontSize: 10, color: blue.muted }}>{r.time}</span> },
              { key: 'level', title: '级别', width: '36px',
                render: (r) => {
                  const c = r.level === 'P0' ? '#f87171' : r.level === 'P1' ? '#fbbf24' : r.level === 'P2' ? '#60a5fa' : '#94a3b8';
                  return <span style={{ color: c, fontWeight: 600, fontSize: 10 }}>{r.level}</span>;
                } },
              { key: 'component', title: '组件', width: '84px',
                render: (r) => <span style={{ fontFamily: mono, fontSize: 10, color: '#a5b4fc' }}>{r.component}</span> },
              { key: 'msg', title: '消息', width: '1fr' },
              { key: 'handler', title: '处置', width: '60px',
                render: (r) => <span style={{ color: r.handler === '-' ? '#f87171' : '#34d399' }}>{r.handler}</span> },
            ] as DenseTableCol<typeof al[number]>[]}
            rows={al}
          />
        </DenseCard>

        <DenseCard title="系统 SLA · 30 日" hint="按组件">
          {sla.map((s) => {
            const color = s.sla > 0.999 ? '#34d399' : s.sla > 0.99 ? '#fbbf24' : '#f87171';
            return (
              <div key={s.component} style={{
                display: 'grid', gridTemplateColumns: '14px 1fr 70px',
                alignItems: 'center', gap: 6, fontSize: 11, marginBottom: 6,
              }}>
                <ProgressDot tone={s.sla > 0.999 ? 'ok' : s.sla > 0.99 ? 'warn' : 'danger'} />
                <span style={{ color: '#cbd5e1' }}>{s.component}</span>
                <span style={{ fontFamily: mono, color, textAlign: 'right' }}>
                  {(s.sla * 100).toFixed(2)}%
                </span>
              </div>
            );
          })}
        </DenseCard>

        <DenseCard title="数据导出 Top" hint="本月">
          <DenseTable
            rowHeight={22}
            columns={[
              { key: 'user', title: '用户', width: '64px' },
              { key: 'role', title: '角色', width: '1fr',
                render: (r) => <span style={{ fontSize: 10, color: blue.muted }}>{r.role}</span> },
              { key: 'exports', title: '导出', width: '40px', align: 'right' },
              { key: 'apiCalls', title: 'API', width: '60px', align: 'right',
                render: (r) => r.apiCalls.toLocaleString() },
            ] as DenseTableCol<typeof et[number]>[]}
            rows={et}
          />
        </DenseCard>
      </div>

      {/* ═══ Section 9 · 用户活跃 ═══ */}
      <DenseSectionTitle>SECTION 07 · 用户活跃</DenseSectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
        <BigNumberDense label="在线用户" value={ua.online} tone="ok" subtitle="实时" />
        <BigNumberDense label="DAU · 7d" value={ua.dau7d[ua.dau7d.length - 1]}
          spark={ua.dau7d} delta={1.4} />
        <BigNumberDense label="WAU" value={ua.wau} delta={4.2} subtitle="本周活跃" />
        <BigNumberDense label="MAU" value={ua.mau} delta={6.8} subtitle="本月活跃" />
      </div>

      <DenseCard title="今日活跃用户 Top10" hint="按工作量">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
          {ua.topActive.map((u) => {
            const max = Math.max(...ua.topActive.map((x) => x.workload));
            return (
              <div key={u.user} style={{
                background: 'rgba(15,30,58,0.6)',
                border: `1px solid ${blue.border}`,
                borderRadius: 6, padding: '6px 8px',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                  <span style={{ color: '#e2e8f0' }}>{u.user}</span>
                  <span style={{ fontSize: 10, color: blue.muted }}>{u.dept}</span>
                </div>
                <div style={{ height: 5, background: 'rgba(96,165,250,0.1)', borderRadius: 3, overflow: 'hidden', marginTop: 4 }}>
                  <div style={{
                    width: `${(u.workload / max) * 100}%`, height: '100%',
                    background: `linear-gradient(90deg, ${blue.line}, #93c5fd)`,
                  }} />
                </div>
                <div style={{ marginTop: 3, fontFamily: mono, fontSize: 11, color: blue.line }}>
                  {u.workload}
                </div>
              </div>
            );
          })}
        </div>
      </DenseCard>
    </CockpitFrame>
  );
}

// 防止某些 prop 为 undefined 时 TS 不开心：占位辅助
function none<T>(_: T): undefined { return undefined; }
