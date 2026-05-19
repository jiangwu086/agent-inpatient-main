import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Card, Table, Tag, Space, Button, Select, Typography, Badge } from 'antd';
import { ClockCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { prescriptionReviews } from '@/mock';
import { RiskTag } from '@/components/RiskTag';
import { PageContainer } from '@/components/PageContainer';
const { Text } = Typography;
export default function PrescriptionList() {
    const navigate = useNavigate();
    const pending = prescriptionReviews.filter((r) => r.reviewStatus === 'pending');
    const approved = prescriptionReviews.filter((r) => r.reviewStatus === 'approved');
    // 按风险等级排序
    const order = { high: 0, medium: 1, low: 2, normal: 3 };
    const sorted = [...pending].sort((a, b) => order[a.aiRiskLevel] - order[b.aiRiskLevel]);
    const columns = [
        {
            title: '#', dataIndex: 'aiRiskLevel', width: 80,
            render: (level) => _jsx(RiskTag, { level: level }),
        },
        {
            title: '患者', width: 160,
            render: (_, row) => (_jsxs(Space, { direction: "vertical", size: 0, children: [_jsx("strong", { children: row.patientName }), _jsxs(Text, { type: "secondary", style: { fontSize: 12 }, children: ["\u5E8A ", row.bedNo, " \u00B7 ", row.deptName] })] })),
        },
        {
            title: '医嘱', render: (_, row) => (_jsxs(Space, { direction: "vertical", size: 0, children: [_jsx("strong", { children: row.drugName }), " ", _jsx("span", { children: row.dosageText })] })),
        },
        { title: '开方医师', dataIndex: 'prescriberName', width: 100 },
        {
            title: 'AI 风险点', width: 280,
            render: (_, row) => row.aiFindings.length > 0 ? (_jsx(Space, { direction: "vertical", size: 2, children: row.aiFindings.slice(0, 2).map((f, i) => (_jsxs(Text, { style: { fontSize: 12 }, children: ["\u00B7 ", f.title] }, i))) })) : _jsx(Text, { type: "secondary", children: "\u65E0" }),
        },
        {
            title: '提交时间', dataIndex: 'submittedAt', width: 100,
            render: (v) => {
                const minsAgo = Math.floor((Date.now() - new Date(v).getTime()) / 60000);
                return _jsxs(Tag, { icon: _jsx(ClockCircleOutlined, {}), children: [minsAgo, " \u5206\u949F\u524D"] });
            },
        },
        {
            title: '操作', width: 130,
            render: (_, row) => (_jsx(Space, { children: _jsx(Button, { type: "primary", size: "small", onClick: () => navigate(`/prescription-review/${row.id}`), children: "\u5BA1\u67E5" }) })),
        },
    ];
    return (_jsx(PageContainer, { title: "\u5BA1\u65B9\u5DE5\u4F5C\u53F0", children: _jsxs(Card, { children: [_jsxs(Space, { style: { marginBottom: 16 }, children: [_jsx(Select, { defaultValue: "all", style: { width: 130 }, options: [
                                { value: 'all', label: '所有风险' },
                                { value: 'high', label: '高危' },
                                { value: 'medium', label: '中危' },
                            ] }), _jsx(Select, { defaultValue: "all", style: { width: 130 }, options: [
                                { value: 'all', label: '所有类型' },
                                { value: 'antibiotic', label: '抗菌药' },
                                { value: 'anticoagulant', label: '抗凝药' },
                            ] }), _jsx(Select, { defaultValue: "today", style: { width: 130 }, options: [
                                { value: 'today', label: '今日' },
                                { value: 'week', label: '本周' },
                            ] })] }), _jsxs(Space, { size: 24, style: { marginBottom: 16 }, children: [_jsx(Badge, { count: pending.length, color: "#f5222d", children: _jsx("span", { style: { padding: '4px 12px' }, children: "\u5F85\u5BA1\u65B9" }) }), _jsx(Badge, { count: 3, color: "#fa8c16", children: _jsx("span", { style: { padding: '4px 12px' }, children: "\u9000\u6539\u4E2D" }) }), _jsx(Badge, { count: approved.length, color: "#52c41a", children: _jsx("span", { style: { padding: '4px 12px' }, children: "\u4ECA\u65E5\u5DF2\u5BA1" }) })] }), _jsx(Table, { dataSource: sorted, columns: columns, rowKey: "id", size: "middle", pagination: { pageSize: 20 }, onRow: (row) => ({
                        onDoubleClick: () => navigate(`/prescription-review/${row.id}`),
                        style: { cursor: 'pointer' },
                    }) }), _jsxs("div", { style: { marginTop: 12, color: '#999', fontSize: 12 }, children: ["\u5FEB\u6377\u952E: ", _jsx(Tag, { children: "j" }), "/", _jsx(Tag, { children: "k" }), " \u4E0A\u4E0B\u6761 \u00B7", _jsx(Tag, { children: "Enter" }), " \u5BA1\u67E5 \u00B7", _jsx(Tag, { children: "y" }), "/", _jsx(Tag, { children: "n" }), "/", _jsx(Tag, { children: "r" }), " \u901A\u8FC7/\u9A73\u56DE/\u9000\u6539"] })] }) }));
}
