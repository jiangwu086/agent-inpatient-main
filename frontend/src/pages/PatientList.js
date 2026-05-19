import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// 患者列表 v5 · filter 改 Select 多选下拉 · 列宽优化
import { Space, Button, Input, Avatar, Tooltip, Table, Select } from 'antd';
import { SearchOutlined, ExportOutlined, PlayCircleOutlined, AlertOutlined, MedicineBoxOutlined, } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { patients } from '@/mock';
import { RiskBadge, StatusPill, Surface, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
function PatientCard({ p, navigate }) {
    const dayColor = p.lengthOfStayDays <= 1 ? '#2563eb' : p.lengthOfStayDays >= 7 ? '#d97706' : '#71717a';
    const medCount = (p.medications?.length ?? p.currentMedications?.length) ?? 0;
    return (_jsxs(Surface, { hoverable: true, onClick: () => navigate(`/patients/${p.id}`), padding: 12, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }, children: [_jsx(Avatar, { size: 32, style: {
                            background: p.gender === 'male' ? 'linear-gradient(135deg, #2563eb, #3b82f6)' : 'linear-gradient(135deg, #be185d, #ec4899)',
                            fontSize: 13, fontWeight: 600, flexShrink: 0,
                        }, children: p.name.charAt(0) }), _jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 6 }, children: [_jsx("h3", { style: { margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }, children: p.name }), _jsxs("span", { style: { fontSize: 11, color: '#71717a' }, children: [p.age, p.gender === 'male' ? '男' : '女'] }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }, children: p.bedNo })] }), _jsxs("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa', marginTop: 1 }, children: ["MRN ", p.mrn, " \u00B7 ", p.attendingPhysician] })] }), _jsx(RiskBadge, { level: p.riskLevel })] }), _jsx("div", { style: {
                    padding: '6px 10px', background: '#fafaf9', borderRadius: 5,
                    marginBottom: 8, fontSize: 12, color: '#3f3f46', lineHeight: 1.5,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }, children: p.primaryDiagnosis }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }, children: [_jsx(Tooltip, { title: "\u5165\u9662\u65E5\u671F \u00B7 \u4F4F\u9662\u5929\u6570", children: _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", color: '#71717a' }, children: [_jsx("span", { style: { color: '#3f3f46' }, children: p.admittedAt.substring(5, 10) }), _jsx("span", { style: { color: '#d4d4d8' }, children: " \u00B7 " }), _jsxs("span", { style: { color: dayColor, fontWeight: 500 }, children: ["D", p.lengthOfStayDays] })] }) }), _jsxs(Space, { size: 10, children: [medCount > 0 && (_jsx(Tooltip, { title: `在用 ${medCount} 种`, children: _jsxs(Space, { size: 3, style: { color: '#3f3f46' }, children: [_jsx(MedicineBoxOutlined, { style: { fontSize: 11 } }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11 }, children: medCount })] }) })), p.aiAlerts > 0 && (_jsx(Tooltip, { title: `AI 预警 ${p.aiAlerts} 条`, children: _jsxs(Space, { size: 3, style: { color: '#d97706' }, children: [_jsx(AlertOutlined, { style: { fontSize: 11 } }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, fontWeight: 600 }, children: p.aiAlerts })] }) })), (p.allergies?.length ?? 0) > 0 && (_jsx(Tooltip, { title: `过敏 ${(p.allergies ?? []).join('、')}`, children: _jsx("span", { style: { color: '#dc2626', fontWeight: 600 }, children: "\u8FC7\u654F" }) }))] })] })] }));
}
export default function PatientList() {
    const navigate = useNavigate();
    const [view, setView] = useViewMode('patients', 'list');
    const [search, setSearch] = useState('');
    const [risk, setRisk] = useState([]);
    const [dept, setDept] = useState([]);
    const [stage, setStage] = useState([]);
    const [tag, setTag] = useState([]);
    const [selected, setSelected] = useState([]);
    const filtered = patients.filter((p) => {
        if (search) {
            const s = search.toLowerCase();
            if (!p.name.toLowerCase().includes(s) && !p.mrn.includes(search) && !p.bedNo.includes(search))
                return false;
        }
        if (risk.length > 0 && !risk.includes(p.riskLevel))
            return false;
        if (dept.length > 0 && !dept.some((d) => p.deptName.includes(d)))
            return false;
        if (stage.length > 0) {
            const has = (k) => {
                if (k === 'new')
                    return p.lengthOfStayDays <= 1;
                if (k === 'long-stay')
                    return p.lengthOfStayDays >= 7;
                if (k === 'discharge')
                    return p.tags.includes('待出院');
                return false;
            };
            if (!stage.some(has))
                return false;
        }
        if (tag.length > 0) {
            const has = (k) => {
                if (k === 'with-alerts')
                    return p.aiAlerts > 0;
                if (k === 'allergic')
                    return (p.allergies?.length ?? 0) > 0;
                if (k === 'ckd')
                    return p.pastConditions?.some((c) => c.includes('CKD'));
                return false;
            };
            if (!tag.some(has))
                return false;
        }
        return true;
    });
    const stats = {
        total: patients.length,
        high: patients.filter((p) => p.riskLevel === 'high').length,
        medium: patients.filter((p) => p.riskLevel === 'medium').length,
        low: patients.filter((p) => p.riskLevel === 'low').length,
        normal: patients.filter((p) => p.riskLevel === 'normal').length,
    };
    const runMulti = () => navigate(`/runs/new?patients=${selected.join(',')}`);
    return (_jsxs("div", { children: [_jsxs("div", { style: {
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    marginBottom: 10, gap: 12, flexWrap: 'wrap',
                }, children: [_jsxs(Space, { size: 6, wrap: true, children: [_jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u98CE\u9669", value: risk, onChange: setRisk, style: { minWidth: 140 }, maxTagCount: "responsive", options: [
                                    { value: 'high', label: `高危 (${stats.high})` },
                                    { value: 'medium', label: `中危 (${stats.medium})` },
                                    { value: 'low', label: `关注 (${stats.low})` },
                                    { value: 'normal', label: `正常 (${stats.normal})` },
                                ] }), _jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u79D1\u5BA4", value: dept, onChange: setDept, style: { minWidth: 140 }, maxTagCount: "responsive", options: [
                                    { value: '心血管内科', label: `心血管内科 (${patients.filter((p) => p.deptName.includes('心血管内科')).length})` },
                                    { value: 'ICU', label: `ICU (${patients.filter((p) => p.deptName.includes('ICU')).length})` },
                                    { value: '肾内', label: '肾内 (0)' },
                                ] }), _jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u9636\u6BB5", value: stage, onChange: setStage, style: { minWidth: 140 }, maxTagCount: "responsive", options: [
                                    { value: 'new', label: `新入院 24h (${patients.filter((p) => p.lengthOfStayDays <= 1).length})` },
                                    { value: 'long-stay', label: `长住院 ≥7天 (${patients.filter((p) => p.lengthOfStayDays >= 7).length})` },
                                    { value: 'discharge', label: `待出院 (${patients.filter((p) => p.tags.includes('待出院')).length})` },
                                ] }), _jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u6807\u7B7E", value: tag, onChange: setTag, style: { minWidth: 140 }, maxTagCount: "responsive", options: [
                                    { value: 'with-alerts', label: `AI 预警 (${patients.filter((p) => p.aiAlerts > 0).length})` },
                                    { value: 'allergic', label: `过敏史 (${patients.filter((p) => (p.allergies?.length ?? 0) > 0).length})` },
                                    { value: 'ckd', label: `肾功能不全 (${patients.filter((p) => p.pastConditions?.some((c) => c.includes('CKD'))).length})` },
                                ] })] }), _jsxs(Space, { size: 8, children: [_jsx(Input, { prefix: _jsx(SearchOutlined, { style: { color: '#a1a1aa', fontSize: 12 } }), placeholder: "\u59D3\u540D / \u75C5\u6848\u53F7 / \u5E8A\u53F7", value: search, onChange: (e) => setSearch(e.target.value), style: { width: 220 }, allowClear: true }), _jsx(ViewToggle, { value: view, onChange: setView }), _jsx(Button, { icon: _jsx(ExportOutlined, {}), children: "\u5BFC\u51FA" }), _jsx(Button, { type: selected.length > 0 ? 'primary' : 'default', icon: _jsx(PlayCircleOutlined, {}), onClick: selected.length > 0 ? runMulti : () => navigate('/runs/new'), children: selected.length > 0 ? `对选中 ${selected.length} 人运行` : '运行智能体' })] })] }), _jsxs("div", { style: { marginBottom: 10, fontSize: 12, color: '#71717a' }, children: ["\u5171 ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: stats.total }), " \u4EBA", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#dc2626' }, children: [stats.high, " \u9AD8\u5371"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#d97706' }, children: [stats.medium, " \u4E2D\u5371"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#2563eb' }, children: [stats.low, " \u5173\u6CE8"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#16a34a' }, children: [stats.normal, " \u6B63\u5E38"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u663E\u793A ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: filtered.length }), " \u4EBA", selected.length > 0 && _jsxs("span", { children: [" \u00B7 \u5DF2\u9009 ", _jsx("strong", { style: { color: '#2563eb' }, children: selected.length })] })] }), view === 'cards' && (_jsx("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }, children: filtered.map((p) => _jsx(PatientCard, { p: p, navigate: navigate }, p.id)) })), view === 'list' && (_jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: filtered, rowKey: "id", size: "middle", pagination: { pageSize: 20 }, rowSelection: { selectedRowKeys: selected, onChange: (keys) => setSelected(keys) }, onRow: (p) => ({ onClick: () => navigate(`/patients/${p.id}`), style: { cursor: 'pointer' } }), columns: [
                        { title: '床位', dataIndex: 'bedNo', width: 70, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontWeight: 500 }, children: v }) },
                        {
                            title: '患者', width: 140,
                            render: (_, p) => (_jsxs(Space, { size: 6, children: [_jsx(Avatar, { size: 24, style: { background: p.gender === 'male' ? 'linear-gradient(135deg, #2563eb, #3b82f6)' : 'linear-gradient(135deg, #be185d, #ec4899)', fontSize: 10, fontWeight: 600 }, children: p.name.charAt(0) }), _jsxs("div", { children: [_jsx("div", { style: { fontWeight: 500, fontSize: 13 }, children: p.name }), _jsxs("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }, children: [p.age, " \u00B7 ", p.gender === 'male' ? '男' : '女'] })] })] })),
                        },
                        { title: '住院号', dataIndex: 'mrn', width: 100, render: (v) => _jsx("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#475569' }, children: v }) },
                        { title: '科室', dataIndex: 'deptName', width: 130, ellipsis: true, render: (v) => _jsx("span", { style: { fontSize: 12 }, children: v }) },
                        { title: '主治', dataIndex: 'attendingPhysician', width: 70, render: (v) => v ?? _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }) },
                        {
                            title: '主要诊断', dataIndex: 'primaryDiagnosis', ellipsis: true,
                            render: (v) => _jsx("span", { style: { fontSize: 13, color: '#09090b', fontWeight: 500 }, children: v }),
                        },
                        {
                            title: '入院 / 天数', width: 110,
                            render: (_, p) => (_jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11 }, children: [_jsx("span", { children: p.admittedAt.substring(5, 10) }), _jsx("span", { style: { color: '#d4d4d8' }, children: " \u00B7 " }), _jsxs("span", { style: { color: p.lengthOfStayDays >= 7 ? '#d97706' : '#71717a' }, children: ["D", p.lengthOfStayDays] })] })),
                        },
                        { title: '风险', dataIndex: 'riskLevel', width: 80, render: (l) => _jsx(RiskBadge, { level: l }) },
                        { title: 'AI 预警', dataIndex: 'aiAlerts', width: 80, render: (n) => n > 0 ? _jsx(StatusPill, { tone: "warning", dot: true, children: n }) : _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }) },
                        {
                            title: '操作', width: 60, align: 'right',
                            render: (_, p) => (_jsx("a", { onClick: (e) => { e.stopPropagation(); navigate(`/patients/${p.id}`); }, style: { color: '#2563eb' }, children: "\u67E5\u770B" })),
                        },
                    ] }) }))] }));
}
