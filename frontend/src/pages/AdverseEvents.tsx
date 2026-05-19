import { Table, Space, Button, Select, Input } from 'antd';
import { PlusOutlined, ExportOutlined, SearchOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { Surface, PageTitle, Metric, StatusPill, RiskBadge } from '@/components/ui';

const reports = [
  { id: 6001, patient: '王某某', bed: '02-15', drug: '万古霉素',     reaction: '皮疹+肝酶轻度升高',           severity: 'moderate' as const, causality: '很可能',   reporter: '张药师', status: 'pending_followup', reportedAt: '2026-05-18T11:20:00Z' },
  { id: 6002, patient: '孙某某', bed: '02-09', drug: '头孢曲松',     reaction: '皮疹（青霉素交叉过敏）',       severity: 'moderate' as const, causality: '可能',     reporter: '王药师', status: 'submitted_national', reportedAt: '2026-05-17T16:30:00Z' },
  { id: 6003, patient: '李某某', bed: '03-08', drug: '华法林',       reaction: '齿龈出血',                   severity: 'mild' as const,     causality: '很可能',   reporter: '张药师', status: 'submitted_national', reportedAt: '2026-05-15T09:15:00Z' },
  { id: 6004, patient: '吴某某', bed: '03-15', drug: '阿托伐他汀',   reaction: 'CK 升高 (5×ULN)',            severity: 'severe' as const,   causality: '肯定',     reporter: '王主任', status: 'pending_followup', reportedAt: '2026-05-14T10:00:00Z' },
];

const severityTone = { mild: 'info', moderate: 'warning', severe: 'danger', life_threatening: 'danger' } as const;
const severityLabel = { mild: '轻度', moderate: '中度', severe: '重度', life_threatening: '危及生命' };
const statusConf = {
  pending_followup:    { tone: 'warning' as const, label: '待跟踪' },
  submitted_national:  { tone: 'success' as const, label: '已上报国家' },
  closed:              { tone: 'neutral' as const, label: '已关闭' },
};

export default function AdverseEvents() {
  const navigate = useNavigate();
  return (
    <div>
      <PageTitle
        eyebrow="药师工作台"
        title="不良反应监测"
        description="主动识别可疑 ADR，关联性评价，国家药监局监测系统对接上报"
        action={
          <Space>
            <Button icon={<ExportOutlined />}>导出</Button>
            <Button type="primary" icon={<PlusOutlined />}>主动上报</Button>
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="本月新增" value={reports.length} accent="warning" /></Surface>
        <Surface><Metric label="重度+" value={reports.filter((r) => r.severity === 'severe').length} accent="danger" /></Surface>
        <Surface><Metric label="已上报国家" value={reports.filter((r) => r.status === 'submitted_national').length} accent="success" /></Surface>
        <Surface><Metric label="待 24h 回访" value={reports.filter((r) => r.status === 'pending_followup').length} accent="info" /></Surface>
      </div>

      <Surface padding={0}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between' }}>
          <Space>
            <Select defaultValue="all" style={{ width: 130 }} options={[
              { value: 'all', label: '所有严重度' }, { value: 'severe', label: '重度+' }, { value: 'moderate', label: '中度' },
            ]} />
            <Select defaultValue="all" style={{ width: 140 }} options={[
              { value: 'all', label: '所有状态' }, { value: 'pending', label: '待跟踪' }, { value: 'submitted', label: '已上报' },
            ]} />
          </Space>
          <Input prefix={<SearchOutlined style={{ color: '#94a3b8' }} />} placeholder="搜索患者 / 药品" style={{ width: 220 }} />
        </div>

        <Table
          dataSource={reports}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 20 }}
          columns={[
            {
              title: '编号', dataIndex: 'id', width: 100,
              render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#0f766e' }}>ADR-{v}</code>,
            },
            { title: '患者', render: (_, r: any) => <span><strong>{r.patient}</strong> <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8', marginLeft: 6 }}>{r.bed}</span></span> },
            { title: '可疑药品', dataIndex: 'drug', render: (v) => <strong>{v}</strong> },
            { title: '反应描述', dataIndex: 'reaction', ellipsis: true, render: (v) => <span style={{ fontSize: 12, color: '#475569' }}>{v}</span> },
            {
              title: '严重度', dataIndex: 'severity', width: 90,
              render: (s) => <StatusPill tone={severityTone[s as keyof typeof severityTone]} dot>{severityLabel[s as keyof typeof severityLabel]}</StatusPill>,
            },
            { title: '关联性', dataIndex: 'causality', width: 80, render: (v) => <span style={{ fontSize: 12 }}>{v}</span> },
            { title: '上报人', dataIndex: 'reporter', width: 80 },
            {
              title: '状态', dataIndex: 'status', width: 120,
              render: (s: any) => <StatusPill tone={statusConf[s as keyof typeof statusConf].tone}>{statusConf[s as keyof typeof statusConf].label}</StatusPill>,
            },
            {
              title: '上报时间', dataIndex: 'reportedAt', width: 130,
              render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>
                {new Date(v).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
              </span>,
            },
            {
              title: '', width: 80, align: 'right' as const,
              render: () => <Button size="small" type="link">详情</Button>,
            },
          ]}
        />
      </Surface>
    </div>
  );
}
