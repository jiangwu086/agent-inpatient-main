// 患者列表 v5 · filter 改 Select 多选下拉 · 列宽优化
import { Space, Button, Input, Avatar, Tooltip, Table, Select } from 'antd';
import {
  SearchOutlined, ExportOutlined, PlayCircleOutlined,
  AlertOutlined, MedicineBoxOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { RiskBadge, StatusPill, Surface, PageTitle, ViewToggle } from '@/components/ui';
import { EmptyState, TableEmpty, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useViewMode } from '@/hooks/useViewMode';
import { useApiQuery } from '@/hooks/useApi';
import { patientApi } from '@/api/cdr';
import type { Patient } from '@/types';

function PatientCard({ p, navigate }: { p: Patient; navigate: any }) {
  const dayColor = (p.lengthOfStayDays ?? 0) <= 1 ? '#2563eb' : (p.lengthOfStayDays ?? 0) >= 7 ? '#d97706' : '#71717a';
  const medCount = (p.medications?.length ?? p.currentMedications?.length) ?? 0;
  return (
    <Surface hoverable onClick={() => navigate(`/patients/${p.id}`)} padding={12}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <Avatar size={32} style={{
          background: p.gender === 'male' ? 'linear-gradient(135deg, #2563eb, #3b82f6)' : 'linear-gradient(135deg, #be185d, #ec4899)',
          fontSize: 13, fontWeight: 600, flexShrink: 0,
        }}>{(p.name ?? '?').charAt(0)}</Avatar>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>{p.name}</h3>
            <span style={{ fontSize: 11, color: '#71717a' }}>{p.age}{p.gender === 'male' ? '男' : '女'}</span>
            <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>{p.bedNo}</span>
          </div>
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa', marginTop: 1 }}>
            MRN {p.mrn} · {p.attendingPhysician}
          </div>
        </div>
        <RiskBadge level={p.riskLevel} />
      </div>

      <div style={{
        padding: '6px 10px', background: '#fafaf9', borderRadius: 5,
        marginBottom: 8, fontSize: 12, color: '#3f3f46', lineHeight: 1.5,
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      }}>{p.primaryDiagnosis}</div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
        <Tooltip title="入院日期 · 住院天数">
          <span style={{ fontFamily: "'JetBrains Mono'", color: '#71717a' }}>
            <span style={{ color: '#3f3f46' }}>{p.admittedAt ? p.admittedAt.substring(5, 10) : '—'}</span>
            <span style={{ color: '#d4d4d8' }}> · </span>
            <span style={{ color: dayColor, fontWeight: 500 }}>D{p.lengthOfStayDays ?? '—'}</span>
          </span>
        </Tooltip>
        <Space size={10}>
          {medCount > 0 && (
            <Tooltip title={`在用 ${medCount} 种`}>
              <Space size={3} style={{ color: '#3f3f46' }}>
                <MedicineBoxOutlined style={{ fontSize: 11 }} />
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11 }}>{medCount}</span>
              </Space>
            </Tooltip>
          )}
          {p.aiAlerts > 0 && (
            <Tooltip title={`AI 预警 ${p.aiAlerts} 条`}>
              <Space size={3} style={{ color: '#d97706' }}>
                <AlertOutlined style={{ fontSize: 11 }} />
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, fontWeight: 600 }}>{p.aiAlerts}</span>
              </Space>
            </Tooltip>
          )}
          {(p.allergies?.length ?? 0) > 0 && (
            <Tooltip title={`过敏 ${(p.allergies ?? []).join('、')}`}>
              <span style={{ color: '#dc2626', fontWeight: 600 }}>过敏</span>
            </Tooltip>
          )}
        </Space>
      </div>
    </Surface>
  );
}

export default function PatientList() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('patients', 'list');
  const [search, setSearch] = useState('');
  const [risk, setRisk] = useState<string[]>([]);
  const [dept, setDept] = useState<string[]>([]);
  const [stage, setStage] = useState<string[]>([]);
  const [tag, setTag] = useState<string[]>([]);
  const [selected, setSelected] = useState<number[]>([]);

  const { data: pPage, isLoading } = useApiQuery(
    ['cdr', 'patients', { page: 1, size: 200, q: search }],
    () => patientApi.list({ page: 1, size: 200, q: search }),
  );
  // 真接口优先：返回 {items: []} 时就是 0 条，不再用 mock 兜底
  const patients: Patient[] = pPage?.items ?? [];

  const hasActiveFilter = risk.length > 0 || dept.length > 0 || stage.length > 0 || tag.length > 0 || !!search;
  const clearFilters = () => { setRisk([]); setDept([]); setStage([]); setTag([]); setSearch(''); };

  const filtered = patients.filter((p) => {
    if (search) {
      const s = search.toLowerCase();
      const inName = (p.name ?? '').toLowerCase().includes(s);
      const inMrn  = (p.mrn ?? '').includes(search);
      const inBed  = (p.bedNo ?? '').includes(search);
      if (!inName && !inMrn && !inBed) return false;
    }
    if (risk.length > 0 && !risk.includes(p.riskLevel)) return false;
    if (dept.length > 0 && !dept.some((d) => p.deptName?.includes(d))) return false;
    if (stage.length > 0) {
      const has = (k: string) => {
        if (k === 'new')         return (p.lengthOfStayDays ?? 0) <= 1;
        if (k === 'long-stay')   return (p.lengthOfStayDays ?? 0) >= 7;
        if (k === 'discharge')   return p.tags?.includes('待出院');
        return false;
      };
      if (!stage.some(has)) return false;
    }
    if (tag.length > 0) {
      const has = (k: string) => {
        if (k === 'with-alerts') return (p.aiAlerts ?? 0) > 0;
        if (k === 'allergic')    return (p.allergies?.length ?? 0) > 0;
        if (k === 'ckd')         return p.pastConditions?.some((c) => c.includes('CKD'));
        return false;
      };
      if (!tag.some(has)) return false;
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

  return (
    <div>
      {/* Toolbar - 一行：筛选 + 搜索 + 视图 + 操作按钮 */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 10, gap: 12, flexWrap: 'wrap',
      }}>
        <Space size={6} wrap>
          <Select
            mode="multiple" allowClear placeholder="风险" value={risk} onChange={setRisk}
            style={{ minWidth: 140 }} maxTagCount="responsive"
            options={[
              { value: 'high',   label: `高危 (${stats.high})` },
              { value: 'medium', label: `中危 (${stats.medium})` },
              { value: 'low',    label: `关注 (${stats.low})` },
              { value: 'normal', label: `正常 (${stats.normal})` },
            ]}
          />
          <Select
            mode="multiple" allowClear placeholder="科室" value={dept} onChange={setDept}
            style={{ minWidth: 140 }} maxTagCount="responsive"
            options={[
              { value: '心血管内科', label: `心血管内科 (${patients.filter((p) => p.deptName?.includes('心血管内科')).length})` },
              { value: 'ICU', label: `ICU (${patients.filter((p) => p.deptName?.includes('ICU')).length})` },
              { value: '肾内', label: '肾内 (0)' },
            ]}
          />
          <Select
            mode="multiple" allowClear placeholder="阶段" value={stage} onChange={setStage}
            style={{ minWidth: 140 }} maxTagCount="responsive"
            options={[
              { value: 'new',       label: `新入院 24h (${patients.filter((p) => (p.lengthOfStayDays ?? 0) <= 1).length})` },
              { value: 'long-stay', label: `长住院 ≥7天 (${patients.filter((p) => (p.lengthOfStayDays ?? 0) >= 7).length})` },
              { value: 'discharge', label: `待出院 (${patients.filter((p) => p.tags?.includes('待出院')).length})` },
            ]}
          />
          <Select
            mode="multiple" allowClear placeholder="标签" value={tag} onChange={setTag}
            style={{ minWidth: 140 }} maxTagCount="responsive"
            options={[
              { value: 'with-alerts', label: `AI 预警 (${patients.filter((p) => p.aiAlerts > 0).length})` },
              { value: 'allergic',    label: `过敏史 (${patients.filter((p) => (p.allergies?.length ?? 0) > 0).length})` },
              { value: 'ckd',         label: `肾功能不全 (${patients.filter((p) => p.pastConditions?.some((c) => c.includes('CKD'))).length})` },
            ]}
          />
        </Space>
        <Space size={8}>
          <Input
            prefix={<SearchOutlined style={{ color: '#a1a1aa', fontSize: 12 }} />}
            placeholder="姓名 / 病案号 / 床号"
            value={search} onChange={(e) => setSearch(e.target.value)}
            style={{ width: 220 }} allowClear
          />
          <ViewToggle value={view} onChange={setView} />
          <Button icon={<ExportOutlined />}>导出</Button>
          <Button
            type={selected.length > 0 ? 'primary' : 'default'}
            icon={<PlayCircleOutlined />}
            onClick={selected.length > 0 ? runMulti : () => navigate('/runs/new')}
          >
            {selected.length > 0 ? `对选中 ${selected.length} 人运行` : '运行智能体'}
          </Button>
        </Space>
      </div>

      {/* 表格左上角统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        共 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{stats.total}</strong> 人
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#dc2626' }}>{stats.high} 高危</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#d97706' }}>{stats.medium} 中危</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#2563eb' }}>{stats.low} 关注</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#16a34a' }}>{stats.normal} 正常</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 人
        {selected.length > 0 && <span> · 已选 <strong style={{ color: '#2563eb' }}>{selected.length}</strong></span>}
      </div>

      {view === 'cards' && (
        isLoading && patients.length === 0
          ? <CardListSkeleton count={9} />
          : filtered.length === 0
            ? (
              <Surface padding={0}>
                <EmptyState
                  icon={hasActiveFilter ? 'filter' : 'patient'}
                  title={hasActiveFilter ? '没有匹配的患者' : '暂无患者数据'}
                  action={hasActiveFilter ? { label: '清空筛选', onClick: clearFilters, type: 'default' } : undefined}
                />
              </Surface>
            )
            : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 12 }}>
                {filtered.map((p) => <PatientCard key={p.id} p={p} navigate={navigate} />)}
              </div>
            )
      )}

      {view === 'list' && (
        isLoading && patients.length === 0
          ? <TableSkeleton rows={10} cols={9} />
          : <Surface padding={0}>
          <Table
            dataSource={filtered}
            rowKey="id"
            size="middle"
            pagination={{ pageSize: 20 }}
            scroll={{ x: 'max-content' }}
            locale={{
              emptyText: (
                <TableEmpty
                  icon={hasActiveFilter ? 'filter' : 'patient'}
                  title={hasActiveFilter ? '没有匹配的患者' : '暂无患者数据'}
                  action={hasActiveFilter ? { label: '清空筛选', onClick: clearFilters, type: 'default' } : undefined}
                />
              ),
            }}
            rowSelection={{ selectedRowKeys: selected, onChange: (keys) => setSelected(keys as number[]) }}
            onRow={(p) => ({ onClick: () => navigate(`/patients/${p.id}`), style: { cursor: 'pointer' } })}
            columns={[
              { title: '床位', dataIndex: 'bedNo', width: 70, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 500 }}>{v}</span> },
              {
                title: '患者', width: 140,
                render: (_, p: Patient) => (
                  <Space size={6}>
                    <Avatar size={24} style={{ background: p.gender === 'male' ? 'linear-gradient(135deg, #2563eb, #3b82f6)' : 'linear-gradient(135deg, #be185d, #ec4899)', fontSize: 10, fontWeight: 600 }}>{(p.name ?? '?').charAt(0)}</Avatar>
                    <div>
                      <div style={{ fontWeight: 500, fontSize: 13 }}>{p.name}</div>
                      <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>{p.age} · {p.gender === 'male' ? '男' : '女'}</div>
                    </div>
                  </Space>
                ),
              },
              { title: '住院号', dataIndex: 'mrn', width: 100, render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#475569' }}>{v}</code> },
              { title: '科室', dataIndex: 'deptName', width: 130, ellipsis: true, render: (v) => <span style={{ fontSize: 12 }}>{v}</span> },
              { title: '主治', dataIndex: 'attendingPhysician', width: 70, render: (v) => v ?? <span style={{ color: '#cbd5e1' }}>—</span> },
              {
                title: '主要诊断', dataIndex: 'primaryDiagnosis', ellipsis: true,
                render: (v) => <span style={{ fontSize: 13, color: '#09090b', fontWeight: 500 }}>{v}</span>,
              },
              {
                title: '入院 / 天数', width: 110,
                render: (_, p: Patient) => (
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11 }}>
                    <span>{p.admittedAt ? p.admittedAt.substring(5, 10) : '—'}</span>
                    <span style={{ color: '#d4d4d8' }}> · </span>
                    <span style={{ color: (p.lengthOfStayDays ?? 0) >= 7 ? '#d97706' : '#71717a' }}>D{p.lengthOfStayDays ?? '—'}</span>
                  </span>
                ),
              },
              { title: '风险', dataIndex: 'riskLevel', width: 80, render: (l: any) => <RiskBadge level={l} /> },
              { title: 'AI 预警', dataIndex: 'aiAlerts', width: 80, render: (n) => n > 0 ? <StatusPill tone="warning" dot>{n}</StatusPill> : <span style={{ color: '#cbd5e1' }}>—</span> },
              {
                title: '操作', width: 60, align: 'right' as const,
                render: (_, p: Patient) => (
                  <a onClick={(e) => { e.stopPropagation(); navigate(`/patients/${p.id}`); }} style={{ color: '#2563eb' }}>查看</a>
                ),
              },
            ]}
          />
        </Surface>
      )}
    </div>
  );
}
