import { Table, Space, Button } from 'antd';
import { CloudDownloadOutlined, ApiOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, Metric } from '@/components/ui';

const skills = [
  { id: 1, code: 'drug_interaction_check', name: '药物相互作用检查',  mode: 'async', timeout: 300, status: 'active', invocations: 4521, avgDuration: 1.8 },
  { id: 2, code: 'dose_adjustment_egfr',   name: '肾功能剂量调整',    mode: 'sync',  timeout: 30,  status: 'active', invocations: 312,  avgDuration: 0.4 },
  { id: 3, code: 'tdm_simulator',          name: 'TDM 浓度模拟',      mode: 'async', timeout: 600, status: 'active', invocations: 89,   avgDuration: 4.2 },
  { id: 4, code: 'genetic_metabolism',     name: '基因代谢预测',      mode: 'async', timeout: 900, status: 'active', invocations: 42,   avgDuration: 8.5 },
  { id: 5, code: 'cost_analysis',          name: '用药经济性分析',    mode: 'sync',  timeout: 60,  status: 'active', invocations: 124,  avgDuration: 1.2 },
  { id: 6, code: 'icd_extractor',          name: 'ICD-10 抽取',       mode: 'sync',  timeout: 30,  status: 'inactive', invocations: 0, avgDuration: 0 },
];

export default function Skills() {
  return (
    <div>
      <PageTitle
        eyebrow="智能体平台"
        title="Skill 库"
        description="来自外部 Skill 系统的能力（只读视图）· 在智能体编辑器里勾选使用"
        action={<Button type="primary" icon={<CloudDownloadOutlined />}>从 Skill 系统同步</Button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="Skill 数" value={skills.length} /></Surface>
        <Surface><Metric label="已启用" value={skills.filter((s) => s.status === 'active').length} accent="success" /></Surface>
        <Surface><Metric label="今日调用" value={skills.reduce((s, k) => s + (k.invocations > 0 ? Math.round(k.invocations / 30) : 0), 0)} accent="info" /></Surface>
        <Surface><Metric label="同步时间" value="2 小时前" sublabel="自动每小时" /></Surface>
      </div>

      <Surface padding={0}>
        <Table
          dataSource={skills}
          rowKey="id"
          size="middle"
          pagination={false}
          columns={[
            {
              title: 'Skill',
              render: (_, s: any) => (
                <div>
                  <Space>
                    <ApiOutlined style={{ color: '#0f766e' }} />
                    <strong>{s.name}</strong>
                  </Space>
                  <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8', marginLeft: 22, marginTop: 2 }}>{s.code}</div>
                </div>
              ),
            },
            { title: '调用模式', dataIndex: 'mode', width: 100, render: (m) => <StatusPill tone={m === 'async' ? 'info' : 'success'}>{m === 'async' ? '异步回调' : '同步'}</StatusPill> },
            { title: '超时', dataIndex: 'timeout', width: 80, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v}s</span> },
            { title: '状态', dataIndex: 'status', width: 90, render: (s) => <StatusPill tone={s === 'active' ? 'success' : 'neutral'} dot>{s === 'active' ? '可用' : '停用'}</StatusPill> },
            { title: '近 30 天调用', dataIndex: 'invocations', width: 120, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v.toLocaleString()}</span> },
            { title: '平均耗时', dataIndex: 'avgDuration', width: 100, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v}s</span> },
            {
              title: '', width: 100, align: 'right' as const,
              render: () => <Space size={4}><Button size="small" type="link">文档</Button><Button size="small" type="link">日志</Button></Space>,
            },
          ]}
        />
      </Surface>
    </div>
  );
}
