import { Table, Space, Button, Select, Avatar } from 'antd';
import { SendOutlined, ExportOutlined, MobileOutlined, PrinterOutlined } from '@ant-design/icons';
import { Surface, PageTitle, Metric, StatusPill } from '@/components/ui';

const items = [
  { id: 14001, patient: '钱某某', bed: '04-05', age: 65, dischargeDate: '2026-05-19', drugCount: 4, status: 'pending',   languageLevel: 'intermediate', primaryDx: '冠心病 PCI 术后' },
  { id: 14002, patient: '周某某', bed: '05-11', age: 60, dischargeDate: '2026-05-19', drugCount: 6, status: 'generated', languageLevel: 'basic',        primaryDx: '心力衰竭' },
  { id: 14003, patient: '吴某某', bed: '03-15', age: 70, dischargeDate: '2026-05-20', drugCount: 5, status: 'delivered', languageLevel: 'intermediate', primaryDx: '冠心病' },
  { id: 14004, patient: '郑某某', bed: '04-18', age: 62, dischargeDate: '2026-05-20', drugCount: 3, status: 'pending',   languageLevel: 'advanced',     primaryDx: 'NSTEMI' },
  { id: 14005, patient: '孙某某', bed: '02-09', age: 78, dischargeDate: '2026-05-21', drugCount: 7, status: 'pending',   languageLevel: 'basic',        primaryDx: '不稳定心绞痛' },
];

const statusConf = {
  pending:   { tone: 'warning' as const, label: '待生成' },
  generated: { tone: 'info'    as const, label: '已生成 · 待审核' },
  delivered: { tone: 'success' as const, label: '已推送' },
};

const langLabel = { basic: '基础 (小学)', intermediate: '中等 (中学)', advanced: '高级 (大学)' };

export default function DischargeEducation() {
  return (
    <div>
      <PageTitle
        eyebrow="药师工作台"
        title="出院教育"
        description="AI 自动为待出院患者生成个性化用药教育材料，多通道推送（SMS / 微信 / 纸质打印）"
        action={
          <Space>
            <Button icon={<ExportOutlined />}>导出</Button>
            <Button type="primary" icon={<SendOutlined />}>批量推送</Button>
          </Space>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
        <Surface><Metric label="今日待出院" value={items.length} accent="info" /></Surface>
        <Surface><Metric label="待生成" value={items.filter((i) => i.status === 'pending').length} accent="warning" /></Surface>
        <Surface><Metric label="已生成" value={items.filter((i) => i.status === 'generated').length} /></Surface>
        <Surface><Metric label="已推送" value={items.filter((i) => i.status === 'delivered').length} accent="success" /></Surface>
      </div>

      <Surface padding={0}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0' }}>
          <Space>
            <Select defaultValue="all" style={{ width: 130 }} options={[
              { value: 'all', label: '所有状态' }, { value: 'pending', label: '待生成' }, { value: 'delivered', label: '已推送' },
            ]} />
            <Select defaultValue="today" style={{ width: 130 }} options={[
              { value: 'today', label: '今日出院' }, { value: 'tomorrow', label: '明日出院' }, { value: 'week', label: '本周' },
            ]} />
          </Space>
        </div>

        <Table
          dataSource={items}
          rowKey="id"
          size="middle"
          pagination={false}
          columns={[
            {
              title: '患者', width: 200,
              render: (_, r: any) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Avatar size={28} style={{ background: 'linear-gradient(135deg, #0f766e, #14b8a6)', fontSize: 12, fontWeight: 600 }}>{r.patient.charAt(0)}</Avatar>
                  <div>
                    <div style={{ fontWeight: 500 }}>{r.patient}</div>
                    <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }}>{r.bed} · {r.age}岁</div>
                  </div>
                </div>
              ),
            },
            { title: '主诊', dataIndex: 'primaryDx', render: (v) => <span style={{ fontSize: 13 }}>{v}</span> },
            { title: '出院日', dataIndex: 'dischargeDate', width: 110, render: (v) => <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 12 }}>{v}</span> },
            {
              title: '出院带药', dataIndex: 'drugCount', width: 100,
              render: (v) => <StatusPill tone="info"><span style={{ fontFamily: "'JetBrains Mono'" }}>{v}</span> 种</StatusPill>,
            },
            { title: '语言级别', dataIndex: 'languageLevel', width: 140, render: (v: any) => <StatusPill tone="neutral">{langLabel[v as keyof typeof langLabel]}</StatusPill> },
            { title: '状态', dataIndex: 'status', width: 150, render: (s: any) => <StatusPill tone={statusConf[s as keyof typeof statusConf].tone} dot>{statusConf[s as keyof typeof statusConf].label}</StatusPill> },
            {
              title: '', width: 180, align: 'right' as const,
              render: (_, r: any) => (
                <Space size={4}>
                  {r.status === 'pending' && <Button size="small" type="primary">AI 生成</Button>}
                  {r.status === 'generated' && <Button size="small" type="primary" icon={<SendOutlined />}>推送</Button>}
                  {r.status === 'delivered' && <Space size={4}>
                    <Button size="small" type="text" icon={<MobileOutlined />} title="已发短信" />
                    <Button size="small" type="text" icon={<PrinterOutlined />} title="已打印" />
                  </Space>}
                  <Button size="small">查看</Button>
                </Space>
              ),
            },
          ]}
        />
      </Surface>
    </div>
  );
}
