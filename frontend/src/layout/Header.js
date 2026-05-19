import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Layout, Space, Avatar, Dropdown, Badge, Input, Tag } from 'antd';
import { BellOutlined, MessageOutlined, UserOutlined, LogoutOutlined, SettingOutlined, SearchOutlined, } from '@ant-design/icons';
import { currentUser, currentHospital } from '@/mock';
const { Header: AntHeader } = Layout;
export function AppHeader() {
    return (_jsxs(AntHeader, { style: {
            background: '#fff', padding: '0 24px',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            boxShadow: '0 1px 4px rgba(0,21,41,.08)', height: 56, lineHeight: '56px',
        }, children: [_jsxs(Space, { size: 20, align: "center", children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 18, fontWeight: 600 }, children: [_jsx("span", { style: { fontSize: 22 }, children: "\uD83C\uDFE5" }), _jsx("span", { children: "\u9662\u5185 AI \u7CFB\u7EDF" })] }), _jsxs(Tag, { color: "blue", style: { marginLeft: 8 }, children: [currentHospital.name, " \u00B7 ", currentUser.primaryDeptName] })] }), _jsx(Input, { prefix: _jsx(SearchOutlined, { style: { color: '#bbb' } }), placeholder: "\u641C\u7D22\u60A3\u8005 / \u667A\u80FD\u4F53 / \u75C5\u6848\u53F7...", style: { width: 360 }, allowClear: true }), _jsxs(Space, { size: 20, children: [_jsx(Badge, { count: 5, children: _jsx(BellOutlined, { style: { fontSize: 18, cursor: 'pointer' } }) }), _jsx(Badge, { count: 2, children: _jsx(MessageOutlined, { style: { fontSize: 18, cursor: 'pointer' } }) }), _jsx(Dropdown, { menu: {
                            items: [
                                { key: 'profile', icon: _jsx(UserOutlined, {}), label: '个人设置' },
                                { key: 'settings', icon: _jsx(SettingOutlined, {}), label: '偏好' },
                                { type: 'divider' },
                                { key: 'logout', icon: _jsx(LogoutOutlined, {}), label: '退出登录' },
                            ],
                        }, children: _jsxs(Space, { style: { cursor: 'pointer' }, children: [_jsx(Avatar, { style: { background: '#1677ff' }, children: currentUser.displayName.charAt(0) }), _jsx("span", { children: currentUser.displayName })] }) })] })] }));
}
