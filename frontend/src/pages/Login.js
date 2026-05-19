import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Form, Input, Button, Checkbox, message } from 'antd';
import { useNavigate } from 'react-router-dom';
export default function Login() {
    const navigate = useNavigate();
    return (_jsxs("div", { style: { minHeight: '100vh', display: 'grid', gridTemplateColumns: '1fr 1fr', background: '#fafaf9' }, children: [_jsxs("div", { style: {
                    background: '#0f172a',
                    color: '#f8fafc',
                    padding: '48px 56px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    position: 'relative',
                    overflow: 'hidden',
                }, children: [_jsx("div", { style: {
                            position: 'absolute', top: -100, right: -100, width: 400, height: 400,
                            borderRadius: '50%',
                            background: 'radial-gradient(circle, rgba(37, 99, 235, 0.15) 0%, transparent 70%)',
                            pointerEvents: 'none',
                        } }), _jsx("div", { style: {
                            position: 'absolute', bottom: -80, left: -80, width: 280, height: 280,
                            background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.08), transparent)',
                            transform: 'rotate(35deg)',
                            pointerEvents: 'none',
                        } }), _jsx("div", { style: { position: 'relative' }, children: _jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }, children: [_jsx("div", { style: {
                                        width: 32, height: 32, borderRadius: 6,
                                        background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontFamily: "'JetBrains Mono', monospace",
                                        fontSize: 16, fontWeight: 600,
                                    }, children: "cw" }), _jsx("span", { style: { fontSize: 12, color: '#94a3b8', letterSpacing: '0.1em', textTransform: 'uppercase' }, children: "chocwell" })] }) }), _jsxs("div", { style: { position: 'relative' }, children: [_jsx("div", { style: {
                                    fontSize: 11, fontWeight: 600, letterSpacing: '0.2em',
                                    textTransform: 'uppercase', color: '#93c5fd', marginBottom: 20,
                                }, children: "\u836F\u5B66\u667A\u80FD\u4F53\u5E73\u53F0" }), _jsxs("h1", { style: {
                                    margin: 0, fontSize: 44, fontWeight: 600, letterSpacing: '-0.025em',
                                    lineHeight: 1.1, color: '#f8fafc',
                                }, children: ["\u9662\u5185 AI \u7CFB\u7EDF", _jsx("br", {}), _jsx("span", { style: { color: '#93c5fd' }, children: "\u7CBE\u51C6 \u00B7 \u5B89\u5168 \u00B7 \u9AD8\u6548" })] }), _jsxs("p", { style: {
                                    margin: '24px 0 0', fontSize: 15, lineHeight: 1.7, color: '#cbd5e1',
                                    maxWidth: 440,
                                }, children: ["37 \u4E2A\u836F\u5B66\u667A\u80FD\u4F53\u8986\u76D6\u5165\u9662\u3001\u9662\u4E2D\u3001\u51FA\u9662\u3001\u9662\u5916\u5168\u6D41\u7A0B\u3002", _jsx("br", {}), "\u4ECE\u533B\u5631\u5BA1\u6838\u3001\u7528\u836F\u76D1\u62A4\uFF0C\u5230\u51FA\u9662\u6559\u80B2\u3001\u6162\u75C5\u968F\u8BBF\u3002"] })] }), _jsxs("div", { style: { position: 'relative', display: 'flex', gap: 32 }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: "\u5408\u89C4" }), _jsx("div", { style: { marginTop: 4, fontSize: 13, color: '#cbd5e1', fontWeight: 500 }, children: "\u7B49\u4FDD\u4E09\u7EA7" })] }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: "\u90E8\u7F72" }), _jsx("div", { style: { marginTop: 4, fontSize: 13, color: '#cbd5e1', fontWeight: 500 }, children: "\u7EAF\u79C1\u6709\u5316" })] }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: "\u652F\u6301" }), _jsx("div", { style: { marginTop: 4, fontSize: 13, color: '#cbd5e1', fontWeight: 500 }, children: "\u4FE1\u521B\u9002\u914D" })] })] })] }), _jsx("div", { style: {
                    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 56,
                }, children: _jsxs("div", { style: { width: '100%', maxWidth: 380 }, children: [_jsxs("div", { style: { marginBottom: 36 }, children: [_jsx("div", { style: {
                                        fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
                                        textTransform: 'uppercase', color: '#2563eb', marginBottom: 8,
                                    }, children: "welcome back" }), _jsx("h2", { style: {
                                        margin: 0, fontSize: 28, fontWeight: 600, letterSpacing: '-0.02em',
                                        color: '#0f172a',
                                    }, children: "\u767B\u5F55\u5DE5\u4F5C\u53F0" }), _jsx("p", { style: { margin: '8px 0 0', fontSize: 13, color: '#64748b' }, children: "\u4F7F\u7528\u5DE5\u53F7\u6216\u624B\u673A\u53F7\u767B\u5F55\uFF0C\u672A\u6CE8\u518C\u8BF7\u8054\u7CFB\u4FE1\u606F\u79D1" })] }), _jsxs(Form, { layout: "vertical", initialValues: { username: 'admin', password: 'admin123', captcha: 'AB12' }, onFinish: () => {
                                message.success('登录成功');
                                navigate('/dashboard');
                            }, children: [_jsx(Form.Item, { label: _jsx(Label, { children: "\u5DE5\u53F7 / \u624B\u673A\u53F7" }), name: "username", rules: [{ required: true }], children: _jsx(Input, { size: "large", placeholder: "\u8BF7\u8F93\u5165\u5DE5\u53F7\u6216\u624B\u673A\u53F7", autoComplete: "username" }) }), _jsx(Form.Item, { label: _jsx(Label, { children: "\u5BC6\u7801" }), name: "password", rules: [{ required: true }], children: _jsx(Input.Password, { size: "large", placeholder: "\u8BF7\u8F93\u5165\u5BC6\u7801", autoComplete: "current-password" }) }), _jsx(Form.Item, { label: _jsx(Label, { children: "\u9A8C\u8BC1\u7801" }), name: "captcha", rules: [{ required: true }], children: _jsx(Input, { size: "large", placeholder: "\u8BF7\u8F93\u5165\u9A8C\u8BC1\u7801", suffix: _jsx("span", { style: {
                                                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                                width: 80, height: 28, borderRadius: 4,
                                                background: '#0f172a', color: '#93c5fd',
                                                fontFamily: "'JetBrains Mono', monospace", fontWeight: 600, letterSpacing: '0.2em',
                                            }, children: "AB12" }) }) }), _jsx(Form.Item, { children: _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, children: [_jsx(Checkbox, { style: { fontSize: 13 }, children: "\u8BB0\u4F4F\u6211" }), _jsx("a", { style: { fontSize: 13, color: '#2563eb' }, children: "\u5FD8\u8BB0\u5BC6\u7801\uFF1F" })] }) }), _jsx(Button, { type: "primary", htmlType: "submit", size: "large", block: true, style: { height: 44, fontWeight: 500 }, children: "\u767B \u5F55" }), _jsxs("div", { style: {
                                        margin: '24px 0', display: 'flex', alignItems: 'center', gap: 12,
                                        fontSize: 11, color: '#94a3b8', letterSpacing: '0.05em',
                                    }, children: [_jsx("div", { style: { flex: 1, height: 1, background: '#e2e8f0' } }), _jsx("span", { style: { textTransform: 'uppercase' }, children: "\u5176\u4ED6\u65B9\u5F0F" }), _jsx("div", { style: { flex: 1, height: 1, background: '#e2e8f0' } })] }), _jsx(Button, { size: "large", block: true, style: { height: 44, fontWeight: 500 }, children: "\u4F7F\u7528 \u9662\u5185 SSO\uFF08AD/LDAP\uFF09\u767B\u5F55" })] }), _jsxs("div", { style: {
                                marginTop: 48, paddingTop: 20, borderTop: '1px solid #e2e8f0',
                                display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94a3b8',
                            }, children: [_jsx("span", { children: "\u00A9 2026 chocwell \u00B7 \u82CFICP\u5907XXXXX" }), _jsx("span", { children: "\u7248\u672C v0.1.0 \u00B7 \u534F\u548C\u533B\u9662" })] })] }) })] }));
}
function Label({ children }) {
    return _jsx("span", { style: { fontSize: 12, fontWeight: 500, color: '#475569', letterSpacing: '0.005em' }, children: children });
}
