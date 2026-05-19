import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Card, Table, Tag, Space, Button, Progress, Typography } from 'antd';
import { PlusOutlined, EditOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '@/components/PageContainer';
const { Text } = Typography;
const mappings = [
    { id: 1, sourceName: '协和-HIS-主库', targetResource: 'patient', version: 12, status: 'active', coverage: 0.94, lastUpdated: '2026-05-18T08:30:00Z' },
    { id: 2, sourceName: '协和-HIS-主库', targetResource: 'encounter', version: 5, status: 'active', coverage: 0.98, lastUpdated: '2026-05-17T14:20:00Z' },
    { id: 3, sourceName: '协和-HIS-主库', targetResource: 'medication_request', version: 8, status: 'active', coverage: 0.91, lastUpdated: '2026-05-18T08:30:00Z' },
    { id: 4, sourceName: '协和-HIS-主库', targetResource: 'condition', version: 4, status: 'active', coverage: 0.96, lastUpdated: '2026-05-15T11:00:00Z' },
    { id: 5, sourceName: '协和-LIS-检验', targetResource: 'observation', version: 6, status: 'active', coverage: 0.93, lastUpdated: '2026-05-16T10:15:00Z' },
    { id: 6, sourceName: '协和-LIS-检验', targetResource: 'diagnostic_report', version: 2, status: 'draft', coverage: 0.78, lastUpdated: '2026-05-18T09:00:00Z' },
    { id: 7, sourceName: '协和-药库', targetResource: 'medication_administration', version: 1, status: 'draft', coverage: 0.62, lastUpdated: '2026-05-17T16:45:00Z' },
];
const resourceLabels = {
    patient: '患者',
    encounter: '就诊',
    condition: '诊断',
    medication_request: '医嘱',
    medication_administration: '给药执行',
    observation: '检验',
    diagnostic_report: '报告',
};
export default function MappingList() {
    const navigate = useNavigate();
    return (_jsx(PageContainer, { title: "Mapping \u914D\u7F6E", subtitle: "\u5B57\u6BB5\u6620\u5C04\u914D\u7F6E\uFF08\u6838\u5FC3 IP - \u6BCF\u5BB6\u533B\u9662\u5B9E\u65BD\u6210\u672C\u7684\u51B3\u5B9A\u56E0\u7D20\uFF09", extra: _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), children: "\u65B0\u5EFA Mapping" }), children: _jsx(Card, { children: _jsx(Table, { dataSource: mappings, rowKey: "id", pagination: false, columns: [
                    { title: '数据源', dataIndex: 'sourceName', render: (v) => _jsx("strong", { children: v }) },
                    {
                        title: '目标资源', dataIndex: 'targetResource',
                        render: (v) => _jsxs(Space, { children: [_jsx(Tag, { color: "blue", children: resourceLabels[v] ?? v }), _jsx(Text, { type: "secondary", style: { fontSize: 11 }, children: _jsx("code", { children: v }) })] }),
                    },
                    { title: '版本', dataIndex: 'version', width: 80, render: (v) => _jsxs(Tag, { children: ["v", v] }) },
                    {
                        title: '状态', dataIndex: 'status', width: 100,
                        render: (s) => _jsx(Tag, { color: s === 'active' ? 'success' : 'processing', children: s === 'active' ? '已发布' : '草稿' }),
                    },
                    {
                        title: '字段命中率', dataIndex: 'coverage', width: 200,
                        render: (v) => _jsx(Progress, { percent: Math.round(v * 100), size: "small", status: v > 0.9 ? 'success' : 'active' }),
                    },
                    {
                        title: '最后更新', dataIndex: 'lastUpdated', width: 160,
                        render: (v) => new Date(v).toLocaleString('zh-CN'),
                    },
                    {
                        title: '操作', width: 180,
                        render: (_, r) => (_jsxs(Space, { children: [_jsx(Button, { size: "small", type: "link", icon: _jsx(EditOutlined, {}), onClick: () => navigate(`/admin/mappings/${r.id}`), children: "\u7F16\u8F91" }), _jsx(Button, { size: "small", type: "link", children: "\u6D4B\u8BD5" }), _jsx(Button, { size: "small", type: "link", children: "\u5386\u53F2\u7248\u672C" })] })),
                    },
                ] }) }) }));
}
