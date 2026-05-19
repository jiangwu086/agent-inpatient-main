import { Table, Space, Button, Progress } from 'antd';
import { PlusOutlined, EditOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { StatusPill, Surface, PageTitle, Metric } from '@/components/ui';

const mappings = [
  { id: 1, sourceName: '协和-HIS-主库', targetResource: 'patient',                     version: 12, status: 'active', coverage: 0.94, lastUpdated: '2026-05-18T08:30:00Z' },
  { id: 2, sourceName: '协和-HIS-主库', targetResource: 'encounter',                   version: 5,  status: 'active', coverage: 0.98, lastUpdated: '2026-05-17T14:20:00Z' },
  { id: 3, sourceName: '协和-HIS-主库', targetResource: 'medication_request',          version: 8,  status: 'active', coverage: 0.91, lastUpdated: '2026-05-18T08:30:00Z' },
  { id: 4, sourceName: '协和-HIS-主库', targetResource: 'condition',                   version: 4,  status: 'active', coverage: 0.96, lastUpdated: '2026-05-15T11:00:00Z' },
  { id: 5, sourceName: '协和-LIS-检验', targetResource: 'observation',                 version: 6,  status: 'active', coverage: 0.93, lastUpdated: '2026-05-16T10:15:00Z' },
  { id: 6, sourceName: '协和-LIS-检验', targetResource: 'diagnostic_report',           version: 2,  status: 'draft',  coverage: 0.78, lastUpdated: '2026-05-18T09:00:00Z' },
  { id: 7, sourceName: '协和-药库',     targetResource: 'medication_administration',   version: 1,  status: 'draft',  coverage: 0.62, lastUpdated: '2026-05-17T16:45:00Z' },
];

const resourceLabels: Record<string, string> = {
  patient: '患者', encounter: '就诊', condition: '诊断',
  medication_request: '医嘱', medication_administration: '给药执行',
  observation: '检验', diagnostic_report: '报告', allergy_intolerance: '过敏',
};

export default function MappingList() {
  const navigate = useNavigate();

  const avgCoverage = mappings.reduce((s, m) => s + m.coverage, 0) / mappings.length;

  return (
    <div>
      <PageTitle
        eyebrow="数据接入"
        title="Mapping 配置"
        description="字段映射 — 产品的核心 IP，决定每家医院的实施成本"
        action={<Button type="primary" icon={<PlusOutlined />}>新建 Mapping</Button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="总映射" value={mappings.length} /></Surface>
        <Surface><Metric label="已发布" value={mappings.filter((m) => m.status === 'active').length} accent="success" /></Surface>
        <Surface><Metric label="草稿" value={mappings.filter((m) => m.status === 'draft').length} accent="warning" /></Surface>
        <Surface><Metric label="平均字段命中率" value={`${(avgCoverage * 100).toFixed(0)}%`} accent="info" /></Surface>
      </div>

      <Surface padding={0}>
        <Table
          dataSource={mappings}
          rowKey="id"
          pagination={false}
          size="middle"
          columns={[
            { title: '数据源', dataIndex: 'sourceName', render: (v) => <strong>{v}</strong> },
            {
              title: '目标资源', dataIndex: 'targetResource',
              render: (v) => (
                <Space size={6}>
                  <StatusPill tone="accent">{resourceLabels[v] ?? v}</StatusPill>
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }}>{v}</span>
                </Space>
              ),
            },
            {
              title: '版本', dataIndex: 'version', width: 70,
              render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#2563eb', fontWeight: 500 }}>v{v}</span>,
            },
            {
              title: '状态', dataIndex: 'status', width: 100,
              render: (s) => <StatusPill tone={s === 'active' ? 'success' : 'warning'} dot>{s === 'active' ? '已发布' : '草稿'}</StatusPill>,
            },
            {
              title: '字段命中率', dataIndex: 'coverage', width: 220,
              render: (v) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Progress percent={v * 100} size="small" showInfo={false} style={{ flex: 1, margin: 0 }}
                    strokeColor={v > 0.9 ? '#2563eb' : v > 0.7 ? '#b45309' : '#b91c1c'} />
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 600, minWidth: 36, textAlign: 'right' }}>
                    {(v * 100).toFixed(0)}%
                  </span>
                </div>
              ),
            },
            {
              title: '最后更新', dataIndex: 'lastUpdated', width: 140,
              render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>
                {new Date(v).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
              </span>,
            },
            {
              title: '', width: 180, align: 'right' as const,
              render: (_, r: any) => (
                <Space size={4}>
                  <Button size="small" type="primary" icon={<EditOutlined />} onClick={() => navigate(`/admin/mappings/${r.id}`)}>编辑</Button>
                  <Button size="small">测试</Button>
                  <Button size="small">历史</Button>
                </Space>
              ),
            },
          ]}
        />
      </Surface>
    </div>
  );
}
