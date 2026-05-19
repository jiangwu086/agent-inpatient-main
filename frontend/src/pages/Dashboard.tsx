// 工作台首页 - 傻瓜式 · 一打开就知道"现在做什么"
import { Button, Tooltip } from 'antd';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRightOutlined, ClockCircleOutlined,
  CheckCircleFilled, FileTextOutlined,
  PlayCircleOutlined, ReadOutlined, MonitorOutlined,
  ApartmentOutlined, MedicineBoxOutlined,
} from '@ant-design/icons';
import { todoTasks, currentUser, executionBatches, reports } from '@/mock';
import { Surface, StatusPill, RiskBadge } from '@/components/ui';

export default function Dashboard() {
  const navigate = useNavigate();
  const today = new Date();
  const hour = today.getHours();
  const greeting = hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好';

  // 紧急任务
  const urgent = todoTasks.filter((t) => {
    if (!t.slaDueAt) return false;
    return new Date(t.slaDueAt).getTime() - Date.now() < 7200000;
  });
  const firstUrgent = urgent[0];

  // 我的一天
  const dayFlow = [
    { time: '08:00', icon: <ReadOutlined />,        label: '晨间扫描',  done: 47, total: 47, color: '#16a34a' },
    { time: '09:00', icon: <MedicineBoxOutlined />, label: '审方',     done: 3, total: 8, color: '#dc2626', link: '/tasks?type=prescription_review' },
    { time: '10:00', icon: <MonitorOutlined />,     label: '用药监护', done: 2, total: 6, color: '#d97706', link: '/tasks?type=monitoring' },
    { time: '14:00', icon: <ApartmentOutlined />,   label: '查房会诊', done: 0, total: 4, color: '#2563eb', link: '/tasks?type=consultation' },
    { time: '16:00', icon: <FileTextOutlined />,    label: '出院教育', done: 0, total: 4, color: '#7c3aed', link: '/tasks?type=discharge_education' },
  ];
  const totalDone = dayFlow.reduce((s, d) => s + d.done, 0);
  const totalAll = dayFlow.reduce((s, d) => s + d.total, 0);
  const allDone = totalDone === totalAll;

  return (
    <div>
      {/* ========== Hero 区 · 一句话告诉你做什么 ========== */}
      <div style={{
        marginBottom: 20, padding: '24px 28px',
        background: 'linear-gradient(135deg, #0f766e 0%, #134e4a 100%)',
        borderRadius: 10, color: '#ffffff',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#5eead4', marginBottom: 6 }}>
            {today.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
          </div>
          <div style={{ fontSize: 26, fontWeight: 600, letterSpacing: '-0.02em', marginBottom: 8 }}>
            {greeting}，{currentUser.displayName.replace('张', '')}药师
          </div>
          {allDone ? (
            <div style={{ fontSize: 15, color: '#a7f3d0' }}>
              <CheckCircleFilled style={{ marginRight: 6 }} />
              今日工作已全部完成 · 干得漂亮
            </div>
          ) : urgent.length > 0 ? (
            <div style={{ fontSize: 15, color: '#a7f3d0' }}>
              你有 <strong style={{ color: '#ffffff', fontFamily: "'JetBrains Mono'" }}>{urgent.length}</strong> 件紧急任务待处理
              {firstUrgent && <span> · 最紧急的是 <strong style={{ color: '#ffffff' }}>{firstUrgent.patientName} 的{firstUrgent.title}</strong></span>}
            </div>
          ) : (
            <div style={{ fontSize: 15, color: '#a7f3d0' }}>
              暂无紧急任务 · 可以处理 {todoTasks.length} 件常规待办
            </div>
          )}
        </div>
        {!allDone && firstUrgent && (
          <Button
            size="large"
            type="primary"
            onClick={() => firstUrgent.link && navigate(firstUrgent.link)}
            style={{
              background: '#ffffff', color: '#0f766e', border: 'none',
              fontWeight: 600, height: 44, padding: '0 24px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            }}
            icon={<PlayCircleOutlined />}
          >
            立即处理最紧急的
          </Button>
        )}
      </div>

      {/* ========== 我的一天 - 时间轴 ========== */}
      <Surface padding={0} style={{ marginBottom: 16 }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid rgba(9,9,11,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0f766e', marginBottom: 2 }}>
              我的一天
            </div>
            <div style={{ fontSize: 12, color: '#71717a' }}>
              当前 <span style={{ fontFamily: "'JetBrains Mono'", color: '#09090b', fontWeight: 500 }}>
                {today.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
              </span>
              {' · 进度 '}
              <span style={{ fontFamily: "'JetBrains Mono'", color: '#16a34a' }}>{totalDone}</span>
              {' / '}
              <span style={{ fontFamily: "'JetBrains Mono'" }}>{totalAll}</span>
              {' · 点击时段直达任务'}
            </div>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${dayFlow.length}, 1fr)`, gap: 0 }}>
          {dayFlow.map((d, i) => {
            const pct = d.total > 0 ? Math.round((d.done / d.total) * 100) : 0;
            const remaining = d.total - d.done;
            const isNow = i === 1; // 假定当前在审方阶段
            return (
              <div
                key={d.time}
                onClick={() => d.link && navigate(d.link)}
                style={{
                  padding: '18px 16px',
                  borderRight: i < dayFlow.length - 1 ? '1px solid rgba(9,9,11,0.04)' : 'none',
                  cursor: d.link ? 'pointer' : 'default',
                  transition: 'background 120ms cubic-bezier(0.2,0.8,0.2,1)',
                  background: isNow ? '#fffbeb' : 'transparent',
                  position: 'relative',
                }}
                onMouseEnter={(e) => { if (d.link && !isNow) e.currentTarget.style.background = '#fafaf9'; }}
                onMouseLeave={(e) => { if (d.link && !isNow) e.currentTarget.style.background = 'transparent'; }}
              >
                {isNow && (
                  <div style={{
                    position: 'absolute', top: 8, right: 8,
                    fontSize: 10, fontWeight: 600, letterSpacing: '0.08em',
                    color: '#d97706', textTransform: 'uppercase',
                  }}>NOW</div>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <div style={{
                    width: 28, height: 28, borderRadius: 6,
                    background: pct === 100 ? '#dcfce7' : '#fafaf9',
                    color: pct === 100 ? '#16a34a' : d.color,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 13, flexShrink: 0,
                  }}>{pct === 100 ? <CheckCircleFilled /> : d.icon}</div>
                  <div>
                    <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa', letterSpacing: '0.05em' }}>{d.time}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#09090b' }}>{d.label}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 6 }}>
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 18, fontWeight: 600, color: pct === 100 ? '#16a34a' : '#09090b' }}>
                    {d.done}
                  </span>
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#a1a1aa' }}>/ {d.total}</span>
                </div>
                <div style={{ height: 3, background: '#f4f4f5', borderRadius: 2, overflow: 'hidden', marginBottom: 6 }}>
                  <div style={{
                    width: `${pct}%`, height: '100%',
                    background: pct === 100 ? '#16a34a' : d.color,
                    transition: 'width 400ms cubic-bezier(0.2,0.8,0.2,1)',
                  }} />
                </div>
                <div style={{ fontSize: 11, color: '#71717a' }}>
                  {pct === 100 ? '✓ 已完成' : remaining > 0 ? `${remaining} 待处理` : '—'}
                </div>
              </div>
            );
          })}
        </div>
      </Surface>

      {/* ========== 紧急任务列表（直接处理）========== */}
      {urgent.length > 0 && (
        <Surface padding={0} style={{ marginBottom: 16 }}>
          <div style={{ padding: '14px 20px', borderBottom: '1px solid rgba(9,9,11,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#dc2626', marginBottom: 2 }}>
                立即处理
              </div>
              <div style={{ fontSize: 12, color: '#71717a' }}>{urgent.length} 件 SLA 2h 内的紧急任务</div>
            </div>
            <Button size="small" onClick={() => navigate('/tasks')}>查看全部任务 <ArrowRightOutlined /></Button>
          </div>
          {urgent.slice(0, 5).map((t, idx) => {
            const minsLeft = t.slaDueAt ? Math.floor((new Date(t.slaDueAt).getTime() - Date.now()) / 60000) : null;
            const overdue = minsLeft != null && minsLeft <= 0;
            return (
              <div
                key={t.id}
                onClick={() => navigate(t.link)}
                style={{
                  padding: '14px 20px',
                  borderBottom: idx < Math.min(urgent.length, 5) - 1 ? '1px solid rgba(9,9,11,0.04)' : 'none',
                  cursor: 'pointer',
                  transition: 'background 120ms cubic-bezier(0.2,0.8,0.2,1)',
                  display: 'flex', alignItems: 'center', gap: 14,
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#fafaf9'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
              >
                <RiskBadge level={t.riskLevel ?? 'low'} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                    <strong style={{ color: '#09090b' }}>{t.patientName}</strong>
                    {t.bedNo && <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }}>床 {t.bedNo}</span>}
                    <span style={{ color: '#d4d4d8' }}>·</span>
                    <span style={{ fontSize: 13, color: '#3f3f46' }}>{t.title}</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#71717a' }}>{t.description}</div>
                </div>
                <Tooltip title={t.slaDueAt ? `SLA: ${new Date(t.slaDueAt).toLocaleString('zh-CN')}` : ''}>
                  <span style={{
                    fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 500,
                    color: overdue ? '#dc2626' : '#d97706',
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                  }}>
                    <ClockCircleOutlined style={{ fontSize: 11 }} />
                    {overdue ? '已超时' : `${Math.floor((minsLeft ?? 0) / 60)}h${(minsLeft ?? 0) % 60}m`}
                  </span>
                </Tooltip>
                <Button size="small" type="primary" icon={<ArrowRightOutlined />}>处理</Button>
              </div>
            );
          })}
        </Surface>
      )}

      {/* ========== 完成后引导 + 底部统计 ========== */}
      {allDone && (
        <Surface padding={28} style={{ marginBottom: 16, textAlign: 'center' }}>
          <CheckCircleFilled style={{ fontSize: 42, color: '#16a34a', marginBottom: 12 }} />
          <div style={{ fontSize: 18, fontWeight: 600, color: '#09090b', marginBottom: 6 }}>今日任务全部完成</div>
          <div style={{ fontSize: 13, color: '#71717a', marginBottom: 20 }}>
            没有紧急任务了，你可以：
          </div>
          <div style={{ display: 'inline-flex', gap: 8 }}>
            <Button onClick={() => navigate('/reports')} icon={<FileTextOutlined />}>查看本周报告</Button>
            <Button onClick={() => navigate('/patients')}>巡查我的患者</Button>
            <Button type="primary" onClick={() => navigate('/runs/new')} icon={<PlayCircleOutlined />}>新建执行批次</Button>
          </div>
        </Surface>
      )}

      <Surface inset padding={20}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', flexWrap: 'wrap', gap: 16 }}>
          <Stat label="今日完成" value="18" color="#16a34a" />
          <Div />
          <Stat label="本周采纳率" value="89%" color="#16a34a" sub="↑ 3% vs 上周" />
          <Div />
          <Stat label="本月审方" value="247" sub="位列科室前 12%" />
          <Div />
          <Stat label="本月报告" value={`${reports.length}`} sub="智能体生成" />
          <Div />
          <Stat label="运行中批次" value={`${executionBatches.filter((b) => b.status === 'running').length}`} sub="后台异步" />
        </div>
      </Surface>
    </div>
  );
}

function Stat({ label, value, sub, color }: { label: string; value: string | number; sub?: string; color?: string }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em', color: color ?? '#09090b' }}>
        {value}
      </div>
      {sub && <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

function Div() {
  return <div style={{ width: 1, height: 32, background: 'rgba(9,9,11,0.08)' }} />;
}

// 为了支持空状态 + 引导，也加给其他页面用
export function EmptyHint({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div style={{ padding: '60px 20px', textAlign: 'center' }}>
      <div style={{ fontSize: 15, color: '#09090b', fontWeight: 500, marginBottom: 6 }}>{title}</div>
      <div style={{ fontSize: 13, color: '#71717a', marginBottom: action ? 20 : 0 }}>{description}</div>
      {action}
    </div>
  );
}

// 不再使用 StatusPill - 留作 placeholder, suppress unused
void StatusPill;
