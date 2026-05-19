import { Table, Button, Space } from 'antd';
import { ReloadOutlined, WarningOutlined } from '@ant-design/icons';
import { dataQualitySummary, cdrCoverageMatrix, connectorsFull } from '@/mock';
import { StatusPill, Surface } from '@/components/ui';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

// inline 7-day data generator
function gen7d(base: number, dipAt?: number): { date: string; value: number }[] {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date('2026-05-20T00:00:00Z');
    d.setDate(d.getDate() - i);
    let v = base + Math.sin(i * 1.1) * base * 0.04;
    if (dipAt != null && i === dipAt) v -= base * 0.08;
    out.push({ date: `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')}`, value: Math.max(0, Math.min(1, v)) });
  }
  return out;
}

export default function DataQuality() {
  const coverageTrend = gen7d(0.94);
  const matchTrend = gen7d(0.92, 4);
  const parseTrend = gen7d(0.99);

  return (
    <div>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 16, gap: 12, flexWrap: 'wrap',
      }}>
        <Space size={8} />
        <Space size={8}>
          <Button icon={<ReloadOutlined />}>刷新</Button>
        </Space>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 16 }}>
        <KpiCard
          label="字段覆盖率"
          value={`${(dataQualitySummary.fieldCoverage.value * 100).toFixed(1)}%`}
          trend={`+${(dataQualitySummary.fieldCoverage.trend * 100).toFixed(1)}%`}
          trendUp positive
          baseline={`基线 ${(dataQualitySummary.fieldCoverage.baseline * 100).toFixed(0)}%`}
          color="#16a34a"
          mini={coverageTrend}
        />
        <KpiCard
          label="字典命中率"
          value={`${(dataQualitySummary.dictMatchRate.value * 100).toFixed(1)}%`}
          trend={`${(dataQualitySummary.dictMatchRate.trend * 100).toFixed(1)}%`}
          baseline={`基线 ${(dataQualitySummary.dictMatchRate.baseline * 100).toFixed(0)}%`}
          color="#d97706"
          mini={matchTrend}
        />
        <KpiCard
          label="解析失败率"
          value={`${(dataQualitySummary.parseFailureRate.value * 100).toFixed(2)}%`}
          trend={`+${(dataQualitySummary.parseFailureRate.trend * 100).toFixed(2)}%`}
          baseline="阈值 1%"
          color="#16a34a"
          mini={parseTrend}
        />
        <KpiCard
          label="Raw 留存"
          value={`${dataQualitySummary.rawStorageGb.toFixed(1)} GB`}
          baseline="30 天热数据"
          color="#2563eb"
          mini={gen7d(0.5).map((d) => ({ ...d, value: 12 + Math.random() * 2 }))}
        />
      </div>

      {/* 各数据源横向对比 */}
      <Surface padding={0} style={{ marginBottom: 14 }}>
        <div style={{ padding: '10px 16px', borderBottom: '1px solid rgba(9,9,11,0.06)' }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
            各数据源横向对比
          </div>
        </div>
        <Table
          size="middle" pagination={false}
          scroll={{ x: 'max-content' }}
          dataSource={connectorsFull}
          rowKey="code"
          columns={[
            {
              title: '数据源', dataIndex: 'name',
              render: (v, c) => (
                <div>
                  <strong style={{ color: '#0f172a' }}>{v}</strong>
                  <div style={{ fontSize: 10, color: '#94a3b8', fontFamily: MONO, marginTop: 2 }}>{c.code} · {c.vendor ?? '—'}</div>
                </div>
              ),
            },
            {
              title: '字段覆盖率', dataIndex: 'id', width: 180,
              render: (_, c) => {
                const v = c.status === 'error' ? 0 : Math.min(1, c.successRate * 0.98);
                return <ProgressBar value={v} tone={v > 0.9 ? 'success' : v > 0 ? 'warning' : 'danger'} />;
              },
            },
            {
              title: '字典命中率', dataIndex: 'id', width: 180,
              render: (_, c) => {
                const v = c.status === 'error' ? 0 : Math.min(1, c.successRate * 0.95);
                return <ProgressBar value={v} tone={v > 0.9 ? 'success' : v > 0 ? 'warning' : 'danger'} />;
              },
            },
            {
              title: '解析成功率', dataIndex: 'successRate', width: 180,
              render: (v) => <ProgressBar value={v} tone={v > 0.95 ? 'success' : v > 0 ? 'warning' : 'danger'} />,
            },
            {
              title: '今日量', dataIndex: 'todayEvents', width: 110, align: 'right' as const,
              render: (v) => <span style={{ fontFamily: MONO, fontSize: 12 }}>{v.toLocaleString('zh-CN')}</span>,
            },
            {
              title: '状态', dataIndex: 'status', width: 90,
              render: (s) => <StatusPill
                tone={s === 'active' ? 'success' : s === 'paused' ? 'warning' : 'danger'} dot
              >{s === 'active' ? '正常' : s === 'paused' ? '暂停' : '异常'}</StatusPill>,
            },
          ]}
        />
      </Surface>

      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 14, marginBottom: 14 }}>
        <Surface padding={14}>
          <div style={{ marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <div>
              <SectionHeader title="字段命中率趋势" subtitle="近 7 天 · 基线 95% · 5-15 出现下降" />
            </div>
            <span style={{ fontSize: 11, color: '#94a3b8', fontFamily: MONO }}>vs. baseline</span>
          </div>
          <TrendSvg data={matchTrend} baseline={0.95} color="#d97706" />
          <div style={{
            marginTop: 8, padding: '7px 10px', background: '#fffbeb', borderLeft: '3px solid #d97706',
            borderRadius: '0 4px 4px 0', fontSize: 11, color: '#78350f',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <WarningOutlined style={{ fontSize: 12 }} />
            <span>5-16 出现下降：HIS 升级后新增 SEX_CODE 值 "9"，已补充 value_map → 5-18 恢复</span>
          </div>
        </Surface>

        <Surface padding={14}>
          <SectionHeader title="问题字段 Top 10" subtitle="覆盖率 < 80% 或字典命中 < 80%" />
          <div style={{ display: 'grid', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
            {[
              ...dataQualitySummary.topIssueFields,
              { field: 'Encounter.discharge_date', value: 0.32, reason: '在院患者无值，正常' },
              { field: 'AllergyIntolerance.reaction', value: 0.42, reason: 'LLM 抽取置信度低' },
              { field: 'Observation.method', value: 0.55, reason: 'LIS HL7 OBX-17 缺失' },
              { field: 'MedicationRequest.indication', value: 0.78, reason: '医生未填写适应症' },
              { field: 'Procedure.performer', value: 0.61, reason: 'PACS 未传术者信息' },
              { field: 'Patient.emergency_contact', value: 0.67, reason: 'HIS 入院登记字段为空' },
            ].slice(0, 10).map((f) => (
              <div key={f.field} style={{
                padding: '6px 10px', background: '#fafaf9', borderRadius: 4,
                borderLeft: `3px solid ${f.value === 0 ? '#dc2626' : f.value < 0.5 ? '#dc2626' : '#d97706'}`,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <code style={{ fontFamily: MONO, fontSize: 11, color: '#0f172a', fontWeight: 600 }}>{f.field}</code>
                  <span style={{
                    fontFamily: MONO, fontSize: 11, fontWeight: 600,
                    color: f.value === 0 ? '#dc2626' : f.value < 0.5 ? '#dc2626' : '#d97706',
                  }}>{(f.value * 100).toFixed(0)}%</span>
                </div>
                <div style={{ fontSize: 10, color: '#71717a', marginTop: 2 }}>{f.reason}</div>
              </div>
            ))}
          </div>
        </Surface>
      </div>

      {/* CDR 资源覆盖率热力图 */}
      <Surface padding={14}>
        <SectionHeader title="数据完整性矩阵"
          subtitle="CDR 资源 × 各 Connector 的字段覆盖率（色深 = 覆盖率高，灰白 = 该 Connector 不承接此资源）" />
        <div style={{ overflowX: 'auto', marginTop: 8 }}>
          <table style={{ borderCollapse: 'collapse', fontSize: 11 }}>
            <thead>
              <tr>
                <th style={{
                  padding: '6px 10px', textAlign: 'left', color: '#71717a',
                  fontWeight: 600, fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase',
                  borderBottom: '1px solid rgba(9,9,11,0.08)',
                  position: 'sticky', left: 0, background: '#ffffff',
                }}>CDR 资源</th>
                {connectorsFull.map((c) => (
                  <th key={c.code} style={{
                    padding: '6px 8px', textAlign: 'center', color: '#71717a',
                    fontWeight: 600, fontSize: 10,
                    borderBottom: '1px solid rgba(9,9,11,0.08)',
                    writingMode: 'vertical-rl' as const,
                    transform: 'rotate(180deg)',
                    height: 70, verticalAlign: 'bottom',
                  }}>{c.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cdrCoverageMatrix.map((row) => (
                <tr key={row.resource}>
                  <td style={{
                    padding: '4px 10px', fontFamily: MONO, fontSize: 11, fontWeight: 600, color: '#0f172a',
                    borderBottom: '1px solid rgba(9,9,11,0.04)',
                    position: 'sticky', left: 0, background: '#ffffff',
                    whiteSpace: 'nowrap',
                  }}>{row.resource}</td>
                  {connectorsFull.map((c) => {
                    const v = row.perConnector[c.code] ?? 0;
                    return (
                      <td key={c.code} style={{
                        padding: 2, textAlign: 'center', borderBottom: '1px solid rgba(9,9,11,0.04)',
                      }}>
                        <div style={{
                          width: 60, height: 30, margin: 'auto',
                          background: v === 0 ? '#f8fafc' : heatColor(v),
                          color: v === 0 ? '#cbd5e1' : v > 0.5 ? '#ffffff' : '#0f172a',
                          borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontFamily: MONO, fontSize: 11, fontWeight: 600,
                        }}>{v === 0 ? '—' : `${(v * 100).toFixed(0)}%`}</div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12, fontSize: 11, color: '#71717a' }}>
          <span>图例:</span>
          {[0.2, 0.4, 0.6, 0.8, 1.0].map((v) => (
            <span key={v} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 18, height: 12, background: heatColor(v), borderRadius: 2, display: 'inline-block' }} />
              <span style={{ fontFamily: MONO }}>{(v * 100).toFixed(0)}%</span>
            </span>
          ))}
          <span style={{ marginLeft: 12 }}>
            <span style={{ width: 18, height: 12, background: '#f8fafc', borderRadius: 2, display: 'inline-block', verticalAlign: 'middle', marginRight: 4 }} />
            未承接
          </span>
        </div>
      </Surface>
    </div>
  );
}

function heatColor(v: number) {
  // 0..1 → blue scale
  const alpha = 0.15 + v * 0.75;
  return `rgba(37, 99, 235, ${alpha.toFixed(2)})`;
}

function KpiCard({ label, value, trend, trendUp, positive, baseline, color, mini }: {
  label: string; value: string; trend?: string; trendUp?: boolean; positive?: boolean;
  baseline?: string; color: string; mini: { date: string; value: number }[];
}) {
  return (
    <Surface padding={14}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>{label}</div>
        {trend && (
          <span style={{
            fontSize: 11, fontWeight: 600, fontFamily: MONO,
            color: positive ? '#16a34a' : '#dc2626',
          }}>
            {trendUp ? '↑' : '↓'} {trend}
          </span>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <div style={{
          fontFamily: MONO, fontSize: 24, fontWeight: 600, color,
          lineHeight: 1, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums',
        }}>{value}</div>
        {baseline && <span style={{ fontSize: 11, color: '#94a3b8' }}>{baseline}</span>}
      </div>
      <div style={{ marginTop: 10 }}>
        <MiniSpark data={mini} color={color} />
      </div>
    </Surface>
  );
}

function MiniSpark({ data, color }: { data: { date: string; value: number }[]; color: string }) {
  const W = 220, H = 36;
  const vals = data.map((d) => d.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(0.001, max - min);
  const step = data.length > 1 ? W / (data.length - 1) : 0;
  const pts = data.map((d, i) => [i * step, H - ((d.value - min) / span) * (H - 4) - 2] as const);
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H}>
      <path d={`${path} L ${W} ${H} L 0 ${H} Z`} fill={color} opacity={0.08} />
      <path d={path} stroke={color} fill="none" strokeWidth={1.5} />
      {pts.map((p, i) => i === pts.length - 1 && <circle key={i} cx={p[0]} cy={p[1]} r={2.5} fill={color} />)}
    </svg>
  );
}

function TrendSvg({ data, baseline, color }: { data: { date: string; value: number }[]; baseline: number; color: string }) {
  const H = 200, W = 600;
  const pad = { l: 36, r: 8, t: 12, b: 22 };
  const innerW = W - pad.l - pad.r, innerH = H - pad.t - pad.b;
  const yMin = 0.85, yMax = 1.0;
  const yOf = (v: number) => pad.t + innerH - ((v - yMin) / (yMax - yMin)) * innerH;
  const step = data.length > 1 ? innerW / (data.length - 1) : 0;
  const pts = data.map((d, i) => [pad.l + i * step, yOf(d.value)] as const);
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} style={{ display: 'block' }}>
      {[0, 0.25, 0.5, 0.75, 1].map((r, i) => (
        <line key={i} x1={pad.l} x2={pad.l + innerW}
          y1={pad.t + innerH * r} y2={pad.t + innerH * r}
          stroke="#f1f5f9" strokeWidth={1} />
      ))}
      <line x1={pad.l} x2={pad.l + innerW} y1={yOf(baseline)} y2={yOf(baseline)}
        stroke="#cbd5e1" strokeWidth={1} strokeDasharray="4,4" />
      <text x={pad.l + innerW + 4} y={yOf(baseline) + 3} fontSize={10} fill="#94a3b8" fontFamily={MONO}>
        {(baseline * 100).toFixed(0)}%
      </text>
      {[yMin, (yMin + yMax) / 2, yMax].map((v, i) => (
        <text key={i} x={pad.l - 6} y={yOf(v) + 3} textAnchor="end" fontSize={10} fill="#94a3b8" fontFamily={MONO}>
          {(v * 100).toFixed(0)}%
        </text>
      ))}
      <path d={`${path} L ${pad.l + innerW} ${pad.t + innerH} L ${pad.l} ${pad.t + innerH} Z`} fill={color} opacity={0.08} />
      <path d={path} stroke={color} fill="none" strokeWidth={2} />
      {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={3} fill={color} />)}
      {data.map((d, i) => (
        <text key={i} x={pad.l + i * step} y={H - 6} textAnchor="middle" fontSize={10} fill="#94a3b8" fontFamily={MONO}>
          {d.date}
        </text>
      ))}
    </svg>
  );
}

function ProgressBar({ value, tone }: { value: number; tone: 'success' | 'warning' | 'danger' }) {
  const colors = { success: '#16a34a', warning: '#d97706', danger: '#dc2626' };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 4, background: '#f1f5f9', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ width: `${value * 100}%`, height: '100%', background: colors[tone], transition: 'width 400ms' }} />
      </div>
      <span style={{ fontFamily: MONO, fontSize: 11, color: '#0f172a', minWidth: 38, textAlign: 'right' }}>{(value * 100).toFixed(1)}%</span>
    </div>
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <h3 style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>{title}</h3>
      {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
    </div>
  );
}

