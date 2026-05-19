import { Space, Button, Input, Select, Avatar, Tooltip, Table } from 'antd';
import {
  SearchOutlined, UserOutlined, ExportOutlined, PlayCircleOutlined, PlusOutlined,
  AlertOutlined, MedicineBoxOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { patients } from '@/mock';
import { RiskBadge, StatusPill, Surface, PageTitle, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
import type { Patient, RiskLevel } from '@/types';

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
          <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa', letterSpacing: '0.04em' }}>
            MRN {p.mrn}
          </div>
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
  const [dept, setDept] = useState('心血管内科');
  const [risk, setRisk] = useState<RiskLevel | 'all'>('all');
  const [selected, setSelected] = useState<number[]>([]);

  const filtered = patients.filter((p) =>
    (!search || p.name.includes(search) || p.mrn.includes(search) || p.bedNo.includes(search)) &&
    (!dept || dept === '全部' || p.deptName.includes(dept)) &&
    (risk === 'all' || p.riskLevel === risk)
  );

  const stats = {
    total: patients.length,
    high: patients.filter((p) => p.riskLevel === 'high').length,
    medium: patients.filter((p) => p.riskLevel === 'medium').length,
    normal: patients.filter((p) => p.riskLevel === 'normal').length,
  };

  const runMulti = () => navigate(`/runs/new?patients=${selected.join(',')}`);

  return (
    <div>
      <PageTitle
        eyebrow="实体中心"
        title="患者"
        description="按科室、入院时间、风险等级筛选您负责或关注的住院患者"
        action={
          <Space>
            <Button icon={<UserOutlined />}>关注患者</Button>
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

      {/* 4 个 risk filter 卡 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
        {[
          { key: 'all',    label: '全部',  count: stats.total,  color: '#09090b' },
          { key: 'high',   label: '高危',  count: stats.high,   color: '#dc2626' },
          { key: 'medium', label: '中危',  count: stats.medium, color: '#d97706' },
          { key: 'normal', label: '正常',  count: stats.normal, color: '#16a34a' },
        ].map((s) => {
          const active = risk === s.key;
          return (
            <Surface key={s.key} hoverable onClick={() => setRisk(s.key as any)} padding={14}
              style={active ? { borderColor: s.color, background: '#fafaf9' } : undefined}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: active ? s.color : '#71717a' }}>
                  {s.label}
                </span>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em', color: s.color }}>
                  {s.count}
                </span>
              </div>
              <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 6 }}>
                {s.key === 'all' ? '在院总数' : `${Math.round(s.count / stats.total * 100)}% of total`}
              </div>
            </Surface>
          );
        })}
      </div>

      {/* Toolbar */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid rgba(9,9,11,0.08)', gap: 12,
      }}>
        <Space wrap size={8}>
          <Select value={dept} onChange={setDept} style={{ width: 140 }} size="small"
            options={[
              { value: '全部', label: '所有科室' },
              { value: '心血管内科', label: '心血管内科' },
              { value: '肾内科', label: '肾内科' },
              { value: 'ICU', label: 'ICU' },
            ]} />
          <Select defaultValue="7d" style={{ width: 140 }} size="small"
            options={[
              { value: '7d', label: '近 7 天入院' },
              { value: '30d', label: '近 30 天' },
              { value: 'all', label: '所有在院' },
            ]} />
        </Space>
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

      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 人
        {selected.length > 0 && <span> · 已选 <strong style={{ color: '#0f766e' }}>{selected.length}</strong> 人</span>}
      </div>

      {/* Cards view */}
      {view === 'cards' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {filtered.map((p) => <PatientCard key={p.id} p={p} navigate={navigate} />)}
        </div>
      )}

      {/* List view */}
      {view === 'list' && (
        <Surface padding={0}>
          <Table
            dataSource={filtered}
            rowKey="id"
            size="middle"
            pagination={{ pageSize: 20 }}
            rowSelection={{
              selectedRowKeys: selected,
              onChange: (keys) => setSelected(keys as number[]),
            }}
            onRow={(p) => ({
              onClick: () => navigate(`/patients/${p.id}`),
              style: { cursor: 'pointer' },
            })}
            columns={[
              { title: '床位', dataIndex: 'bedNo', width: 80, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 500 }}>{v}</span> },
              {
                title: '患者', width: 180,
                render: (_, p: Patient) => (
                  <Space>
                    <Avatar size={26} style={{ background: p.gender === 'male' ? 'linear-gradient(135deg, #0f766e, #14b8a6)' : 'linear-gradient(135deg, #be185d, #ec4899)', fontSize: 11, fontWeight: 600 }}>{p.name.charAt(0)}</Avatar>
                    <div>
                      <div style={{ fontWeight: 500 }}>{p.name}</div>
                      <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>MRN {p.mrn}</div>
                    </div>
                  </Space>
                ),
              },
              { title: '年龄', dataIndex: 'age', width: 60, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'" }}>{v}</span> },
              { title: '性别', dataIndex: 'gender', width: 60, render: (g) => g === 'male' ? '男' : '女' },
              {
                title: '入院日 / 天数', width: 130,
                render: (_, p: Patient) => (
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>
                    <span>{p.admittedAt.substring(5, 10)}</span>
                    <span style={{ color: '#d4d4d8' }}> · </span>
                    <span style={{ color: p.lengthOfStayDays >= 7 ? '#d97706' : '#71717a' }}>D{p.lengthOfStayDays}</span>
                  </span>
                ),
              },
              { title: '主要诊断', dataIndex: 'primaryDiagnosis', ellipsis: true },
              { title: '科室', dataIndex: 'deptName', width: 120, render: (v) => <StatusPill tone="neutral">{v}</StatusPill> },
              { title: '风险', dataIndex: 'riskLevel', width: 90, render: (l: any) => <RiskBadge level={l} /> },
              { title: 'AI 预警', dataIndex: 'aiAlerts', width: 90, render: (n) => n > 0 ? <StatusPill tone="warning" dot>{n}</StatusPill> : <span style={{ color: '#cbd5e1' }}>—</span> },
            ]}
          />
        </Surface>
      )}

      <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
        <Button size="small" icon={<PlayCircleOutlined />} disabled={selected.length === 0} onClick={runMulti}>
          对选中运行智能体
        </Button>
        <Button size="small" icon={<PlusOutlined />}>加入群组</Button>
        <Button size="small" icon={<ExportOutlined />}>导出 Excel</Button>
      </div>
    </div>
  );
}
