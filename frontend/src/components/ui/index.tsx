/* eslint-disable react-refresh/only-export-components */
// Design primitives for "Precision Medical" aesthetic
// 不依赖 AntD 重型容器，给页面更精致的骨架
import type { CSSProperties, ReactNode } from 'react';

// ---------- Section / Layout ----------

export function Section({ title, subtitle, action, children, style }:
  { title?: string; subtitle?: string; action?: ReactNode; children: ReactNode; style?: CSSProperties }) {
  return (
    <section style={{ marginBottom: 24, ...style }}>
      {(title || action) && (
        <header style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            {title && (
              <h3 style={{
                margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                textTransform: 'uppercase', color: '#64748b',
              }}>{title}</h3>
            )}
            {subtitle && <div style={{ marginTop: 4, color: '#475569', fontSize: 13 }}>{subtitle}</div>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

// ---------- Surface (替代 AntD Card 用于精致风格) ----------

export function Surface({ children, padding = 20, style, hoverable = false, onClick }:
  { children: ReactNode; padding?: number; style?: CSSProperties; hoverable?: boolean; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 8,
        padding,
        boxShadow: '0 1px 0 rgba(15, 23, 42, 0.03)',
        transition: 'box-shadow 180ms cubic-bezier(0.2,0.8,0.2,1), transform 180ms cubic-bezier(0.2,0.8,0.2,1), border-color 180ms',
        cursor: onClick ? 'pointer' : 'default',
        ...(hoverable && { ['--hover' as any]: 'true' }),
        ...style,
      }}
      onMouseEnter={hoverable ? (e) => {
        e.currentTarget.style.boxShadow = '0 4px 12px rgba(15, 23, 42, 0.06)';
        e.currentTarget.style.borderColor = '#cbd5e1';
        e.currentTarget.style.transform = 'translateY(-1px)';
      } : undefined}
      onMouseLeave={hoverable ? (e) => {
        e.currentTarget.style.boxShadow = '0 1px 0 rgba(15, 23, 42, 0.03)';
        e.currentTarget.style.borderColor = '#e2e8f0';
        e.currentTarget.style.transform = 'translateY(0)';
      } : undefined}
    >
      {children}
    </div>
  );
}

// ---------- Metric (大数字指标，参考 Linear / Vercel) ----------

export function Metric({ label, value, sublabel, trend, accent }: {
  label: string;
  value: string | number;
  sublabel?: string;
  trend?: { value: string; direction: 'up' | 'down' | 'flat'; positive?: boolean };
  accent?: 'default' | 'success' | 'warning' | 'danger' | 'info';
}) {
  const accentColors = {
    default: '#0f172a',
    success: '#15803d',
    warning: '#b45309',
    danger:  '#b91c1c',
    info:    '#0369a1',
  };
  return (
    <div>
      <div style={{
        fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
        textTransform: 'uppercase', color: '#64748b', marginBottom: 12,
      }}>{label}</div>
      <div style={{
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 36, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em',
        color: accentColors[accent ?? 'default'],
        fontVariantNumeric: 'tabular-nums',
      }}>{value}</div>
      {(sublabel || trend) && (
        <div style={{ marginTop: 10, fontSize: 12, color: '#64748b', display: 'flex', gap: 8, alignItems: 'center' }}>
          {trend && (
            <span style={{
              color: trend.positive ? '#15803d' : trend.direction === 'flat' ? '#64748b' : '#b91c1c',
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

export function StatusPill({ children, tone = 'neutral', dot }: {
  children: ReactNode;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'accent';
  dot?: boolean;
}) {
  const tones = {
    neutral: { bg: '#f1f5f9', fg: '#475569', dotColor: '#94a3b8' },
    success: { bg: '#dcfce7', fg: '#15803d', dotColor: '#22c55e' },
    warning: { bg: '#fef3c7', fg: '#b45309', dotColor: '#f59e0b' },
    danger:  { bg: '#fee2e2', fg: '#b91c1c', dotColor: '#ef4444' },
    info:    { bg: '#dbeafe', fg: '#1e40af', dotColor: '#3b82f6' },
    accent:  { bg: '#ccfbf1', fg: '#0f766e', dotColor: '#14b8a6' },
  };
  const t = tones[tone];
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      background: t.bg, color: t.fg,
      fontSize: 11, fontWeight: 500, letterSpacing: '0.005em',
      padding: '2px 8px', borderRadius: 4, lineHeight: '18px',
    }}>
      {dot && <span style={{ width: 6, height: 6, borderRadius: '50%', background: t.dotColor }} />}
      {children}
    </span>
  );
}

// ---------- RiskBadge - 比 RiskTag 更精致 ----------

export function RiskBadge({ level }: { level: 'high' | 'medium' | 'low' | 'normal' }) {
  const cfg = {
    high:   { tone: 'danger',  label: '高危', dot: '#dc2626' },
    medium: { tone: 'warning', label: '中危', dot: '#d97706' },
    low:    { tone: 'info',    label: '关注', dot: '#0284c7' },
    normal: { tone: 'success', label: '正常', dot: '#16a34a' },
  } as const;
  const c = cfg[level];
  return <StatusPill tone={c.tone} dot>{c.label}</StatusPill>;
}

// ---------- KeyValue 列表项 ----------

export function KeyValue({ label, children, mono }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '6px 0', borderBottom: '1px dashed #f1f5f9' }}>
      <span style={{ fontSize: 12, color: '#64748b', letterSpacing: '0.005em' }}>{label}</span>
      <span style={{
        fontSize: 13, color: '#0f172a', fontWeight: 500,
        ...(mono && { fontFamily: "'JetBrains Mono', monospace", fontVariantNumeric: 'tabular-nums' }),
      }}>
        {children}
      </span>
    </div>
  );
}

// ---------- Divider 替代品 ----------

export function HR({ label }: { label?: string }) {
  if (!label) return <hr style={{ border: 0, borderTop: '1px solid #e2e8f0', margin: '20px 0' }} />;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0' }}>
      <hr style={{ flex: 1, border: 0, borderTop: '1px solid #e2e8f0', margin: 0 }} />
      <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#94a3b8' }}>{label}</span>
      <hr style={{ flex: 1, border: 0, borderTop: '1px solid #e2e8f0', margin: 0 }} />
    </div>
  );
}

// ---------- ToolBar - 顶部行动栏 ----------

export function ToolBar({ left, right, style }: { left?: ReactNode; right?: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      marginBottom: 24, paddingBottom: 16, borderBottom: '1px solid #e2e8f0',
      ...style,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>{left}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{right}</div>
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
    <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
      <div>
        {eyebrow && (
          <div style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
            textTransform: 'uppercase', color: '#0f766e', marginBottom: 6,
          }}>{eyebrow}</div>
        )}
        <h1 style={{
          margin: 0, fontSize: 24, fontWeight: 600, letterSpacing: '-0.02em',
          color: '#0f172a', lineHeight: 1.25,
        }}>{title}</h1>
        {description && (
          <p style={{ margin: '6px 0 0', color: '#64748b', fontSize: 13, maxWidth: 720 }}>
            {description}
          </p>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}
