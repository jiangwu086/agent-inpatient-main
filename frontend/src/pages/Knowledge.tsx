import { Table, Space, Button, Tabs, Input } from 'antd';
import { PlusOutlined, UploadOutlined, BookOutlined, GlobalOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, Metric } from '@/components/ui';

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
  return (
    <div>
      <PageTitle
        eyebrow="智能体平台"
        title="知识库"
        description="文档上传 → 切片 → 嵌入 → 向量检索 · 为 RAG 智能体提供医学证据来源"
        action={
          <Space>
            <Button icon={<UploadOutlined />}>上传文档</Button>
            <Button type="primary" icon={<PlusOutlined />}>新建知识库</Button>
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="知识库" value={bases.length} /></Surface>
        <Surface><Metric label="总文档" value={bases.reduce((s, b) => s + b.docs, 0)} accent="info" /></Surface>
        <Surface><Metric label="向量切片" value={bases.reduce((s, b) => s + b.chunks, 0).toLocaleString()} /></Surface>
        <Surface><Metric label="嵌入模型" value="bge-m3" sublabel="1024 dim" accent="success" /></Surface>
      </div>

      <Surface padding={0}>
        <div style={{ padding: '8px 20px', borderBottom: '1px solid #e2e8f0' }}>
          <Tabs
            defaultActiveKey="all"
            tabBarStyle={{ margin: 0 }}
            tabBarExtraContent={<Input.Search placeholder="搜索知识库 / 文档内容" style={{ width: 280 }} />}
            items={[
              { key: 'all',     label: <>全部 <span style={{ fontFamily: "'JetBrains Mono'", color: '#94a3b8', marginLeft: 4 }}>{bases.length}</span></> },
              { key: 'public',  label: <>公开 <span style={{ fontFamily: "'JetBrains Mono'", color: '#94a3b8', marginLeft: 4 }}>{bases.filter((b) => b.visibility === 'public').length}</span></> },
              { key: 'dept',    label: <>科室 <span style={{ fontFamily: "'JetBrains Mono'", color: '#94a3b8', marginLeft: 4 }}>{bases.filter((b) => b.visibility === 'department').length}</span></> },
              { key: 'mine',    label: <>我的 <span style={{ fontFamily: "'JetBrains Mono'", color: '#94a3b8', marginLeft: 4 }}>2</span></> },
            ]}
          />
        </div>
        <Table
          dataSource={bases}
          rowKey="id"
          size="middle"
          pagination={false}
          columns={[
            {
              title: '知识库',
              render: (_, b: any) => (
                <Space>
                  <BookOutlined style={{ color: '#0f766e' }} />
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
