import { Table, Space, Button } from 'antd';
import { PlusOutlined, EditOutlined, HistoryOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, Metric } from '@/components/ui';

const templates = [
  { id: 1, code: 'antimicrobial_review',   name: '抗菌药物审查',     category: '审方',   currentVersion: 4.1, versions: 8, lastModified: '2026-05-15', owner: '张药师' },
  { id: 2, code: 'pharmacy_round',         name: '药学查房',         category: '查房',   currentVersion: 3.2, versions: 12, lastModified: '2026-05-12', owner: '王主任' },
  { id: 3, code: 'discharge_education',    name: '出院教育生成',     category: '教育',   currentVersion: 2.0, versions: 5,  lastModified: '2026-05-10', owner: '李药师' },
  { id: 4, code: 'adr_evaluation',         name: 'ADR 关联性评价',   category: '安全',   currentVersion: 1.7, versions: 4,  lastModified: '2026-05-08', owner: '王主任' },
  { id: 5, code: 'tdm_recommendation',     name: 'TDM 浓度推荐',     category: '监护',   currentVersion: 1.2, versions: 3,  lastModified: '2026-05-05', owner: '张药师' },
  { id: 6, code: 'mtm_plan',               name: 'MTM 用药管理',     category: '查房',   currentVersion: 1.3, versions: 6,  lastModified: '2026-05-02', owner: '张药师' },
];

export default function PromptTemplates() {
  return (
    <div>
      <PageTitle
        eyebrow="智能体平台"
        title="Prompt 模板"
        description="Prompt 版本化管理 · 灰度发布 · 一键回滚 · 跨智能体复用"
        action={<Button type="primary" icon={<PlusOutlined />}>新建模板</Button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="模板数" value={templates.length} /></Surface>
        <Surface><Metric label="总版本数" value={templates.reduce((s, t) => s + t.versions, 0)} accent="info" /></Surface>
        <Surface><Metric label="本月修改" value={4} accent="warning" /></Surface>
        <Surface><Metric label="灰度中" value={1} accent="info" /></Surface>
      </div>

      <Surface padding={0}>
        <Table
          dataSource={templates}
          rowKey="id"
          size="middle"
          pagination={false}
          columns={[
            { title: '模板', dataIndex: 'name', render: (v) => <strong>{v}</strong> },
            { title: 'Code', dataIndex: 'code', width: 200, render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#0f766e' }}>{v}</code> },
            { title: '分类', dataIndex: 'category', width: 100, render: (v) => <StatusPill tone="accent">{v}</StatusPill> },
            { title: '当前版本', dataIndex: 'currentVersion', width: 100, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 13, fontWeight: 600, color: '#0f766e' }}>v{v}</span> },
            { title: '历史版本', dataIndex: 'versions', width: 100, render: (v) => <StatusPill tone="neutral"><span style={{ fontFamily: "'JetBrains Mono'" }}>{v}</span> 个</StatusPill> },
            { title: '负责人', dataIndex: 'owner', width: 90 },
            { title: '最近修改', dataIndex: 'lastModified', width: 110, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{v}</span> },
            {
              title: '', width: 160, align: 'right' as const,
              render: () => (
                <Space size={4}>
                  <Button size="small" type="link" icon={<EditOutlined />}>编辑</Button>
                  <Button size="small" type="link" icon={<HistoryOutlined />}>历史</Button>
                </Space>
              ),
            },
          ]}
        />
      </Surface>
    </div>
  );
}
