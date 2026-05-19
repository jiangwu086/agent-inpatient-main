import { Table, Space, Button, Input, Select, Avatar } from 'antd';
import { SearchOutlined, UserOutlined, ExportOutlined, PlayCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { patients } from '@/mock';
import { RiskBadge, StatusPill, Surface, PageTitle, Metric } from '@/components/ui';
import type { Patient } from '@/types';

export default function PatientList() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('心血管内科');

  const filtered = patients.filter((p) =>
    (!search || p.name.includes(search) || p.mrn.includes(search) || p.bedNo.includes(search)) &&
    (!dept || dept === '全部' || p.deptName.includes(dept))
  );

  const stats = {
    total: filtered.length,
    high: filtered.filter((p) => p.riskLevel === 'high').length,
    medium: filtered.filter((p) => p.riskLevel === 'medium').length,
    aiAlerts: filtered.reduce((s, p) => s + p.aiAlerts, 0),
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

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="在院总数" value={stats.total} sublabel="本科室" /></Surface>
        <Surface><Metric label="高危患者" value={stats.high} accent="danger" sublabel={`${Math.round(stats.high / stats.total * 100)}%`} /></Surface>
        <Surface><Metric label="中危患者" value={stats.medium} accent="warning" /></Surface>
        <Surface><Metric label="AI 预警条数" value={stats.aiAlerts} accent="info" sublabel="待处理" /></Surface>
      </div>

      <Surface padding={0}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <Space size={10} wrap>
            <Select value={dept} onChange={setDept} style={{ width: 150 }}
              options={[
                { value: '全部', label: '所有科室' },
                { value: '心血管内科', label: '心血管内科' },
                { value: '肾内科', label: '肾内科' },
                { value: 'ICU', label: 'ICU' },
              ]} />
            <Select defaultValue="all" style={{ width: 130 }}
              options={[
                { value: 'all', label: '所有病房' },
                { value: 'icu', label: 'ICU 病房' },
                { value: 'normal', label: '普通病房' },
              ]} />
            <Select defaultValue="7d" style={{ width: 140 }}
              options={[
                { value: '7d', label: '近 7 天入院' },
                { value: '30d', label: '近 30 天入院' },
                { value: 'all', label: '所有在院' },
              ]} />
            <Select defaultValue="all" style={{ width: 120 }}
              options={[
                { value: 'all', label: '所有风险' },
                { value: 'high', label: '高危' },
                { value: 'medium', label: '中危' },
              ]} />
          </Space>
          <Input
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            placeholder="姓名 / 病案号 / 床号"
            value={search} onChange={(e) => setSearch(e.target.value)}
            style={{ width: 240 }} allowClear
          />
        </div>

        <Table
          rowSelection={{ type: 'checkbox' }}
          dataSource={filtered}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 20, showSizeChanger: true }}
          onRow={(row) => ({ onClick: () => navigate(`/patients/${row.id}`), style: { cursor: 'pointer' } })}
          columns={[
            {
              title: '床位', dataIndex: 'bedNo', width: 80,
              render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 500, fontSize: 12 }}>{v}</span>,
            },
            {
              title: '患者', width: 200,
              render: (_, p: Patient) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Avatar size={28} style={{
                    background: p.gender === 'male' ? 'linear-gradient(135deg, #0f766e, #14b8a6)' : 'linear-gradient(135deg, #be185d, #ec4899)',
                    fontSize: 12, fontWeight: 600,
                  }}>{p.name.charAt(0)}</Avatar>
                  <div>
                    <div style={{ fontWeight: 500, color: '#0f172a' }}>{p.name}</div>
                    <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#94a3b8' }}>MRN {p.mrn}</div>
                  </div>
                  {p.tags.includes('新入院') && <StatusPill tone="info">新</StatusPill>}
                </div>
              ),
            },
            {
              title: '年龄/性别', width: 90,
              render: (_, p) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{p.age} · {p.gender === 'male' ? '男' : '女'}</span>,
            },
            {
              title: '入院日', dataIndex: 'admittedAt', width: 100,
              render: (v: string, p: Patient) => (
                <div>
                  <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v.substring(5, 10)}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>第 {p.lengthOfStayDays} 天</div>
                </div>
              ),
            },
            { title: '主要诊断', dataIndex: 'primaryDiagnosis', ellipsis: true, render: (v) => <span style={{ fontSize: 13 }}>{v}</span> },
            { title: '风险', dataIndex: 'riskLevel', width: 90, render: (l: any) => <RiskBadge level={l} /> },
            {
              title: 'AI 预警', dataIndex: 'aiAlerts', width: 110,
              render: (n: number) => n > 0
                ? <StatusPill tone="warning" dot>{n} 条</StatusPill>
                : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
          ]}
        />

        <div style={{ padding: '14px 20px', borderTop: '1px solid #e2e8f0', display: 'flex', gap: 8, background: '#fafaf9' }}>
          <Button size="small" icon={<PlayCircleOutlined />}>对选中运行智能体</Button>
          <Button size="small" icon={<PlusOutlined />}>加入群组</Button>
          <Button size="small" icon={<ExportOutlined />}>导出 Excel</Button>
        </div>
      </Surface>
    </div>
  );
}
