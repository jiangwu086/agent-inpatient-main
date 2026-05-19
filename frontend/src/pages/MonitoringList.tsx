import { Space, Button, Select, Avatar, Tooltip, Table } from 'antd';
import { PlayCircleOutlined, ArrowRightOutlined, EyeInvisibleOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { patients } from '@/mock';
import { RiskBadge, StatusPill, Surface, PageTitle, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
import type { Patient, RiskLevel } from '@/types';

interface MonitoringTask {
  id: number;
  patient: Patient;
  taskTitle: string;
  cohortName: string;
  assignedAt: string;
  sla: string;
}

function MonitoringCard({ t, navigate }: { t: MonitoringTask; navigate: any }) {
  return (
    <Surface hoverable onClick={() => navigate(`/patients/${t.patient.id}`)} padding={14}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
        <Avatar size={36} style={{
          background: t.patient.gender === 'male' ? 'linear-gradient(135deg, #0f766e, #14b8a6)' : 'linear-gradient(135deg, #be185d, #ec4899)',
          fontSize: 14, fontWeight: 600, flexShrink: 0,
        }}>{t.patient.name.charAt(0)}</Avatar>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b' }}>{t.patient.name}</h3>
            <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{t.patient.age}</span>
          </div>
          <Space size={4}>
            <StatusPill tone="accent">床 {t.patient.bedNo}</StatusPill>
            <StatusPill tone="neutral">{t.patient.deptName}</StatusPill>
          </Space>
        </div>
        <RiskBadge level={t.patient.riskLevel} />
      </div>

      <div style={{
        padding: '10px 12px', background: '#fafaf9', borderRadius: 6, marginBottom: 12,
        borderLeft: `2px solid ${t.patient.riskLevel === 'high' ? '#dc2626' : t.patient.riskLevel === 'medium' ? '#d97706' : '#0f766e'}`,
      }}>
        <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginBottom: 3 }}>
          监护任务
        </div>
        <div style={{ fontSize: 13, fontWeight: 500, color: '#09090b' }}>{t.taskTitle}</div>
        <div style={{ fontSize: 11, color: '#71717a', marginTop: 4 }}>
          来源 · {t.cohortName}
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)' }}>
        <Space size={6} style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
          <ClockCircleOutlined style={{ fontSize: 11 }} />
          <span>分配 {t.assignedAt}</span>
          <span style={{ color: '#d4d4d8' }}>·</span>
          <Tooltip title="服务级别协议响应时间">
            <span style={{ color: t.patient.riskLevel === 'high' ? '#dc2626' : '#71717a' }}>SLA {t.sla}</span>
          </Tooltip>
        </Space>
        <Space size={4}>
          <Button type="text" size="small" icon={<EyeInvisibleOutlined />} title="忽略" />
          <Button type="primary" size="small" icon={<ArrowRightOutlined />}>处理</Button>
        </Space>
      </div>
    </Surface>
  );
}

export default function MonitoringList() {
  const navigate = useNavigate();
  const [view, setView] = useViewMode('monitoring', 'cards');
  const [risk, setRisk] = useState<RiskLevel | 'all'>('all');

  const flagged = patients.filter((p) => p.aiAlerts > 0);
  const tasks: MonitoringTask[] = flagged.map((p, i) => ({
    id: 8000 + i, patient: p,
    taskTitle: `${p.aiAlerts} 条 AI 监护提示`,
    cohortName: p.deptName.includes('ICU') ? '心内 ICU 在院' : 'eGFR<60 + 抗菌药物',
    assignedAt: '今日 08:00',
    sla: p.riskLevel === 'high' ? '2h 内' : '24h 内',
  }));
  const filtered = risk === 'all' ? tasks : tasks.filter((t) => t.patient.riskLevel === risk);

  const stats = [
    { key: 'all',    label: '总任务',  count: tasks.length, color: '#09090b', sub: '待处理' },
    { key: 'high',   label: '高危',    count: tasks.filter((t) => t.patient.riskLevel === 'high').length, color: '#dc2626', sub: '需 2h 响应' },
    { key: 'medium', label: '中危',    count: tasks.filter((t) => t.patient.riskLevel === 'medium').length, color: '#d97706', sub: '24h 内' },
    { key: 'low',    label: '关注',    count: tasks.filter((t) => t.patient.riskLevel === 'low').length, color: '#2563eb', sub: '常规跟踪' },
  ];

  return (
    <div>
      <PageTitle
        eyebrow="药师工作台"
        title="用药监护"
        description="基于患者群组的定时监护任务 · 按风险等级分类处理"
        action={
          <Space>
            <Button>导出报告</Button>
            <Button type="primary" icon={<PlayCircleOutlined />}>批量执行群组</Button>
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
        {stats.map((s) => {
          const active = risk === s.key;
          return (
            <Surface key={s.key} hoverable onClick={() => setRisk(s.key as any)} padding={14}
              style={active ? { borderColor: s.color, background: '#fafaf9' } : undefined}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: active ? s.color : '#71717a' }}>{s.label}</span>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em', color: s.color }}>{s.count}</span>
              </div>
              <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 6 }}>{s.sub}</div>
            </Surface>
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid rgba(9,9,11,0.08)' }}>
        <Space>
          <Select defaultValue="all" style={{ width: 180 }} size="small" options={[
            { value: 'all', label: '所有群组' },
            { value: 'icu', label: '心内 ICU 在院' },
            { value: 'egfr', label: 'eGFR<60 + 抗菌药物' },
          ]} />
          <Select defaultValue="pending" style={{ width: 120 }} size="small" options={[
            { value: 'pending', label: '待处理' }, { value: 'handled', label: '已处理' }, { value: 'dismissed', label: '已忽略' },
          ]} />
          <ViewToggle value={view} onChange={setView} />
        </Space>
      </div>

      {view === 'cards' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {filtered.map((t) => <MonitoringCard key={t.id} t={t} navigate={navigate} />)}
        </div>
      )}

      {view === 'list' && (
        <Surface padding={0}>
          <Table dataSource={filtered} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
            onRow={(t) => ({ onClick: () => navigate(`/patients/${t.patient.id}`), style: { cursor: 'pointer' } })}
            columns={[
              { title: '风险', width: 80, render: (_, t: MonitoringTask) => <RiskBadge level={t.patient.riskLevel} /> },
              { title: '患者', width: 180, render: (_, t: MonitoringTask) => (
                <Space><Avatar size={26} style={{ background: t.patient.gender === 'male' ? 'linear-gradient(135deg, #0f766e, #14b8a6)' : 'linear-gradient(135deg, #be185d, #ec4899)', fontSize: 11, fontWeight: 600 }}>{t.patient.name.charAt(0)}</Avatar><div><div style={{ fontWeight: 500 }}>{t.patient.name}</div><div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{t.patient.bedNo} · {t.patient.deptName}</div></div></Space>
              )},
              { title: '任务', dataIndex: 'taskTitle', render: (v) => <StatusPill tone="info" dot>{v}</StatusPill> },
              { title: '群组', dataIndex: 'cohortName', render: (v) => <span style={{ fontSize: 12, color: '#475569' }}>{v}</span> },
              { title: '分配', dataIndex: 'assignedAt', width: 100, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{v}</span> },
              { title: 'SLA', dataIndex: 'sla', width: 80, render: (v) => <StatusPill tone="neutral">{v}</StatusPill> },
              { title: '', width: 130, align: 'right' as const, render: () => (
                <Space size={4}><Button type="text" size="small" icon={<EyeInvisibleOutlined />} /><Button size="small" type="primary" icon={<ArrowRightOutlined />}>处理</Button></Space>
              )},
            ]}
          />
        </Surface>
      )}
    </div>
  );
}
