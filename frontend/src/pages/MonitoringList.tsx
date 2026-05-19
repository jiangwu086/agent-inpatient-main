import { Table, Space, Button, Select, Avatar } from 'antd';
import { PlayCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { patients } from '@/mock';
import { RiskBadge, StatusPill, Surface, PageTitle, Metric } from '@/components/ui';

export default function MonitoringList() {
  const navigate = useNavigate();
  const flagged = patients.filter((p) => p.aiAlerts > 0);
  const tasks = flagged.map((p, i) => ({
    id: 8000 + i, patient: p,
    taskTitle: `${p.aiAlerts} 条 AI 监护提示`,
    cohortName: p.deptName.includes('ICU') ? '心内 ICU 在院' : 'eGFR<60 + 抗菌药物',
    assignedAt: '今日 08:00',
    sla: p.riskLevel === 'high' ? '2h 内' : '24h 内',
  }));

  return (
    <div>
      <PageTitle
        eyebrow="药师工作台"
        title="用药监护"
        description="基于群组定时跑出的监护任务，按风险等级分类处理"
        action={
          <Space>
            <Button>导出报告</Button>
            <Button type="primary" icon={<PlayCircleOutlined />}>批量执行群组</Button>
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="待处理" value={tasks.filter((t) => t.patient.riskLevel === 'high' || t.patient.riskLevel === 'medium').length} accent="warning" /></Surface>
        <Surface><Metric label="高危" value={tasks.filter((t) => t.patient.riskLevel === 'high').length} accent="danger" /></Surface>
        <Surface><Metric label="今日已处理" value={18} accent="success" /></Surface>
        <Surface><Metric label="平均响应时间" value="1.2h" accent="info" sublabel="SLA 内" /></Surface>
      </div>

      <Surface padding={0}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0' }}>
          <Space>
            <Select defaultValue="all" style={{ width: 130 }} options={[
              { value: 'all', label: '所有风险' }, { value: 'high', label: '高危' }, { value: 'medium', label: '中危' },
            ]} />
            <Select defaultValue="all" style={{ width: 180 }} options={[
              { value: 'all', label: '所有群组' },
              { value: 'icu', label: '心内 ICU 在院' },
              { value: 'egfr', label: 'eGFR<60 + 抗菌药物' },
            ]} />
            <Select defaultValue="pending" style={{ width: 120 }} options={[
              { value: 'pending', label: '待处理' }, { value: 'handled', label: '已处理' }, { value: 'dismissed', label: '已忽略' },
            ]} />
          </Space>
        </div>

        <Table
          dataSource={tasks}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 20 }}
          columns={[
            { title: '风险', width: 80, render: (_, r: any) => <RiskBadge level={r.patient.riskLevel} /> },
            {
              title: '患者', width: 180,
              render: (_, r: any) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Avatar size={28} style={{
                    background: r.patient.gender === 'male' ? 'linear-gradient(135deg, #0f766e, #14b8a6)' : 'linear-gradient(135deg, #be185d, #ec4899)',
                    fontSize: 12, fontWeight: 600,
                  }}>{r.patient.name.charAt(0)}</Avatar>
                  <div>
                    <div style={{ fontWeight: 500 }}>{r.patient.name}</div>
                    <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#94a3b8' }}>{r.patient.bedNo} · {r.patient.deptName}</div>
                  </div>
                </div>
              ),
            },
            {
              title: '任务', dataIndex: 'taskTitle',
              render: (v) => <StatusPill tone="info" dot>{v}</StatusPill>,
            },
            { title: '来源群组', dataIndex: 'cohortName', render: (v) => <span style={{ fontSize: 12, color: '#475569' }}>{v}</span> },
            { title: '分配', dataIndex: 'assignedAt', width: 100, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{v}</span> },
            { title: 'SLA', dataIndex: 'sla', width: 80, render: (v) => <StatusPill tone="neutral">{v}</StatusPill> },
            {
              title: '', width: 130, align: 'right' as const,
              render: (_, r: any) => (
                <Space size={4}>
                  <Button size="small" type="primary" onClick={() => navigate(`/patients/${r.patient.id}`)}>处理</Button>
                  <Button size="small">忽略</Button>
                </Space>
              ),
            },
          ]}
        />
      </Surface>
    </div>
  );
}
