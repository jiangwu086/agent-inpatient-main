import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Breadcrumb, Typography, Space } from 'antd';
const { Title } = Typography;
export function PageContainer({ title, subtitle, breadcrumb, extra, children }) {
    return (_jsxs("div", { children: [breadcrumb && (_jsx(Breadcrumb, { style: { marginBottom: 12 }, items: breadcrumb.map((b) => ({ title: b.href ? _jsx("a", { href: b.href, children: b.title }) : b.title })) })), _jsxs("div", { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }, children: [_jsxs(Space, { direction: "vertical", size: 2, children: [_jsx(Title, { level: 3, style: { margin: 0 }, children: title }), subtitle && _jsx("span", { style: { color: '#00000073', fontSize: 13 }, children: subtitle })] }), extra && _jsx("div", { children: extra })] }), children] }));
}
