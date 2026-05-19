import { Space, Button, Tabs, Progress, Tooltip } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import {
  PlayCircleOutlined, PauseOutlined, ReloadOutlined, EyeOutlined,
  FileTextOutlined, AlertOutlined, DownloadOutlined, PlusOutlined,
  ClockCircleOutlined, ArrowRightOutlined,
} from '@ant-design/icons';
import { executionBatches, todoTasks, reports, currentUser } from '@/mock';
import { RiskBadge, StatusPill, Surface, PageTitle } from '@/components/ui';
import type { ExecutionBatch, TodoTask, ReportItem } from '@/types';

const batchStatusConf: Record<ExecutionBatch['status'], { tone: any; label: string }> = {
  running:   { tone: 'info',    label: '运行中' },
  pending:   { tone: 'neutral', label: '待开始' },
  completed: { tone: 'success', label: '已完成' },
  paused:    { tone: 'warning', label: '已暂停' },
  failed:    { tone: 'danger',  label: '失败' },
};

const taskTypeConf: Record<TodoTask['type'], { tone: any; label: string }> = {
  prescription_review:  { tone: 'accent', label: '审方' },
  monitoring:           { tone: 'info',   label: '监护' },
  adr_followup:         { tone: 'danger', label: 'ADR 跟踪' },
  discharge_education:  { tone: 'neutral', label: '出院教育' },
  report_review:        { tone: 'neutral', label: '报告审阅' },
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

function fmt(s: string) {
  return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

// ---------- ExecutionBatchCard - 复刻 AgentCard 风格 ----------
function ExecutionBatchCard({ batch, navigate }: { batch: ExecutionBatch; navigate: any }) {
  const conf = batchStatusConf[batch.status];
  return (
    <Surface hoverable onClick={() => navigate('/admin/agent-executions')}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {batch.batchName}
            </h3>
            <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>#{batch.id}</code>
          </div>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
            <StatusPill tone={conf.tone} dot>{conf.label}</StatusPill>
            <StatusPill tone="accent">{batch.agentName}</StatusPill>
            <StatusPill tone="neutral">{batch.deptName}</StatusPill>
          </div>
          {batch.cohortName && (
            <div style={{ fontSize: 12, color: '#71717a', marginBottom: 12 }}>
              群组 · {batch.cohortName}
            </div>
          )}
        </div>
      </div>

      <div style={{ marginBottom: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
          <span style={{ fontSize: 11, color: '#71717a', letterSpacing: '0.04em', textTransform: 'uppercase' }}>进度</span>
          <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 500 }}>
            <span style={{ color: '#09090b' }}>{batch.doneCount}</span>
            <span style={{ color: '#a1a1aa' }}> / {batch.totalCount}</span>
          </span>
        </div>
        <div style={{ height: 4, background: '#f4f4f5', borderRadius: 2, overflow: 'hidden' }}>
          <div style={{
            width: `${batch.progress}%`, height: '100%',
            background: batch.status === 'paused' ? '#d97706' : batch.status === 'completed' ? '#16a34a' : '#0f766e',
            transition: 'width 400ms cubic-bezier(0.2,0.8,0.2,1)',
          }} />
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTop: '1px solid rgba(9,9,11,0.04)' }}>
        <Space size={12} style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
          <span>{batch.creatorName}</span>
          <span style={{ color: '#d4d4d8' }}>·</span>
          <span>{fmt(batch.lastActivityAt)}</span>
        </Space>
        <Space size={2}>
          {batch.status === 'paused' && <Button type="text" size="small" icon={<ReloadOutlined />} />}
          {batch.status === 'running' && <Button type="text" size="small" icon={<PauseOutlined />} />}
          <Button type="text" size="small" icon={<EyeOutlined />} />
        </Space>
      </div>
    </Surface>
  );
}

// ---------- TodoCard ----------
function TodoCard({ task, navigate }: { task: TodoTask; navigate: any }) {
  const conf = taskTypeConf[task.type];
  const minsLeft = task.slaDueAt ? Math.floor((new Date(task.slaDueAt).getTime() - Date.now()) / 60000) : null;
  const urgent = minsLeft != null && minsLeft < 120;
  return (
    <Surface hoverable onClick={() => navigate(task.link)} style={urgent ? { borderColor: 'rgba(220,38,38,0.3)' } : undefined}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <StatusPill tone={conf.tone}>{conf.label}</StatusPill>
        {task.riskLevel && <RiskBadge level={task.riskLevel} />}
        {urgent && <StatusPill tone="danger" dot>SLA 临近</StatusPill>}
      </div>
      <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em', marginBottom: 4 }}>
        {task.title}
      </h3>
      <p style={{ margin: 0, fontSize: 12, color: '#71717a', lineHeight: 1.55, marginBottom: 12 }}>
        {task.description}
      </p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)' }}>
        <Space size={8} style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
          <ClockCircleOutlined style={{ fontSize: 11 }} />
          <span>{fmt(task.createdAt)}</span>
          {task.slaDueAt && (
            <>
              <span style={{ color: '#d4d4d8' }}>·</span>
              <span style={{ color: urgent ? '#dc2626' : '#71717a' }}>
                {minsLeft != null && minsLeft > 0 ? `${Math.floor(minsLeft / 60)}h${minsLeft % 60}m 内` : '已超时'}
              </span>
            </>
          )}
        </Space>
        <Button size="small" type={urgent ? 'primary' : 'default'} icon={<ArrowRightOutlined />}>处理</Button>
      </div>
    </Surface>
  );
}

// ---------- ReportCard ----------
function ReportCard({ r, navigate }: { r: ReportItem; navigate: any }) {
  const statusConf = {
    draft:          { tone: 'neutral' as const, label: '草稿' },
    pending_review: { tone: 'warning' as const, label: '待审' },
    published:      { tone: 'success' as const, label: '已发布' },
    archived:       { tone: 'neutral' as const, label: '归档' },
  };
  return (
    <Surface hoverable onClick={() => navigate(`/reports/${r.id}`)}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
        <div style={{
          width: 32, height: 32, borderRadius: 6,
          background: '#f0fdfa', color: '#0f766e',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}>
          <FileTextOutlined style={{ fontSize: 14 }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
            {r.title}
          </h3>
          <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
            <StatusPill tone="info">{reportTypeLabel[r.type]}</StatusPill>
            <StatusPill tone={statusConf[r.status].tone} dot>{statusConf[r.status].label}</StatusPill>
          </div>
        </div>
      </div>
      {r.summary && (
        <p style={{
          margin: '0 0 12px', fontSize: 12, color: '#71717a', lineHeight: 1.55,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
        }}>{r.summary}</p>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)' }}>
        <Space size={8} style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
          <span>{r.agentName}</span>
          <span style={{ color: '#d4d4d8' }}>·</span>
          <span>{r.creatorName}</span>
          <span style={{ color: '#d4d4d8' }}>·</span>
          <span>{fmt(r.publishedAt ?? r.createdAt)}</span>
        </Space>
      </div>
    </Surface>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'running' | 'todos' | 'reports'>('running');

  const today = new Date();
  const todayStr = today.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
  const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][today.getDay()];

  // Quick stats cards - 当作 filter 卡片用
  const stats = [
    { key: 'todos',    label: '待办任务',  value: 10, sub: 'vs 昨日 +3',   accent: 'danger'  as const, tab: 'todos' as const },
    { key: 'done',     label: '已完成',    value: 6,  sub: '今日',         accent: 'success' as const, tab: null },
    { key: 'running',  label: '运行中批次',value: executionBatches.filter((b) => b.status === 'running').length, sub: `共 ${executionBatches.length} 批次`, accent: 'info' as const, tab: 'running' as const },
    { key: 'reports',  label: '报告',      value: reports.length, sub: '本周新增 3', accent: 'default' as const, tab: 'reports' as const },
  ];

  const runningBatches = executionBatches.filter((b) => b.status === 'running' || b.status === 'pending');

  return (
    <div>
      <PageTitle
        eyebrow={`${todayStr} · ${weekday}`}
        title={`早上好，${currentUser.displayName.replace('张', '')}药师`}
        description={`协和医院 · ${currentUser.primaryDeptName} · 今日共 ${todoTasks.length} 项待办，其中 ${todoTasks.filter((t) => t.riskLevel === 'high').length} 项为高优先级`}
        action={
          <Space>
            <Button icon={<DownloadOutlined />}>导出日报</Button>
            <Button type="primary" icon={<PlusOutlined />}>新建批次</Button>
          </Space>
        }
      />

      {/* 4 个可点击 stat 卡 - 同 AgentList 的 stage filter cards 模式 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
        {stats.map((s) => {
          const active = s.tab && tab === s.tab;
          return (
            <Surface
              key={s.key}
              hoverable={!!s.tab}
              onClick={s.tab ? () => setTab(s.tab!) : undefined}
              padding={14}
              style={active ? { borderColor: '#0f766e', background: '#f0fdfa' } : undefined}
            >
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: active ? '#0f766e' : '#71717a' }}>
                  {s.label}
                </span>
                <span style={{
                  fontFamily: "'JetBrains Mono'", fontSize: 24, fontWeight: 600, letterSpacing: '-0.02em',
                  color: s.accent === 'danger' ? '#dc2626' : s.accent === 'success' ? '#16a34a' : s.accent === 'info' ? '#2563eb' : '#09090b',
                }}>{s.value}</span>
              </div>
              <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 6 }}>{s.sub}</div>
            </Surface>
          );
        })}
      </div>

      {/* Tab Tabs - 标题栏样式 */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 14, paddingBottom: 10, borderBottom: '1px solid rgba(9,9,11,0.08)',
      }}>
        <Tabs
          activeKey={tab} onChange={(k) => setTab(k as any)}
          tabBarStyle={{ margin: 0, border: 0 }}
          renderTabBar={(props, DefaultTabBar) => <DefaultTabBar {...props} style={{ marginBottom: -10 }} />}
          items={[
            { key: 'running',  label: <span>运行中 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{runningBatches.length}</span></span> },
            { key: 'todos',    label: <span>待办 <span style={{ fontFamily: "'JetBrains Mono'", color: '#dc2626', marginLeft: 4 }}>{todoTasks.length}</span></span> },
            { key: 'reports',  label: <span>报告 <span style={{ fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }}>{reports.length}</span></span> },
          ]}
        />
        <Space size={4}>
          <Button size="small">筛选</Button>
          <Button size="small">导出</Button>
        </Space>
      </div>

      {/* 卡片网格 */}
      {tab === 'running' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {executionBatches.map((b) => <ExecutionBatchCard key={b.id} batch={b} navigate={navigate} />)}
        </div>
      )}
      {tab === 'todos' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {todoTasks.map((t) => <TodoCard key={t.id} task={t} navigate={navigate} />)}
        </div>
      )}
      {tab === 'reports' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {reports.map((r) => <ReportCard key={r.id} r={r} navigate={navigate} />)}
        </div>
      )}
    </div>
  );
}
