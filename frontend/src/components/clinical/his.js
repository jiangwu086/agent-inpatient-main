import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/* HIS 风临床数据展示组件 —— 工作台右栏 + 患者详情页共用 */
import React from 'react';
const sourceColor = {
    HIS: '#2563eb',
    LIS: '#7c3aed',
    PACS: '#0891b2',
    EMR: '#0369a1',
    '护理': '#16a34a',
    Skill: '#d97706',
    AI: '#dc2626',
};
/* Section Box —— 柔化无边框 + anchor + 数据来源徽章 */
export function HisBox({ id, title, children, danger, source }) {
    const sources = Array.isArray(source) ? source : source ? [source] : [];
    return (_jsxs("div", { id: id, style: {
            background: '#ffffff',
            borderRadius: 10,
            marginBottom: 10,
            overflow: 'hidden',
            boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.04)',
            scrollMarginTop: 16,
        }, children: [_jsxs("div", { style: {
                    padding: '10px 16px 6px',
                    color: '#0f172a',
                    fontSize: 12, fontWeight: 600,
                    letterSpacing: '0.01em',
                    display: 'flex', alignItems: 'center', gap: 8,
                }, children: [_jsx("span", { style: {
                            width: 3, height: 12,
                            background: danger ? '#dc2626' : '#2563eb',
                            borderRadius: 2,
                        } }), _jsx("span", { style: { flex: 1 }, children: title }), sources.map((s) => (_jsx("span", { style: {
                            fontSize: 9, padding: '1px 6px', borderRadius: 3,
                            background: sourceColor[s] + '14',
                            color: sourceColor[s],
                            fontFamily: "'JetBrains Mono'", fontWeight: 600, letterSpacing: '0.04em',
                        }, children: s }, s)))] }), children] }));
}
/* 病史长文本行 */
export function BlockLine({ k, v }) {
    if (!v || v.trim() === '；；' || v.trim() === '')
        return null;
    return (_jsxs("div", { style: { display: 'flex', gap: 10, marginBottom: 6 }, children: [_jsx("span", { style: { width: 64, flexShrink: 0, color: '#71717a', fontSize: 11, paddingTop: 1 }, children: k }), _jsx("span", { style: { flex: 1, color: '#0f172a' }, children: v })] }));
}
/* 信息网格 —— 2 或 3 列标签:值 */
export function HisGrid({ items, cols = 2 }) {
    const labelW = cols === 2 ? '90px' : '76px';
    return (_jsx("div", { style: {
            display: 'grid',
            gridTemplateColumns: cols === 2
                ? `${labelW} 1fr ${labelW} 1fr`
                : `${labelW} 1fr ${labelW} 1fr ${labelW} 1fr`,
            fontSize: 12,
            padding: '4px 8px 10px',
        }, children: items.map((it, i) => (_jsxs("div", { style: { display: 'contents' }, children: [_jsx("div", { style: {
                        padding: '5px 8px',
                        color: '#71717a', fontSize: 11,
                        whiteSpace: 'nowrap', display: 'flex', alignItems: 'center',
                        gridColumnStart: it.span === 2 ? 1 : undefined,
                    }, children: it.k }), _jsx("div", { style: {
                        padding: '5px 8px',
                        color: it.danger ? '#dc2626' : it.warn ? '#d97706' : it.success ? '#16a34a' : '#0f172a',
                        fontWeight: it.bold ? 600 : 400,
                        gridColumn: it.span === 2 ? '2 / -1' : undefined,
                        display: 'flex', alignItems: 'center',
                        wordBreak: 'break-word',
                    }, children: it.v ?? '—' })] }, i))) }));
}
/* 右栏 ToC 浮岛导航 */
export function SectionNav({ sections, scrollRef, activeId }) {
    return (_jsx("div", { style: {
            position: 'absolute',
            top: 60, right: 10,
            width: 78,
            maxHeight: 'calc(100% - 76px)',
            padding: '6px 0', overflowY: 'auto',
            background: 'rgba(255,255,255,0.22)',
            backdropFilter: 'saturate(180%) blur(16px)',
            WebkitBackdropFilter: 'saturate(180%) blur(16px)',
            borderRadius: 12,
            border: '1px solid rgba(255,255,255,0.4)',
            boxShadow: '0 1px 2px rgba(15,23,42,0.03), 0 6px 20px -12px rgba(15,23,42,0.08)',
            pointerEvents: 'auto',
            zIndex: 5,
        }, children: sections.map((s) => {
            const active = s.id === activeId;
            return (_jsxs("button", { onClick: () => {
                    const root = scrollRef.current;
                    const el = root?.querySelector('#' + s.id);
                    if (!root || !el)
                        return;
                    // 用 getBoundingClientRect 算相对 root 的偏移，避免 offsetParent 不准
                    const elTop = el.getBoundingClientRect().top - root.getBoundingClientRect().top;
                    root.scrollTo({ top: root.scrollTop + elTop - 8, behavior: 'smooth' });
                }, style: {
                    width: '100%', padding: '5px 8px 5px 10px',
                    display: 'flex', alignItems: 'center', gap: 6,
                    border: 'none', background: 'transparent', cursor: 'pointer',
                    borderLeft: active ? '2px solid #2563eb' : '2px solid transparent',
                    color: active ? '#2563eb' : (s.accent ? '#3f3f46' : '#71717a'),
                    fontSize: 11, fontWeight: active ? 600 : 400, textAlign: 'left',
                    transition: 'all 120ms',
                }, children: [_jsx("span", { style: {
                            width: 4, height: 4, borderRadius: 2, flexShrink: 0,
                            background: active ? '#2563eb' : (s.accent ? '#d97706' : '#cbd5e1'),
                        } }), s.label] }, s.id));
        }) }));
}
/* 单元工具：用 sec-id 自动同步 IntersectionObserver */
export function useSectionSpy(scrollRef, defaultId, depKey) {
    const [activeId, setActiveId] = React.useState(defaultId);
    React.useEffect(() => {
        const root = scrollRef.current;
        if (!root)
            return;
        const sections = Array.from(root.querySelectorAll('[id^="sec-"]'));
        if (sections.length === 0)
            return;
        const compute = () => {
            // 已经滚到底部：高亮最后一个 section
            if (root.scrollTop + root.clientHeight >= root.scrollHeight - 4) {
                const last = sections[sections.length - 1];
                if (last?.id)
                    setActiveId(last.id);
                return;
            }
            const rootRect = root.getBoundingClientRect();
            const trigger = rootRect.top + 80;
            let current = sections[0];
            for (const el of sections) {
                const top = el.getBoundingClientRect().top;
                if (top <= trigger)
                    current = el;
                else
                    break;
            }
            if (current?.id)
                setActiveId(current.id);
        };
        compute();
        root.addEventListener('scroll', compute, { passive: true });
        const ro = new ResizeObserver(compute);
        ro.observe(root);
        return () => {
            root.removeEventListener('scroll', compute);
            ro.disconnect();
        };
    }, [depKey]);
    return [activeId, setActiveId];
}
