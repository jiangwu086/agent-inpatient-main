import { Space, Button, Select, Avatar, Tooltip, Table } from 'antd';
import { PlayCircleOutlined, ArrowRightOutlined, EyeInvisibleOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { patients as mockPatients } from '@/mock';
import { RiskBadge, StatusPill, Surface, ViewToggle } from '@/components/ui';
import { EmptyState, CardListSkeleton, TableSkeleton } from '@/components/EmptyState';
import { useViewMode } from '@/hooks/useViewMode';
import { useApiQuery } from '@/hooks/useApi';
import { monitoringTaskApi } from '@/api/workbench';
import { patientApi } from '@/api/cdr';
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
          background: t.patient.gender === 'male' ? 'linear-gradient(135deg, #2563eb, #3b82f6)' : 'linear-gradient(135deg, #be185d, #ec4899)',
          fontSize: 14, fontWeight: 600, flexShrink: 0,
        }}>{(t.patient.name ?? '?').charAt(0)}</Avatar>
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
        borderLeft: `2px solid ${t.patient.riskLevel === 'high' ? '#dc2626' : t.patient.riskLevel === 'medium' ? '#d97706' : '#2563eb'}`,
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

  // 监护任务（L4 真接口；mock 模式下为空，下方走患者列表 fallback）
  useApiQuery(['monitoring-tasks'], () => monitoringTaskApi.list());

  const { data: patientPage, isLoading } = useApiQuery(
    ['cdr', 'patients', 'monitoring'],
    () => patientApi.list({ size: 100 }),
  );
  const patients: Patient[] = patientPage?.items ?? [];
  const flagged = patients.filter((p) => p.aiAlerts > 0);
  const tasks: MonitoringTask[] = flagged.map((p, i) => ({
    id: 8000 + i, patient: p,
    taskTitle: `${p.aiAlerts} 条 AI 监护提示`,
    cohortName: p.deptName.includes('ICU') ? '心内 ICU 在院' : 'eGFR<60 + 抗菌药物',
    assignedAt: '今日 08:00',
    sla: p.riskLevel === 'high' ? '2h 内' : '24h 内',
  }));
  const filtered = risk === 'all' ? tasks : tasks.filter((t) => t.patient.riskLevel === risk);
  const rCount = (r: string) => tasks.filter((t) => t.patient.riskLevel === r).length;

  return (
    <div>
      {/* Toolbar - 一行：筛选 + 视图 + 操作按钮 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }}>
        <Space wrap size={6}>
          <Select
            mode="multiple" allowClear placeholder="风险"
            value={risk === 'all' ? [] : [risk]}
            onChange={(v) => setRisk(v.length > 0 ? v[v.length - 1] : 'all')}
            style={{ minWidth: 170 }} maxTagCount="responsive"
            options={[
              { value: 'high',   label: `高危 (${rCount('high')})` },
              { value: 'medium', label: `中危 (${rCount('medium')})` },
              { value: 'low',    label: `关注 (${rCount('low')})` },
              { value: 'normal', label: `正常 (${rCount('normal')})` },
            ]}
          />
          <Select
            allowClear placeholder="群组" style={{ minWidth: 200 }}
            options={[{ value: 'icu', label: '心内 ICU 在院' }, { value: 'egfr', label: 'eGFR<60 + 抗菌药物' }]}
          />
          <Select
            defaultValue="pending" style={{ minWidth: 120 }}
            options={[{ value: 'pending', label: '待处理' }, { value: 'handled', label: '已处理' }, { value: 'dismissed', label: '已忽略' }]}
          />
        </Space>
        <Space size={8}>
          <ViewToggle value={view} onChange={setView} />
          <Button>导出报告</Button>
          <Button type="primary" icon={<PlayCircleOutlined />}>批量执行群组</Button>
        </Space>
      </div>

      {/* 表格左上角统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        共 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{tasks.length}</strong> 任务
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#dc2626' }}>{rCount('high')} 高危</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#d97706' }}>{rCount('medium')} 中危</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#2563eb' }}>{rCount('low')} 关注</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong>
      </div>

      {view === 'cards' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 12 }}>
          {filtered.map((t) => <MonitoringCard key={t.id} t={t} navigate={navigate} />)}
        </div>
      )}

      {view === 'list' && (
        <Surface padding={0}>
          <Table loading={isLoading} dataSource={filtered} rowKey="id" size="middle" pagination={{ pageSize: 20 }}
            scroll={{ x: 'max-content' }}
            onRow={(t) => ({ onClick: () => navigate(`/patients/${t.patient.id}`), style: { cursor: 'pointer' } })}
            columns={[
              { title: '风险', width: 80, render: (_, t: MonitoringTask) => <RiskBadge level={t.patient.riskLevel} /> },
              { title: '患者', width: 180, render: (_, t: MonitoringTask) => (
                <Space><Avatar size={26} style={{ background: t.patient.gender === 'male' ? 'linear-gradient(135deg, #2563eb, #3b82f6)' : 'linear-gradient(135deg, #be185d, #ec4899)', fontSize: 11, fontWeight: 600 }}>{(t.patient.name ?? '?').charAt(0)}</Avatar><div><div style={{ fontWeight: 500 }}>{t.patient.name}</div><div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{t.patient.bedNo} · {t.patient.deptName}</div></div></Space>
              )},
              { title: '任务', dataIndex: 'taskTitle', render: (v) => <StatusPill tone="info" dot>{v}</StatusPill> },
              { title: '群组', dataIndex: 'cohortName', render: (v) => <span style={{ fontSize: 12, color: '#475569' }}>{v}</span> },
              { title: '分配', dataIndex: 'assignedAt', width: 100, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>{v}</span> },
              { title: 'SLA', dataIndex: 'sla', width: 80, render: (v) => <StatusPill tone="neutral">{v}</StatusPill> },
              { title: '操作', width: 60, align: 'right' as const, render: (_, t: MonitoringTask) => (
                <a onClick={(e) => { e.stopPropagation(); navigate(`/patients/${t.patient.id}`); }} style={{ color: '#2563eb' }}>查看</a>
              )},
            ]}
          />
        </Surface>
      )}
    </div>
  );
}
