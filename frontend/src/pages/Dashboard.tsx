import { Table, Space, Button, Tabs, Tag, Progress, Tooltip, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import {
  PlayCircleOutlined, PauseOutlined, ReloadOutlined, EyeOutlined,
  FileTextOutlined, AlertOutlined, DownloadOutlined, PlusOutlined,
} from '@ant-design/icons';
import { executionBatches, todoTasks, reports, currentUser } from '@/mock';
import { RiskBadge, StatusPill, Surface, PageTitle, Metric, Section, ToolBar } from '@/components/ui';
import type { ExecutionBatch, TodoTask, ReportItem } from '@/types';

const { Text } = Typography;

const batchStatusTone: Record<ExecutionBatch['status'], 'info' | 'neutral' | 'success' | 'warning' | 'danger'> = {
  running:   'info',
  pending:   'neutral',
  completed: 'success',
  paused:    'warning',
  failed:    'danger',
};

const batchStatusLabel: Record<ExecutionBatch['status'], string> = {
  running:   '运行中',
  pending:   '待开始',
  completed: '已完成',
  paused:    '已暂停',
  failed:    '失败',
};

const taskTypeColor: Record<TodoTask['type'], string> = {
  prescription_review:  'accent',
  monitoring:           'info',
  adr_followup:         'danger',
  discharge_education:  'neutral',
  report_review:        'neutral',
};

const taskTypeLabel: Record<TodoTask['type'], string> = {
  prescription_review:  '审方',
  monitoring:           '监护',
  adr_followup:         'ADR',
  discharge_education:  '出院教育',
  report_review:        '报告',
};

const reportTypeLabel: Record<ReportItem['type'], string> = {
  prescription_review_summary: '审方汇总',
  drug_evaluation:             '药品评价',
  adr_signal:                  'ADR 信号',
  chronic_disease_followup:    '慢病随访',
  mtm_plan:                    'MTM',
  discharge_education:         '出院教育',
  special_review:              '专项点评',
  pharmacy_consultation:       '会诊',
};

function fmtTime(s: string) {
  return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('running');

  const today = new Date();
  const todayStr = today.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
  const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][today.getDay()];

  const runningBatches = executionBatches.filter((b) => b.status === 'running' || b.status === 'pending');

  return (
    <div>
      {/* Hero - 大标题 + 4 指标 */}
      <PageTitle
        eyebrow={`${todayStr} · ${weekday}`}
        title={`早上好，${currentUser.displayName.replace('张', '')}药师`}
        description={`协和医院 · ${currentUser.primaryDeptName} · 今日共 ${todoTasks.length} 项待办，其中 ${todoTasks.filter((t) => t.riskLevel === 'high').length} 项为高优先级`}
        action={
          <Space>
            <Button icon={<DownloadOutlined />}>导出日报</Button>
            <Button type="primary" icon={<PlusOutlined />}>新建执行批次</Button>
          </Space>
        }
      />

      {/* 4 metric */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16,
        marginBottom: 24,
      }}>
        <Surface>
          <Metric
            label="待办任务"
            value={10}
            trend={{ value: '+3', direction: 'up', positive: false }}
            sublabel="vs. 昨日"
            accent="danger"
          />
        </Surface>
        <Surface>
          <Metric
            label="已完成"
            value={6}
            sublabel="今日"
            accent="success"
          />
        </Surface>
        <Surface>
          <Metric
            label="待办通知"
            value={9}
            sublabel="实时"
            accent="warning"
          />
        </Surface>
        <Surface>
          <Metric
            label="未读通知"
            value={13}
            sublabel="近 7 日"
            accent="info"
          />
        </Surface>
      </div>

      {/* 三视图 */}
      <Surface padding={0} style={{ overflow: 'hidden' }}>
        <ToolBar
          style={{ margin: 0, padding: '12px 20px 0', borderBottom: 'none' }}
          left={
            <Tabs
              activeKey={activeTab}
              onChange={setActiveTab}
              tabBarStyle={{ margin: 0 }}
              items={[
                { key: 'running',  label: <span>运行中 <span style={{ color: '#64748b', fontFamily: "'JetBrains Mono'" }}>{runningBatches.length}</span></span> },
                { key: 'todos',    label: <span>待办任务 <span style={{ color: '#dc2626', fontFamily: "'JetBrains Mono'" }}>{todoTasks.length}</span></span> },
                { key: 'reports',  label: <span>报告 <span style={{ color: '#64748b', fontFamily: "'JetBrains Mono'" }}>{reports.length}</span></span> },
              ]}
            />
          }
          right={
            <Space>
              <Button size="small">筛选</Button>
              <Button size="small">导出</Button>
            </Space>
          }
        />

        <div style={{ padding: '0 20px 20px' }}>
          {activeTab === 'running' && (
            <Table
              size="middle"
              dataSource={executionBatches}
              rowKey="id"
              pagination={false}
              style={{ marginTop: 8 }}
              columns={[
                {
                  title: '批次', dataIndex: 'batchName',
                  render: (v: string, r: ExecutionBatch) => (
                    <div>
                      <div style={{ fontWeight: 500, color: '#0f172a' }}>{v}</div>
                      <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2, display: 'flex', gap: 8 }}>
                        <span style={{ fontFamily: "'JetBrains Mono'", color: '#64748b' }}>#{r.id}</span>
                        {r.cohortName && <span>群组 · {r.cohortName}</span>}
                      </div>
                    </div>
                  ),
                },
                {
                  title: '智能体', dataIndex: 'agentName', width: 180,
                  render: (v: string, r: ExecutionBatch) => (
                    <Space direction="vertical" size={2}>
                      <StatusPill tone="accent">{v}</StatusPill>
                      <span style={{ fontSize: 11, color: '#94a3b8' }}>{r.agentCategory}</span>
                    </Space>
                  ),
                },
                {
                  title: '状态', dataIndex: 'status', width: 100,
                  render: (s: ExecutionBatch['status']) => <StatusPill tone={batchStatusTone[s]} dot>{batchStatusLabel[s]}</StatusPill>,
                },
                {
                  title: '进度', dataIndex: 'progress', width: 200,
                  render: (p: number, r: ExecutionBatch) => (
                    <Tooltip title={`${r.doneCount} / ${r.totalCount}`}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                          <span style={{ color: '#0f172a', fontFamily: "'JetBrains Mono'", fontWeight: 500 }}>{r.doneCount}/{r.totalCount}</span>
                          <span style={{ color: '#64748b', fontFamily: "'JetBrains Mono'" }}>{p}%</span>
                        </div>
                        <Progress percent={p} size="small" showInfo={false}
                          strokeColor={r.status === 'paused' ? '#f59e0b' : r.status === 'completed' ? '#15803d' : '#0f766e'} />
                      </div>
                    </Tooltip>
                  ),
                },
                { title: '创建人', dataIndex: 'creatorName', width: 80 },
                { title: '科室', dataIndex: 'deptName', width: 90 },
                {
                  title: '最近活动', dataIndex: 'lastActivityAt', width: 110,
                  render: (v: string) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{fmtTime(v)}</span>,
                },
                {
                  title: '', width: 100, align: 'right' as const,
                  render: (_: any, r: ExecutionBatch) => (
                    <Space size={2}>
                      {r.status === 'paused' && <Button size="small" type="text" icon={<ReloadOutlined />} />}
                      {r.status === 'running' && <Button size="small" type="text" icon={<PauseOutlined />} />}
                      <Button size="small" type="text" icon={<EyeOutlined />} onClick={() => navigate('/admin/agent-executions')} />
                    </Space>
                  ),
                },
              ]}
            />
          )}

          {activeTab === 'todos' && (
            <Table
              size="middle"
              dataSource={todoTasks}
              rowKey="id"
              pagination={false}
              style={{ marginTop: 8 }}
              columns={[
                {
                  title: '类型', dataIndex: 'type', width: 100,
                  render: (t: TodoTask['type']) => <StatusPill tone={taskTypeColor[t] as any}>{taskTypeLabel[t]}</StatusPill>,
                },
                { title: '风险', dataIndex: 'riskLevel', width: 80, render: (r: any) => r ? <RiskBadge level={r} /> : '—' },
                {
                  title: '任务',
                  render: (_: any, r: TodoTask) => (
                    <div>
                      <div style={{ fontWeight: 500, color: '#0f172a' }}>{r.title}</div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{r.description}</div>
                    </div>
                  ),
                },
                {
                  title: '创建', width: 110,
                  render: (_: any, r: TodoTask) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{fmtTime(r.createdAt)}</span>,
                },
                {
                  title: 'SLA', width: 130,
                  render: (_: any, r: TodoTask) => r.slaDueAt ? (
                    <span style={{
                      fontFamily: "'JetBrains Mono'", fontSize: 11,
                      color: new Date(r.slaDueAt).getTime() - Date.now() < 7200000 ? '#dc2626' : '#64748b',
                    }}>{fmtTime(r.slaDueAt)} 前</span>
                  ) : <Text type="secondary">—</Text>,
                },
                {
                  title: '', width: 80, align: 'right' as const,
                  render: (_: any, r: TodoTask) => <Button size="small" type="primary" onClick={() => navigate(r.link)}>处理</Button>,
                },
              ]}
            />
          )}

          {activeTab === 'reports' && (
            <Table
              size="middle"
              dataSource={reports}
              rowKey="id"
              pagination={false}
              style={{ marginTop: 8 }}
              columns={[
                {
                  title: '报告', dataIndex: 'title',
                  render: (v: string, r: ReportItem) => (
                    <div>
                      <a onClick={() => navigate(`/reports/${r.id}`)} style={{ fontWeight: 500, color: '#0f172a' }}>{v}</a>
                      {r.summary && <div style={{ fontSize: 12, color: '#64748b', marginTop: 2, maxWidth: 520, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.summary}</div>}
                    </div>
                  ),
                },
                {
                  title: '类型', dataIndex: 'type', width: 100,
                  render: (t: ReportItem['type']) => <StatusPill tone="info">{reportTypeLabel[t]}</StatusPill>,
                },
                { title: '智能体', dataIndex: 'agentName', width: 140, render: (v: string) => <span style={{ fontSize: 12 }}>{v}</span> },
                { title: '创建人', dataIndex: 'creatorName', width: 80 },
                {
                  title: '状态', dataIndex: 'status', width: 80,
                  render: (s: ReportItem['status']) => (
                    <StatusPill tone={s === 'published' ? 'success' : s === 'pending_review' ? 'warning' : 'neutral'}>
                      {s === 'published' ? '已发布' : s === 'pending_review' ? '待审' : s === 'draft' ? '草稿' : '归档'}
                    </StatusPill>
                  ),
                },
                {
                  title: '时间', width: 110,
                  render: (_: any, r: ReportItem) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{fmtTime(r.publishedAt ?? r.createdAt)}</span>,
                },
                {
                  title: '', width: 80, align: 'right' as const,
                  render: (_: any, r: ReportItem) => <Button size="small" type="link" onClick={() => navigate(`/reports/${r.id}`)}>查看</Button>,
                },
              ]}
            />
          )}
        </div>
      </Surface>
    </div>
  );
}
