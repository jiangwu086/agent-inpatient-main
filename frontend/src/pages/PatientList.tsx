import { Space, Button, Input, Select, Avatar, Tooltip } from 'antd';
import {
  SearchOutlined, UserOutlined, ExportOutlined, PlayCircleOutlined, PlusOutlined,
  AlertOutlined, MedicineBoxOutlined, AppstoreOutlined, UnorderedListOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { patients } from '@/mock';
import { RiskBadge, StatusPill, Surface, PageTitle } from '@/components/ui';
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
      }}>
        {p.primaryDiagnosis}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)' }}>
        <Space size={12} style={{ fontFamily: "'JetBrains Mono'", fontSize: 11 }}>
          <Tooltip title="入院 / 住院天数">
            <span style={{ color: '#71717a' }}>
              <span style={{ color: '#09090b' }}>{p.admittedAt.substring(5, 10)}</span>
              <span style={{ color: '#d4d4d8' }}> · </span>
              <span style={{ color: dayColor, fontWeight: 500 }}>D{p.lengthOfStayDays}</span>
            </span>
          </Tooltip>
        </Space>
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
  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('心血管内科');
  const [risk, setRisk] = useState<RiskLevel | 'all'>('all');
  const [view, setView] = useState<'cards' | 'list'>('cards');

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

  return (
    <div>
      <PageTitle
        eyebrow="药师工作台"
        title="我的患者"
        description="按科室、入院时间、风险等级筛选您负责或关注的住院患者"
        action={
          <Space>
            <Button icon={<UserOutlined />}>关注患者</Button>
            <Button type="primary" icon={<PlayCircleOutlined />}>批量运行智能体</Button>
          </Space>
        }
      />

      {/* 4 个 filter 卡（高危/中危/正常/全部）- 复刻 AgentList stage filter */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
        {[
          { key: 'all',    label: '全部',  count: stats.total,  color: '#09090b' },
          { key: 'high',   label: '高危',  count: stats.high,   color: '#dc2626' },
          { key: 'medium', label: '中危',  count: stats.medium, color: '#d97706' },
          { key: 'normal', label: '正常',  count: stats.normal, color: '#16a34a' },
        ].map((s) => {
          const active = risk === s.key;
          return (
            <Surface
              key={s.key}
              hoverable
              onClick={() => setRisk(s.key as any)}
              padding={14}
              style={active ? { borderColor: s.color, background: '#fafaf9' } : undefined}
            >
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
          <div style={{
            display: 'inline-flex', border: '1px solid rgba(9,9,11,0.08)', borderRadius: 5, overflow: 'hidden',
          }}>
            <Button size="small" type={view === 'cards' ? 'primary' : 'text'} icon={<AppstoreOutlined />} onClick={() => setView('cards')} style={{ borderRadius: 0, border: 0 }} />
            <Button size="small" type={view === 'list' ? 'primary' : 'text'} icon={<UnorderedListOutlined />} onClick={() => setView('list')} style={{ borderRadius: 0, border: 0 }} />
          </div>
        </Space>
      </div>

      {/* 患者卡片矩阵 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 人 · 风险分级如下
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
        {filtered.map((p) => <PatientCard key={p.id} p={p} navigate={navigate} />)}
      </div>

      <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
        <Button size="small" icon={<PlayCircleOutlined />}>对选中运行智能体</Button>
        <Button size="small" icon={<PlusOutlined />}>加入群组</Button>
        <Button size="small" icon={<ExportOutlined />}>导出 Excel</Button>
      </div>
    </div>
  );
}
