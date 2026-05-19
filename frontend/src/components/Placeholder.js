import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Empty, Card } from 'antd';
import { PageContainer } from './PageContainer';
export function PlaceholderPage({ title, description }) {
    return (_jsx(PageContainer, { title: title, children: _jsx(Card, { children: _jsx(Empty, { image: "https://gw.alipayobjects.com/zos/antfincdn/ZHrcdLPrvN/empty.svg", description: _jsxs("span", { children: [_jsx("strong", { children: title }), " \u9875\u9762\u5EFA\u8BBE\u4E2D", _jsx("br", {}), _jsx("span", { style: { color: '#00000073' }, children: description ?? '将在 V2/V3 阶段完成' })] }) }) }) }));
}
