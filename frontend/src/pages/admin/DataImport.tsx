import { Table, Space, Button, Progress } from 'antd';
import { PlusOutlined, PauseOutlined, ReloadOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, Metric } from '@/components/ui';

const jobs = [
  { id: 1, name: '心内科 2020-2024 历史病历',  source: '协和-HIS-主库', total: 524300, done: 384521, failed: 142, status: 'running',   startedAt: '2026-05-18T20:00:00Z', eta: '约 4 小时' },
  { id: 2, name: '近 12 个月 LIS 检验回灌',     source: '协和-LIS-检验', total: 8230000, done: 8230000, failed: 0, status: 'completed', startedAt: '2026-05-15T22:00:00Z', eta: '—' },
  { id: 3, name: '2024 全年 ADR 上报记录',     source: '协和-ADR系统',  total: 2104, done: 0, failed: 0, status: 'pending', startedAt: '—', eta: '待启动' },
  { id: 4, name: '药库出入库 2023-2024',       source: '协和-药库',     total: 1240000, done: 312050, failed: 4280, status: 'paused', startedAt: '2026-05-17T08:00:00Z', eta: '已暂停' },
];

const statusConf = {
  running:   { tone: 'info'    as const, label: '运行中' },
  completed: { tone: 'success' as const, label: '已完成' },
  pending:   { tone: 'neutral' as const, label: '待启动' },
  paused:    { tone: 'warning' as const, label: '已暂停' },
  failed:    { tone: 'danger'  as const, label: '失败' },
};

export default function DataImport() {
  return (
    <div>
      <PageTitle
        eyebrow="数据接入"
        title="历史数据回灌"
        description="存量病历 / 检验 / 药库数据批量导入 · 上线第一天就有数据"
        action={<Button type="primary" icon={<PlusOutlined />}>新建回灌任务</Button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="总任务" value={jobs.length} /></Surface>
        <Surface><Metric label="进行中" value={jobs.filter((j) => j.status === 'running').length} accent="info" /></Surface>
        <Surface><Metric label="累计回灌" value={`${(jobs.reduce((s, j) => s + j.done, 0) / 1e6).toFixed(1)}M`} accent="success" sublabel="条" /></Surface>
        <Surface><Metric label="失败率" value="0.04%" accent="success" /></Surface>
      </div>

      <Surface padding={0}>
        <Table
          dataSource={jobs}
          rowKey="id"
          size="middle"
          pagination={false}
          columns={[
            { title: '任务', dataIndex: 'name', render: (v) => <strong>{v}</strong> },
            { title: '数据源', dataIndex: 'source', width: 160, render: (v) => <StatusPill tone="accent">{v}</StatusPill> },
            {
              title: '进度', width: 280,
              render: (_, j: any) => {
                const pct = j.total > 0 ? (j.done / j.total) * 100 : 0;
                return (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontFamily: "'JetBrains Mono'", fontSize: 11 }}>
                      <span style={{ color: '#0f172a', fontWeight: 500 }}>{j.done.toLocaleString()} / {j.total.toLocaleString()}</span>
                      <span style={{ color: '#64748b' }}>{pct.toFixed(1)}%</span>
                    </div>
                    <Progress percent={pct} size="small" showInfo={false} status={j.status === 'paused' ? 'exception' : j.status === 'completed' ? 'success' : 'active'} strokeColor={j.status === 'completed' ? '#15803d' : '#2563eb'} />
                  </div>
                );
              },
            },
            { title: '失败', dataIndex: 'failed', width: 90, render: (v) => v > 0 ? <StatusPill tone="warning"><span style={{ fontFamily: "'JetBrains Mono'" }}>{v}</span></StatusPill> : <span style={{ color: '#cbd5e1' }}>—</span> },
            { title: '状态', dataIndex: 'status', width: 100, render: (s: any) => <StatusPill tone={statusConf[s as keyof typeof statusConf].tone} dot>{statusConf[s as keyof typeof statusConf].label}</StatusPill> },
            { title: 'ETA', dataIndex: 'eta', width: 120, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{v}</span> },
            {
              title: '', width: 140, align: 'right' as const,
              render: (_, j: any) => (
                <Space size={4}>
                  {j.status === 'running' && <Button size="small" type="text" icon={<PauseOutlined />} />}
                  {(j.status === 'paused' || j.status === 'pending') && <Button size="small" type="text" icon={<ReloadOutlined />} />}
                  <Button size="small" type="link">详情</Button>
                  {j.failed > 0 && <Button size="small" type="link" danger>失败记录</Button>}
                </Space>
              ),
            },
          ]}
        />
      </Surface>
    </div>
  );
}
