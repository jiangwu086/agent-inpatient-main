import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Card, Table, Tag, Space, Button, Input, Select, Avatar, Typography } from 'antd';
import { SearchOutlined, UserOutlined, ExportOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { patients } from '@/mock';
import { RiskTag } from '@/components/RiskTag';
import { PageContainer } from '@/components/PageContainer';
const { Text } = Typography;
export default function PatientList() {
    const navigate = useNavigate();
    const [search, setSearch] = useState('');
    const [dept, setDept] = useState('心血管内科');
    const filtered = patients.filter((p) => (!search || p.name.includes(search) || p.mrn.includes(search) || p.bedNo.includes(search)) &&
        (!dept || dept === '全部' || p.deptName.includes(dept)));
    const stats = {
        total: filtered.length,
        high: filtered.filter((p) => p.riskLevel === 'high').length,
        medium: filtered.filter((p) => p.riskLevel === 'medium').length,
    };
    const columns = [
        {
            title: '床位', dataIndex: 'bedNo', width: 80,
            render: (v) => _jsx(Tag, { children: v }),
        },
        {
            title: '患者', dataIndex: 'name', width: 180,
            render: (_, p) => (_jsxs(Space, { children: [_jsx(Avatar, { icon: _jsx(UserOutlined, {}), size: "small", style: { background: p.gender === 'male' ? '#1677ff' : '#eb2f96' } }), _jsx("a", { onClick: () => navigate(`/patients/${p.id}`), children: p.name }), p.tags.includes('新入院') && _jsx(Tag, { color: "processing", children: "\u65B0" })] })),
        },
        { title: '年龄', dataIndex: 'age', width: 60 },
        { title: '性别', dataIndex: 'gender', width: 60, render: (g) => g === 'male' ? '男' : '女' },
        {
            title: '入院日', dataIndex: 'admittedAt', width: 110,
            render: (v) => v.substring(5, 10),
        },
        { title: '住院天数', dataIndex: 'lengthOfStayDays', width: 80 },
        { title: '主要诊断', dataIndex: 'primaryDiagnosis', ellipsis: true },
        {
            title: '风险', dataIndex: 'riskLevel', width: 100,
            render: (level) => _jsx(RiskTag, { level: level }),
        },
        {
            title: 'AI 提示', dataIndex: 'aiAlerts', width: 110,
            render: (n) => n > 0 ? _jsxs(Tag, { color: "orange", children: [n, " \u6761\u9884\u8B66"] }) : _jsx(Text, { type: "secondary", children: "\u2014" }),
        },
        {
            title: '操作', width: 100,
            render: (_, p) => (_jsx("a", { onClick: () => navigate(`/patients/${p.id}`), children: "\u67E5\u770B" })),
        },
    ];
    return (_jsx(PageContainer, { title: "\u6211\u7684\u60A3\u8005", extra: _jsx(Button, { type: "primary", icon: _jsx(UserOutlined, {}), children: "\u5173\u6CE8\u60A3\u8005" }), children: _jsxs(Card, { children: [_jsxs(Space, { style: { marginBottom: 16 }, size: 12, children: [_jsx(Select, { value: dept, onChange: setDept, style: { width: 160 }, options: [
                                { value: '全部', label: '所有科室' },
                                { value: '心血管内科', label: '心血管内科' },
                                { value: '肾内科', label: '肾内科' },
                                { value: 'ICU', label: 'ICU' },
                            ] }), _jsx(Select, { defaultValue: "all", style: { width: 140 }, options: [
                                { value: 'all', label: '所有病房' },
                                { value: 'icu', label: 'ICU 病房' },
                                { value: 'normal', label: '普通病房' },
                            ] }), _jsx(Select, { defaultValue: "7d", style: { width: 140 }, options: [
                                { value: '7d', label: '近 7 天入院' },
                                { value: '30d', label: '近 30 天入院' },
                                { value: 'all', label: '所有在院' },
                            ] }), _jsx(Select, { defaultValue: "all", style: { width: 120 }, options: [
                                { value: 'all', label: '所有风险' },
                                { value: 'high', label: '高危' },
                                { value: 'medium', label: '中危' },
                            ] }), _jsx(Input, { placeholder: "\u59D3\u540D / \u75C5\u6848\u53F7 / \u5E8A\u53F7", prefix: _jsx(SearchOutlined, {}), value: search, onChange: (e) => setSearch(e.target.value), style: { width: 220 }, allowClear: true })] }), _jsxs("div", { style: { marginBottom: 12, color: '#666' }, children: ["\u5171 ", _jsx("strong", { children: stats.total }), " \u4EBA \u00B7 \u9AD8\u5371 ", _jsx("strong", { style: { color: '#f5222d' }, children: stats.high }), " \u00B7 \u4E2D\u5371 ", _jsx("strong", { style: { color: '#fa8c16' }, children: stats.medium })] }), _jsx(Table, { rowSelection: { type: 'checkbox' }, dataSource: filtered, columns: columns, rowKey: "id", size: "middle", pagination: { pageSize: 20, showSizeChanger: true } }), _jsxs("div", { style: { marginTop: 16, display: 'flex', gap: 8 }, children: [_jsx(Button, { icon: _jsx(PlayCircleOutlined, {}), children: "\u8FD0\u884C\u667A\u80FD\u4F53" }), _jsx(Button, { children: "\u52A0\u5165\u7FA4\u7EC4" }), _jsx(Button, { icon: _jsx(ExportOutlined, {}), children: "\u5BFC\u51FA Excel" })] })] }) }));
}
