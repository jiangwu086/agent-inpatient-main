// 药事主任 / 质控 概览视图 —— 不是 inbox，是 dashboard
import { useNavigate } from 'react-router-dom';
import { ArrowRightOutlined, RiseOutlined, FallOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill } from '@/components/ui';
import { useCurrentRole } from '@/stores/role';

export function DirectorDashboard() {
  const role = useCurrentRole();
  const navigate = useNavigate();

  return (
    <div style={{ padding: 0 }}>
      <PageTitle
        eyebrow={role.shortName}
        title="药事管理概览"
        description={`${role.scope.label} · ${role.scope.detail ?? ''} · 实时同步`}
      />

      {/* 核心 KPI */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 16 }}>
        <KPI label="本月审方" value="2,847" trend="+12%" trendUp />
        <KPI label="本月报告" value="158"   trend="+8%"  trendUp />
        <KPI label="采纳率"   value="89%"  trend="+3%"  trendUp accent="success" />
        <KPI label="平均 SLA" value="42 m" trend="-8m" trendUp accent="success" />
      </div>

      {/* 抗菌药专项指标 */}
      <Surface style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 2 }}>
              抗菌药物使用 · 本月
            </div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>合理性指标</div>
          </div>
          <button onClick={() => navigate('/reports?type=special_review')} style={{ background: 'transparent', border: 'none', color: '#2563eb', fontSize: 12, cursor: 'pointer' }}>
            查看详细报表 <ArrowRightOutlined />
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
          <Sub label="使用率"     value="38.4%" target="≤ 40%" ok />
          <Sub label="DDDs/100"   value="42.6"  target="≤ 50"  ok />
          <Sub label="送检率"     value="91%"   target="≥ 80%" ok />
          <Sub label="特殊级占比" value="6.2%"  target="≤ 8%"  ok />
          <Sub label="联用比例"   value="11%"   target="≤ 10%" warn />
        </div>
      </Surface>

      {/* 药师产能 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 12, marginBottom: 16 }}>
        <Surface>
          <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }}>
            药师产能 · 本周
          </div>
          {[
            { name: '张药师', dept: '心内', done: 142, accept: 0.91, sla: '38m' },
            { name: '王药师', dept: '心内', done: 98,  accept: 0.85, sla: '52m' },
            { name: '李药师', dept: 'ICU',  done: 67,  accept: 0.94, sla: '21m' },
            { name: '陈药师', dept: '消化', done: 124, accept: 0.88, sla: '45m' },
            { name: '林药师', dept: '门诊', done: 38,  accept: 0.92, sla: '—' },
          ].map((p) => (
            <div key={p.name} style={{
              display: 'grid', gridTemplateColumns: '70px 60px 1fr 60px 50px',
              gap: 10, alignItems: 'center', padding: '8px 0',
              borderBottom: '1px solid rgba(9,9,11,0.04)', fontSize: 13,
            }}>
              <div style={{ fontWeight: 500 }}>{p.name}</div>
              <div style={{ fontSize: 11, color: '#71717a' }}>{p.dept}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ flex: 1, height: 4, background: '#f4f4f5', borderRadius: 2, overflow: 'hidden' }}>
                  <div style={{ width: `${(p.done / 150) * 100}%`, height: '100%', background: '#2563eb' }} />
                </div>
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#3f3f46', minWidth: 30, textAlign: 'right' }}>{p.done}</span>
              </div>
              <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: p.accept > 0.9 ? '#16a34a' : '#d97706', textAlign: 'right' }}>
                {Math.round(p.accept * 100)}%
              </div>
              <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a', textAlign: 'right' }}>{p.sla}</div>
            </div>
          ))}
        </Surface>

        <Surface>
          <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }}>
            重点风险事件 · 近 7 天
          </div>
          {[
            { tone: 'danger',  label: 'ADR 重度+', count: 2, sub: '需 24h 上报' },
            { tone: 'warning', label: '危急值响应超时', count: 1, sub: '已生成整改' },
            { tone: 'warning', label: '高警示药差错', count: 0, sub: '本周无' },
            { tone: 'info',    label: '特殊级抗菌药超 7d', count: 3, sub: '点评中' },
          ].map((r) => (
            <div key={r.label} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '10px 0', borderBottom: '1px solid rgba(9,9,11,0.04)',
            }}>
              <div>
                <StatusPill tone={r.tone as any} dot>{r.label}</StatusPill>
                <div style={{ fontSize: 11, color: '#a1a1aa', marginTop: 3, marginLeft: 2 }}>{r.sub}</div>
              </div>
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 20, fontWeight: 600, color: r.count > 0 ? '#09090b' : '#a1a1aa' }}>
                {r.count}
              </span>
            </div>
          ))}
        </Surface>
      </div>

      {/* 待你审批 */}
      <Surface>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
            待你审批
          </div>
          <button onClick={() => navigate('/reports')} style={{ background: 'transparent', border: 'none', color: '#2563eb', fontSize: 12, cursor: 'pointer' }}>
            全部 <ArrowRightOutlined />
          </button>
        </div>
        {[
          { type: '月度抗菌药点评', dept: '心内 / 张药师', sub: '5 月度合理性评价', sla: '5-25 前' },
          { type: '智能体上线申请', dept: '李药师 v1.2', sub: 'ICU TDM 解读 v1.2 灰度→ 全量', sla: '本周' },
          { type: 'Prompt 模板变更', dept: '王药师', sub: '抗菌药审查 v4.1 → v4.2', sla: '本周' },
        ].map((r, i) => (
          <div key={i} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '12px 0', borderBottom: '1px solid rgba(9,9,11,0.04)',
          }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 500 }}>{r.type}</div>
              <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>{r.dept} · {r.sub}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#d97706' }}>{r.sla}</span>
              <ArrowRightOutlined style={{ color: '#a1a1aa', fontSize: 11 }} />
            </div>
          </div>
        ))}
      </Surface>
    </div>
  );
}

function KPI({ label, value, trend, trendUp, accent }: { label: string; value: string; trend: string; trendUp?: boolean; accent?: 'success' }) {
  const color = accent === 'success' ? '#16a34a' : '#09090b';
  return (
    <Surface padding={16}>
      <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 26, fontWeight: 600, letterSpacing: '-0.02em', color }}>
          {value}
        </span>
        <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: trendUp ? '#16a34a' : '#dc2626' }}>
          {trendUp ? <RiseOutlined /> : <FallOutlined />} {trend}
        </span>
      </div>
    </Surface>
  );
}

function Sub({ label, value, target, ok, warn }: { label: string; value: string; target: string; ok?: boolean; warn?: boolean }) {
  const color = warn ? '#d97706' : ok ? '#16a34a' : '#09090b';
  return (
    <div>
      <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#a1a1aa', marginBottom: 4 }}>{label}</div>
      <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 20, fontWeight: 600, color, letterSpacing: '-0.01em' }}>{value}</div>
      <div style={{ fontSize: 10, color: '#a1a1aa', marginTop: 2 }}>目标 {target}</div>
    </div>
  );
}
