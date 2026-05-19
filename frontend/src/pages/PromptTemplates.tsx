import { Table, Space, Button, Select } from 'antd';
import { PlusOutlined, EditOutlined, HistoryOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Surface, StatusPill } from '@/components/ui';

const templates = [
  { id: 1, code: 'antimicrobial_review',   name: '抗菌药物审查',     category: '审方',   currentVersion: 4.1, versions: 8, lastModified: '2026-05-15', owner: '张药师' },
  { id: 2, code: 'pharmacy_round',         name: '药学查房',         category: '查房',   currentVersion: 3.2, versions: 12, lastModified: '2026-05-12', owner: '王主任' },
  { id: 3, code: 'discharge_education',    name: '出院教育生成',     category: '教育',   currentVersion: 2.0, versions: 5,  lastModified: '2026-05-10', owner: '李药师' },
  { id: 4, code: 'adr_evaluation',         name: 'ADR 关联性评价',   category: '安全',   currentVersion: 1.7, versions: 4,  lastModified: '2026-05-08', owner: '王主任' },
  { id: 5, code: 'tdm_recommendation',     name: 'TDM 浓度推荐',     category: '监护',   currentVersion: 1.2, versions: 3,  lastModified: '2026-05-05', owner: '张药师' },
  { id: 6, code: 'mtm_plan',               name: 'MTM 用药管理',     category: '查房',   currentVersion: 1.3, versions: 6,  lastModified: '2026-05-02', owner: '张药师' },
];

export default function PromptTemplates() {
  const [cats, setCats] = useState<string[]>([]);
  const catSet = Array.from(new Set(templates.map((t) => t.category)));
  const catCount = (c: string) => templates.filter((t) => t.category === c).length;
  const filtered = cats.length > 0 ? templates.filter((t) => cats.includes(t.category)) : templates;

  return (
    <div>
      {/* Toolbar - 一行：筛选 + 操作按钮 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }}>
        <Space size={6} wrap>
          <Select
            mode="multiple" allowClear placeholder="分类" value={cats} onChange={setCats}
            style={{ minWidth: 200 }} maxTagCount="responsive"
            options={catSet.map((c) => ({ value: c, label: `${c} (${catCount(c)})` }))}
          />
        </Space>
        <Space size={8}>
          <Button type="primary" icon={<PlusOutlined />}>新建模板</Button>
        </Space>
      </div>

      {/* 表格左上角统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        共 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{templates.length}</strong> 模板
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{templates.reduce((s, t) => s + t.versions, 0)}</strong> 个版本
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        本月修改 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>4</strong>
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <span style={{ color: '#2563eb' }}>灰度中 1</span>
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
            { title: '模板', dataIndex: 'name', render: (v) => <strong>{v}</strong> },
            { title: 'Code', dataIndex: 'code', width: 200, render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb' }}>{v}</code> },
            { title: '分类', dataIndex: 'category', width: 100, render: (v) => <StatusPill tone="accent">{v}</StatusPill> },
            { title: '当前版本', dataIndex: 'currentVersion', width: 100, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 13, fontWeight: 600, color: '#2563eb' }}>v{v}</span> },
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
