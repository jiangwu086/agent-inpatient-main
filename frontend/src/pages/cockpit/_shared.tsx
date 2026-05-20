// 蓝色驾驶舱 · 共享原子组件 + 视觉常量
// 不引入新 npm 包，所有图表用 inline SVG
import { useEffect, useState, type ReactNode, type CSSProperties } from 'react';

export const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace';

export const blue = {
  bg0: '#0a1429',
  bg1: '#0f1e3a',
  card: 'rgba(30, 58, 138, 0.4)',
  border: 'rgba(96, 165, 250, 0.2)',
  borderStrong: 'rgba(96, 165, 250, 0.35)',
  line: '#60a5fa',
  glow: 'rgba(96, 165, 250, 0.15)',
  title: '#bfdbfe',
  muted: '#94a3b8',
};

const STATE_COLORS = {
  ok:     '#34d399',
  warn:   '#fbbf24',
  danger: '#f87171',
  info:   '#60a5fa',
};

export function CockpitFrame({
  hospital, viewName, subtitle, range, onRangeChange, children,
}: {
  hospital: string;
  viewName: string;
  subtitle?: string;
  range: 'today' | 'month' | 'quarter';
  onRangeChange: (v: 'today' | 'month' | 'quarter') => void;
  children: ReactNode;
}) {
  // 实时时钟（秒级）
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const pad = (n: number) => String(n).padStart(2, '0');
  const ts =
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
    `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

  return (
    <div style={{
      margin: -24, minHeight: '100vh',
      background: `radial-gradient(ellipse at top, ${blue.bg1} 0%, ${blue.bg0} 70%)`,
      backgroundColor: blue.bg0,
      color: '#e2e8f0',
      fontFeatureSettings: '"tnum" 1, "lnum" 1',
    }}>
      {/* 顶部 banner */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '16px 28px',
        borderBottom: `1px solid ${blue.border}`,
        background: 'linear-gradient(180deg, rgba(15,30,58,0.95) 0%, rgba(15,30,58,0.7) 100%)',
        backdropFilter: 'blur(8px)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {/* 简易 logo */}
          <div style={{
            width: 36, height: 36, borderRadius: 8,
            background: 'linear-gradient(135deg, #1e40af 0%, #2563eb 60%, #60a5fa 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 700, fontSize: 13, letterSpacing: '0.04em',
            boxShadow: '0 4px 16px rgba(37,99,235,0.45)',
          }}>
            CW
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: blue.title, letterSpacing: '0.04em' }}>
              {hospital}
            </div>
            <div style={{ fontSize: 11, color: blue.muted, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              CHOCWELL · Inpatient AI Cockpit
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 18, fontWeight: 600, color: '#fff', letterSpacing: '0.06em' }}>
            {viewName}
          </div>
          {subtitle && (
            <div style={{ fontSize: 11, color: blue.muted, marginTop: 2, letterSpacing: '0.04em' }}>
              {subtitle}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: mono, fontSize: 18, color: blue.title, letterSpacing: '0.04em' }}>
              {ts}
            </div>
            <div style={{ fontSize: 10, color: blue.muted, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
              Real-Time · UTC+8
            </div>
          </div>
          <RangeSelect value={range} onChange={onRangeChange} />
        </div>
      </div>

      {/* 内容区 */}
      <div style={{ padding: 24 }}>
        {children}
      </div>
    </div>
  );
}

function RangeSelect({ value, onChange }: {
  value: 'today' | 'month' | 'quarter';
  onChange: (v: 'today' | 'month' | 'quarter') => void;
}) {
  const opts: { v: 'today' | 'month' | 'quarter'; label: string }[] = [
    { v: 'today',   label: '今日' },
    { v: 'month',   label: '本月' },
    { v: 'quarter', label: '本季' },
  ];
  return (
    <div style={{
      display: 'flex', background: 'rgba(15,30,58,0.7)',
      border: `1px solid ${blue.border}`, borderRadius: 8, padding: 2,
    }}>
      {opts.map((o) => (
        <button
          key={o.v}
          onClick={() => onChange(o.v)}
          style={{
            padding: '6px 12px', fontSize: 12, cursor: 'pointer',
            background: value === o.v ? 'rgba(96,165,250,0.18)' : 'transparent',
            color: value === o.v ? '#fff' : blue.muted,
            border: 'none',
            borderRadius: 6,
            transition: 'all 120ms',
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function CockpitCard({
  title, hint, action, children, style,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div style={{
      background: blue.card,
      border: `1px solid ${blue.border}`,
      borderRadius: 10,
      padding: 18,
      position: 'relative',
      ...style,
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <div style={{
            width: 3, height: 14, background: blue.line, borderRadius: 1.5,
            alignSelf: 'center',
          }} />
          <div style={{ fontSize: 13, fontWeight: 600, color: blue.title, letterSpacing: '0.04em' }}>
            {title}
          </div>
          {hint && (
            <div style={{ fontSize: 10, color: blue.muted, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              · {hint}
            </div>
          )}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

export function BigNumber({ label, value, subline, accent }: {
  label: string;
  value: number | string;
  subline?: string;
  accent?: 'success' | 'warn' | 'danger';
}) {
  const color =
    accent === 'success' ? '#bfdbfe' :
    accent === 'warn'    ? '#fbbf24' :
    accent === 'danger'  ? '#f87171' :
                           '#60a5fa';
  const display = typeof value === 'number' ? value.toLocaleString() : value;
  return (
    <div style={{
      background: blue.card,
      border: `1px solid ${blue.border}`,
      borderRadius: 10,
      padding: '18px 18px 16px',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* 装饰角线 */}
      <span style={{
        position: 'absolute', top: 0, left: 0, width: 18, height: 1,
        background: blue.line,
      }} />
      <span style={{
        position: 'absolute', top: 0, left: 0, width: 1, height: 18,
        background: blue.line,
      }} />
      <div style={{
        fontSize: 11, color: blue.muted, letterSpacing: '0.08em',
        textTransform: 'uppercase', marginBottom: 6,
      }}>
        {label}
      </div>
      <div style={{
        fontFamily: mono, fontSize: 44, fontWeight: 600,
        letterSpacing: '-0.02em',
        color,
        textShadow: `0 0 24px ${blue.glow}`,
        lineHeight: 1.05,
      }}>
        {display}
      </div>
      {subline && (
        <div style={{ fontSize: 11, color: blue.muted, marginTop: 6, letterSpacing: '0.04em' }}>
          {subline}
        </div>
      )}
    </div>
  );
}

export function SmallStat({ label, value, unit, tone }: {
  label: string;
  value: number | string;
  unit?: string;
  tone?: 'ok' | 'warn' | 'danger';
}) {
  const color = tone ? STATE_COLORS[tone === 'ok' ? 'ok' : tone === 'warn' ? 'warn' : 'danger'] : '#bfdbfe';
  return (
    <div>
      <div style={{
        fontSize: 10, color: blue.muted, letterSpacing: '0.08em',
        textTransform: 'uppercase', marginBottom: 4,
      }}>
        {label}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
        <span style={{ fontFamily: mono, fontSize: 24, fontWeight: 600, color, letterSpacing: '-0.01em' }}>
          {typeof value === 'number' ? value.toLocaleString() : value}
        </span>
        {unit && <span style={{ fontSize: 10, color: blue.muted }}>{unit}</span>}
      </div>
    </div>
  );
}

/** mini sparkline / line area · 全 inline SVG */
export function Sparkline({
  values, height = 40, width, showAxis, color,
}: {
  values: number[];
  height?: number;
  width?: number;
  showAxis?: boolean;
  color?: string;
}) {
  const w = width ?? 200;
  const h = height;
  const padY = 6;
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = values.length > 1 ? w / (values.length - 1) : 0;
  const points = values.map((v, i) => {
    const x = i * stepX;
    const y = padY + (1 - (v - min) / span) * (h - padY * 2);
    return [x, y] as const;
  });
  const lineColor = color ?? blue.line;
  const path = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const areaPath = `${path} L ${points[points.length - 1][0].toFixed(1)} ${h} L 0 ${h} Z`;
  const gradId = `sg-${Math.round((min + max) * 1000)}-${values.length}`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" width="100%" height={h} style={{ display: 'block' }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={lineColor} stopOpacity="0.45" />
          <stop offset="100%" stopColor={lineColor} stopOpacity="0" />
        </linearGradient>
      </defs>
      {showAxis && (
        <line x1="0" y1={h - 0.5} x2={w} y2={h - 0.5} stroke="rgba(96,165,250,0.15)" strokeWidth="1" />
      )}
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path d={path} fill="none" stroke={lineColor} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      {points.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2" fill={lineColor} opacity={i === points.length - 1 ? 1 : 0.5} />
      ))}
    </svg>
  );
}

export function BarRow({ label, value, max, rightText, rightTone }: {
  label: string;
  value: number;
  max: number;
  rightText?: string;
  rightTone?: 'ok' | 'warn' | 'danger' | 'neutral';
}) {
  const rightColor =
    rightTone === 'ok'     ? '#34d399' :
    rightTone === 'warn'   ? '#fbbf24' :
    rightTone === 'danger' ? '#f87171' :
                              blue.line;
  return (
    <div style={{
      display: 'grid', gridTemplateColumns: '1fr 80px 40px',
      alignItems: 'center', gap: 10, fontSize: 12,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <span style={{
          color: '#cbd5e1', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>
          {label}
        </span>
      </div>
      <div style={{ height: 6, background: 'rgba(96,165,250,0.15)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{
          width: `${(value / max) * 100}%`, height: '100%',
          background: `linear-gradient(90deg, ${blue.line} 0%, #93c5fd 100%)`,
        }} />
      </div>
      <span style={{ fontFamily: mono, fontSize: 11, color: rightColor, textAlign: 'right' }}>
        {rightText ?? value}
      </span>
    </div>
  );
}

export function Donut({ value, label, size = 100 }: {
  value: number; // 0~1
  label?: string;
  size?: number;
}) {
  const r = size / 2 - 8;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.max(0, Math.min(1, value)));
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke="rgba(96,165,250,0.15)" strokeWidth="6" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={blue.line} strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle"
          fontFamily={mono} fontSize="18" fill="#bfdbfe" fontWeight="600">
          {(value * 100).toFixed(0)}%
        </text>
      </svg>
      {label && (
        <div style={{ fontSize: 11, color: blue.muted, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          {label}
        </div>
      )}
    </div>
  );
}

/** 饼图 · 多分段 · inline SVG */
export function PieChart({ slices, size = 160 }: {
  slices: { label: string; value: number; color?: string }[];
  size?: number;
}) {
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  const palette = ['#60a5fa', '#93c5fd', '#3b82f6', '#1d4ed8', '#bfdbfe', '#1e40af'];
  const r = size / 2 - 4;
  const cx = size / 2;
  const cy = size / 2;
  let acc = 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {slices.map((s, i) => {
          const start = acc;
          const sweep = (s.value / total) * Math.PI * 2;
          acc += sweep;
          const end = acc;
          const x1 = cx + r * Math.cos(start - Math.PI / 2);
          const y1 = cy + r * Math.sin(start - Math.PI / 2);
          const x2 = cx + r * Math.cos(end - Math.PI / 2);
          const y2 = cy + r * Math.sin(end - Math.PI / 2);
          const large = sweep > Math.PI ? 1 : 0;
          const d = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
          return <path key={i} d={d} fill={s.color ?? palette[i % palette.length]} opacity={0.85} stroke={blue.bg0} strokeWidth="1.5" />;
        })}
        <circle cx={cx} cy={cy} r={r * 0.55} fill={blue.bg0} />
        <text x={cx} y={cy - 4} textAnchor="middle" fontSize="10" fill={blue.muted} letterSpacing="0.08em">
          TOTAL
        </text>
        <text x={cx} y={cy + 12} textAnchor="middle" fontFamily={mono} fontSize="14" fill="#bfdbfe" fontWeight="600">
          {total.toLocaleString()}
        </text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {slices.map((s, i) => (
          <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11 }}>
            <span style={{
              width: 10, height: 10, borderRadius: 2,
              background: s.color ?? palette[i % palette.length],
            }} />
            <span style={{ color: '#cbd5e1', flex: 1 }}>{s.label}</span>
            <span style={{ fontFamily: mono, color: blue.muted }}>
              {((s.value / total) * 100).toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 多 series 堆叠折线 · inline SVG */
export function StackedLineChart({
  dates, series, height = 240,
}: {
  dates: string[];
  series: { name: string; values: number[]; color?: string }[];
  height?: number;
}) {
  const w = 800;
  const padL = 40;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const palette = ['#60a5fa', '#93c5fd', '#3b82f6', '#a5b4fc', '#34d399', '#fbbf24'];

  const n = dates.length;
  const stacked: number[][] = [];
  for (let i = 0; i < n; i++) {
    let cum = 0;
    const col: number[] = [];
    for (const s of series) { cum += s.values[i] ?? 0; col.push(cum); }
    stacked.push(col);
  }
  const max = Math.max(...stacked.map((c) => c[c.length - 1] || 0)) || 1;
  const stepX = n > 1 ? (w - padL - padR) / (n - 1) : 0;
  const innerH = height - padT - padB;

  const toY = (v: number) => padT + (1 - v / max) * innerH;

  // 生成每条 series 上下边界路径
  const layers = series.map((s, idx) => {
    const upper: [number, number][] = [];
    const lower: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const x = padL + i * stepX;
      const top = stacked[i][idx];
      const bot = idx === 0 ? 0 : stacked[i][idx - 1];
      upper.push([x, toY(top)]);
      lower.push([x, toY(bot)]);
    }
    const path =
      upper.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ') +
      ' ' +
      lower.reverse().map(([x, y]) => `L ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ') + ' Z';
    return { path, color: s.color ?? palette[idx % palette.length], name: s.name };
  });

  // y 轴 4 刻度
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(max * t));

  return (
    <div>
      <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" width="100%" height={height} style={{ display: 'block' }}>
        {/* grid */}
        {ticks.map((tv) => {
          const y = toY(tv);
          return (
            <g key={tv}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="rgba(96,165,250,0.08)" />
              <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#64748b" fontFamily={mono}>
                {tv}
              </text>
            </g>
          );
        })}
        {/* layers */}
        {layers.map((l, i) => (
          <path key={i} d={l.path} fill={l.color} opacity={0.65} stroke={l.color} strokeWidth="0.8" />
        ))}
        {/* x labels - sparse */}
        {dates.map((d, i) => {
          if (i % 5 !== 0 && i !== n - 1) return null;
          const x = padL + i * stepX;
          return (
            <text key={i} x={x} y={height - 8} textAnchor="middle" fontSize="9" fill="#64748b" fontFamily={mono}>
              {d}
            </text>
          );
        })}
      </svg>
      {/* legend */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 6 }}>
        {layers.map((l) => (
          <div key={l.name} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
            <span style={{ width: 10, height: 10, borderRadius: 2, background: l.color, opacity: 0.85 }} />
            <span style={{ color: '#cbd5e1' }}>{l.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 横向柱图 · 用于采纳率 */
export function HBarChart({ items, height = 18 }: {
  items: { label: string; value: number; max: number; tone?: 'ok' | 'warn' | 'danger' | 'neutral'; right?: string }[];
  height?: number;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {items.map((it) => {
        const col =
          it.tone === 'ok'     ? '#34d399' :
          it.tone === 'warn'   ? '#fbbf24' :
          it.tone === 'danger' ? '#f87171' :
                                  blue.line;
        return (
          <div key={it.label} style={{
            display: 'grid', gridTemplateColumns: '160px 1fr 56px',
            alignItems: 'center', gap: 10, fontSize: 11,
          }}>
            <span style={{ color: '#cbd5e1', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {it.label}
            </span>
            <div style={{ height, background: 'rgba(96,165,250,0.12)', borderRadius: 3, overflow: 'hidden', position: 'relative' }}>
              <div style={{
                width: `${(it.value / it.max) * 100}%`, height: '100%',
                background: `linear-gradient(90deg, ${col} 0%, ${col}99 100%)`,
                boxShadow: `0 0 8px ${col}55`,
              }} />
            </div>
            <span style={{ fontFamily: mono, color: col, textAlign: 'right' }}>
              {it.right ?? it.value}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function StatusDot({ status }: { status: 'active' | 'paused' | 'error' }) {
  const color =
    status === 'active' ? '#34d399' :
    status === 'error'  ? '#f87171' :
                          '#94a3b8';
  return (
    <span style={{
      display: 'inline-block', width: 8, height: 8, borderRadius: '50%',
      background: color, boxShadow: `0 0 8px ${color}`,
    }} />
  );
}

// ─────────────────────────────────────────────────────────────
// 高信息密度 · 新增组件
// ─────────────────────────────────────────────────────────────

const TONE_COLOR: Record<string, string> = {
  ok:      '#34d399',
  warn:    '#fbbf24',
  danger:  '#f87171',
  info:    '#60a5fa',
  neutral: '#cbd5e1',
};

/** 紧凑大数字 · 带 sparkline + 同比 + 单位 */
export function BigNumberDense({
  label, value, unit, delta, spark, tone, subtitle, sparkColor,
}: {
  label: string;
  value: number | string;
  unit?: string;
  delta?: number; // 百分比变化, +/-
  spark?: number[];
  tone?: 'ok' | 'warn' | 'danger' | 'info' | 'neutral';
  subtitle?: string;
  sparkColor?: string;
}) {
  const color = tone ? TONE_COLOR[tone] : '#bfdbfe';
  const display = typeof value === 'number' ? value.toLocaleString() : value;
  const deltaColor = delta == null ? '#94a3b8' : delta >= 0 ? '#34d399' : '#f87171';
  const arrow = delta == null ? '' : delta >= 0 ? '▲' : '▼';
  return (
    <div style={{
      background: blue.card,
      border: `1px solid ${blue.border}`,
      borderRadius: 8,
      padding: '10px 12px 8px',
      position: 'relative',
      overflow: 'hidden',
      minHeight: 88,
    }}>
      <span style={{ position: 'absolute', top: 0, left: 0, width: 14, height: 1, background: blue.line }} />
      <span style={{ position: 'absolute', top: 0, left: 0, width: 1, height: 14, background: blue.line }} />
      <div style={{
        fontSize: 10, color: blue.muted, letterSpacing: '0.06em',
        marginBottom: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
      }}>
        <span style={{ textTransform: 'uppercase' }}>{label}</span>
        {delta != null && (
          <span style={{ fontFamily: mono, color: deltaColor, fontSize: 10 }}>
            {arrow} {Math.abs(delta).toFixed(1)}%
          </span>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
        <span style={{
          fontFamily: mono, fontSize: 28, fontWeight: 600,
          color, letterSpacing: '-0.02em', lineHeight: 1.05,
          textShadow: `0 0 16px ${blue.glow}`,
        }}>{display}</span>
        {unit && <span style={{ fontSize: 10, color: blue.muted }}>{unit}</span>}
      </div>
      {subtitle && (
        <div style={{ fontSize: 10, color: blue.muted, marginTop: 3, letterSpacing: '0.04em' }}>
          {subtitle}
        </div>
      )}
      {spark && spark.length > 1 && (
        <div style={{ marginTop: 4, height: 22, opacity: 0.85 }}>
          <Sparkline values={spark} height={22} color={sparkColor ?? color} />
        </div>
      )}
    </div>
  );
}

/** 进度点 · 三色 */
export function ProgressDot({ tone, pulse }: { tone: 'ok' | 'warn' | 'danger'; pulse?: boolean }) {
  const color = TONE_COLOR[tone];
  return (
    <span style={{
      display: 'inline-block', width: 7, height: 7, borderRadius: '50%',
      background: color, boxShadow: `0 0 6px ${color}`,
      animation: pulse ? 'cockpitPulse 1.6s ease-out infinite' : undefined,
    }} />
  );
}

/** 同比/环比徽章 */
export function DeltaBadge({ delta, inverse }: { delta: number; inverse?: boolean }) {
  const positive = delta >= 0;
  const good = inverse ? !positive : positive;
  const color = good ? '#34d399' : '#f87171';
  return (
    <span style={{
      fontFamily: mono, fontSize: 10, color,
      padding: '1px 5px', borderRadius: 3,
      background: `${color}1c`,
      letterSpacing: '0.02em',
    }}>
      {positive ? '▲' : '▼'} {Math.abs(delta).toFixed(1)}%
    </span>
  );
}

/** 紧凑表格 · 深色 · 数值染色 */
export type DenseTableCol<T> = {
  key: string;
  title: string;
  width?: number | string;
  align?: 'left' | 'right' | 'center';
  render?: (row: T, i: number) => ReactNode;
};
export function DenseTable<T>({
  columns, rows, maxHeight, rowHeight = 26, zebra = true,
}: {
  columns: DenseTableCol<T>[];
  rows: T[];
  maxHeight?: number;
  rowHeight?: number;
  zebra?: boolean;
}) {
  const gridTemplate = columns.map((c) => (typeof c.width === 'number' ? `${c.width}px` : c.width || '1fr')).join(' ');
  return (
    <div style={{
      maxHeight, overflow: 'auto',
      border: `1px solid ${blue.border}`, borderRadius: 6,
      fontSize: 11, fontFamily: mono,
    }}>
      <div style={{
        display: 'grid', gridTemplateColumns: gridTemplate,
        padding: '5px 8px', background: 'rgba(15,30,58,0.85)',
        position: 'sticky', top: 0, zIndex: 1,
        color: blue.muted, letterSpacing: '0.06em', fontSize: 10,
        borderBottom: `1px solid ${blue.border}`, textTransform: 'uppercase',
      }}>
        {columns.map((c) => (
          <span key={c.key} style={{ textAlign: c.align ?? 'left' }}>{c.title}</span>
        ))}
      </div>
      {rows.map((r, i) => (
        <div key={i} style={{
          display: 'grid', gridTemplateColumns: gridTemplate,
          padding: '0 8px', alignItems: 'center', height: rowHeight,
          background: zebra && i % 2 === 1 ? 'rgba(96,165,250,0.04)' : 'transparent',
          color: '#cbd5e1',
          borderBottom: '1px solid rgba(96,165,250,0.06)',
        }}>
          {columns.map((c) => (
            <div key={c.key} style={{
              textAlign: c.align ?? 'left',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>
              {c.render ? c.render(r, i) : (r as Record<string, unknown>)[c.key] as ReactNode}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** 热力矩阵 · 行 × 列单元格染色 */
export function HeatMatrix({
  rows, cols, values, cellSize = 28, format,
}: {
  rows: string[];
  cols: string[];
  values: number[][]; // [row][col]
  cellSize?: number;
  format?: (v: number) => string;
}) {
  const flat = values.flat();
  const max = Math.max(...flat, 1);
  const min = Math.min(...flat, 0);
  const span = max - min || 1;
  const tone = (v: number) => {
    const t = (v - min) / span;
    if (t > 0.85) return '#f87171';
    if (t > 0.65) return '#fbbf24';
    if (t > 0.40) return '#60a5fa';
    return '#1e3a8a';
  };
  return (
    <div style={{ display: 'inline-block', fontFamily: mono, fontSize: 10 }}>
      <div style={{ display: 'grid', gridTemplateColumns: `80px repeat(${cols.length}, ${cellSize}px)`, gap: 2, marginBottom: 2 }}>
        <span />
        {cols.map((c) => (
          <span key={c} style={{ color: blue.muted, textAlign: 'center', fontSize: 9 }}>{c}</span>
        ))}
      </div>
      {rows.map((rname, ri) => (
        <div key={rname} style={{ display: 'grid', gridTemplateColumns: `80px repeat(${cols.length}, ${cellSize}px)`, gap: 2, marginBottom: 2 }}>
          <span style={{ color: '#cbd5e1', fontSize: 10, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{rname}</span>
          {cols.map((_c, ci) => {
            const v = values[ri]?.[ci] ?? 0;
            const col = tone(v);
            return (
              <span
                key={ci}
                style={{
                  height: cellSize, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: col, opacity: 0.85,
                  color: '#0a1429', fontWeight: 600,
                  borderRadius: 3, fontSize: 10,
                }}
                title={format ? format(v) : String(v)}
              >
                {format ? format(v) : v}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** 微柱状 · 横向竖条 */
export function Sparkbar({ values, height = 28, color }: {
  values: number[]; height?: number; color?: string;
}) {
  const max = Math.max(...values, 1);
  const col = color ?? blue.line;
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height, width: '100%' }}>
      {values.map((v, i) => (
        <span key={i} style={{
          flex: 1, height: `${(v / max) * 100}%`,
          background: `linear-gradient(180deg, ${col} 0%, ${col}66 100%)`,
          borderRadius: 1, minHeight: 1,
        }} />
      ))}
    </div>
  );
}

/** 警示徽章 · 脉冲点 */
export function PulseBadge({ label, tone }: { label: string; tone: 'ok' | 'warn' | 'danger' }) {
  const color = TONE_COLOR[tone];
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      fontSize: 10, fontFamily: mono, color,
      padding: '1px 6px', borderRadius: 3,
      background: `${color}1c`, border: `1px solid ${color}55`,
      letterSpacing: '0.06em', textTransform: 'uppercase',
    }}>
      <ProgressDot tone={tone} pulse />
      {label}
    </span>
  );
}

/** dense section header · 分隔小标 */
export function DenseSectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      fontSize: 10, color: blue.muted, letterSpacing: '0.08em',
      textTransform: 'uppercase', margin: '8px 0 6px',
    }}>
      <span>{children}</span>
      {right}
    </div>
  );
}

/** 卡片更新时间戳 · 右上 */
export function UpdateStamp({ time }: { time: string }) {
  return (
    <span style={{
      fontFamily: mono, fontSize: 9, color: blue.muted,
      letterSpacing: '0.06em',
    }}>
      ⟳ {time}
    </span>
  );
}

/** 紧凑卡片 · 比 CockpitCard padding 更小 */
export function DenseCard({
  title, hint, action, children, style, span,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
  style?: CSSProperties;
  span?: number;
}) {
  return (
    <div style={{
      background: blue.card,
      border: `1px solid ${blue.border}`,
      borderRadius: 8,
      padding: '10px 12px',
      position: 'relative',
      gridColumn: span ? `span ${span}` : undefined,
      ...style,
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 8,
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ width: 2, height: 11, background: blue.line, borderRadius: 1 }} />
          <span style={{ fontSize: 12, fontWeight: 600, color: blue.title, letterSpacing: '0.04em' }}>{title}</span>
          {hint && (
            <span style={{ fontSize: 9, color: blue.muted, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              · {hint}
            </span>
          )}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

/** 关键值列表 · key:value 两列紧凑 */
export function KVList({ items }: {
  items: { label: string; value: ReactNode; tone?: 'ok' | 'warn' | 'danger' | 'info' | 'neutral' }[];
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {items.map((it, i) => (
        <div key={i} style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
          fontSize: 11, paddingBottom: 3,
          borderBottom: i < items.length - 1 ? '1px dashed rgba(96,165,250,0.1)' : undefined,
        }}>
          <span style={{ color: blue.muted, letterSpacing: '0.04em' }}>{it.label}</span>
          <span style={{
            fontFamily: mono, fontWeight: 600,
            color: it.tone ? TONE_COLOR[it.tone] : '#bfdbfe',
          }}>
            {it.value}
          </span>
        </div>
      ))}
    </div>
  );
}

/** 全局 keyframes 注入 */
export function CockpitKeyframes() {
  return (
    <style>{`
      @keyframes cockpitPulse {
        0%   { transform: scale(1);   opacity: 1; }
        70%  { transform: scale(2.4); opacity: 0; }
        100% { transform: scale(2.4); opacity: 0; }
      }
    `}</style>
  );
}
