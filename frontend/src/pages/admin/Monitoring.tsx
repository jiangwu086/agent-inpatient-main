// 管理后台 / 监控 dashboard - 全屏 banner + KPI + 分组 section + inline SVG 折线图
import { useMemo, useRef, useState, useEffect } from 'react';
import { Button, Space, Select, Switch, message, Tag } from 'antd';
import {
  AreaChartOutlined, ReloadOutlined,
  DesktopOutlined, ApiOutlined, RobotOutlined, DatabaseOutlined,
  ThunderboltOutlined, LinkOutlined, AlertOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { monitoringData, connectorSyncRates } from '@/mock';
import { Surface, StatusPill } from '@/components/ui';
import { SectionNav, useSectionSpy } from '@/components/clinical/his';
import type {
  MetricSeries, MonitorAlert, ConnectorSyncRate, TimeSeriesPoint,
} from '@/types';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const fmtDateTime = (s?: string) =>
  s ? new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
const fmtTime = (s?: string) =>
  s ? new Date(s).toLocaleString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';

const sections = [
  { id: 'sec-system',     label: '系统资源' },
  { id: 'sec-app',        label: '业务后端' },
  { id: 'sec-ai',         label: 'AI Engine' },
  { id: 'sec-db',         label: 'PostgreSQL' },
  { id: 'sec-redis',      label: 'Redis' },
  { id: 'sec-connector',  label: 'Connector' },
  { id: 'sec-alerts',     label: '告警', accent: true },
];

export default function Monitoring() {
  useHideChromeOnMount();
  const [range, setRange] = useState('24h');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(new Date('2026-05-20T15:00:00+08:00'));

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => setLastRefresh(new Date()), 30000);
    return () => clearInterval(id);
  }, [autoRefresh]);

  const data = monitoringData;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeId] = useSectionSpy(scrollRef, 'sec-system', range);

  const kpi = data.kpi;
  const kpiTone = kpi.overallStatus === 'healthy' ? 'success' : kpi.overallStatus === 'warning' ? 'warning' : 'danger';
  const kpiLabel = kpi.overallStatus === 'healthy' ? '运行正常' : kpi.overallStatus === 'warning' ? '需关注' : '严重';

  return (
    <div style={{
      margin: -24, height: '100vh',
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
    }}>
      {/* ─── Banner ─── */}
      <div style={{
        flexShrink: 0, padding: '10px 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
        background: '#ffffff',
        boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <Space size={12} style={{ minWidth: 0 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8, flexShrink: 0,
            background: '#eff6ff', color: '#2563eb',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16,
          }}>
            <AreaChartOutlined />
          </div>
          <div style={{ lineHeight: 1.3, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                系统监控
              </h2>
              <StatusPill tone={kpiTone} dot>{kpiLabel}</StatusPill>
              <StatusPill tone="neutral">私有化集群</StatusPill>
              <StatusPill tone="info">{data.businessApp.instances + data.aiEngine.instances + 2} 节点</StatusPill>
            </div>
            <div style={{ display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }}>
              <span style={{ fontFamily: MONO }}>数据采集 {fmtDateTime(data.generatedAt)}</span>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span>上次刷新 <span style={{ fontFamily: MONO, color: '#3f3f46' }}>{fmtTime(lastRefresh.toISOString())}</span></span>
            </div>
          </div>
        </Space>
        <Space size={6}>
          <Select size="small" value={range} onChange={setRange} style={{ width: 110 }}
            options={[
              { value: '1h',  label: '最近 1 小时' },
              { value: '6h',  label: '最近 6 小时' },
              { value: '24h', label: '最近 24 小时' },
              { value: '7d',  label: '最近 7 天' },
            ]} />
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#52525b' }}>
            <span>自动刷新</span>
            <Switch size="small" checked={autoRefresh} onChange={setAutoRefresh} />
          </div>
          <Button size="small" icon={<ReloadOutlined />}
            onClick={() => { setLastRefresh(new Date()); message.success('已刷新'); }}>刷新</Button>
        </Space>
      </div>

      {/* KPI 4 大卡 */}
      <div style={{
        flexShrink: 0, padding: '12px 16px 0',
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12,
        background: '#f8fafc',
      }}>
        <KpiCard label="系统整体状态" value={kpiLabel} accent={kpiTone} icon={<ThunderboltOutlined />}
          sub={`${data.system.cpu.current.toFixed(0)}% CPU · ${data.system.memory.current.toFixed(0)}% MEM`} />
        <KpiCard label="活跃告警" value={`${kpi.activeAlerts}`}
          accent={kpi.activeAlerts === 0 ? 'success' : kpi.activeAlerts < 3 ? 'warning' : 'danger'}
          icon={<AlertOutlined />}
          sub={`${data.alerts.filter((a) => a.level === 'critical' && a.status === 'active').length} 严重 · ${data.alerts.filter((a) => a.status === 'acked').length} 已确认`} />
        <KpiCard label="在线用户" value={`${kpi.onlineUsers}`} accent="info"
          icon={<DesktopOutlined />} sub="授权 412 / 800" />
        <KpiCard label="Agent QPS" value={kpi.agentQps.toFixed(1)} accent="info"
          icon={<RobotOutlined />} sub={`AI Engine ${data.aiEngine.qps.current.toFixed(1)} r/s`} />
      </div>

      {/* Body: 滚动 + ToC */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', background: '#f8fafc' }}>
        <div style={{ flex: 1, minWidth: 0, position: 'relative', overflow: 'hidden' }}>
          <div ref={scrollRef} style={{
            position: 'absolute', inset: 0, overflowY: 'auto', padding: '12px 16px 60vh',
            scrollbarGutter: 'stable',
          }}>
            <SystemResSection data={data} />
            <BusinessAppSection data={data} />
            <AiEngineSection data={data} />
            <DatabaseSectionView data={data} />
            <RedisSection data={data} />
            <ConnectorSection rates={connectorSyncRates} />
            <AlertsSection alerts={data.alerts} />
          </div>
          <SectionNav sections={sections} scrollRef={scrollRef} activeId={activeId} />
        </div>
      </div>
    </div>
  );
}

// ─── KPI Card ─────────────────────────────────────────
function KpiCard({ label, value, accent, sub, icon }: {
  label: string; value: string; accent: 'success' | 'warning' | 'danger' | 'info';
  sub?: string; icon?: React.ReactNode;
}) {
  const color = ({ success: '#16a34a', warning: '#d97706', danger: '#dc2626', info: '#2563eb' } as const)[accent];
  return (
    <Surface padding={14}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
        <div style={{
          fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
          textTransform: 'uppercase', color: '#71717a',
        }}>{label}</div>
        <div style={{ color, fontSize: 14 }}>{icon}</div>
      </div>
      <div style={{
        fontFamily: MONO, fontSize: 24, fontWeight: 600, color,
        lineHeight: 1, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums',
      }}>{value}</div>
      {sub && <div style={{ marginTop: 6, fontSize: 11, color: '#71717a' }}>{sub}</div>}
    </Surface>
  );
}

// ─── Section 通用 wrapper ─────────────────────────────
function MonSection({ id, icon, title, subtitle, action, children }: {
  id: string;
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} style={{ marginBottom: 16, scrollMarginTop: 12 }}>
      <div style={{
        display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
        padding: '6px 4px 10px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 24, height: 24, borderRadius: 5, background: '#eff6ff', color: '#2563eb',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13,
          }}>{icon}</div>
          <div>
            <h3 style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.01em' }}>
              {title}
            </h3>
            {subtitle && <div style={{ fontSize: 11, color: '#71717a', marginTop: 1 }}>{subtitle}</div>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

// ─── inline SVG 折线图 ─────────────────────────────────
function LineChart({ series, threshold, unit, color, height = 80, showGrid = true }: {
  series: TimeSeriesPoint[];
  threshold?: number;
  unit?: string;
  color: string;
  height?: number;
  showGrid?: boolean;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const { path, area, points, xMax, yMax, vMin, vMax, thresholdY } = useMemo(() => {
    if (series.length === 0) {
      return { path: '', area: '', points: [] as { x: number; y: number; v: number; t: number }[],
        xMax: 100, yMax: 100, vMin: 0, vMax: 1, thresholdY: undefined as number | undefined };
    }
    const xMax = 100, yMax = 100;
    const minV = Math.min(...series.map((p) => p.v));
    const maxV = Math.max(...series.map((p) => p.v), threshold ?? 0);
    const vMax = maxV * 1.1 || 1;
    const vMin = Math.max(0, minV - (maxV - minV) * 0.1);
    const range = vMax - vMin || 1;
    const xs = series.map((_, i) => (i / (series.length - 1)) * xMax);
    const ys = series.map((p) => yMax - ((p.v - vMin) / range) * yMax);
    let path = '';
    let area = '';
    xs.forEach((x, i) => {
      const y = ys[i];
      if (i === 0) {
        path += `M ${x} ${y}`;
        area += `M ${x} ${yMax} L ${x} ${y}`;
      } else {
        path += ` L ${x} ${y}`;
        area += ` L ${x} ${y}`;
      }
    });
    area += ` L ${xs[xs.length - 1]} ${yMax} Z`;
    const pts = xs.map((x, i) => ({ x, y: ys[i], v: series[i].v, t: series[i].t }));
    const thresholdY = threshold != null && threshold >= vMin && threshold <= vMax
      ? yMax - ((threshold - vMin) / range) * yMax
      : undefined;
    return { path, area, points: pts, xMax, yMax, vMin, vMax, thresholdY };
  }, [series, threshold]);

  const gradId = useMemo(() => `grad-${Math.random().toString(36).slice(2, 8)}`, []);

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg || points.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * xMax;
    let nearest = 0;
    let dist = Infinity;
    points.forEach((p, i) => {
      const d = Math.abs(p.x - xPct);
      if (d < dist) { dist = d; nearest = i; }
    });
    setHoverIdx(nearest);
  };

  const hp = hoverIdx != null ? points[hoverIdx] : null;

  return (
    <div style={{ position: 'relative', height, width: '100%' }}>
      <svg ref={svgRef}
        viewBox={`0 0 ${xMax} ${yMax}`} preserveAspectRatio="none"
        width="100%" height="100%"
        style={{ display: 'block', overflow: 'visible', cursor: 'crosshair' }}
        onMouseMove={onMove}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {showGrid && (
          <>
            {[0.25, 0.5, 0.75].map((p) => (
              <line key={p} x1={0} x2={xMax} y1={yMax * p} y2={yMax * p}
                stroke="#e4e4e7" strokeWidth={0.4} strokeDasharray="1.5,2" />
            ))}
          </>
        )}
        {area && <path d={area} fill={`url(#${gradId})`} />}
        {path && <path d={path} fill="none" stroke={color} strokeWidth={1.2}
          vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />}
        {thresholdY != null && (
          <line x1={0} x2={xMax} y1={thresholdY} y2={thresholdY}
            stroke="#dc2626" strokeWidth={0.7} strokeDasharray="2,2" vectorEffect="non-scaling-stroke" />
        )}
        {hp && (
          <>
            <line x1={hp.x} x2={hp.x} y1={0} y2={yMax} stroke="#94a3b8" strokeWidth={0.4}
              vectorEffect="non-scaling-stroke" />
            <circle cx={hp.x} cy={hp.y} r="2" fill="#ffffff" stroke={color} strokeWidth={1.2}
              vectorEffect="non-scaling-stroke" />
          </>
        )}
      </svg>
      {hp && (
        <div style={{
          position: 'absolute',
          left: `${(hp.x / xMax) * 100}%`,
          top: 4,
          transform: 'translateX(-50%)',
          background: 'rgba(15,23,42,0.92)', color: '#ffffff',
          padding: '3px 7px', borderRadius: 4, fontSize: 10,
          fontFamily: MONO,
          pointerEvents: 'none', whiteSpace: 'nowrap',
          boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
        }}>
          {fmtTime(new Date(hp.t).toISOString())} · {hp.v.toFixed(hp.v < 10 ? 2 : 0)}{unit ?? ''}
        </div>
      )}
      {/* y 轴 max/min */}
      <div style={{
        position: 'absolute', left: 0, top: 0, fontSize: 9, color: '#a1a1aa',
        fontFamily: MONO, pointerEvents: 'none',
      }}>{vMax.toFixed(vMax < 10 ? 1 : 0)}</div>
      <div style={{
        position: 'absolute', left: 0, bottom: 0, fontSize: 9, color: '#a1a1aa',
        fontFamily: MONO, pointerEvents: 'none',
      }}>{vMin.toFixed(vMin < 10 ? 1 : 0)}</div>
    </div>
  );
}

// ─── 指标 card：当前值 + 阈值 + chart ─────────────────
function MetricCard({ label, m, color, fmt, height = 70 }: {
  label: string;
  m: MetricSeries;
  color: string;
  fmt?: (v: number) => string;
  height?: number;
}) {
  const ratio = m.threshold > 0 ? m.current / m.threshold : 0;
  const breach = ratio >= 1;
  const warn = ratio >= 0.8 && !breach;
  const valColor = breach ? '#dc2626' : warn ? '#d97706' : '#0f172a';
  return (
    <Surface padding={12}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
        <span style={{
          fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a',
        }}>{label}</span>
        <span style={{ fontSize: 10, color: '#a1a1aa', fontFamily: MONO }}>阈值 {m.threshold}{m.unit}</span>
      </div>
      <div style={{
        fontFamily: MONO, fontSize: 22, fontWeight: 600, color: valColor,
        lineHeight: 1.1, fontVariantNumeric: 'tabular-nums',
      }}>
        {fmt ? fmt(m.current) : m.current}{m.unit}
      </div>
      <div style={{ marginTop: 8 }}>
        <LineChart series={m.series} threshold={m.threshold} unit={m.unit} color={color} height={height} />
      </div>
    </Surface>
  );
}

// ─── 系统资源 ────────────────────────────────────────
function SystemResSection({ data }: { data: typeof monitoringData }) {
  const s = data.system;
  return (
    <MonSection id="sec-system" icon={<DesktopOutlined />}
      title="系统资源"
      subtitle="CPU / 内存 / 磁盘 / 网络（24h）">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        <MetricCard label="CPU"        m={s.cpu}     color="#2563eb" fmt={(v) => v.toFixed(0)} />
        <MetricCard label="内存"       m={s.memory}  color="#16a34a" fmt={(v) => v.toFixed(0)} />
        <MetricCard label="磁盘"       m={s.disk}    color="#7c3aed" fmt={(v) => v.toFixed(0)} />
        <MetricCard label="网络 入"    m={s.netIn}   color="#0891b2" fmt={(v) => v.toFixed(0)} />
        <MetricCard label="网络 出"    m={s.netOut}  color="#d97706" fmt={(v) => v.toFixed(0)} />
      </div>
    </MonSection>
  );
}

// ─── business-app ────────────────────────────────────
function BusinessAppSection({ data }: { data: typeof monitoringData }) {
  const b = data.businessApp;
  return (
    <MonSection id="sec-app" icon={<ApiOutlined />}
      title={`业务后端 · business-app × ${b.instances}`}
      subtitle="JVM / HTTP / 错误率 / 线程池">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        <MetricCard label="JVM 堆"      m={b.jvmHeapMb} color="#2563eb" fmt={(v) => `${(v / 1024).toFixed(1)} GB / `} />
        <MetricCard label="GC 频率"     m={b.gcPerMin}  color="#7c3aed" fmt={(v) => v.toFixed(1)} />
        <MetricCard label="HTTP QPS"    m={b.httpQps}   color="#16a34a" fmt={(v) => v.toFixed(0)} />
        <MetricCard label="错误率"      m={b.errorRate} color="#dc2626" fmt={(v) => v.toFixed(2)} />
        <MetricCard label="P95 延时"    m={b.p95LatencyMs} color="#d97706" fmt={(v) => v.toFixed(0)} />
      </div>
      <Surface padding={12} style={{ marginTop: 12 }}>
        <div style={{
          fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a',
          marginBottom: 8,
        }}>线程池</div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ background: '#fafaf9', color: '#71717a', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              <th style={th()}>名称</th>
              <th style={th('right')}>活动 / 最大</th>
              <th style={th('right')}>队列</th>
              <th style={th()}>使用率</th>
            </tr>
          </thead>
          <tbody>
            {b.threadPools.map((p) => {
              const usage = p.max > 0 ? p.active / p.max : 0;
              return (
                <tr key={p.name} style={{ borderBottom: '1px solid #f4f4f5' }}>
                  <td style={{ ...td(), fontFamily: MONO }}>{p.name}</td>
                  <td style={td('right', true)}>{p.active} / {p.max}</td>
                  <td style={td('right', true)}>{p.queue}</td>
                  <td style={td()}>
                    <ProgressBar pct={usage} color={usage > 0.8 ? '#dc2626' : usage > 0.6 ? '#d97706' : '#16a34a'} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Surface>
    </MonSection>
  );
}

// ─── AI Engine ────────────────────────────────────────
function AiEngineSection({ data }: { data: typeof monitoringData }) {
  const a = data.aiEngine;
  return (
    <MonSection id="sec-ai" icon={<RobotOutlined />}
      title={`AI Engine · Python × ${a.instances}`}
      subtitle="推理 QPS / 平均耗时 / 解析失败 / vLLM 队列 / Token 速率">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        <MetricCard label="调用 QPS"        m={a.qps}              color="#2563eb" fmt={(v) => v.toFixed(1)} />
        <MetricCard label="平均推理"        m={a.avgLatencyMs}     color="#7c3aed" fmt={(v) => v.toFixed(0)} />
        <MetricCard label="Pydantic 失败"   m={a.pydanticFailRate} color="#dc2626" fmt={(v) => v.toFixed(2)} />
        <MetricCard label="vLLM 队列"       m={a.vllmQueueLen}     color="#d97706" fmt={(v) => v.toFixed(1)} />
        <MetricCard label="Token 速率"      m={a.tokenRate}        color="#16a34a" fmt={(v) => v.toFixed(0)} />
      </div>
      <Surface padding={12} style={{ marginTop: 12 }}>
        <div style={{
          fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a',
          marginBottom: 8,
        }}>GPU 使用</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
          {a.gpuUsage.map((g) => {
            const memPct = g.memUsedGb / g.memTotalGb;
            const utilColor = g.utilization > 80 ? '#dc2626' : g.utilization > 60 ? '#d97706' : '#16a34a';
            return (
              <div key={g.id} style={{
                padding: 10, border: '1px solid #e4e4e7', borderRadius: 6, background: '#fafaf9',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontFamily: MONO, fontSize: 11, fontWeight: 600, color: '#0f172a' }}>{g.id}</span>
                  <span style={{ fontSize: 10, color: '#71717a' }}>{g.host}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ fontSize: 10, color: '#71717a' }}>利用率</span>
                  <span style={{ fontFamily: MONO, fontSize: 14, fontWeight: 600, color: utilColor }}>
                    {g.utilization}%
                  </span>
                </div>
                <ProgressBar pct={g.utilization / 100} color={utilColor} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4 }}>
                  <span style={{ fontSize: 10, color: '#71717a' }}>显存</span>
                  <span style={{ fontFamily: MONO, fontSize: 11, color: '#3f3f46' }}>
                    {g.memUsedGb.toFixed(1)} / {g.memTotalGb} GB
                  </span>
                </div>
                <ProgressBar pct={memPct} color={memPct > 0.85 ? '#dc2626' : '#2563eb'} />
                <div style={{ marginTop: 4, fontSize: 10, color: '#71717a', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{g.model}</span>
                  <span style={{ color: g.temp > 75 ? '#dc2626' : '#71717a' }}>{g.temp}°C</span>
                </div>
              </div>
            );
          })}
        </div>
      </Surface>
    </MonSection>
  );
}

// ─── DB ──────────────────────────────────────────────
function DatabaseSectionView({ data }: { data: typeof monitoringData }) {
  const d = data.database;
  return (
    <MonSection id="sec-db" icon={<DatabaseOutlined />}
      title="PostgreSQL"
      subtitle={`${d.host} · ${d.pgVersion}`}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr) 1.5fr', gap: 12 }}>
        <MetricCard label="连接数"        m={d.connections}  color="#2563eb" fmt={(v) => v.toFixed(0)} />
        <MetricCard label="TPS"            m={d.tps}          color="#16a34a" fmt={(v) => v.toFixed(0)} />
        <MetricCard label="pgvector QPS"  m={d.pgVectorQps}  color="#7c3aed" fmt={(v) => v.toFixed(1)} />
        <Surface padding={12}>
          <div style={{
            fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a',
            marginBottom: 8,
          }}>容量 & 缓存</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
            <div>
              <div style={{ color: '#71717a', fontSize: 10 }}>数据库</div>
              <div style={{ fontFamily: MONO, fontSize: 16, fontWeight: 600, color: '#0f172a' }}>{d.dbSizeGb} GB</div>
            </div>
            <div>
              <div style={{ color: '#71717a', fontSize: 10 }}>WAL</div>
              <div style={{ fontFamily: MONO, fontSize: 16, fontWeight: 600, color: '#0f172a' }}>{d.walSizeGb} GB</div>
            </div>
            <div style={{ gridColumn: '1 / -1', marginTop: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                <span style={{ color: '#71717a' }}>缓存命中</span>
                <span style={{ fontFamily: MONO, fontWeight: 600, color: '#16a34a' }}>{d.cacheHitRatio}%</span>
              </div>
              <ProgressBar pct={d.cacheHitRatio / 100} color="#16a34a" />
            </div>
          </div>
        </Surface>
      </div>
      <Surface padding={0} style={{ marginTop: 12 }}>
        <div style={{
          padding: '8px 12px', fontSize: 10, fontWeight: 600, letterSpacing: '0.08em',
          textTransform: 'uppercase', color: '#71717a', borderBottom: '1px solid #f4f4f5',
        }}>慢查询 Top 5</div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ background: '#fafaf9', color: '#71717a', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              <th style={th()}>SQL 摘要</th>
              <th style={th('right')}>平均耗时</th>
              <th style={th('right')}>调用次数</th>
              <th style={th('right')}>QPM</th>
            </tr>
          </thead>
          <tbody>
            {d.slowQueriesTop5.map((q, i) => (
              <tr key={i} style={{ borderBottom: '1px solid #f4f4f5' }}>
                <td style={{ ...td(), fontFamily: MONO, color: '#475569', fontSize: 11 }}>{q.query}</td>
                <td style={{ ...td('right', true), color: q.avgMs > 1000 ? '#dc2626' : q.avgMs > 500 ? '#d97706' : '#0f172a' }}>{q.avgMs} ms</td>
                <td style={td('right', true)}>{q.calls.toLocaleString('zh-CN')}</td>
                <td style={td('right', true)}>{q.callsPerMin.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Surface>
    </MonSection>
  );
}

// ─── Redis ───────────────────────────────────────────
function RedisSection({ data }: { data: typeof monitoringData }) {
  const r = data.redis;
  return (
    <MonSection id="sec-redis" icon={<ThunderboltOutlined />}
      title="Redis"
      subtitle={`${r.host} · ${r.version}`}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr) 1.5fr', gap: 12 }}>
        <MetricCard label="命中率" m={r.hitRate}    color="#16a34a" fmt={(v) => v.toFixed(1)} />
        <MetricCard label="内存"   m={r.memUsageGb} color="#2563eb" fmt={(v) => v.toFixed(2)} />
        <Surface padding={12}>
          <div style={{
            fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a',
            marginBottom: 8,
          }}>运行状态</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
            <div>
              <div style={{ color: '#71717a', fontSize: 10 }}>连接数</div>
              <div style={{ fontFamily: MONO, fontSize: 16, fontWeight: 600 }}>{r.connections}</div>
            </div>
            <div>
              <div style={{ color: '#71717a', fontSize: 10 }}>OPS</div>
              <div style={{ fontFamily: MONO, fontSize: 16, fontWeight: 600 }}>{r.opsPerSec.toLocaleString('zh-CN')}</div>
            </div>
            <div>
              <div style={{ color: '#71717a', fontSize: 10 }}>Keys 总数</div>
              <div style={{ fontFamily: MONO, fontSize: 14 }}>{r.keysTotal.toLocaleString('zh-CN')}</div>
            </div>
            <div>
              <div style={{ color: '#71717a', fontSize: 10 }}>24h 驱逐</div>
              <div style={{ fontFamily: MONO, fontSize: 14, color: r.evictedKeys24h > 100 ? '#d97706' : '#0f172a' }}>
                {r.evictedKeys24h.toLocaleString('zh-CN')}
              </div>
            </div>
          </div>
        </Surface>
      </div>
    </MonSection>
  );
}

// ─── Connector ───────────────────────────────────────
function ConnectorSection({ rates }: { rates: ConnectorSyncRate[] }) {
  return (
    <MonSection id="sec-connector" icon={<LinkOutlined />}
      title="Connector 同步速率"
      subtitle="数据接入连接器 · 近 7 天事件入库速率（每小时）">
      <Surface padding={0}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ background: '#fafaf9', color: '#71717a', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              <th style={th()}>连接器</th>
              <th style={th()}>类型</th>
              <th style={th()}>来源主机</th>
              <th style={th('right')}>当前速率</th>
              <th style={th('right')}>24h</th>
              <th style={th('right')}>延迟</th>
              <th style={{ ...th(), width: 220 }}>7d 速率</th>
              <th style={th()}>状态</th>
            </tr>
          </thead>
          <tbody>
            {rates.map((c) => (
              <tr key={c.code} style={{ borderBottom: '1px solid #f4f4f5' }}>
                <td style={td()}>
                  <div style={{ fontWeight: 500 }}>{c.name}</div>
                  <div style={{ fontFamily: MONO, fontSize: 10, color: '#94a3b8' }}>{c.code}</div>
                </td>
                <td style={td()}><Tag color="blue" style={{ margin: 0 }}>{c.sourceType}</Tag></td>
                <td style={{ ...td(), fontFamily: MONO, color: '#475569', fontSize: 11 }}>{c.host}</td>
                <td style={{ ...td('right', true), color: c.eventsPerHour === 0 ? '#a1a1aa' : '#0f172a' }}>{c.eventsPerHour}/h</td>
                <td style={td('right', true)}>{c.last24hEvents.toLocaleString('zh-CN')}</td>
                <td style={{ ...td('right', true),
                  color: c.lagSec > 600 ? '#dc2626' : c.lagSec > 60 ? '#d97706' : '#16a34a' }}>
                  {fmtLag(c.lagSec)}
                </td>
                <td style={{ ...td(), padding: '8px' }}>
                  <div style={{ height: 36, width: 200 }}>
                    <LineChart series={c.series}
                      color={c.status === 'active' ? '#16a34a' : c.status === 'paused' ? '#d97706' : '#dc2626'}
                      height={36} showGrid={false} />
                  </div>
                </td>
                <td style={td()}>
                  {c.status === 'active' && <StatusPill tone="success" dot>active</StatusPill>}
                  {c.status === 'paused' && <StatusPill tone="warning" dot>paused</StatusPill>}
                  {c.status === 'error' && <StatusPill tone="danger" dot>error</StatusPill>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Surface>
    </MonSection>
  );
}

function fmtLag(sec: number) {
  if (sec < 60) return `${sec}s`;
  if (sec < 3600) return `${Math.round(sec / 60)}m`;
  if (sec < 86400) return `${Math.round(sec / 3600)}h`;
  return `${Math.round(sec / 86400)}d`;
}

// ─── Alerts ──────────────────────────────────────────
function AlertsSection({ alerts }: { alerts: MonitorAlert[] }) {
  return (
    <MonSection id="sec-alerts" icon={<AlertOutlined />}
      title="告警"
      subtitle={`最近 ${alerts.length} 条 · ${alerts.filter((a) => a.status === 'active').length} 活跃`}
      action={
        <Space size={4}>
          <Button size="small">全部确认</Button>
          <Button size="small" type="primary">告警规则</Button>
        </Space>
      }>
      <Surface padding={0}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ background: '#fafaf9', color: '#71717a', fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              <th style={th()}>时间</th>
              <th style={th()}>级别</th>
              <th style={th()}>组件</th>
              <th style={th()}>消息</th>
              <th style={th()}>状态</th>
              <th style={th()}>处理人</th>
            </tr>
          </thead>
          <tbody>
            {alerts.map((a) => (
              <tr key={a.id} style={{ borderBottom: '1px solid #f4f4f5' }}>
                <td style={{ ...td(), fontFamily: MONO, color: '#475569', fontSize: 11, whiteSpace: 'nowrap' }}>{fmtDateTime(a.ts)}</td>
                <td style={td()}>
                  {a.level === 'critical' && <StatusPill tone="danger" dot>严重</StatusPill>}
                  {a.level === 'warning' && <StatusPill tone="warning" dot>警告</StatusPill>}
                  {a.level === 'info' && <StatusPill tone="info" dot>提示</StatusPill>}
                </td>
                <td style={td()}><Tag style={{ margin: 0 }}>{a.component}</Tag></td>
                <td style={td()}>{a.message}</td>
                <td style={td()}>
                  {a.status === 'active' && <StatusPill tone="danger">未处理</StatusPill>}
                  {a.status === 'acked' && <StatusPill tone="warning">已确认</StatusPill>}
                  {a.status === 'resolved' && <StatusPill tone="success">已解决</StatusPill>}
                </td>
                <td style={{ ...td(), color: '#71717a', fontSize: 11 }}>{a.ackedBy ?? (a.resolvedAt ? '自动解决' : '—')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Surface>
    </MonSection>
  );
}

// ─── 辅助：进度条 ──────────────────────────────────────
function ProgressBar({ pct, color }: { pct: number; color: string }) {
  const p = Math.max(0, Math.min(1, pct));
  return (
    <div style={{
      height: 4, background: '#f4f4f5', borderRadius: 2, marginTop: 4, overflow: 'hidden',
    }}>
      <div style={{
        width: `${p * 100}%`, height: '100%', background: color,
        transition: 'width 200ms', borderRadius: 2,
      }} />
    </div>
  );
}

function th(align: 'left' | 'right' = 'left'): React.CSSProperties {
  return { textAlign: align, padding: '6px 10px', fontWeight: 600, borderBottom: '1px solid #e4e4e7', whiteSpace: 'nowrap' };
}
function td(align: 'left' | 'right' = 'left', mono = false): React.CSSProperties {
  return { textAlign: align, padding: '6px 10px', color: '#0f172a', verticalAlign: 'middle',
    fontFamily: mono ? MONO : undefined };
}
