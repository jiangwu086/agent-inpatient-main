import { Table, Space, Button } from 'antd';
import { ReloadOutlined, WarningOutlined } from '@ant-design/icons';
import { Line } from '@ant-design/charts';
import { dataQualitySummary } from '@/mock';
import { StatusPill, Surface, PageTitle, Metric } from '@/components/ui';

export default function DataQuality() {
  const trendData = Array.from({ length: 30 }, (_, i) => ({
    date: `5-${String(i + 1).padStart(2, '0')}`,
    coverage: 0.92 + Math.random() * 0.06 - (i === 11 ? 0.08 : 0),
  }));

  return (
    <div>
      <PageTitle
        eyebrow="数据接入"
        title="数据质量看板"
        description="实时监控所有数据源的字段覆盖率、字典命中率、解析失败率"
        action={<Button icon={<ReloadOutlined />}>刷新</Button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface>
          <Metric
            label="字段覆盖率"
            value={`${(dataQualitySummary.fieldCoverage.value * 100).toFixed(1)}%`}
            trend={{ value: `+${(dataQualitySummary.fieldCoverage.trend * 100).toFixed(1)}%`, direction: 'up', positive: true }}
            sublabel="vs. 上周"
            accent="success"
          />
        </Surface>
        <Surface>
          <Metric
            label="字典命中率"
            value={`${(dataQualitySummary.dictMatchRate.value * 100).toFixed(1)}%`}
            trend={{ value: `${(dataQualitySummary.dictMatchRate.trend * 100).toFixed(1)}%`, direction: 'down', positive: false }}
            sublabel="vs. 上周"
            accent="warning"
          />
        </Surface>
        <Surface>
          <Metric
            label="解析失败率"
            value={`${(dataQualitySummary.parseFailureRate.value * 100).toFixed(2)}%`}
            sublabel="今日"
            accent="success"
          />
        </Surface>
        <Surface>
          <Metric
            label="Raw 留存"
            value={`${dataQualitySummary.rawStorageGb.toFixed(1)}`}
            sublabel="GB · 30 天热数据"
            accent="info"
          />
        </Surface>
      </div>

      <Surface padding={0} style={{ marginBottom: 16 }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb' }}>
            按数据源
          </div>
        </div>
        <Table
          size="middle"
          pagination={false}
          dataSource={dataQualitySummary.sources}
          rowKey="code"
          columns={[
            { title: '数据源', dataIndex: 'name', render: (v) => <strong>{v}</strong> },
            {
              title: '覆盖率', dataIndex: 'coverage', width: 200,
              render: (v) => <ProgressBar value={v} tone={v > 0.9 ? 'success' : v > 0 ? 'warning' : 'danger'} />,
            },
            {
              title: '命中率', dataIndex: 'matchRate', width: 200,
              render: (v) => <ProgressBar value={v} tone={v > 0.9 ? 'success' : v > 0 ? 'warning' : 'danger'} />,
            },
            {
              title: '解析率', dataIndex: 'parseRate', width: 200,
              render: (v) => <ProgressBar value={v} tone={v > 0.95 ? 'success' : v > 0 ? 'warning' : 'danger'} />,
            },
            {
              title: '今日量', dataIndex: 'todayCount', width: 110,
              render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v.toLocaleString()}</span>,
            },
            {
              title: '状态', dataIndex: 'status', width: 100,
              render: (s) => <StatusPill
                tone={s === 'active' ? 'success' : s === 'paused' ? 'warning' : 'danger'}
                dot
              >{s === 'active' ? '正常' : s === 'paused' ? '暂停' : '异常'}</StatusPill>,
            },
          ]}
        />
      </Surface>

      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 16 }}>
        <Surface>
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }}>
              字段命中率趋势
            </div>
            <div style={{ fontSize: 12, color: '#64748b' }}>近 30 天 · 基线 95%</div>
          </div>
          <Line
            data={trendData}
            xField="date"
            yField="coverage"
            height={240}
            smooth
            color="#2563eb"
            point={{ size: 2.5 }}
            yAxis={{
              min: 0.84, max: 1.0,
              label: { formatter: (v: any) => `${(Number(v) * 100).toFixed(0)}%`, style: { fontSize: 10, fill: '#94a3b8' } },
            }}
            xAxis={{ label: { style: { fontSize: 10, fill: '#94a3b8' } } }}
          />
          <div style={{
            marginTop: 10, padding: '8px 12px', background: '#fef2f2', borderLeft: '3px solid #b91c1c',
            borderRadius: '0 4px 4px 0', fontSize: 11, color: '#7f1d1d',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <WarningOutlined style={{ fontSize: 12 }} />
            <span>5-12 出现下降：HIS 升级新增 SEX_CODE 字段，5-15 修复后恢复</span>
          </div>
        </Surface>

        <Surface>
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#b91c1c', marginBottom: 4 }}>
              问题字段 · Top
            </div>
            <div style={{ fontSize: 12, color: '#64748b' }}>覆盖率 &lt; 80% 或字典命中 &lt; 80%</div>
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            {dataQualitySummary.topIssueFields.map((f) => (
              <div key={f.field} style={{
                padding: 10, background: '#fafaf9', borderRadius: 6,
                borderLeft: `3px solid ${f.value === 0 ? '#b91c1c' : '#b45309'}`,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 600, color: '#0f172a' }}>{f.field}</code>
                  <span style={{
                    fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 600,
                    color: f.value === 0 ? '#b91c1c' : '#b45309',
                  }}>
                    {(f.value * 100).toFixed(0)}%
                  </span>
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4 }}>{f.reason}</div>
                <Button size="small" type="link" style={{ padding: 0, height: 'auto', fontSize: 11 }}>
                  {f.value === 0 ? '配置 →' : '优化 →'}
                </Button>
              </div>
            ))}
          </div>
        </Surface>
      </div>
    </div>
  );
}

function ProgressBar({ value, tone }: { value: number; tone: 'success' | 'warning' | 'danger' }) {
  const colors = { success: '#2563eb', warning: '#b45309', danger: '#b91c1c' };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 4, background: '#f1f5f9', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ width: `${value * 100}%`, height: '100%', background: colors[tone], transition: 'width 400ms' }} />
      </div>
      <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#0f172a', minWidth: 36, textAlign: 'right' }}>
        {(value * 100).toFixed(0)}%
      </span>
    </div>
  );
}
