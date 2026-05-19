import { Tree, Space, Button, Input } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, Metric, KeyValue, Section } from '@/components/ui';
import { useState } from 'react';

const treeData = [
  {
    title: '协和医院', key: '1', userCount: 152,
    children: [
      { title: '药学部',       key: '10', userCount: 18, leaf: true },
      {
        title: '内科系统', key: '20', userCount: 42,
        children: [
          { title: '心血管内科', key: '11', userCount: 12, leaf: true },
          { title: '肾内科',     key: '12', userCount: 8,  leaf: true },
          { title: '呼吸内科',   key: '14', userCount: 10, leaf: true },
          { title: '消化内科',   key: '16', userCount: 9,  leaf: true },
          { title: '感染科',     key: '15', userCount: 7,  leaf: true },
        ],
      },
      {
        title: '重症与综合', key: '30', userCount: 28,
        children: [
          { title: 'ICU',  key: '13', userCount: 15, leaf: true },
          { title: '急诊', key: '17', userCount: 13, leaf: true },
        ],
      },
    ],
  },
];

export default function Departments() {
  const [selected, setSelected] = useState<any>({ title: '心血管内科', key: '11', userCount: 12, code: 'CARDIO', path: '/1/20/11/' });

  return (
    <div>
      <PageTitle
        eyebrow="组织"
        title="科室管理"
        description="树形科室结构 · 物化路径优化查询 · 与 HIS 科室字典联动"
        action={<Button type="primary" icon={<PlusOutlined />}>新建科室</Button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="科室总数" value={11} /></Surface>
        <Surface><Metric label="层级深度" value={3} accent="info" /></Surface>
        <Surface><Metric label="字典命中率" value="100%" accent="success" /></Surface>
        <Surface><Metric label="本月新增" value={0} sublabel="无变化" /></Surface>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <Surface>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0f766e' }}>
                科室树
              </div>
            </div>
            <Input prefix={<SearchOutlined />} placeholder="搜索科室" style={{ width: 200 }} size="small" />
          </div>
          <Tree
            defaultExpandAll
            treeData={treeData as any}
            titleRender={(n: any) => (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minWidth: 280, padding: '2px 4px' }}>
                <span style={{ fontSize: 13 }}>{n.title}</span>
                <Space size={6}>
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }}>{n.userCount} 人</span>
                  {n.leaf && <StatusPill tone="accent">叶子</StatusPill>}
                </Space>
              </div>
            )}
            onSelect={(_, info: any) => setSelected({ ...info.node, code: 'CARDIO', path: '/1/20/11/' })}
          />
        </Surface>

        <Surface>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0f766e' }}>
                科室详情
              </div>
              <h3 style={{ margin: '4px 0 0', fontSize: 16, fontWeight: 600, color: '#0f172a' }}>{selected.title}</h3>
            </div>
            <Space>
              <Button size="small">编辑</Button>
              <Button size="small">移动</Button>
            </Space>
          </div>

          <Section title="基本">
            <KeyValue label="ID" mono>{selected.key}</KeyValue>
            <KeyValue label="编码" mono>{selected.code ?? 'CARDIO'}</KeyValue>
            <KeyValue label="名称">{selected.title}</KeyValue>
            <KeyValue label="路径" mono>{selected.path ?? '/1/20/11/'}</KeyValue>
            <KeyValue label="人员" mono>{selected.userCount} 人</KeyValue>
          </Section>

          <Section title="HIS 字典对齐">
            <KeyValue label="HIS 源码" mono>XY-DEPT-031</KeyValue>
            <KeyValue label="对齐方式">人工确认</KeyValue>
            <KeyValue label="标准科室">心血管内科</KeyValue>
          </Section>

          <Section title="数据权限">
            <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.7 }}>
              所属用户拥有 <strong>本科室</strong> 患者的查看权限。<br/>
              主任药师 / 管理员 可看全院。
            </div>
          </Section>
        </Surface>
      </div>
    </div>
  );
}
