// 患者列表 v4 · filter pills 多选 · 去关注按钮
import { Space, Button, Input, Avatar, Tooltip, Table } from 'antd';
import {
  SearchOutlined, ExportOutlined, PlayCircleOutlined,
  AlertOutlined, MedicineBoxOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { patients } from '@/mock';
import { RiskBadge, StatusPill, Surface, PageTitle, ViewToggle, FilterPills } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
import type { Patient } from '@/types';

function PatientCard({ p, navigate }: { p: Patient; navigate: any }) {
  const dayColor = p.lengthOfStayDays <= 1 ? '#2563eb' : p.lengthOfStayDays >= 7 ? '#d97706' : '#71717a';
  return (
    <Surface hoverable onClick={() => navigate(`/patients/${p.id}`)} padding={14}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
        <Avatar size={36} style={{
          background: p.gender === 'male' ? 'linear-gradient(135deg, #0f766e, #14b8a6)' : 'linear-gradient(135deg, #be185d, #ec4899)',
          fontSize: 14, fontWeight: 600, flexShrink: 0,
        }}>{p.name.charAt(0)}</Avatar>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>{p.name}</h3>
            <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{p.age} · {p.gender === 'male' ? '男' : '女'}</span>
          </div>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa', letterSpacing: '0.04em' }}>MRN {p.mrn}</div>
        </div>
        <RiskBadge level={p.riskLevel} />
      </div>

      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 12 }}>
        <StatusPill tone="accent">床 {p.bedNo}</StatusPill>
        <StatusPill tone="neutral">{p.deptName}</StatusPill>
        {p.tags.includes('新入院') && <StatusPill tone="info" dot>新入院</StatusPill>}
      </div>

      <div style={{
        padding: 10, background: '#fafaf9', borderRadius: 6,
        marginBottom: 12, fontSize: 12, color: '#3f3f46', lineHeight: 1.55,
      }}>{p.primaryDiagnosis}</div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)' }}>
        <Tooltip title="入院 / 住院天数">
          <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
            <span style={{ color: '#09090b' }}>{p.admittedAt.substring(5, 10)}</span>
            <span style={{ color: '#d4d4d8' }}> · </span>
            <span style={{ color: dayColor, fontWeight: 500 }}>D{p.lengthOfStayDays}</span>
          </span>
        </Tooltip>
        {p.aiAlerts > 0 ? (
          <Space size={4}>
            <AlertOutlined style={{ fontSize: 11, color: '#d97706' }} />
            <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, fontWeight: 500, color: '#d97706' }}>
              {p.aiAlerts} 条预警
            </span>
          </Space>
        ) : (
          <Space size={4}>
            <MedicineBoxOutlined style={{ fontSize: 11, color: '#16a34a' }} />
            <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#16a34a' }}>
              {p.currentMedications?.length ?? 0} 种用药
            </span>
          </Space>
        )}
      </div>
    </Surface>
  );
}

export default function PatientList() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('patients', 'cards');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Record<string, string[]>>({});
  const [selected, setSelected] = useState<number[]>([]);

  // 多选 AND 交集过滤
  const filtered = patients.filter((p) => {
    if (search) {
      const s = search.toLowerCase();
      if (!p.name.toLowerCase().includes(s) && !p.mrn.includes(search) && !p.bedNo.includes(search)) return false;
    }
    const risks = filters.risk ?? [];
    if (risks.length > 0 && !risks.includes(p.riskLevel)) return false;
    const depts = filters.dept ?? [];
    if (depts.length > 0 && !depts.some((d) => p.deptName.includes(d))) return false;
    const stages = filters.stage ?? [];
    if (stages.length > 0) {
      const has = (k: string) => {
        if (k === 'new')         return p.lengthOfStayDays <= 1;
        if (k === 'long-stay')   return p.lengthOfStayDays >= 7;
        if (k === 'discharge')   return p.tags.includes('待出院');
        return false;
      };
      if (!stages.some(has)) return false;
    }
    const tags = filters.tag ?? [];
    if (tags.length > 0) {
      const has = (k: string) => {
        if (k === 'with-alerts') return p.aiAlerts > 0;
        if (k === 'allergic')    return (p.allergies?.length ?? 0) > 0;
        if (k === 'ckd')         return p.pastConditions?.some((c) => c.includes('CKD'));
        return false;
      };
      if (!tags.some(has)) return false;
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
  const totalActiveFilters = Object.values(filters).flat().length;

  return (
    <div>
      <PageTitle
        eyebrow="实体中心"
        title="患者"
        description={`共 ${stats.total} 人 · ${stats.high} 高危 · ${stats.medium} 中危 · ${stats.low} 关注 · ${stats.normal} 正常`}
        action={
          <Space>
            <Button icon={<ExportOutlined />}>导出</Button>
            <Button
              type="primary"
              icon={<PlayCircleOutlined />}
              disabled={selected.length === 0}
              onClick={runMulti}
            >
              对选中 {selected.length || ''} 人运行智能体
            </Button>
          </Space>
        }
      />

      {/* Filter pills (多选 AND) */}
      <Surface padding={14} style={{ marginBottom: 14 }}>
        <FilterPills
          groups={[
            {
              key: 'risk', label: '风险',
              options: [
                { key: 'high',   label: '高危', count: stats.high,   color: '#dc2626' },
                { key: 'medium', label: '中危', count: stats.medium, color: '#d97706' },
                { key: 'low',    label: '关注', count: stats.low,    color: '#2563eb' },
                { key: 'normal', label: '正常', count: stats.normal, color: '#16a34a' },
              ],
            },
            {
              key: 'dept', label: '科室',
              options: [
                { key: '心血管内科', label: '心内', count: patients.filter((p) => p.deptName.includes('心血管内科')).length },
                { key: 'ICU', label: 'ICU', count: patients.filter((p) => p.deptName.includes('ICU')).length },
                { key: '肾内', label: '肾内', count: 0 },
              ],
            },
            {
              key: 'stage', label: '阶段',
              options: [
                { key: 'new',         label: '新入院 (24h)', count: patients.filter((p) => p.lengthOfStayDays <= 1).length },
                { key: 'long-stay',   label: '长住院 (≥7天)', count: patients.filter((p) => p.lengthOfStayDays >= 7).length },
                { key: 'discharge',   label: '待出院',       count: patients.filter((p) => p.tags.includes('待出院')).length },
              ],
            },
            {
              key: 'tag', label: '标签',
              options: [
                { key: 'with-alerts', label: 'AI 预警', count: patients.filter((p) => p.aiAlerts > 0).length, color: '#d97706' },
                { key: 'allergic',    label: '过敏史',  count: patients.filter((p) => (p.allergies?.length ?? 0) > 0).length },
                { key: 'ckd',         label: '肾功能不全', count: patients.filter((p) => p.pastConditions?.some((c) => c.includes('CKD'))).length },
              ],
            },
          ]}
          selected={filters}
          onChange={(k, v) => setFilters({ ...filters, [k]: v })}
        />
        {totalActiveFilters > 0 && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.06)', fontSize: 12, color: '#71717a' }}>
            已应用 <strong style={{ color: '#0f766e', fontFamily: "'JetBrains Mono'" }}>{totalActiveFilters}</strong> 个筛选 · 显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 人
            <button onClick={() => setFilters({})} style={{ marginLeft: 12, border: 'none', background: 'transparent', color: '#0f766e', cursor: 'pointer', fontWeight: 500, fontSize: 12 }}>清空全部</button>
          </div>
        )}
      </Surface>

      {/* Toolbar - search + view */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid rgba(9,9,11,0.08)',
      }}>
        <span style={{ fontSize: 12, color: '#71717a' }}>
          显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 人
          {selected.length > 0 && <span> · 已选 <strong style={{ color: '#0f766e' }}>{selected.length}</strong></span>}
        </span>
        <Space size={8}>
          <Input
            size="small"
            prefix={<SearchOutlined style={{ color: '#a1a1aa', fontSize: 12 }} />}
            placeholder="姓名 / 病案号 / 床号"
            value={search} onChange={(e) => setSearch(e.target.value)}
            style={{ width: 220 }} allowClear
          />
          <ViewToggle value={view} onChange={setView} />
        </Space>
      </div>

      {/* Cards */}
      {view === 'cards' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {filtered.map((p) => <PatientCard key={p.id} p={p} navigate={navigate} />)}
        </div>
      )}

      {/* List */}
      {view === 'list' && (
        <Surface padding={0}>
          <Table
            dataSource={filtered}
            rowKey="id"
            size="middle"
            pagination={{ pageSize: 20 }}
            rowSelection={{ selectedRowKeys: selected, onChange: (keys) => setSelected(keys as number[]) }}
            onRow={(p) => ({ onClick: () => navigate(`/patients/${p.id}`), style: { cursor: 'pointer' } })}
            columns={[
              { title: '床位', dataIndex: 'bedNo', width: 70, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 500 }}>{v}</span> },
              { title: '患者', width: 130, render: (_, p: Patient) => (
                <Space size={6}>
                  <Avatar size={24} style={{ background: p.gender === 'male' ? 'linear-gradient(135deg, #0f766e, #14b8a6)' : 'linear-gradient(135deg, #be185d, #ec4899)', fontSize: 10, fontWeight: 600 }}>{p.name.charAt(0)}</Avatar>
                  <div>
                    <div style={{ fontWeight: 500, fontSize: 13 }}>{p.name}</div>
                    <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>{p.age} · {p.gender === 'male' ? '男' : '女'}</div>
                  </div>
                </Space>
              )},
              { title: '住院号', dataIndex: 'mrn', width: 110, render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#475569' }}>{v}</code> },
              { title: '科室', dataIndex: 'deptName', width: 130, ellipsis: true, render: (v) => <span style={{ fontSize: 12 }}>{v}</span> },
              { title: '主治医生', dataIndex: 'attendingPhysician', width: 90, render: (v) => v ?? <span style={{ color: '#cbd5e1' }}>—</span> },
              { title: '主要诊断', dataIndex: 'primaryDiagnosis', ellipsis: true, render: (v) => <span style={{ fontSize: 12, color: '#3f3f46' }}>{v}</span> },
              { title: '入院 / 天数', width: 110, render: (_, p: Patient) => (
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11 }}>
                  <span>{p.admittedAt.substring(5, 10)}</span>
                  <span style={{ color: '#d4d4d8' }}> · </span>
                  <span style={{ color: p.lengthOfStayDays >= 7 ? '#d97706' : '#71717a' }}>D{p.lengthOfStayDays}</span>
                </span>
              )},
              { title: '风险', dataIndex: 'riskLevel', width: 80, render: (l: any) => <RiskBadge level={l} /> },
              { title: 'AI 预警', dataIndex: 'aiAlerts', width: 80, render: (n) => n > 0 ? <StatusPill tone="warning" dot>{n}</StatusPill> : <span style={{ color: '#cbd5e1' }}>—</span> },
              {
                title: '操作', width: 60, align: 'right' as const,
                render: (_, p: Patient) => (
                  <a onClick={(e) => { e.stopPropagation(); navigate(`/patients/${p.id}`); }} style={{ color: '#0f766e' }}>查看</a>
                ),
              },
            ]}
          />
        </Surface>
      )}
    </div>
  );
}
