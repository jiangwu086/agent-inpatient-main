import { Table, Space, Button, Select, Input, DatePicker } from 'antd';
import { ExportOutlined, SearchOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, Metric } from '@/components/ui';

const { RangePicker } = DatePicker;

const executions = [
  { id: 'exec-9912', agent: '抗菌药物审查',     version: '3.2', patient: '王某某 02-15', trigger: 'event',  status: 'completed', duration: 2.8, tokensIn: 450, tokensOut: 320, occurredAt: '2026-05-19T09:32:00Z' },
  { id: 'exec-9911', agent: '药学查房',         version: '3.2', patient: '李某某 03-08', trigger: 'cron',   status: 'completed', duration: 14.2, tokensIn: 1240, tokensOut: 880, occurredAt: '2026-05-19T07:30:00Z' },
  { id: 'exec-9910', agent: '医嘱审核',         version: '4.1', patient: '赵某某 01-22', trigger: 'event',  status: 'completed', duration: 2.1, tokensIn: 380, tokensOut: 260, occurredAt: '2026-05-19T08:42:00Z' },
  { id: 'exec-9909', agent: '出院教育生成',     version: '2.0', patient: '钱某某 04-05', trigger: 'event',  status: 'suspended', duration: 0,   tokensIn: 0,   tokensOut: 0,   occurredAt: '2026-05-19T08:00:00Z' },
  { id: 'exec-9908', agent: '抗菌药物审查',     version: '3.2', patient: '孙某某 02-09', trigger: 'manual', status: 'failed',    duration: 3.5, tokensIn: 420, tokensOut: 0,   occurredAt: '2026-05-19T07:15:00Z' },
  { id: 'exec-9907', agent: '药学监护',         version: '2.4', patient: '吴某某 03-15', trigger: 'cohort', status: 'completed', duration: 4.1, tokensIn: 560, tokensOut: 410, occurredAt: '2026-05-19T07:00:00Z' },
];

const statusConf = {
  completed: { tone: 'success' as const, label: '完成' },
  running:   { tone: 'info'    as const, label: '运行中' },
  suspended: { tone: 'warning' as const, label: '挂起' },
  failed:    { tone: 'danger'  as const, label: '失败' },
};

const triggerLabel: Record<string, string> = {
  event: '事件', cron: '定时', manual: '人工', cohort: '群组', retry: '重试',
};

export default function AgentExecutions() {
  return (
    <div>
      <PageTitle
        eyebrow="审计"
        title="Agent 执行历史"
        description="全院所有智能体执行记录 · 按月分区 · 保留 90 天热数据 + 1 年冷归档"
        action={<Button icon={<ExportOutlined />}>导出</Button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="今日执行" value={executions.length} accent="info" /></Surface>
        <Surface><Metric label="本月" value="12.4K" /></Surface>
        <Surface><Metric label="成功率" value={`${Math.round(executions.filter((e) => e.status === 'completed').length / executions.length * 100)}%`} accent="success" /></Surface>
        <Surface><Metric label="平均耗时" value="4.2s" sublabel="P95: 12s" /></Surface>
      </div>

      <Surface padding={0}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <Space wrap>
            <Select defaultValue="all" style={{ width: 160 }} options={[{ value: 'all', label: '所有智能体' }, { value: 'antimicrobial', label: '抗菌药物审查' }]} />
            <Select defaultValue="all" style={{ width: 130 }} options={[{ value: 'all', label: '所有触发' }, { value: 'event', label: '事件' }, { value: 'cron', label: '定时' }]} />
            <Select defaultValue="all" style={{ width: 130 }} options={[{ value: 'all', label: '所有状态' }, { value: 'completed', label: '完成' }, { value: 'failed', label: '失败' }]} />
            <RangePicker showTime placeholder={['开始', '结束']} />
          </Space>
          <Input prefix={<SearchOutlined />} placeholder="exec-id / patient" style={{ width: 200 }} />
        </div>

        <Table
          dataSource={executions}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 20 }}
          columns={[
            { title: 'Exec ID', dataIndex: 'id', width: 130, render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#0f766e' }}>{v}</code> },
            {
              title: '智能体', width: 200,
              render: (_, e: any) => (
                <div>
                  <strong style={{ fontSize: 13 }}>{e.agent}</strong>
                  <span style={{ marginLeft: 6, fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }}>v{e.version}</span>
                </div>
              ),
            },
            { title: '患者', dataIndex: 'patient', width: 140 },
            { title: '触发', dataIndex: 'trigger', width: 80, render: (t: any) => <StatusPill tone="neutral">{triggerLabel[t]}</StatusPill> },
            { title: '状态', dataIndex: 'status', width: 90, render: (s: any) => <StatusPill tone={statusConf[s as keyof typeof statusConf].tone} dot>{statusConf[s as keyof typeof statusConf].label}</StatusPill> },
            { title: '耗时', dataIndex: 'duration', width: 80, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v > 0 ? `${v}s` : '—'}</span> },
            {
              title: 'Tokens', width: 140,
              render: (_, e: any) => (
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>
                  in <span style={{ color: '#0f172a', fontWeight: 500 }}>{e.tokensIn}</span> /
                  out <span style={{ color: '#0f172a', fontWeight: 500 }}>{e.tokensOut}</span>
                </span>
              ),
            },
            {
              title: '时间', width: 140,
              render: (_, e: any) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{new Date(e.occurredAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>,
            },
            {
              title: '', width: 80, align: 'right' as const,
              render: () => <Button size="small" type="link">详情</Button>,
            },
          ]}
        />
      </Surface>
    </div>
  );
}
