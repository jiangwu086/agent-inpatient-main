import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Card, Table, Tag, Space, Button, Select, Typography } from 'antd';
import { PlayCircleOutlined } from '@ant-design/icons';
import { patients } from '@/mock';
import { RiskTag } from '@/components/RiskTag';
import { PageContainer } from '@/components/PageContainer';
const { Text } = Typography;
export default function MonitoringList() {
    const tasks = patients
        .filter((p) => p.aiAlerts > 0)
        .map((p, i) => ({
        id: 8000 + i, patient: p,
        taskTitle: p.aiAlerts > 1 ? `${p.aiAlerts} 条 AI 监护提示` : `1 条 AI 监护提示`,
        cohortName: p.deptName.includes('ICU') ? '心内 ICU 在院' : 'eGFR<60 + 抗菌药物',
        assignedAt: '今日 08:00',
        sla: p.riskLevel === 'high' ? '2h 内' : '24h 内',
    }));
    const columns = [
        { title: '风险', width: 80, render: (_, row) => _jsx(RiskTag, { level: row.patient.riskLevel }) },
        {
            title: '患者', render: (_, row) => (_jsxs(Space, { direction: "vertical", size: 0, children: [_jsx("strong", { children: row.patient.name }), _jsxs(Text, { type: "secondary", style: { fontSize: 12 }, children: ["\u5E8A ", row.patient.bedNo, " \u00B7 ", row.patient.deptName] })] })),
        },
        { title: '任务', dataIndex: 'taskTitle', render: (v) => _jsx(Tag, { color: "processing", children: v }) },
        { title: '来源群组', dataIndex: 'cohortName' },
        { title: '分配时间', dataIndex: 'assignedAt' },
        { title: 'SLA', dataIndex: 'sla', render: (v) => _jsx(Tag, { children: v }) },
        {
            title: '操作', width: 160,
            render: (_, row) => (_jsxs(Space, { children: [_jsx(Button, { type: "primary", size: "small", children: "\u5904\u7406" }), _jsx(Button, { size: "small", children: "\u5FFD\u7565" })] })),
        },
    ];
    return (_jsx(PageContainer, { title: "\u7528\u836F\u76D1\u62A4", extra: _jsx(Button, { type: "primary", icon: _jsx(PlayCircleOutlined, {}), children: "\u6279\u91CF\u6267\u884C\u7FA4\u7EC4" }), children: _jsxs(Card, { children: [_jsxs(Space, { style: { marginBottom: 16 }, children: [_jsx(Select, { defaultValue: "all", style: { width: 130 }, options: [
                                { value: 'all', label: '所有风险' },
                                { value: 'high', label: '高危' },
                                { value: 'medium', label: '中危' },
                            ] }), _jsx(Select, { defaultValue: "all", style: { width: 180 }, options: [
                                { value: 'all', label: '所有群组' },
                                { value: 'icu', label: '心内 ICU 在院' },
                                { value: 'egfr', label: 'eGFR<60 + 抗菌药物' },
                            ] }), _jsx(Select, { defaultValue: "pending", style: { width: 130 }, options: [
                                { value: 'pending', label: '待处理' },
                                { value: 'handled', label: '已处理' },
                                { value: 'dismissed', label: '已忽略' },
                            ] })] }), _jsx(Table, { dataSource: tasks, columns: columns, rowKey: "id", size: "middle", pagination: { pageSize: 20 } })] }) }));
}
