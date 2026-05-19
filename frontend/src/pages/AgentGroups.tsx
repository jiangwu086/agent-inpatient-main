import { Space, Button, Select } from 'antd';
import { PlusOutlined, ApartmentOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Surface, StatusPill } from '@/components/ui';

const groups = [
  { id: 30001, name: '抗菌药物全流程审查组',  nodes: 5, status: 'active',  invocations: 412, lastRun: '2026-05-19T09:30:00Z', desc: '审查 → 剂量调整 → TDM 模拟 → 输出建议' },
  { id: 30002, name: '出院全流程组',          nodes: 4, status: 'active',  invocations: 89,  lastRun: '2026-05-19T07:00:00Z', desc: '用药重整 → 教育生成 → 推送 → 随访' },
  { id: 30003, name: '危急值响应组',          nodes: 3, status: 'canary',  invocations: 14,  lastRun: '2026-05-19T08:45:00Z', desc: '检验异常 → ADR 评估 → 通知' },
];

const statusConf = {
  active: { tone: 'success' as const, label: '已启用' },
  canary: { tone: 'info'    as const, label: '灰度' },
  draft:  { tone: 'neutral' as const, label: '草稿' },
};

export default function AgentGroups() {
  const [status, setStatus] = useState<string[]>([]);
  const stCount = (s: string) => groups.filter((g) => g.status === s).length;
  const filtered = status.length > 0 ? groups.filter((g) => status.includes(g.status)) : groups;

  return (
    <div>
      {/* Toolbar - 一行：筛选 + 操作按钮 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }}>
        <Space size={6} wrap>
          <Select
            mode="multiple" allowClear placeholder="状态" value={status} onChange={setStatus}
            style={{ minWidth: 200 }} maxTagCount="responsive"
            options={[
              { value: 'active', label: `已启用 (${stCount('active')})` },
              { value: 'canary', label: `灰度 (${stCount('canary')})` },
              { value: 'draft',  label: `草稿 (${stCount('draft')})` },
            ]}
          />
        </Space>
        <Space size={8}>
          <Button type="primary" icon={<PlusOutlined />}>新建编排</Button>
        </Space>
      </div>

      {/* 表格左上角统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        共 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{groups.length}</strong> 组
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#16a34a' }}>{stCount('active')} 已启用</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#2563eb' }}>{stCount('canary')} 灰度</span>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        今日执行 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>285</strong> 次
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        平均耗时 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>38s</strong>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 组
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
        {filtered.map((g) => (
          <Surface key={g.id} hoverable>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <ApartmentOutlined style={{ color: '#2563eb', fontSize: 16 }} />
                  <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a' }}>{g.name}</h3>
                </div>
                <div style={{ fontSize: 12, color: '#64748b' }}>{g.desc}</div>
              </div>
              <StatusPill tone={statusConf[g.status as keyof typeof statusConf].tone} dot>{statusConf[g.status as keyof typeof statusConf].label}</StatusPill>
            </div>

            {/* DAG 节点示意 */}
            <div style={{
              padding: 16, background: '#fafaf9', borderRadius: 6, border: '1px solid #f1f5f9',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}>
              {Array.from({ length: g.nodes }).map((_, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{
                    width: 28, height: 28, borderRadius: 6,
                    background: i === g.nodes - 1 ? '#dcfce7' : i === 0 ? '#dbeafe' : '#ffffff',
                    border: '1px solid #e2e8f0',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontFamily: "'JetBrains Mono'", fontSize: 11, fontWeight: 600,
                    color: i === g.nodes - 1 ? '#15803d' : i === 0 ? '#1e40af' : '#0f172a',
                  }}>{String.fromCharCode(65 + i)}</div>
                  {i < g.nodes - 1 && <span style={{ color: '#cbd5e1', fontFamily: "'JetBrains Mono'" }}>→</span>}
                </div>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 14, fontFamily: "'JetBrains Mono'" }}>
              <div><div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>节点</div><div style={{ fontSize: 15, fontWeight: 600 }}>{g.nodes}</div></div>
              <div><div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>调用 7d</div><div style={{ fontSize: 15, fontWeight: 600 }}>{g.invocations}</div></div>
              <div><div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }}>最近</div><div style={{ fontSize: 12, color: '#0f172a' }}>{new Date(g.lastRun).toLocaleString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</div></div>
            </div>

            <Space style={{ marginTop: 14 }}>
              <Button size="small" type="primary">打开编辑器</Button>
              <Button size="small">执行历史</Button>
              <Button size="small">克隆</Button>
            </Space>
          </Surface>
        ))}

        <Surface
          hoverable
          style={{
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            minHeight: 240, color: '#64748b',
            border: '1.5px dashed #cbd5e1', background: '#fafaf9',
          }}
        >
          <PlusOutlined style={{ fontSize: 28, marginBottom: 12, color: '#94a3b8' }} />
          <div style={{ fontSize: 14, fontWeight: 500 }}>新建编排</div>
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>使用 ReactFlow 可视化拖拽</div>
        </Surface>
      </div>
    </div>
  );
}
