import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Tabs, Form, Input, Select, Switch, Space, Button, InputNumber } from 'antd';
import { SaveOutlined, ApiOutlined, RobotOutlined, BellOutlined, SafetyOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, KeyValue, Section } from '@/components/ui';
export default function Settings() {
    return (_jsxs("div", { children: [_jsx(PageTitle, { eyebrow: "\u7CFB\u7EDF", title: "\u7CFB\u7EDF\u8BBE\u7F6E", description: "LLM \u6A21\u578B \u00B7 Skill \u7CFB\u7EDF\u5BF9\u63A5 \u00B7 \u901A\u77E5\u901A\u9053 \u00B7 \u7B49\u4FDD\u5408\u89C4\u914D\u7F6E", action: _jsx(Button, { type: "primary", icon: _jsx(SaveOutlined, {}), children: "\u4FDD\u5B58\u5168\u90E8" }) }), _jsx(Surface, { padding: 0, children: _jsx(Tabs, { defaultActiveKey: "llm", tabBarStyle: { padding: '0 20px', margin: 0 }, items: [
                        {
                            key: 'llm', label: _jsxs(Space, { children: [_jsx(RobotOutlined, {}), " LLM \u6A21\u578B"] }),
                            children: (_jsxs("div", { style: { padding: '0 20px 20px' }, children: [_jsx(Section, { title: "\u4E3B\u63A8\u7406\u670D\u52A1", children: _jsxs(Form, { layout: "vertical", initialValues: {
                                                provider: 'vllm', endpoint: 'http://10.10.5.40:8000/v1', model: 'Qwen2.5-32B', tempDefault: 0.2, maxTokens: 2000,
                                            }, children: [_jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }, children: [_jsx(Form.Item, { label: "\u63A8\u7406\u540E\u7AEF", name: "provider", children: _jsx(Select, { options: [
                                                                    { value: 'vllm', label: 'vLLM (NVIDIA)' },
                                                                    { value: 'mindie', label: 'MindIE (昇腾)' },
                                                                    { value: 'openai', label: 'OpenAI 兼容 API' },
                                                                ] }) }), _jsx(Form.Item, { label: "\u6A21\u578B", name: "model", children: _jsx(Select, { options: [
                                                                    { value: 'Qwen2.5-32B', label: 'Qwen2.5-32B-Instruct' },
                                                                    { value: 'Qwen2.5-72B', label: 'Qwen2.5-72B-Instruct' },
                                                                    { value: 'DeepSeek-V3', label: 'DeepSeek-V3' },
                                                                ] }) })] }), _jsx(Form.Item, { label: "Endpoint URL", name: "endpoint", children: _jsx(Input, { style: { fontFamily: "'JetBrains Mono'" } }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }, children: [_jsx(Form.Item, { label: "\u9ED8\u8BA4 Temperature", name: "tempDefault", children: _jsx(InputNumber, { min: 0, max: 2, step: 0.1, style: { width: '100%' } }) }), _jsx(Form.Item, { label: "\u9ED8\u8BA4 Max Tokens", name: "maxTokens", children: _jsx(InputNumber, { min: 500, max: 8000, style: { width: '100%' } }) }), _jsx(Form.Item, { label: "\u72B6\u6001", children: _jsx(StatusPill, { tone: "success", dot: true, children: "\u5728\u7EBF \u00B7 4 GPU" }) })] })] }) }), _jsxs(Section, { title: "\u5D4C\u5165\u6A21\u578B", children: [_jsx(KeyValue, { label: "Embedding Model", mono: true, children: "bge-m3" }), _jsx(KeyValue, { label: "\u5411\u91CF\u7EF4\u5EA6", mono: true, children: "1024" }), _jsx(KeyValue, { label: "\u90E8\u7F72\u5F62\u5F0F", children: "\u672C\u5730 ONNX" })] })] })),
                        },
                        {
                            key: 'skill', label: _jsxs(Space, { children: [_jsx(ApiOutlined, {}), " Skill \u7CFB\u7EDF\u5BF9\u63A5"] }),
                            children: (_jsx("div", { style: { padding: '0 20px 20px' }, children: _jsx(Section, { title: "\u5916\u90E8 Skill \u7CFB\u7EDF", children: _jsxs(Form, { layout: "vertical", initialValues: {
                                            url: 'https://skill.chocwell.cn/api/v1', authMethod: 'hmac', timeout: 300, enabled: true,
                                        }, children: [_jsx(Form.Item, { label: "Skill \u7CFB\u7EDF URL", name: "url", children: _jsx(Input, { style: { fontFamily: "'JetBrains Mono'" } }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }, children: [_jsx(Form.Item, { label: "\u9274\u6743\u65B9\u5F0F", name: "authMethod", children: _jsx(Select, { options: [{ value: 'hmac', label: 'HMAC-SHA256' }, { value: 'bearer', label: 'Bearer Token' }] }) }), _jsx(Form.Item, { label: "\u9ED8\u8BA4\u8D85\u65F6 (\u79D2)", name: "timeout", children: _jsx(InputNumber, { min: 30, max: 3600, style: { width: '100%' } }) }), _jsx(Form.Item, { label: "\u542F\u7528", name: "enabled", valuePropName: "checked", children: _jsx(Switch, {}) })] }), _jsx(Form.Item, { label: "HMAC Secret", children: _jsx(Input.Password, { value: "*****************", readOnly: true, addonAfter: _jsx(Button, { type: "link", size: "small", style: { padding: 0 }, children: "\u8F6E\u6362" }) }) })] }) }) })),
                        },
                        {
                            key: 'notif', label: _jsxs(Space, { children: [_jsx(BellOutlined, {}), " \u901A\u77E5\u901A\u9053"] }),
                            children: (_jsx("div", { style: { padding: '0 20px 20px' }, children: _jsx(Section, { title: "\u901A\u9053\u914D\u7F6E", children: [
                                        { type: '站内消息', enabled: true, info: '即时' },
                                        { type: '短信 SMS', enabled: true, info: '阿里云短信 · 月配额 50000 条' },
                                        { type: '邮件', enabled: false, info: '院内 SMTP · 未配置' },
                                        { type: '微信公众号', enabled: true, info: '协和医院服务号' },
                                    ].map((c) => (_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px dashed #f1f5f9' }, children: [_jsxs("div", { children: [_jsx("strong", { style: { fontSize: 13 }, children: c.type }), _jsx("div", { style: { fontSize: 11, color: '#94a3b8', marginTop: 2 }, children: c.info })] }), _jsx(Switch, { defaultChecked: c.enabled })] }, c.type))) }) })),
                        },
                        {
                            key: 'security', label: _jsxs(Space, { children: [_jsx(SafetyOutlined, {}), " \u5B89\u5168"] }),
                            children: (_jsxs("div", { style: { padding: '0 20px 20px' }, children: [_jsxs(Section, { title: "\u5BC6\u7801\u7B56\u7565", subtitle: "\u7B49\u4FDD\u4E09\u7EA7\u8981\u6C42", children: [_jsx(KeyValue, { label: "\u6700\u77ED\u5BC6\u7801\u957F\u5EA6", mono: true, children: "8 \u4F4D" }), _jsx(KeyValue, { label: "\u5FC5\u987B\u5305\u542B", children: "\u5927\u5C0F\u5199 + \u6570\u5B57 + \u7279\u6B8A\u5B57\u7B26" }), _jsx(KeyValue, { label: "\u5931\u8D25\u9501\u5B9A", mono: true, children: "5 \u6B21\u5931\u8D25 / 30 \u5206\u949F" }), _jsx(KeyValue, { label: "\u5F3A\u5236\u6539\u5BC6", mono: true, children: "\u9996\u6B21\u767B\u5F55 + 90 \u5929" })] }), _jsxs(Section, { title: "\u5BA1\u8BA1\u4E0E\u5408\u89C4", children: [_jsx(KeyValue, { label: "\u5BA1\u8BA1\u65E5\u5FD7\u4FDD\u7559", mono: true, children: "5 \u5E74" }), _jsx(KeyValue, { label: "\u6570\u636E\u52A0\u5BC6", children: "\u5B57\u6BB5\u7EA7 AES (\u8EAB\u4EFD\u8BC1 / \u7535\u8BDD / \u5730\u5740)" }), _jsx(KeyValue, { label: "\u4F20\u8F93\u52A0\u5BC6", children: "TLS 1.3 (Nginx \u7EC8\u7ED3)" }), _jsx(KeyValue, { label: "\u4E0D\u53EF\u7BE1\u6539", children: "audit_log \u4EC5\u8FFD\u52A0\uFF0C\u7981 UPDATE/DELETE" })] })] })),
                        },
                    ] }) })] }));
}
