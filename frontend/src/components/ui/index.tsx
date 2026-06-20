/* eslint-disable react-refresh/only-export-components */
// Precision Medical v2 · 设计原语
// 灵感: Linear / Vercel / Stripe Dashboard / Interface-Design skill
import type { CSSProperties, ReactNode } from 'react';

// ---------- Section ----------

export function Section({ title, subtitle, action, children, style }:
  { title?: string; subtitle?: string; action?: ReactNode; children?: ReactNode; style?: CSSProperties }) {
  return (
    <section style={{ marginBottom: 20, ...style }}>
      {(title || action) && (
        <header style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
          <div>
            {title && (
              <h3 style={{
                margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                textTransform: 'uppercase', color: '#71717a',
              }}>{title}</h3>
            )}
            {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

// ---------- Surface ----------

export function Surface({ children, padding = 16, style, hoverable = false, onClick, inset = false, id }:
  { children: ReactNode; padding?: number; style?: CSSProperties; hoverable?: boolean; onClick?: () => void; inset?: boolean; id?: string }) {
  return (
    <div
      id={id}
      onClick={onClick}
      style={{
        background: inset ? '#fafaf9' : '#ffffff',
        border: '1px solid rgba(9, 9, 11, 0.08)',
        borderRadius: 8,
        padding,
        transition: 'border-color 140ms cubic-bezier(0.2,0.8,0.2,1), background 140ms cubic-bezier(0.2,0.8,0.2,1)',
        cursor: onClick ? 'pointer' : 'default',
        ...style,
      }}
      onMouseEnter={hoverable ? (e) => {
        e.currentTarget.style.borderColor = 'rgba(9, 9, 11, 0.14)';
        if (!inset) e.currentTarget.style.background = '#fefefe';
      } : undefined}
      onMouseLeave={hoverable ? (e) => {
        e.currentTarget.style.borderColor = 'rgba(9, 9, 11, 0.08)';
        if (!inset) e.currentTarget.style.background = '#ffffff';
      } : undefined}
    >
      {children}
    </div>
  );
}

// ---------- Metric (大数字，紧凑) ----------

const accentColors = {
  default: '#09090b',
  success: '#16a34a',
  warning: '#d97706',
  danger:  '#dc2626',
  info:    '#2563eb',
};

export function Metric({ label, value, sublabel, trend, accent }: {
  label: string;
  value: string | number;
  sublabel?: string;
  trend?: { value: string; direction: 'up' | 'down' | 'flat'; positive?: boolean };
  accent?: keyof typeof accentColors;
}) {
  return (
    <div>
      <div style={{
        fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
        textTransform: 'uppercase', color: '#71717a', marginBottom: 10,
      }}>{label}</div>
      <div style={{
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 28, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em',
        color: accentColors[accent ?? 'default'],
        fontVariantNumeric: 'tabular-nums',
      }}>{value}</div>
      {(sublabel || trend) && (
        <div style={{ marginTop: 8, fontSize: 11, color: '#71717a', display: 'flex', gap: 6, alignItems: 'center' }}>
          {trend && (
            <span style={{
              color: trend.positive ? '#16a34a' : trend.direction === 'flat' ? '#71717a' : '#dc2626',
              fontWeight: 500,
              fontFamily: "'JetBrains Mono', monospace",
            }}>
              {trend.direction === 'up' ? '↑' : trend.direction === 'down' ? '↓' : '→'} {trend.value}
            </span>
          )}
          {sublabel && <span>{sublabel}</span>}
        </div>
      )}
    </div>
  );
}

// ---------- StatusPill ----------

const pillTones = {
  neutral: { bg: '#f4f4f5', fg: '#3f3f46', border: 'rgba(9,9,11,0.06)', dot: '#a1a1aa' },
  success: { bg: '#dcfce7', fg: '#166534', border: 'rgba(22,163,74,0.18)',  dot: '#22c55e' },
  warning: { bg: '#fef3c7', fg: '#92400e', border: 'rgba(217,119,6,0.18)',  dot: '#d97706' },
  danger:  { bg: '#fee2e2', fg: '#991b1b', border: 'rgba(220,38,38,0.18)',  dot: '#dc2626' },
  info:    { bg: '#dbeafe', fg: '#1e40af', border: 'rgba(37,99,235,0.18)',  dot: '#2563eb' },
  accent:  { bg: '#ccfbf1', fg: '#1e40af', border: 'rgba(37,99,235,0.18)', dot: '#3b82f6' },
};

export function StatusPill({ children, tone = 'neutral', dot }: {
  children: ReactNode;
  tone?: keyof typeof pillTones;
  dot?: boolean;
}) {
  const t = pillTones[tone] ?? pillTones.neutral;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      background: t.bg, color: t.fg,
      border: `1px solid ${t.border}`,
      fontSize: 11, fontWeight: 500, letterSpacing: 0,
      padding: '1px 6px', borderRadius: 3, lineHeight: '16px',
      height: 18,
    }}>
      {dot && <span style={{ width: 5, height: 5, borderRadius: '50%', background: t.dot }} />}
      {children}
    </span>
  );
}

// ---------- RiskBadge ----------

type RiskLevel = 'high' | 'medium' | 'low' | 'normal';
const RISK_CFG: Record<RiskLevel, { tone: 'danger' | 'warning' | 'info' | 'success'; label: string }> = {
  high:   { tone: 'danger',  label: '高危' },
  medium: { tone: 'warning', label: '中危' },
  low:    { tone: 'info',    label: '关注' },
  normal: { tone: 'success', label: '正常' },
};
const RISK_UNKNOWN = { tone: 'neutral' as const, label: '—' };

export function RiskBadge({ level }: { level?: RiskLevel | string | null }) {
  const c = (level && RISK_CFG[level as RiskLevel]) || RISK_UNKNOWN;
  return <StatusPill tone={c.tone} dot>{c.label}</StatusPill>;
}

// ---------- KeyValue (紧凑键值对) ----------

export function KeyValue({ label, children, mono }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
      padding: '6px 0', borderBottom: '1px solid rgba(9,9,11,0.04)',
    }}>
      <span style={{ fontSize: 11, color: '#71717a', letterSpacing: 0 }}>{label}</span>
      <span style={{
        fontSize: 12, color: '#09090b', fontWeight: 500,
        ...(mono && { fontFamily: "'JetBrains Mono', monospace", fontVariantNumeric: 'tabular-nums', fontSize: 12 }),
      }}>
        {children}
      </span>
    </div>
  );
}

// ---------- HR ----------

export function HR({ label }: { label?: string }) {
  if (!label) return <hr style={{ border: 0, borderTop: '1px solid rgba(9,9,11,0.08)', margin: '16px 0' }} />;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '16px 0' }}>
      <hr style={{ flex: 1, border: 0, borderTop: '1px solid rgba(9,9,11,0.08)', margin: 0 }} />
      <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1aa' }}>{label}</span>
      <hr style={{ flex: 1, border: 0, borderTop: '1px solid rgba(9,9,11,0.08)', margin: 0 }} />
    </div>
  );
}

// ---------- ToolBar ----------

export function ToolBar({ left, right, style }: { left?: ReactNode; right?: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      marginBottom: 20, paddingBottom: 14, borderBottom: '1px solid rgba(9,9,11,0.08)',
      ...style,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>{left}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{right}</div>
    </div>
  );
}

// ---------- FilterPills (多选交集) ----------

export interface FilterOption {
  key: string;
  label: string;
  count?: number;
  color?: string;
}

export interface FilterGroup {
  key: string;
  label: string;        // 组名（如"风险"）
  options: FilterOption[];
  multi?: boolean;       // 默认多选
}

/**
 * 多选 filter pills - 组内多选 AND 交集
 * 用 selected[groupKey] = string[] 控制选中
 */
export function FilterPills({
  groups, selected, onChange, style,
}: {
  groups: FilterGroup[];
  selected: Record<string, string[]>;
  onChange: (groupKey: string, values: string[]) => void;
  style?: CSSProperties;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, ...style }}>
      {groups.map((g) => (
        <div key={g.key} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: '#a1a1aa', minWidth: 40,
          }}>{g.label}</span>
          {g.options.map((o) => {
            const active = (selected[g.key] ?? []).includes(o.key);
            return (
              <button
                key={o.key}
                onClick={() => {
                  const cur = selected[g.key] ?? [];
                  const next = active ? cur.filter((x) => x !== o.key) : [...cur, o.key];
                  onChange(g.key, next);
                }}
                style={{
                  border: active ? `1px solid ${o.color ?? '#2563eb'}` : '1px solid rgba(9,9,11,0.08)',
                  background: active ? (o.color ? `${o.color}11` : '#eff6ff') : '#ffffff',
                  color: active ? (o.color ?? '#2563eb') : '#3f3f46',
                  padding: '3px 10px', borderRadius: 4, cursor: 'pointer',
                  fontWeight: 500, fontSize: 12, fontFamily: 'inherit',
                  transition: 'all 100ms cubic-bezier(0.2,0.8,0.2,1)',
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                }}
              >
                {o.label}
                {o.count != null && (
                  <span style={{
                    fontFamily: "'JetBrains Mono'", fontSize: 11,
                    color: active ? (o.color ?? '#2563eb') : '#a1a1aa',
                    fontWeight: 600,
                  }}>{o.count}</span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// ---------- ViewToggle (Cards / List) ----------

export function ViewToggle({ value, onChange }: { value: 'cards' | 'list'; onChange: (v: 'cards' | 'list') => void }) {
  return (
    <div style={{
      display: 'inline-flex', border: '1px solid rgba(9,9,11,0.08)',
      borderRadius: 5, overflow: 'hidden', background: '#ffffff',
    }}>
      <button
        onClick={() => onChange('cards')}
        title="卡片视图"
        style={{
          border: 0, padding: '5px 10px', cursor: 'pointer',
          background: value === 'cards' ? '#2563eb' : 'transparent',
          color: value === 'cards' ? '#ffffff' : '#71717a',
          display: 'inline-flex', alignItems: 'center', gap: 6,
          fontSize: 12, fontWeight: 500, fontFamily: 'inherit',
          transition: 'background 100ms cubic-bezier(0.2,0.8,0.2,1)',
        }}
      >
        <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><rect x="1" y="1" width="6" height="6" rx="1"/><rect x="9" y="1" width="6" height="6" rx="1"/><rect x="1" y="9" width="6" height="6" rx="1"/><rect x="9" y="9" width="6" height="6" rx="1"/></svg>
        卡片
      </button>
      <div style={{ width: 1, background: 'rgba(9,9,11,0.08)' }} />
      <button
        onClick={() => onChange('list')}
        title="列表视图"
        style={{
          border: 0, padding: '5px 10px', cursor: 'pointer',
          background: value === 'list' ? '#2563eb' : 'transparent',
          color: value === 'list' ? '#ffffff' : '#71717a',
          display: 'inline-flex', alignItems: 'center', gap: 6,
          fontSize: 12, fontWeight: 500, fontFamily: 'inherit',
          transition: 'background 100ms cubic-bezier(0.2,0.8,0.2,1)',
        }}
      >
        <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><rect x="1" y="2" width="14" height="2" rx="0.5"/><rect x="1" y="7" width="14" height="2" rx="0.5"/><rect x="1" y="12" width="14" height="2" rx="0.5"/></svg>
        列表
      </button>
    </div>
  );
}

// ---------- PageTitle ----------

export function PageTitle({ title, eyebrow, description, action }: {
  title: string;
  eyebrow?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div style={{
      marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16,
    }}>
      <div style={{ minWidth: 0 }}>
        {eyebrow && (
          <div style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
            textTransform: 'uppercase', color: '#2563eb', marginBottom: 4,
          }}>{eyebrow}</div>
        )}
        <h1 style={{
          margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.025em',
          color: '#09090b', lineHeight: 1.2,
        }}>{title}</h1>
        {description && (
          <p style={{ margin: '4px 0 0', color: '#71717a', fontSize: 13, maxWidth: 720, lineHeight: 1.55 }}>
            {description}
          </p>
        )}
      </div>
      {action && <div style={{ flexShrink: 0 }}>{action}</div>}
    </div>
  );
}
