import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Tag } from 'antd';
const config = {
    high: { color: '#f5222d', label: '高危', icon: '🔴' },
    medium: { color: '#fa8c16', label: '中危', icon: '🟠' },
    low: { color: '#fadb14', label: '关注', icon: '🟡' },
    normal: { color: '#52c41a', label: '正常', icon: '🟢' },
};
export function RiskTag({ level, size = 'default' }) {
    const c = config[level];
    return (_jsxs(Tag, { color: c.color, style: { fontSize: size === 'small' ? 11 : 12, margin: 0 }, children: [_jsx("span", { style: { marginRight: 4 }, children: c.icon }), c.label] }));
}
