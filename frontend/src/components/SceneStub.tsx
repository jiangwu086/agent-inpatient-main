// 通用场景占位页 - 与 AgentList 一致的卡片矩阵 UI
// 用于尚未实现详细 UI 的工作台，先展示"模块结构 + 智能体关联"
import { Space, Button } from 'antd';
import { useNavigate } from 'react-router-dom';
import { PlayCircleOutlined, ArrowRightOutlined, RobotOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill } from '@/components/ui';
import { agents } from '@/mock';
import { stageInfo } from '@/mock/agents';
import type { ReactNode } from 'react';

export interface SceneStat {
  key: string;
  label: string;
  value: number | string;
  sub: string;
  color?: string;
}

export interface SceneStubProps {
  eyebrow: string;
  title: string;
  description: string;
  /** 该场景关联的 Excel 智能体 id 列表 */
  relatedAgentIds: number[];
  /** 4 个顶部统计卡 */
  stats: SceneStat[];
  /** 业务卡片渲染（暂时显示关联智能体卡）*/
  emptyState?: ReactNode;
}

export function SceneStub({ eyebrow, title, description, relatedAgentIds, stats }: SceneStubProps) {
  const navigate = useNavigate();
  const related = agents.filter((a) => relatedAgentIds.includes(a.id));

  return (
    <div>
      <PageTitle
        eyebrow={eyebrow}
        title={title}
        description={description}
        action={
          <Space>
            <Button>导出</Button>
            <Button type="primary" icon={<PlayCircleOutlined />}>新建任务</Button>
          </Space>
        }
      />

      {/* 4 stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
        {stats.map((s) => (
          <Surface key={s.key} padding={14}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
                {s.label}
              </span>
              <span style={{
                fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em',
                color: s.color ?? '#09090b',
              }}>{s.value}</span>
            </div>
            <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 6 }}>{s.sub}</div>
          </Surface>
        ))}
      </div>

      {/* Toolbar */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 14, paddingBottom: 12, borderBottom: '1px solid rgba(9,9,11,0.08)',
      }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0f766e' }}>
          关联智能体 · {related.length}
        </div>
        <div style={{ fontSize: 12, color: '#71717a' }}>
          此场景由以下智能体协同支撑，详细 UI 开发中
        </div>
      </div>

      {/* 关联智能体卡片矩阵 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, marginBottom: 24 }}>
        {related.map((a) => (
          <Surface key={a.id} hoverable onClick={() => navigate(`/agents/${a.id}`)} padding={14}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <RobotOutlined style={{ color: '#0f766e', fontSize: 14 }} />
                  <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>{a.name}</h3>
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }}>v{a.currentVersion}</span>
                </div>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  <StatusPill tone={a.status === 'active' ? 'success' : a.status === 'canary' ? 'info' : 'neutral'} dot>
                    {a.status === 'active' ? '已启用' : a.status === 'canary' ? `灰度 ${a.canaryPct}%` : a.status === 'testing' ? '测试中' : '草稿'}
                  </StatusPill>
                  {a.stages.map((s) => (
                    <StatusPill key={s} tone="accent">{stageInfo[s].label}</StatusPill>
                  ))}
                </div>
              </div>
            </div>
            {a.description && (
              <p style={{
                margin: '0 0 12px', fontSize: 12, color: '#71717a', lineHeight: 1.55,
                display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
              }}>{a.description}</p>
            )}
            <div style={{
              padding: 10, background: '#fafaf9', borderRadius: 6,
              display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12,
              fontFamily: "'JetBrains Mono'",
            }}>
              <div>
                <div style={{ fontSize: 10, color: '#a1a1aa', letterSpacing: '0.08em', textTransform: 'uppercase' }}>7d 调用</div>
                <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>{a.invocations7d.toLocaleString()}</div>
              </div>
              <div>
                <div style={{ fontSize: 10, color: '#a1a1aa', letterSpacing: '0.08em', textTransform: 'uppercase' }}>采纳率</div>
                <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2, color: a.acceptanceRate ? '#16a34a' : '#cbd5e1' }}>
                  {a.acceptanceRate ? `${Math.round(a.acceptanceRate * 100)}%` : '—'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 10, color: '#a1a1aa', letterSpacing: '0.08em', textTransform: 'uppercase' }}>平均耗时</div>
                <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                  {a.avgDurationMs ? `${(a.avgDurationMs / 1000).toFixed(1)}s` : '—'}
                </div>
              </div>
            </div>
            <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>
                {a.triggerTypes[0] === 'event' ? '事件触发' : a.triggerTypes[0] === 'cohort' ? '群组执行' : a.triggerTypes[0] === 'cron' ? '定时任务' : '人工触发'}
              </span>
              <Button size="small" type="text" icon={<ArrowRightOutlined />}>查看智能体</Button>
            </div>
          </Surface>
        ))}
      </div>

      {/* 业务工作台占位说明 */}
      <Surface inset padding={20}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 8,
            background: '#ffffff', color: '#0f766e',
            border: '1px solid rgba(9,9,11,0.08)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <RobotOutlined style={{ fontSize: 20 }} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0f766e', marginBottom: 4 }}>
              业务工作台
            </div>
            <div style={{ fontSize: 13, color: '#3f3f46', lineHeight: 1.6 }}>
              此页面的详细业务 UI 在 V1.5 / V2 阶段开发。当前可在<a onClick={() => navigate('/agents')}>「智能体」</a>查看完整能力清单，
              在<a onClick={() => navigate('/reports')}>「报告中心」</a>查看历史输出。
            </div>
          </div>
        </div>
      </Surface>
    </div>
  );
}
