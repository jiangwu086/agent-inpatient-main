import { Space, Button, Tabs, Tag, Progress } from 'antd';
import { PlusOutlined, EditOutlined, HistoryOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { agents } from '@/mock';
import { stageInfo } from '@/mock/agents';
import { StatusPill, Surface, PageTitle, Metric } from '@/components/ui';
import type { AgentItem, AgentStage } from '@/types';

const statusTone = (s: AgentItem['status']) => {
  if (s === 'active') return 'success' as const;
  if (s === 'canary') return 'info' as const;
  if (s === 'testing') return 'warning' as const;
  return 'neutral' as const;
};

const statusLabel = (s: AgentItem['status'], canaryPct?: number) => {
  if (s === 'canary') return `灰度 ${canaryPct}%`;
  return { active: '已启用', testing: '测试中', draft: '草稿', paused: '暂停', archived: '归档' }[s] ?? s;
};

function AgentCard({ a }: { a: AgentItem }) {
  const navigate = useNavigate();
  return (
    <Surface
      hoverable
      onClick={() => navigate(`/agents/${a.id}`)}
      style={{ marginBottom: 0 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a' }}>{a.name}</h3>
            <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }}>v{a.currentVersion}</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            <StatusPill tone={statusTone(a.status)} dot>{statusLabel(a.status, a.canaryPct)}</StatusPill>
            {a.stages.map((s) => (
              <StatusPill key={s} tone="accent">{stageInfo[s].label}</StatusPill>
            ))}
          </div>
          {a.description && (
            <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.55, marginBottom: 12, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
              {a.description}
            </div>
          )}
        </div>
      </div>

      <div style={{
        display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12,
        padding: 12, background: '#fafaf9', borderRadius: 6, border: '1px solid #f1f5f9',
        fontFamily: "'JetBrains Mono'",
      }}>
        <div>
          <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>7d 调用</div>
          <div style={{ fontSize: 17, fontWeight: 600, color: '#0f172a', marginTop: 2 }}>{a.invocations7d.toLocaleString()}</div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>采纳率</div>
          <div style={{ fontSize: 17, fontWeight: 600, color: a.acceptanceRate ? '#15803d' : '#cbd5e1', marginTop: 2 }}>
            {a.acceptanceRate ? `${Math.round(a.acceptanceRate * 100)}%` : '—'}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>平均耗时</div>
          <div style={{ fontSize: 17, fontWeight: 600, color: '#0f172a', marginTop: 2 }}>
            {a.avgDurationMs ? `${(a.avgDurationMs / 1000).toFixed(1)}s` : '—'}
          </div>
        </div>
      </div>

      {a.status === 'canary' && a.canaryPct && (
        <div style={{ marginTop: 10, padding: '6px 10px', background: '#dbeafe', borderRadius: 4 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
            <span style={{ color: '#1e40af', fontWeight: 500 }}>灰度发布中</span>
            <span style={{ fontFamily: "'JetBrains Mono'", color: '#1e40af' }}>{a.canaryPct}%</span>
          </div>
          <div style={{ height: 4, background: '#bfdbfe', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{ width: `${a.canaryPct}%`, height: '100%', background: '#3b82f6', transition: 'width 400ms' }} />
          </div>
        </div>
      )}
    </Surface>
  );
}

export default function AgentList() {
  const navigate = useNavigate();
  const [stage, setStage] = useState<AgentStage | 'all'>('all');

  const filtered = stage === 'all' ? agents : agents.filter((a) => a.stages.includes(stage));

  return (
    <div>
      <PageTitle
        eyebrow="智能体平台"
        title="智能体目录"
        description="共 37 个药学智能体，覆盖入院 / 院中 / 出院 / 院外 / 跨阶段五大场景"
        action={<Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/agents/new')}>新建智能体</Button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12, marginBottom: 20 }}>
        {(['admission', 'inpatient', 'discharge', 'post_discharge', 'cross_stage'] as AgentStage[]).map((s) => {
          const count = agents.filter((a) => a.stages.includes(s)).length;
          const active = stage === s;
          return (
            <Surface
              key={s}
              hoverable
              onClick={() => setStage(active ? 'all' : s)}
              padding={14}
              style={active ? { borderColor: '#0f766e', background: '#f0fdfa' } : undefined}
            >
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: active ? '#0f766e' : '#64748b' }}>
                  {stageInfo[s].label}
                </div>
                <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 18, fontWeight: 600, color: '#0f172a' }}>{count}</div>
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
                {s === 'admission' ? '入院评估' : s === 'inpatient' ? '院中治疗' : s === 'discharge' ? '出院教育' : s === 'post_discharge' ? '院外随访' : '管理评价'}
              </div>
            </Surface>
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Space size={6}>
          <StatusPill tone="success" dot>已启用 {agents.filter((a) => a.status === 'active').length}</StatusPill>
          <StatusPill tone="info" dot>灰度 {agents.filter((a) => a.status === 'canary').length}</StatusPill>
          <StatusPill tone="warning" dot>测试 {agents.filter((a) => a.status === 'testing').length}</StatusPill>
          <StatusPill tone="neutral" dot>草稿 {agents.filter((a) => a.status === 'draft').length}</StatusPill>
        </Space>
        <span style={{ fontSize: 12, color: '#64748b' }}>
          {stage === 'all' ? '全部' : stageInfo[stage].label} · 共 <strong style={{ color: '#0f172a' }}>{filtered.length}</strong> 个智能体
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        {filtered.map((a) => <AgentCard key={a.id} a={a} />)}
      </div>
    </div>
  );
}
