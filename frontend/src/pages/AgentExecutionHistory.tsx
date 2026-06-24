// 单个 agent 的执行历史 (/agents/:id/executions)
import { useMemo, useState } from 'react';
import { Table, Space, Button, Select } from 'antd';
import { ArrowLeftOutlined, ExportOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useHideChromeOnMount } from '@/stores/ui';
import { Surface, PageTitle, StatusPill } from '@/components/ui';
import { EmptyState, TableEmpty } from '@/components/EmptyState';
import { useApiQuery } from '@/hooks/useApi';
import { agentApi, agentExecutionApi } from '@/api/agent';
import type { AgentExecutionItem } from '@/types';

export default function AgentExecutionHistory() {
  useHideChromeOnMount();
  const { id } = useParams();
  const navigate = useNavigate();
  const numericId = String(id ?? '');
  const valid = !!numericId && numericId !== 'undefined';
  const { data: agentData } = useApiQuery(
    ['agent', numericId],
    () => agentApi.get(numericId as any),
    { enabled: valid },
  );
  const agent = agentData;

  const { data: execData } = useApiQuery(
    ['agent', numericId, 'executions'],
    () => agentExecutionApi.list({ agentId: numericId as any }),
    { enabled: valid },
  );
  const executions = execData ?? [];
  const [triggerFilter, setTriggerFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const filteredExecutions = useMemo(() => executions.filter((e) => {
    if (triggerFilter !== 'all' && e.trigger !== triggerFilter) return false;
    if (statusFilter === 'completed') {
      const status = e.status as string;
      if (status !== 'completed' && status !== 'success') return false;
    } else if (statusFilter !== 'all' && e.status !== statusFilter) {
      return false;
    }
    return true;
  }), [executions, triggerFilter, statusFilter]);
  const hasDuration = filteredExecutions.some((e) => typeof e.durationMs === 'number' && e.durationMs > 0);
  const hasDecision = filteredExecutions.some((e) => !!e.decision);
  const columns = [
    { title: 'Exec ID', dataIndex: 'id', width: 150, render: (v: string) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb' }}>{v}</code> },
    { title: '患者', width: 170, render: (_: unknown, r: AgentExecutionItem) => r.patientName || r.patientMrn || '—' },
    { title: '触发', dataIndex: 'trigger', width: 90, render: (t: string) => <StatusPill tone="neutral">{triggerLabel(t)}</StatusPill> },
    { title: '状态', dataIndex: 'status', width: 100, render: (s: string) => <StatusPill tone={statusTone(s)} dot>{statusLabel(s)}</StatusPill> },
    ...(hasDuration ? [
      { title: '耗时', dataIndex: 'durationMs', width: 90, align: 'right' as const, render: (v: number) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{formatDuration(v)}</span> },
    ] : []),
    ...(hasDecision ? [
      { title: '决策', dataIndex: 'decision', width: 90, render: (v: string) => <StatusPill tone={v === 'approve' ? 'success' : v === 'reject' ? 'danger' : 'warning'}>{decisionLabel(v)}</StatusPill> },
    ] : []),
    { title: '时间', dataIndex: 'startedAt', width: 150, render: (v: string) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{formatDateTime(v)}</span> },
  ];

  if (!agent) {
    return (
      <div>
        <div style={{ marginBottom: 16 }}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/agents')}>智能体列表</Button>
        </div>
        <Surface padding={0}>
          <EmptyState
            icon="agent"
            title="Agent 不存在"
            action={{ label: '返回列表', onClick: () => navigate('/agents'), type: 'default' }}
          />
        </Surface>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(`/agents/${id}`)}>智能体详情</Button>
      </div>

      <PageTitle
        eyebrow={agent.category}
        title={`${agent.name} · 执行历史`}
        action={<Button icon={<ExportOutlined />}>导出</Button>}
      />

      <Surface padding={0}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0' }}>
          <Space>
            <Select value={triggerFilter} onChange={setTriggerFilter} style={{ width: 130 }} options={[{ value: 'all', label: '所有触发' }, { value: 'event', label: '事件' }, { value: 'manual', label: '人工' }, { value: 'cohort', label: '群组' }, { value: 'cron', label: '定时' }]} />
            <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 130 }} options={[{ value: 'all', label: '所有状态' }, { value: 'completed', label: '完成' }, { value: 'failed', label: '失败' }, { value: 'timeout', label: '超时' }, { value: 'running', label: '运行中' }]} />
          </Space>
        </div>

        <Table
          dataSource={filteredExecutions}
          rowKey="id"
          size="middle"
          pagination={false}
          scroll={{ x: 'max-content' }}
          columns={columns}
          locale={{ emptyText: <TableEmpty icon="agent" title="暂无执行记录" /> }}
        />
      </Surface>
    </div>
  );
}

function triggerLabel(v?: string) {
  return ({ event: '事件', manual: '人工', cron: '定时', cohort: '群组', api: 'API' } as Record<string, string>)[v ?? ''] ?? (v || '—');
}

function statusTone(v?: string) {
  if (v === 'failed') return 'danger' as const;
  if (v === 'timeout') return 'warning' as const;
  if (v === 'running') return 'info' as const;
  return 'success' as const;
}

function statusLabel(v?: string) {
  return ({ completed: '完成', success: '完成', partial: '部分完成', failed: '失败', timeout: '超时', running: '运行中', cancelled: '取消', suspended: '暂停' } as Record<string, string>)[v ?? ''] ?? (v || '—');
}

function decisionLabel(v?: string) {
  return ({ approve: '通过', revise: '退改', reject: '驳回' } as Record<string, string>)[v ?? ''] ?? (v || '—');
}

function formatDuration(v?: number) {
  return typeof v === 'number' && v > 0 ? `${(v / 1000).toFixed(1)}s` : '—';
}

function formatDateTime(v?: string) {
  return v ? new Date(v).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
}
