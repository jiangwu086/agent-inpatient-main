// 15 元服务费月度报表 (/admin/billing-monthly-report)
import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Space, Select, message, Modal } from 'antd';
import {
  ArrowLeftOutlined, FileExcelOutlined, ProfileOutlined,
  DownloadOutlined, ExperimentOutlined,
} from '@ant-design/icons';
import { useHideChromeOnMount } from '@/stores/ui';
import { billingMonthlyReport } from '@/mock';
import { Surface, StatusPill } from '@/components/ui';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const months = ['2026-03', '2026-04', '2026-05'];

export default function BillingMonthlyReport() {
  useHideChromeOnMount();
  const navigate = useNavigate();
  const [month, setMonth] = useState('2026-05');
  const data = useMemo(() => billingMonthlyReport, []);

  const total = data.received;
  const dailyMax = Math.max(...data.dailyTrend.map((d) => d.amount));
  const countMax = Math.max(...data.dailyTrend.map((d) => d.count));
  const reasonsTotal = data.failureReasons.reduce((s, r) => s + r.count, 0);

  return (
    <div style={{ margin: -24, height: '100vh', display: 'flex', flexDirection: 'column', background: '#ffffff' }}>
      <div style={{
        flexShrink: 0, padding: '10px 20px 12px',
        background: '#ffffff', boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Space size={12}>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/billing-charges')} />
            <div style={{
              width: 36, height: 36, borderRadius: 8, flexShrink: 0,
              background: '#eff6ff', color: '#2563eb',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
            }}>
              <ProfileOutlined />
            </div>
            <div style={{ lineHeight: 1.3 }}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b' }}>
                15 元服务费月度报表
              </h2>
              <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>
                {month} · 全院 · 应收 / 实收 / 失败 / 在途 / 抽查归档
              </div>
            </div>
          </Space>
          <Space size={6}>
            <Select size="small" value={month} onChange={setMonth} style={{ width: 140 }}
              options={months.map((m) => ({ value: m, label: m }))} />
            <Button size="small" type="primary" icon={<FileExcelOutlined />}
              onClick={() => message.success('导出 Excel ' + month + '.xlsx（mock）')}>
              导出 Excel
            </Button>
          </Space>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 20, background: '#f8fafc' }}>
        {/* 顶部总数 */}
        <Surface padding={20} style={{ marginBottom: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr 1fr 1fr 1fr', gap: 20, alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 8 }}>
                {month} 全院实收（人民币）
              </div>
              <div style={{ fontFamily: MONO, fontSize: 36, fontWeight: 700, color: '#16a34a', letterSpacing: '-0.03em' }}>
                ¥{total.toLocaleString()}
              </div>
              <div style={{ marginTop: 6, fontSize: 12, color: '#71717a' }}>
                共 {data.ackedCount.toLocaleString()} 笔 / 应收 {data.totalCount.toLocaleString()} 笔 · 平均床日 ¥{data.avgPerBedDay}
              </div>
            </div>
            <BigStat label="应收" value={`¥${data.receivable.toLocaleString()}`} color="#2563eb" />
            <BigStat label="实收" value={`¥${data.received.toLocaleString()}`} color="#16a34a"
              hint={`占 ${((data.received / data.receivable) * 100).toFixed(1)}%`} />
            <BigStat label="失败" value={String(data.failedCount)} color="#dc2626" hint="待人工处理" />
            <BigStat label="在途" value={String(data.inflightCount)} color="#d97706" hint="队列中" />
          </div>
        </Surface>

        {/* 按科室收入排行 + 失败原因分布 */}
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 14, marginBottom: 14 }}>
          <Surface padding={16}>
            <SectionHeader title="按科室收入排行" subtitle={`${data.byDept.length} 个科室 · 横向柱状`} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {data.byDept.map((d) => {
                const max = Math.max(...data.byDept.map((x) => x.amount));
                return (
                  <div key={d.dept} style={{ display: 'grid', gridTemplateColumns: '90px 1fr 96px 70px', gap: 10, alignItems: 'center', fontSize: 12 }}>
                    <span style={{ color: '#3f3f46' }}>{d.dept}</span>
                    <div style={{ height: 8, background: '#f1f5f9', borderRadius: 2, overflow: 'hidden' }}>
                      <div style={{ width: `${(d.amount / max) * 100}%`, height: '100%', background: 'linear-gradient(90deg, #2563eb 0%, #60a5fa 100%)' }} />
                    </div>
                    <span style={{ fontFamily: MONO, color: '#16a34a', fontWeight: 600, textAlign: 'right' }}>¥{d.amount.toLocaleString()}</span>
                    <span style={{ fontFamily: MONO, color: '#71717a', fontSize: 11, textAlign: 'right' }}>{d.count} 笔</span>
                  </div>
                );
              })}
            </div>
          </Surface>

          <Surface padding={16}>
            <SectionHeader title="失败原因分布" subtitle={`共 ${reasonsTotal} 条`} />
            <PieChart data={data.failureReasons} />
            <div style={{ marginTop: 12 }}>
              {data.failureReasons.map((r) => (
                <div key={r.reason} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6, fontSize: 12 }}>
                  <span style={{ width: 10, height: 10, background: r.color, borderRadius: 2 }} />
                  <span style={{ flex: 1, color: '#3f3f46' }}>{r.reason}</span>
                  <span style={{ fontFamily: MONO, color: '#09090b', fontWeight: 600 }}>{r.count}</span>
                  <span style={{ fontFamily: MONO, color: '#71717a', minWidth: 36, textAlign: 'right' }}>
                    {((r.count / reasonsTotal) * 100).toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>
          </Surface>
        </div>

        {/* 30 天日线 */}
        <Surface padding={16} style={{ marginBottom: 14 }}>
          <SectionHeader title="30 天日线" subtitle="日收入（蓝线） + 日笔数（橙柱）· 双轴" />
          <DailyTrendChart data={data.dailyTrend} amountMax={dailyMax} countMax={countMax} />
        </Surface>

        {/* 按医生收入 Top 20 + 抽查证据归档统计 */}
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 14 }}>
          <Surface padding={16}>
            <SectionHeader title="按医生收入排行 Top 20" subtitle="实收金额降序" />
            <div style={{ display: 'grid', gridTemplateColumns: '40px 1fr 80px 96px 70px', gap: 10, alignItems: 'center', fontSize: 11, color: '#71717a', padding: '4px 0', borderBottom: '1px solid rgba(9,9,11,0.06)', marginBottom: 4 }}>
              <span>#</span><span>姓名</span><span>科室</span><span style={{ textAlign: 'right' }}>金额</span><span style={{ textAlign: 'right' }}>笔数</span>
            </div>
            {data.byPhysician.slice(0, 20).map((p, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '40px 1fr 80px 96px 70px', gap: 10, alignItems: 'center', fontSize: 12, padding: '6px 0', borderBottom: '1px solid rgba(9,9,11,0.04)' }}>
                <span style={{ fontFamily: MONO, color: i < 3 ? '#d97706' : '#71717a', fontWeight: i < 3 ? 700 : 400 }}>{i + 1}</span>
                <span style={{ color: '#0f172a', fontWeight: 500 }}>{p.name}</span>
                <span style={{ color: '#3f3f46', fontSize: 11 }}>{p.dept}</span>
                <span style={{ fontFamily: MONO, color: '#16a34a', textAlign: 'right', fontWeight: 600 }}>¥{p.amount.toLocaleString()}</span>
                <span style={{ fontFamily: MONO, color: '#71717a', textAlign: 'right' }}>{p.count}</span>
              </div>
            ))}
          </Surface>

          <Surface padding={16}>
            <SectionHeader title="抽查证据归档统计" subtitle="医保飞检抽查准备度" />
            <ArchiveAuditCard data={data} />
          </Surface>
        </div>
      </div>
    </div>
  );
}

// ─── 子组件 ─────────────────────────────────────────
function BigStat({ label, value, color, hint }: { label: string; value: string; color: string; hint?: string }) {
  return (
    <div>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', color: '#71717a', textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontFamily: MONO, fontSize: 22, fontWeight: 700, color, marginTop: 4, letterSpacing: '-0.02em' }}>{value}</div>
      {hint && <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{hint}</div>}
    </div>
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <h3 style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
        {title}
      </h3>
      {subtitle && <div style={{ marginTop: 2, color: '#3f3f46', fontSize: 12 }}>{subtitle}</div>}
    </div>
  );
}

function PieChart({ data }: { data: Array<{ reason: string; count: number; color: string }> }) {
  const total = data.reduce((s, d) => s + d.count, 0);
  const cx = 80, cy = 80, r = 65;
  let acc = 0;
  return (
    <svg viewBox="0 0 160 160" width={160} height={160} style={{ display: 'block', margin: '0 auto' }}>
      {data.map((d, i) => {
        const start = (acc / total) * Math.PI * 2 - Math.PI / 2;
        acc += d.count;
        const end = (acc / total) * Math.PI * 2 - Math.PI / 2;
        const large = end - start > Math.PI ? 1 : 0;
        const x1 = cx + r * Math.cos(start), y1 = cy + r * Math.sin(start);
        const x2 = cx + r * Math.cos(end), y2 = cy + r * Math.sin(end);
        return <path key={i} d={`M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`}
          fill={d.color} opacity={0.85} stroke="#ffffff" strokeWidth={1.5} />;
      })}
      <circle cx={cx} cy={cy} r={30} fill="#ffffff" />
      <text x={cx} y={cy - 4} fontSize={10} fill="#71717a" textAnchor="middle">失败总数</text>
      <text x={cx} y={cy + 14} fontSize={18} fontFamily={MONO} fontWeight={700} fill="#09090b" textAnchor="middle">{total}</text>
    </svg>
  );
}

function ArchiveAuditCard({ data }: { data: typeof billingMonthlyReport }) {
  const rate = (data.evidenceArchived / data.totalCount) * 100;
  const archived = data.evidenceArchived;
  const missing = data.totalCount - data.evidenceArchived;
  const total = data.totalCount;
  const samples = data.pendingArchiveSamples ?? [];

  const risk: { tone: 'ok' | 'warn' | 'danger'; label: string; color: string; bg: string } =
    rate >= 90 ? { tone: 'ok', label: '准备充分', color: '#16a34a', bg: '#dcfce7' }
    : rate >= 70 ? { tone: 'warn', label: '基本充分', color: '#d97706', bg: '#fef3c7' }
    : { tone: 'danger', label: '风险', color: '#dc2626', bg: '#fee2e2' };

  const onExport = () => message.info('已加入导出队列 · 含证据包索引 + sha256 清单');
  const onRescue = (id: string) => message.success(`已进入补救流程 · ${id}`);
  const onMock = () => Modal.info({
    title: '飞检模拟报告',
    width: 560,
    okText: '关闭',
    content: (
      <div style={{ fontSize: 13, color: '#3f3f46', lineHeight: 1.7 }}>
        <div style={{ marginBottom: 10, color: '#71717a', fontSize: 12 }}>
          模拟时间：{new Date().toLocaleString('zh-CN')} · 范围 {data.month}
        </div>
        <ol style={{ paddingLeft: 18, margin: 0 }}>
          <li>抽查样本：50 条（随机分层抽样 · 按科室加权）</li>
          <li>命中证据包：{Math.round(50 * rate / 100)} / 50</li>
          <li>哈希链验证：通过</li>
          <li>对账差异：&lt; 0.5%（在容差范围）</li>
          <li>建议：补齐 {missing} 条未归档记录后可直接应对正式飞检</li>
        </ol>
      </div>
    ),
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* 业务说明 */}
      <div style={{
        fontSize: 11, color: '#3f3f46', lineHeight: 1.55,
        padding: '8px 10px', background: '#f8fafc', borderRadius: 4,
        border: '1px solid rgba(15,23,42,0.04)',
      }}>
        医保飞检随时可能上门抽查 15 元服务费的合规性。本卡显示当前可应对的笔数 +
        还差多少笔需要补救（缺签字 / 缺 HIS 回执 / 缺病程）。
      </div>

      {/* 水平 progress bar */}
      <div>
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
          marginBottom: 6, fontSize: 12, color: '#3f3f46',
        }}>
          <span>
            已归档{' '}
            <span style={{ fontFamily: MONO, fontWeight: 600, color: '#16a34a' }}>
              {archived.toLocaleString()}
            </span>{' '}
            笔 / 总{' '}
            <span style={{ fontFamily: MONO, fontWeight: 600, color: '#0f172a' }}>
              {total.toLocaleString()}
            </span>{' '}
            笔
          </span>
          <span style={{ fontFamily: MONO, fontWeight: 700, color: risk.color }}>
            {rate.toFixed(2)}%
          </span>
        </div>
        <div style={{
          height: 8, background: '#f1f5f9', borderRadius: 2, overflow: 'hidden',
        }}>
          <div style={{
            width: `${Math.min(100, Math.max(0, rate))}%`, height: '100%',
            background: risk.color, transition: 'width 200ms',
          }} />
        </div>
        <div style={{ marginTop: 6, fontSize: 11, color: '#71717a' }}>
          还差{' '}
          <span style={{ fontFamily: MONO, fontWeight: 600, color: '#d97706' }}>
            {missing.toLocaleString()}
          </span>{' '}
          笔需要补救
        </div>
      </div>

      {/* 风险等级 Pill */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '8px 10px', borderRadius: 6, background: risk.bg,
        border: `1px solid ${risk.color}33`,
      }}>
        <span style={{ fontSize: 12, color: '#3f3f46', fontWeight: 500 }}>风险等级</span>
        <span style={{
          fontSize: 12, fontWeight: 700, color: risk.color,
        }}>{risk.label} · {rate.toFixed(0)}%</span>
      </div>

      {/* 待补救清单 */}
      <div>
        <div style={{
          fontSize: 12, fontWeight: 600, color: '#0f172a', marginBottom: 6,
        }}>
          待补救清单
        </div>
        <div style={{
          border: '1px solid rgba(9,9,11,0.06)', borderRadius: 4, overflow: 'hidden',
        }}>
          <div style={{
            display: 'grid', gridTemplateColumns: '1.6fr 1.2fr 1.6fr 56px',
            gap: 6, padding: '6px 10px', background: '#fafaf9',
            fontSize: 11, color: '#71717a', fontWeight: 500,
            borderBottom: '1px solid rgba(9,9,11,0.06)',
          }}>
            <span>编码</span><span>患者</span><span>问题</span><span style={{ textAlign: 'right' }}>操作</span>
          </div>
          {samples.length === 0 && (
            <div style={{ padding: 14, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }}>
              暂无待补救记录
            </div>
          )}
          {samples.map((s) => (
            <div key={s.id} style={{
              display: 'grid', gridTemplateColumns: '1.6fr 1.2fr 1.6fr 56px',
              gap: 6, padding: '7px 10px', alignItems: 'center', fontSize: 11,
              borderBottom: '1px solid rgba(9,9,11,0.04)',
            }}>
              <span style={{ fontFamily: MONO, color: '#2563eb' }}>{s.id}</span>
              <span style={{ color: '#0f172a' }}>{s.patient}</span>
              <span style={{ color: '#dc2626' }}>{s.issue}</span>
              <Button size="small" type="link" style={{ padding: 0, height: 'auto', justifySelf: 'end', fontSize: 11 }}
                onClick={() => onRescue(s.id)}>补救</Button>
            </div>
          ))}
        </div>
        {missing > samples.length && (
          <div style={{ marginTop: 6, textAlign: 'right' }}>
            <Button size="small" type="link" style={{ padding: 0, height: 'auto', fontSize: 11 }}
              onClick={() => message.info(`打开全部 ${missing} 条待处理（mock）`)}>
              全部 {missing.toLocaleString()} 条待处理 →
            </Button>
          </div>
        )}
      </div>

      {/* 按钮 */}
      <Space size={6} style={{ width: '100%' }} wrap>
        <Button size="small" icon={<DownloadOutlined />} onClick={onExport}>
          导出抽查证据包（应对飞检）
        </Button>
        <Button size="small" type="primary" icon={<ExperimentOutlined />} onClick={onMock}>
          执行飞检模拟（看通过率）
        </Button>
      </Space>
    </div>
  );
}

function DailyTrendChart({ data, amountMax, countMax }: {
  data: Array<{ date: string; amount: number; count: number }>;
  amountMax: number; countMax: number;
}) {
  const W = 1000, H = 220, pad = { l: 50, r: 50, t: 14, b: 28 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const barW = innerW / data.length * 0.55;
  const stepX = innerW / Math.max(1, data.length - 1);

  // bar: count（橙色）
  // line: amount（蓝色）
  const linePts = data.map((d, i) => [pad.l + i * stepX, pad.t + innerH - (d.amount / amountMax) * innerH] as const);
  const linePath = linePts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} style={{ display: 'block' }}>
      {/* 横向网格 */}
      {[0, 0.25, 0.5, 0.75, 1].map((r, i) => (
        <line key={i} x1={pad.l} x2={pad.l + innerW}
          y1={pad.t + innerH * (1 - r)} y2={pad.t + innerH * (1 - r)}
          stroke="#f1f5f9" strokeWidth={1} />
      ))}
      {/* 左侧轴 · 金额 */}
      {[0, 0.5, 1].map((r, i) => (
        <text key={i} x={pad.l - 6} y={pad.t + innerH * (1 - r) + 3}
          textAnchor="end" fontSize={10} fill="#94a3b8" fontFamily={MONO}>
          {Math.round(amountMax * r).toLocaleString()}
        </text>
      ))}
      {/* 右侧轴 · 笔数 */}
      {[0, 0.5, 1].map((r, i) => (
        <text key={i} x={pad.l + innerW + 6} y={pad.t + innerH * (1 - r) + 3}
          textAnchor="start" fontSize={10} fill="#d97706" fontFamily={MONO}>
          {Math.round(countMax * r)}
        </text>
      ))}
      {/* count 柱 */}
      {data.map((d, i) => {
        const h = (d.count / countMax) * innerH;
        const x = pad.l + i * stepX - barW / 2;
        const y = pad.t + innerH - h;
        return <rect key={i} x={x} y={y} width={barW} height={h} fill="#d97706" opacity={0.35} rx={1} />;
      })}
      {/* amount 折线 */}
      <path d={linePath} stroke="#2563eb" strokeWidth={2} fill="none" />
      {linePts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={2.5} fill="#2563eb" />
      ))}
      {/* x 轴标签：每 5 天一个 */}
      {data.map((d, i) => i % 5 === 0 ? (
        <text key={i} x={pad.l + i * stepX} y={H - 8} fontSize={10} fill="#94a3b8" textAnchor="middle" fontFamily={MONO}>{d.date}</text>
      ) : null)}
      {/* 图例 */}
      <g transform={`translate(${pad.l},${pad.t - 4})`}>
        <rect width={10} height={2} fill="#2563eb" />
        <text x={14} y={4} fontSize={10} fill="#475569">日收入（¥）</text>
        <rect x={92} y={0} width={10} height={6} fill="#d97706" opacity={0.5} />
        <text x={106} y={4} fontSize={10} fill="#475569">日笔数</text>
      </g>
    </svg>
  );
}
