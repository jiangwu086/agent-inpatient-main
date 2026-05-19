import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Layout, Space, Avatar, Dropdown, Badge, Select } from 'antd';
import { BellOutlined, MessageOutlined, UserOutlined, LogoutOutlined, SettingOutlined, BankOutlined, EnvironmentOutlined, SwapOutlined, } from '@ant-design/icons';
import { currentUser, currentHospital } from '@/mock';
import { roleProfiles } from '@/mock/roles';
import { useRoleStore, useCurrentRole } from '@/stores/role';
const { Header: AntHeader } = Layout;
export function AppHeader() {
    const setRole = useRoleStore((s) => s.setRole);
    const currentRole = useCurrentRole();
    const dropdownItems = [
        {
            key: 'info',
            type: 'group',
            label: (_jsxs("div", { style: { padding: '8px 4px', minWidth: 220 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }, children: [_jsx(Avatar, { size: 36, style: {
                                    background: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)',
                                    fontSize: 14, fontWeight: 600,
                                }, children: currentUser.displayName.charAt(0) }), _jsxs("div", { style: { lineHeight: 1.3 }, children: [_jsx("div", { style: { fontSize: 13, fontWeight: 600, color: '#09090b' }, children: currentUser.displayName }), _jsx("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: currentUser.username })] })] }), _jsxs("div", { style: {
                            padding: '8px 10px', background: '#fafaf9', borderRadius: 5,
                            border: '1px solid rgba(9,9,11,0.06)',
                            display: 'flex', flexDirection: 'column', gap: 6,
                        }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#3f3f46' }, children: [_jsx(BankOutlined, { style: { color: '#71717a', fontSize: 11 } }), _jsx("span", { style: { color: '#a1a1aa' }, children: "\u533B\u9662" }), _jsx("span", { style: { fontWeight: 500, color: '#09090b', marginLeft: 'auto' }, children: currentHospital.name })] }), _jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#3f3f46' }, children: [_jsx(EnvironmentOutlined, { style: { color: '#71717a', fontSize: 11 } }), _jsx("span", { style: { color: '#a1a1aa' }, children: "\u79D1\u5BA4" }), _jsx("span", { style: { fontWeight: 500, color: '#09090b', marginLeft: 'auto' }, children: currentUser.primaryDeptName })] }), _jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#3f3f46' }, children: [_jsx(UserOutlined, { style: { color: '#71717a', fontSize: 11 } }), _jsx("span", { style: { color: '#a1a1aa' }, children: "\u6743\u9650" }), _jsx("span", { style: { fontWeight: 500, color: '#09090b', marginLeft: 'auto' }, children: currentUser.roles.map((r) => r === 'pharmacist' ? '药师' : r === 'admin' ? '管理员' : r).join(' / ') })] })] }), _jsxs("div", { style: { marginTop: 10 }, children: [_jsxs("div", { style: { fontSize: 10, color: '#a1a1aa', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }, children: [_jsx(SwapOutlined, { style: { fontSize: 10 } }), "\u5DE5\u4F5C\u573A\u666F"] }), _jsx(Select, { value: currentRole.id, onChange: (v) => setRole(v), style: { width: '100%' }, options: roleProfiles.map((r) => ({ value: r.id, label: r.name })), optionRender: (opt) => {
                                    const r = roleProfiles.find((x) => x.id === opt.value);
                                    if (!r)
                                        return null;
                                    return (_jsxs("div", { style: { padding: '2px 0' }, children: [_jsx("div", { style: { fontSize: 12, fontWeight: 600, color: '#09090b' }, children: r.name }), _jsx("div", { style: { fontSize: 10, color: '#71717a', marginTop: 2, lineHeight: 1.4 }, children: r.description })] }));
                                }, dropdownStyle: { minWidth: 320 } }), _jsxs("div", { style: { fontSize: 10, color: '#71717a', marginTop: 4, lineHeight: 1.5 }, children: ["\u5F53\u524D scope: ", _jsx("strong", { style: { color: '#09090b' }, children: currentRole.scope.label }), currentRole.scope.detail && _jsxs("span", { style: { color: '#a1a1aa' }, children: [" \u00B7 ", currentRole.scope.detail] })] })] })] })),
        },
        { type: 'divider' },
        { key: 'profile', icon: _jsx(UserOutlined, {}), label: '个人设置' },
        { key: 'settings', icon: _jsx(SettingOutlined, {}), label: '偏好' },
        { type: 'divider' },
        { key: 'logout', icon: _jsx(LogoutOutlined, {}), label: '退出登录', danger: true },
    ];
    return (_jsxs(AntHeader, { style: {
            padding: '0 20px',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            background: '#fafaf9',
            boxShadow: 'none',
            position: 'relative',
            zIndex: 10,
        }, children: [_jsx("div", { style: { width: 232 } }), _jsxs(Space, { size: 16, children: [_jsx(Badge, { count: 5, size: "small", offset: [-2, 4], children: _jsx(BellOutlined, { style: { fontSize: 16, color: '#3f3f46', cursor: 'pointer' } }) }), _jsx(Badge, { count: 2, size: "small", offset: [-2, 4], children: _jsx(MessageOutlined, { style: { fontSize: 16, color: '#3f3f46', cursor: 'pointer' } }) }), _jsx("div", { style: { width: 1, height: 18, background: 'rgba(9,9,11,0.08)' } }), _jsx(Dropdown, { menu: { items: dropdownItems }, placement: "bottomRight", trigger: ['click'], children: _jsxs(Space, { size: 8, style: { cursor: 'pointer' }, children: [_jsx(Avatar, { size: 26, style: {
                                        background: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)',
                                        fontSize: 11, fontWeight: 600,
                                    }, children: currentUser.displayName.charAt(0) }), _jsx("span", { style: { fontSize: 13, fontWeight: 500, color: '#09090b' }, children: currentUser.displayName })] }) })] })] }));
}
