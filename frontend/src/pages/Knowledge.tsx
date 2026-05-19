import { Table, Space, Button, Input, Select } from 'antd';
import { PlusOutlined, UploadOutlined, BookOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Surface, StatusPill } from '@/components/ui';

const bases = [
  { id: 1, name: '抗菌药物指南库',     visibility: 'public',     docs: 124, chunks: 4521, owner: '王主任药师', updated: '2026-05-15' },
  { id: 2, name: '院内抗感染规范',     visibility: 'department', docs: 38,  chunks: 1240, owner: '张药师',     updated: '2026-05-12' },
  { id: 3, name: '心血管药物指南',     visibility: 'public',     docs: 87,  chunks: 3120, owner: '王主任',     updated: '2026-05-10' },
  { id: 4, name: 'TDM 浓度参考',       visibility: 'department', docs: 24,  chunks: 680,  owner: '李药师',     updated: '2026-04-28' },
  { id: 5, name: '中药药学评价',       visibility: 'private',    docs: 12,  chunks: 245,  owner: '陈药师',     updated: '2026-04-20' },
];

const visConf = {
  public:     { tone: 'success' as const, label: '公开' },
  department: { tone: 'info'    as const, label: '科室' },
  private:    { tone: 'neutral' as const, label: '私有' },
};

export default function Knowledge() {
  const [vis, setVis] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const visCount = (v: string) => bases.filter((b) => b.visibility === v).length;
  const filtered = bases.filter((b) => {
    if (vis.length > 0 && !vis.includes(b.visibility)) return false;
    if (search && !b.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div>
      {/* Toolbar - 一行：筛选 + 搜索 + 操作按钮 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }}>
        <Space size={6} wrap>
          <Select
            mode="multiple" allowClear placeholder="可见性" value={vis} onChange={setVis}
            style={{ minWidth: 200 }} maxTagCount="responsive"
            options={[
              { value: 'public',     label: `公开 (${visCount('public')})` },
              { value: 'department', label: `科室 (${visCount('department')})` },
              { value: 'private',    label: `私有 (${visCount('private')})` },
            ]}
          />
        </Space>
        <Space size={8}>
          <Input.Search placeholder="搜索知识库 / 文档内容" value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: 280 }} allowClear />
          <Button icon={<UploadOutlined />}>上传文档</Button>
          <Button type="primary" icon={<PlusOutlined />}>新建知识库</Button>
        </Space>
      </div>

      {/* 表格左上角统计行 */}
      <div style={{ marginBottom: 10, fontSize: 12, color: '#71717a' }}>
        共 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{bases.length}</strong> 库
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{bases.reduce((s, b) => s + b.docs, 0)}</strong> 文档
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{bases.reduce((s, b) => s + b.chunks, 0).toLocaleString()}</strong> 切片
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        bge-m3 (1024d)
        <span style={{ color: '#d4d4d8', margin: '0 6px' }}>·</span>
        显示 <strong style={{ color: '#09090b', fontFamily: "'JetBrains Mono'" }}>{filtered.length}</strong> 库
      </div>

      <Surface padding={0}>
        <Table
          dataSource={filtered}
          rowKey="id"
          size="middle"
          pagination={false}
          columns={[
            {
              title: '知识库',
              render: (_, b: any) => (
                <Space>
                  <BookOutlined style={{ color: '#2563eb' }} />
                  <strong>{b.name}</strong>
                </Space>
              ),
            },
            { title: '可见性', dataIndex: 'visibility', width: 100, render: (v: any) => <StatusPill tone={visConf[v as keyof typeof visConf].tone} dot>{visConf[v as keyof typeof visConf].label}</StatusPill> },
            { title: '文档', dataIndex: 'docs', width: 80, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v}</span> },
            { title: '切片', dataIndex: 'chunks', width: 100, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v.toLocaleString()}</span> },
            { title: '负责人', dataIndex: 'owner', width: 100 },
            { title: '最近更新', dataIndex: 'updated', width: 110, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>{v}</span> },
            {
              title: '', width: 140, align: 'right' as const,
              render: () => <Space size={4}><Button size="small" type="link">查看</Button><Button size="small" type="link">上传</Button></Space>,
            },
          ]}
        />
      </Surface>
    </div>
  );
}
