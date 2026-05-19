import { Table, Space, Button, Tabs, Input } from 'antd';
import { ThunderboltOutlined, ImportOutlined, PlusOutlined } from '@ant-design/icons';
import { dictionaryEntries } from '@/mock';
import { StatusPill, Surface, PageTitle } from '@/components/ui';

const dicts = [
  { code: 'drug',  name: '药品字典',        total: 1248, matched: 1156, label: '院内 medCode ↔ 国家药品本位码 ↔ ATC' },
  { code: 'icd10', name: 'ICD-10 诊断',     total: 8234, matched: 8088, label: '院内 ↔ ICD-10 标准' },
  { code: 'dept',  name: '科室字典',        total: 87,   matched: 87,   label: '院内科室 ↔ 标准科室分类' },
  { code: 'loinc', name: '检验项目 LOINC',  total: 562,  matched: 521,  label: '院内 LIS 码 ↔ LOINC' },
];

const statusConf = {
  auto:            { tone: 'success' as const, label: '自动' },
  human_confirmed: { tone: 'info'    as const, label: '人工' },
  rejected:        { tone: 'danger'  as const, label: '拒绝' },
  unmatched:       { tone: 'warning' as const, label: '待匹配' },
};

export default function DictionaryList() {
  return (
    <div>
      <PageTitle
        eyebrow="数据接入"
        title="字典对齐"
        description="将院内编码对齐到国家标准（药品本位码 / ICD-10 / LOINC / 标准科室）"
        action={
          <Space>
            <Button icon={<ImportOutlined />}>Excel 导入</Button>
            <Button type="primary" icon={<ThunderboltOutlined />}>LLM 自动匹配</Button>
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        {dicts.map((d) => {
          const pct = Math.round((d.matched / d.total) * 100);
          return (
            <Surface key={d.code} hoverable>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0f766e', marginBottom: 6 }}>
                {d.name}
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 14, lineHeight: 1.5 }}>{d.label}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 }}>
                <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.02em' }}>
                  {pct}%
                </div>
                <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }}>
                  {d.matched.toLocaleString()} / {d.total.toLocaleString()}
                </div>
              </div>
              <div style={{ height: 4, background: '#f1f5f9', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', background: '#0f766e', transition: 'width 600ms cubic-bezier(0.2,0.8,0.2,1)' }} />
              </div>
            </Surface>
          );
        })}
      </div>

      <Surface padding={0}>
        <div style={{ padding: '8px 20px', borderBottom: '1px solid #e2e8f0' }}>
          <Tabs
            defaultActiveKey="drug"
            tabBarStyle={{ margin: 0 }}
            tabBarExtraContent={
              <Space>
                <Input.Search placeholder="搜索源编码 / 标准编码" style={{ width: 240 }} />
                <Button icon={<PlusOutlined />} size="small">新增条目</Button>
              </Space>
            }
            items={dicts.map((d) => ({
              key: d.code,
              label: (
                <Space size={6}>
                  <span>{d.name}</span>
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }}>{d.total}</span>
                </Space>
              ),
            }))}
          />
        </div>

        <Table
          size="middle"
          dataSource={dictionaryEntries}
          rowKey="id"
          pagination={{ pageSize: 20 }}
          columns={[
            {
              title: '院内编码', dataIndex: 'sourceCode', width: 130,
              render: (v) => <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, background: '#fef3c7', padding: '1px 6px', borderRadius: 3 }}>{v}</code>,
            },
            { title: '院内名称', dataIndex: 'sourceLabel' },
            {
              title: '标准编码', dataIndex: 'standardCode', width: 140,
              render: (v) => v
                ? <code style={{ fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#0f766e', background: '#dcfce7', padding: '1px 6px', borderRadius: 3 }}>{v}</code>
                : <StatusPill tone="warning">未对齐</StatusPill>,
            },
            { title: '标准名称', dataIndex: 'standardLabel', render: (v) => v ?? <span style={{ color: '#cbd5e1' }}>—</span> },
            {
              title: '置信度', dataIndex: 'confidence', width: 90,
              render: (v) => v != null ? (
                <StatusPill tone={v > 0.9 ? 'success' : v > 0.7 ? 'warning' : 'danger'}>
                  {(v * 100).toFixed(0)}%
                </StatusPill>
              ) : <span style={{ color: '#cbd5e1' }}>—</span>,
            },
            {
              title: '状态', dataIndex: 'matchStatus', width: 100,
              render: (s: any) => <StatusPill tone={statusConf[s as keyof typeof statusConf].tone} dot>{statusConf[s as keyof typeof statusConf].label}</StatusPill>,
            },
            {
              title: '', width: 140, align: 'right' as const,
              render: (_, r: any) => (
                <Space size={4}>
                  <Button size="small" type="link">确认</Button>
                  <Button size="small" type="link">改</Button>
                  {r.matchStatus === 'unmatched' && <Button size="small" type="link" danger>跳过</Button>}
                </Space>
              ),
            },
          ]}
        />
      </Surface>
    </div>
  );
}
