import { Table, Space, Button, Select } from 'antd';
import { CloudDownloadOutlined, ApiOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Surface, StatusPill } from '@/components/ui';

const skills = [
  { id: 1, code: 'drug_interaction_check', name: '药物相互作用检查',  mode: 'async', timeout: 300, status: 'active', invocations: 4521, avgDuration: 1.8 },
  { id: 2, code: 'dose_adjustment_egfr',   name: '肾功能剂量调整',    mode: 'sync',  timeout: 30,  status: 'active', invocations: 312,  avgDuration: 0.4 },
  { id: 3, code: 'tdm_simulator',          name: 'TDM 浓度模拟',      mode: 'async', timeout: 600, status: 'active', invocations: 89,   avgDuration: 4.2 },
  { id: 4, code: 'genetic_metabolism',     name: '基因代谢预测',      mode: 'async', timeout: 900, status: 'active', invocations: 42,   avgDuration: 8.5 },
  { id: 5, code: 'cost_analysis',          name: '用药经济性分析',    mode: 'sync',  timeout: 60,  status: 'active', invocations: 124,  avgDuration: 1.2 },
  { id: 6, code: 'icd_extractor',          name: 'ICD-10 抽取',       mode: 'sync',  timeout: 30,  status: 'inactive', invocations: 0, avgDuration: 0 },
];

export default function Skills() {
  const [status, setStatus] = useState<string[]>([]);
  const [mode, setMode] = useState<string[]>([]);
  const stCount   = (s: string) => skills.filter((x) => x.status === s).length;
  const modeCount = (m: string) => skills.filter((x) => x.mode === m).length;
  const filtered = skills.filter((x) => {
    if (status.length > 0 && !status.includes(x.status)) return false;
    if (mode.length > 0 && !mode.includes(x.mode)) return false;
    return true;
  });

  return (
    <div>
      {/* Toolbar - 一行：筛选 + 操作按钮 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }}>
        <Space wrap size={6}>
          <Select
            mode="multiple" allowClear placeholder="状态" value={status} onChange={setStatus}
            style={{ minWidth: 160 }} maxTagCount="responsive"
            options={[
              { value: 'active',   label: `可用 (${stCount('active')})` },
              { value: 'inactive', label: `停用 (${stCount('inactive')})` },
            ]}
          />
          <Select
            mode="multiple" allowClear placeholder="模式" value={mode} onChange={setMode}
            style={{ minWidth: 160 }} maxTagCount="responsive"
            options={[
              { value: 'async', label: `异步回调 (${modeCount('async')})` },
              { value: 'sync',  label: `同步 (${modeCount('sync')})` },
            ]}
          />
        </Space>
        <Space size={8}>
          <Button type="primary" icon={<CloudDownloadOutlined />}>从 Skill 系统同步</Button>
        </Space>
      </div>

      {/* 表格左上角统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        共 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{skills.length}</strong> Skill
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#16a34a' }}>{stCount('active')} 可用</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#2563eb' }}>{modeCount('async')} 异步</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#16a34a' }}>{modeCount('sync')} 同步</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        2 小时前同步
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 个
      </div>

      <Surface padding={0}>
        <Table
          dataSource={filtered}
          rowKey="id"
          size="middle"
          pagination={false}
          columns={[
            {
              title: 'Skill',
              render: (_, s: any) => (
                <div>
                  <Space>
                    <ApiOutlined style={{ color: '#2563eb' }} />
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
