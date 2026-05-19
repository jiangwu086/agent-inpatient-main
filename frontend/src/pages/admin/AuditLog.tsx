import { Table, Space, Button, Select, Input, DatePicker } from 'antd';
import { ExportOutlined, ReloadOutlined } from '@ant-design/icons';
import { auditLogs } from '@/mock';
import { StatusPill, Surface, PageTitle, Metric } from '@/components/ui';

const { RangePicker } = DatePicker;

export default function AuditLog() {
  return (
    <div>
      <PageTitle
        eyebrow="审计"
        title="审计日志"
        description="所有操作全量留存，保留 5 年（等保三级 + 医疗合规要求）"
        action={
          <Space>
            <Button icon={<ExportOutlined />}>导出 CSV</Button>
            <Button icon={<ReloadOutlined />}>刷新</Button>
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="今日操作" value={auditLogs.length} accent="info" /></Surface>
        <Surface><Metric label="成功率" value="99.6%" accent="success" /></Surface>
        <Surface><Metric label="活跃用户" value={new Set(auditLogs.map((l) => l.userName)).size} /></Surface>
        <Surface><Metric label="总记录" value="2.3M" sublabel="近 12 个月" /></Surface>
      </div>

      <Surface padding={0}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0' }}>
          <Space wrap size={12}>
            <Select defaultValue="all" style={{ width: 140 }}
              options={[{ value: 'all', label: '所有操作人' }, { value: 'system', label: '[系统]' }, { value: '12', label: '张药师' }]} />
            <Input placeholder="搜索患者" style={{ width: 180 }} allowClear />
            <Select defaultValue="all" style={{ width: 160 }}
              options={[{ value: 'all', label: '所有操作' }, { value: 'review', label: '审方决策' }, { value: 'execution', label: '智能体执行' }]} />
            <RangePicker showTime placeholder={['开始', '结束']} />
            <Select defaultValue="all" style={{ width: 160 }}
              options={[{ value: 'all', label: '所有 Agent' }, { value: 'antimicrobial', label: '抗菌药物审查' }]} />
          </Space>
        </div>

        <Table
          size="middle"
          dataSource={auditLogs}
          rowKey="id"
          pagination={{ pageSize: 20 }}
          expandable={{
            expandedRowRender: (record) => (
              <div style={{
                background: '#fafaf9', padding: '14px 20px', margin: '4px 0',
                borderRadius: 6, border: '1px solid #f1f5f9',
              }}>
                <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 8 }}>
                  详情
                </div>
                <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.7, marginBottom: 10 }}>
                  {record.detail || '—'}
                </div>
                <div style={{ display: 'flex', gap: 16, fontSize: 11, color: '#94a3b8', fontFamily: "'JetBrains Mono'" }}>
                  <span><strong style={{ color: '#475569' }}>trace_id:</strong> trace-{record.id}-9c4f5a</span>
                  <span><strong style={{ color: '#475569' }}>ip:</strong> 10.10.0.42</span>
                  <span><strong style={{ color: '#475569' }}>ua:</strong> Chrome/120 macOS</span>
                </div>
              </div>
            ),
          }}
          columns={[
            {
              title: '时间', dataIndex: 'occurredAt', width: 160,
              render: (v) => (
                <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#475569' }}>
                  {new Date(v).toLocaleString('zh-CN')}
                </span>
              ),
            },
            {
              title: '操作人', dataIndex: 'userName', width: 110,
              render: (v) => v === '[系统]' ? <StatusPill tone="neutral">系统</StatusPill> : <span style={{ fontSize: 13 }}>{v}</span>,
            },
            {
              title: '患者', dataIndex: 'patientName', width: 130,
              render: (v) => v ? <StatusPill tone="info">{v}</StatusPill> : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            { title: '操作', dataIndex: 'action', render: (v) => <strong style={{ fontSize: 13 }}>{v}</strong> },
            {
              title: '资源', width: 240,
              render: (_, r) => (
                <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>
                  {r.resourceType}<span style={{ color: '#2563eb' }}>#</span>{r.resourceId}
                </code>
              ),
            },
            {
              title: '结果', dataIndex: 'result', width: 80,
              render: (r) => <StatusPill tone={r === 'success' ? 'success' : 'danger'} dot>{r === 'success' ? '成功' : '失败'}</StatusPill>,
            },
          ]}
        />
      </Surface>
    </div>
  );
}
