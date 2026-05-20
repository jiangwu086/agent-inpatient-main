// 单个 agent 的执行历史 (/agents/:id/executions)
import { Table, Space, Button, Select } from 'antd';
import { ArrowLeftOutlined, ExportOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useHideChromeOnMount } from '@/stores/ui';
import { agents as mockAgents } from '@/mock';
import { Surface, PageTitle, StatusPill } from '@/components/ui';
import { useApiQuery } from '@/hooks/useApi';
import { agentApi, agentExecutionApi } from '@/api/agent';

const fallbackExecutions = [
  { id: 'exec-9912', patient: '王某某 02-15', trigger: 'event',  status: 'completed', risk: 'high',   duration: 2.8, tokens: 770, accepted: true,  occurredAt: '2026-05-19T09:32:00Z' },
  { id: 'exec-9908', patient: '李某某 03-08', trigger: 'event',  status: 'completed', risk: 'high',   duration: 2.4, tokens: 680, accepted: true,  occurredAt: '2026-05-19T09:08:00Z' },
  { id: 'exec-9905', patient: '赵某某 01-22', trigger: 'event',  status: 'completed', risk: 'high',   duration: 3.1, tokens: 720, accepted: true,  occurredAt: '2026-05-19T08:42:00Z' },
  { id: 'exec-9902', patient: '钱某某 04-05', trigger: 'event',  status: 'completed', risk: 'normal', duration: 2.6, tokens: 510, accepted: true,  occurredAt: '2026-05-19T07:30:00Z' },
  { id: 'exec-9889', patient: '孙某某 02-09', trigger: 'manual', status: 'completed', risk: 'medium', duration: 3.4, tokens: 620, accepted: false, occurredAt: '2026-05-18T16:15:00Z' },
  { id: 'exec-9876', patient: '吴某某 03-15', trigger: 'cohort', status: 'failed',    risk: '',       duration: 5.2, tokens: 0,   accepted: false, occurredAt: '2026-05-18T10:30:00Z' },
];

export default function AgentExecutionHistory() {
  useHideChromeOnMount();
  const { id } = useParams();
  const navigate = useNavigate();
  const numericId = Number(id);
  const { data: agentData } = useApiQuery(
    ['agent', numericId],
    () => agentApi.get(numericId),
    { enabled: !Number.isNaN(numericId) },
  );
  const agent = agentData ?? mockAgents.find((a) => String(a.id) === id) ?? mockAgents[0];

  const { data: execData } = useApiQuery(
    ['agent', numericId, 'executions'],
    () => agentExecutionApi.list({ agentId: numericId }),
    { enabled: !Number.isNaN(numericId) },
  );
  const executions = (execData && execData.length > 0)
    ? execData.map((e) => ({
        id: e.id,
        patient: e.patientName ? `${e.patientName} ${e.patientMrn ?? ''}` : '—',
        trigger: e.trigger,
        status: e.status === 'success' ? 'completed' : e.status === 'failed' || e.status === 'timeout' ? 'failed' : 'running',
        risk: '',
        duration: Math.round(e.durationMs / 100) / 10,
        tokens: e.tokensIn + e.tokensOut,
        accepted: false,
        occurredAt: e.startedAt,
      }))
    : fallbackExecutions;

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(`/agents/${id}`)}>智能体详情</Button>
      </div>

      <PageTitle
        eyebrow={agent.category}
        title={`${agent.name} · 执行历史`}
        description={`v${agent.currentVersion} · 共 ${executions.length} 次记录 · 近 7 天数据`}
        action={<Button icon={<ExportOutlined />}>导出</Button>}
      />

      <Surface padding={0}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0' }}>
          <Space>
            <Select defaultValue="all" style={{ width: 130 }} options={[{ value: 'all', label: '所有触发' }, { value: 'event', label: '事件' }, { value: 'manual', label: '人工' }]} />
            <Select defaultValue="all" style={{ width: 130 }} options={[{ value: 'all', label: '所有状态' }, { value: 'completed', label: '完成' }, { value: 'failed', label: '失败' }]} />
          </Space>
        </div>

        <Table
          dataSource={executions}
          rowKey="id"
          size="middle"
          pagination={false}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: 'Exec ID', dataIndex: 'id', width: 130, render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb' }}>{v}</code> },
            { title: '患者', dataIndex: 'patient', width: 150 },
            { title: '触发', dataIndex: 'trigger', width: 80, render: (t) => <StatusPill tone="neutral">{t === 'event' ? '事件' : t === 'manual' ? '人工' : '群组'}</StatusPill> },
            { title: '状态', dataIndex: 'status', width: 90, render: (s) => <StatusPill tone={s === 'completed' ? 'success' : s === 'failed' ? 'danger' : 'info'} dot>{s === 'completed' ? '完成' : s === 'failed' ? '失败' : '运行中'}</StatusPill> },
            { title: '输出风险', dataIndex: 'risk', width: 100, render: (r) => r ? <StatusPill tone={r === 'high' ? 'danger' : r === 'medium' ? 'warning' : 'success'}>{r === 'high' ? '高' : r === 'medium' ? '中' : '正常'}</StatusPill> : <span style={{ color: '#cbd5e1' }}>—</span> },
            { title: '耗时', dataIndex: 'duration', width: 70, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v}s</span> },
            { title: 'Tokens', dataIndex: 'tokens', width: 80, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v}</span> },
            { title: '药师采纳', dataIndex: 'accepted', width: 90, render: (v, r: any) => r.status === 'failed' ? <span style={{ color: '#cbd5e1' }}>—</span> : v ? <StatusPill tone="success">采纳</StatusPill> : <StatusPill tone="neutral">未采纳</StatusPill> },
            { title: '时间', dataIndex: 'occurredAt', width: 140, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{new Date(v).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span> },
            { title: '', width: 80, align: 'right' as const, render: () => <Button size="small" type="link">详情</Button> },
          ]}
        />
      </Surface>
    </div>
  );
}
