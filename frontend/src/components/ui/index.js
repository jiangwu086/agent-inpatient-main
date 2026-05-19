import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// ---------- Section ----------
export function Section({ title, subtitle, action, children, style }) {
    return (_jsxs("section", { style: { marginBottom: 20, ...style }, children: [(title || action) && (_jsxs("header", { style: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }, children: [_jsxs("div", { children: [title && (_jsx("h3", { style: {
                                    margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                                    textTransform: 'uppercase', color: '#71717a',
                                }, children: title })), subtitle && _jsx("div", { style: { marginTop: 2, color: '#3f3f46', fontSize: 12 }, children: subtitle })] }), action] })), children] }));
}
// ---------- Surface ----------
export function Surface({ children, padding = 16, style, hoverable = false, onClick, inset = false }) {
    return (_jsx("div", { onClick: onClick, style: {
            background: inset ? '#fafaf9' : '#ffffff',
            border: '1px solid rgba(9, 9, 11, 0.08)',
            borderRadius: 8,
            padding,
            transition: 'border-color 140ms cubic-bezier(0.2,0.8,0.2,1), background 140ms cubic-bezier(0.2,0.8,0.2,1)',
            cursor: onClick ? 'pointer' : 'default',
            ...style,
        }, onMouseEnter: hoverable ? (e) => {
            e.currentTarget.style.borderColor = 'rgba(9, 9, 11, 0.14)';
            if (!inset)
                e.currentTarget.style.background = '#fefefe';
        } : undefined, onMouseLeave: hoverable ? (e) => {
            e.currentTarget.style.borderColor = 'rgba(9, 9, 11, 0.08)';
            if (!inset)
                e.currentTarget.style.background = '#ffffff';
        } : undefined, children: children }));
}
// ---------- Metric (大数字，紧凑) ----------
const accentColors = {
    default: '#09090b',
    success: '#16a34a',
    warning: '#d97706',
    danger: '#dc2626',
    info: '#2563eb',
};
export function Metric({ label, value, sublabel, trend, accent }) {
    return (_jsxs("div", { children: [_jsx("div", { style: {
                    fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                    textTransform: 'uppercase', color: '#71717a', marginBottom: 10,
                }, children: label }), _jsx("div", { style: {
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 28, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em',
                    color: accentColors[accent ?? 'default'],
                    fontVariantNumeric: 'tabular-nums',
                }, children: value }), (sublabel || trend) && (_jsxs("div", { style: { marginTop: 8, fontSize: 11, color: '#71717a', display: 'flex', gap: 6, alignItems: 'center' }, children: [trend && (_jsxs("span", { style: {
                            color: trend.positive ? '#16a34a' : trend.direction === 'flat' ? '#71717a' : '#dc2626',
                            fontWeight: 500,
                            fontFamily: "'JetBrains Mono', monospace",
                        }, children: [trend.direction === 'up' ? '↑' : trend.direction === 'down' ? '↓' : '→', " ", trend.value] })), sublabel && _jsx("span", { children: sublabel })] }))] }));
}
// ---------- StatusPill ----------
const pillTones = {
    neutral: { bg: '#f4f4f5', fg: '#3f3f46', border: 'rgba(9,9,11,0.06)', dot: '#a1a1aa' },
    success: { bg: '#dcfce7', fg: '#166534', border: 'rgba(22,163,74,0.18)', dot: '#22c55e' },
    warning: { bg: '#fef3c7', fg: '#92400e', border: 'rgba(217,119,6,0.18)', dot: '#d97706' },
    danger: { bg: '#fee2e2', fg: '#991b1b', border: 'rgba(220,38,38,0.18)', dot: '#dc2626' },
    info: { bg: '#dbeafe', fg: '#1e40af', border: 'rgba(37,99,235,0.18)', dot: '#2563eb' },
    accent: { bg: '#ccfbf1', fg: '#1e40af', border: 'rgba(37,99,235,0.18)', dot: '#3b82f6' },
};
export function StatusPill({ children, tone = 'neutral', dot }) {
    const t = pillTones[tone];
    return (_jsxs("span", { style: {
            display: 'inline-flex', alignItems: 'center', gap: 5,
            background: t.bg, color: t.fg,
            border: `1px solid ${t.border}`,
            fontSize: 11, fontWeight: 500, letterSpacing: 0,
            padding: '1px 6px', borderRadius: 3, lineHeight: '16px',
            height: 18,
        }, children: [dot && _jsx("span", { style: { width: 5, height: 5, borderRadius: '50%', background: t.dot } }), children] }));
}
// ---------- RiskBadge ----------
export function RiskBadge({ level }) {
    const cfg = {
        high: { tone: 'danger', label: '高危' },
        medium: { tone: 'warning', label: '中危' },
        low: { tone: 'info', label: '关注' },
        normal: { tone: 'success', label: '正常' },
    };
    const c = cfg[level];
    return _jsx(StatusPill, { tone: c.tone, dot: true, children: c.label });
}
// ---------- KeyValue (紧凑键值对) ----------
export function KeyValue({ label, children, mono }) {
    return (_jsxs("div", { style: {
            display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
            padding: '6px 0', borderBottom: '1px solid rgba(9,9,11,0.04)',
        }, children: [_jsx("span", { style: { fontSize: 11, color: '#71717a', letterSpacing: 0 }, children: label }), _jsx("span", { style: {
                    fontSize: 12, color: '#09090b', fontWeight: 500,
                    ...(mono && { fontFamily: "'JetBrains Mono', monospace", fontVariantNumeric: 'tabular-nums', fontSize: 12 }),
                }, children: children })] }));
}
// ---------- HR ----------
export function HR({ label }) {
    if (!label)
        return _jsx("hr", { style: { border: 0, borderTop: '1px solid rgba(9,9,11,0.08)', margin: '16px 0' } });
    return (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10, margin: '16px 0' }, children: [_jsx("hr", { style: { flex: 1, border: 0, borderTop: '1px solid rgba(9,9,11,0.08)', margin: 0 } }), _jsx("span", { style: { fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1aa' }, children: label }), _jsx("hr", { style: { flex: 1, border: 0, borderTop: '1px solid rgba(9,9,11,0.08)', margin: 0 } })] }));
}
// ---------- ToolBar ----------
export function ToolBar({ left, right, style }) {
    return (_jsxs("div", { style: {
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            marginBottom: 20, paddingBottom: 14, borderBottom: '1px solid rgba(9,9,11,0.08)',
            ...style,
        }, children: [_jsx("div", { style: { display: 'flex', alignItems: 'center', gap: 10 }, children: left }), _jsx("div", { style: { display: 'flex', alignItems: 'center', gap: 6 }, children: right })] }));
}
/**
 * 多选 filter pills - 组内多选 AND 交集
 * 用 selected[groupKey] = string[] 控制选中
 */
export function FilterPills({ groups, selected, onChange, style, }) {
    return (_jsx("div", { style: { display: 'flex', flexDirection: 'column', gap: 10, ...style }, children: groups.map((g) => (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }, children: [_jsx("span", { style: {
                        fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                        textTransform: 'uppercase', color: '#a1a1aa', minWidth: 40,
                    }, children: g.label }), g.options.map((o) => {
                    const active = (selected[g.key] ?? []).includes(o.key);
                    return (_jsxs("button", { onClick: () => {
                            const cur = selected[g.key] ?? [];
                            const next = active ? cur.filter((x) => x !== o.key) : [...cur, o.key];
                            onChange(g.key, next);
                        }, style: {
                            border: active ? `1px solid ${o.color ?? '#2563eb'}` : '1px solid rgba(9,9,11,0.08)',
                            background: active ? (o.color ? `${o.color}11` : '#eff6ff') : '#ffffff',
                            color: active ? (o.color ?? '#2563eb') : '#3f3f46',
                            padding: '3px 10px', borderRadius: 4, cursor: 'pointer',
                            fontWeight: 500, fontSize: 12, fontFamily: 'inherit',
                            transition: 'all 100ms cubic-bezier(0.2,0.8,0.2,1)',
                            display: 'inline-flex', alignItems: 'center', gap: 5,
                        }, children: [o.label, o.count != null && (_jsx("span", { style: {
                                    fontFamily: "'JetBrains Mono'", fontSize: 11,
                                    color: active ? (o.color ?? '#2563eb') : '#a1a1aa',
                                    fontWeight: 600,
                                }, children: o.count }))] }, o.key));
                })] }, g.key))) }));
}
// ---------- ViewToggle (Cards / List) ----------
export function ViewToggle({ value, onChange }) {
    return (_jsxs("div", { style: {
            display: 'inline-flex', border: '1px solid rgba(9,9,11,0.08)',
            borderRadius: 5, overflow: 'hidden', background: '#ffffff',
        }, children: [_jsxs("button", { onClick: () => onChange('cards'), title: "\u5361\u7247\u89C6\u56FE", style: {
                    border: 0, padding: '5px 10px', cursor: 'pointer',
                    background: value === 'cards' ? '#2563eb' : 'transparent',
                    color: value === 'cards' ? '#ffffff' : '#71717a',
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    fontSize: 12, fontWeight: 500, fontFamily: 'inherit',
                    transition: 'background 100ms cubic-bezier(0.2,0.8,0.2,1)',
                }, children: [_jsxs("svg", { width: "13", height: "13", viewBox: "0 0 16 16", fill: "currentColor", children: [_jsx("rect", { x: "1", y: "1", width: "6", height: "6", rx: "1" }), _jsx("rect", { x: "9", y: "1", width: "6", height: "6", rx: "1" }), _jsx("rect", { x: "1", y: "9", width: "6", height: "6", rx: "1" }), _jsx("rect", { x: "9", y: "9", width: "6", height: "6", rx: "1" })] }), "\u5361\u7247"] }), _jsx("div", { style: { width: 1, background: 'rgba(9,9,11,0.08)' } }), _jsxs("button", { onClick: () => onChange('list'), title: "\u5217\u8868\u89C6\u56FE", style: {
                    border: 0, padding: '5px 10px', cursor: 'pointer',
                    background: value === 'list' ? '#2563eb' : 'transparent',
                    color: value === 'list' ? '#ffffff' : '#71717a',
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    fontSize: 12, fontWeight: 500, fontFamily: 'inherit',
                    transition: 'background 100ms cubic-bezier(0.2,0.8,0.2,1)',
                }, children: [_jsxs("svg", { width: "13", height: "13", viewBox: "0 0 16 16", fill: "currentColor", children: [_jsx("rect", { x: "1", y: "2", width: "14", height: "2", rx: "0.5" }), _jsx("rect", { x: "1", y: "7", width: "14", height: "2", rx: "0.5" }), _jsx("rect", { x: "1", y: "12", width: "14", height: "2", rx: "0.5" })] }), "\u5217\u8868"] })] }));
}
// ---------- PageTitle ----------
export function PageTitle({ title, eyebrow, description, action }) {
    return (_jsxs("div", { style: {
            marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16,
        }, children: [_jsxs("div", { style: { minWidth: 0 }, children: [eyebrow && (_jsx("div", { style: {
                            fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
                            textTransform: 'uppercase', color: '#2563eb', marginBottom: 4,
                        }, children: eyebrow })), _jsx("h1", { style: {
                            margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.025em',
                            color: '#09090b', lineHeight: 1.2,
                        }, children: title }), description && (_jsx("p", { style: { margin: '4px 0 0', color: '#71717a', fontSize: 13, maxWidth: 720, lineHeight: 1.55 }, children: description }))] }), action && _jsx("div", { style: { flexShrink: 0 }, children: action })] }));
}
