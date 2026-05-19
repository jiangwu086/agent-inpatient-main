import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Form, Input, Button, Card, Typography, Checkbox, Divider, message } from 'antd';
import { UserOutlined, LockOutlined, SafetyOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
const { Title, Text } = Typography;
export default function Login() {
    const navigate = useNavigate();
    return (_jsx("div", { style: {
            minHeight: '100vh',
            background: 'linear-gradient(135deg, #e6f4ff 0%, #d6e4ff 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
        }, children: _jsxs(Card, { style: { width: 420, boxShadow: '0 6px 24px rgba(0,21,41,.12)' }, bodyStyle: { padding: 36 }, children: [_jsxs("div", { style: { textAlign: 'center', marginBottom: 28 }, children: [_jsx("div", { style: { fontSize: 40, marginBottom: 8 }, children: "\uD83C\uDFE5" }), _jsx(Title, { level: 3, style: { margin: 0 }, children: "\u9662\u5185 AI \u7CFB\u7EDF" }), _jsx(Text, { type: "secondary", children: "\u836F\u5E08\u5DE5\u4F5C\u5E73\u53F0" })] }), _jsxs(Form, { onFinish: () => {
                        message.success('登录成功');
                        navigate('/dashboard');
                    }, initialValues: { username: 'admin', password: 'admin123', captcha: 'AB12' }, children: [_jsx(Form.Item, { name: "username", rules: [{ required: true, message: '请输入用户名' }], children: _jsx(Input, { prefix: _jsx(UserOutlined, {}), placeholder: "\u624B\u673A\u53F7 / \u5DE5\u53F7", size: "large" }) }), _jsx(Form.Item, { name: "password", rules: [{ required: true, message: '请输入密码' }], children: _jsx(Input.Password, { prefix: _jsx(LockOutlined, {}), placeholder: "\u5BC6\u7801", size: "large" }) }), _jsx(Form.Item, { name: "captcha", rules: [{ required: true, message: '请输入验证码' }], children: _jsx(Input, { prefix: _jsx(SafetyOutlined, {}), placeholder: "\u9A8C\u8BC1\u7801", size: "large", suffix: _jsx("div", { style: {
                                        background: '#1677ff', color: 'white', padding: '2px 12px',
                                        borderRadius: 4, letterSpacing: 4, fontWeight: 600,
                                    }, children: "AB12" }) }) }), _jsx(Form.Item, { children: _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between' }, children: [_jsx(Checkbox, { children: "\u8BB0\u4F4F\u6211" }), _jsx("a", { children: "\u5FD8\u8BB0\u5BC6\u7801?" })] }) }), _jsx(Button, { type: "primary", htmlType: "submit", size: "large", block: true, children: "\u767B\u5F55" }), _jsx(Divider, { plain: true, style: { fontSize: 12, color: '#999' }, children: "\u5176\u4ED6\u65B9\u5F0F" }), _jsx(Button, { block: true, children: "\u4F7F\u7528 \u9662\u5185 SSO \u767B\u5F55" })] }), _jsx("div", { style: { textAlign: 'center', marginTop: 24, fontSize: 12, color: '#999' }, children: "\u00A9 2026 chocwell \u00B7 \u7B49\u4FDD\u4E09\u7EA7 \u00B7 \u9690\u79C1\u653F\u7B56" })] }) }));
}
