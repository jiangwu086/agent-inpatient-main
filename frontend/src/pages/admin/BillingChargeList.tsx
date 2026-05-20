// 服务费收入 · 15 元/床日 加收记录 + HIS 回写监控
import { Space, Button, Table, Input, Select, DatePicker, Drawer, message, Tag } from 'antd';
import {
  ExportOutlined, SearchOutlined, ReloadOutlined, FileSearchOutlined,
  UserSwitchOutlined, DollarCircleOutlined,
} from '@ant-design/icons';
import { useState, useMemo } from 'react';
import { billingCharges } from '@/mock';
import { Surface } from '@/components/ui';
import { useHideChromeOnMount } from '@/stores/ui';
import type { BillingCharge, HisPushStatus } from '@/types';

const mono = "ui-monospace, SFMono-Regular, Menlo, monospace";

const HIS_STATUS_CONF: Record<HisPushStatus, { color: string; label: string }> = {
  pending: { color: '#71717a', label: 'PENDING' },
  sent:    { color: '#2563eb', label: 'SENT' },
  acked:   { color: '#16a34a', label: 'ACKED' },
  failed:  { color: '#dc2626', label: 'FAILED' },
  dead:    { color: '#dc2626', label: 'DEAD' },
};

function HisBadge({ status }: { status: HisPushStatus }) {
  const c = HIS_STATUS_CONF[status];
  return (
    <span style={{
      padding: '2px 8px', borderRadius: 4, fontSize: 10, fontWeight: 600,
      fontFamily: mono, letterSpacing: '0.05em',
      background: `${c.color}14`, color: c.color, border: `1px solid ${c.color}33`,
      display: 'inline-flex', alignItems: 'center', gap: 4,
    }}>
      {status === 'dead' && <span style={{ fontWeight: 700 }}>!</span>}
      {c.label}
    </span>
  );
}

const fmt = (s?: string) => s ? new Date(s).toLocaleString('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
}) : '—';

export default function BillingChargeList() {
  useHideChromeOnMount();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<HisPushStatus | 'all'>('all');
  const [deptFilter, setDeptFilter] = useState<string | undefined>(undefined);
  const [drawerItem, setDrawerItem] = useState<BillingCharge | null>(null);

  const depts = useMemo(() => Array.from(new Set(billingCharges.map((b) => b.deptName))), []);

  const filtered = useMemo(() => billingCharges.filter((b) => {
    if (statusFilter !== 'all' && b.hisPushStatus !== statusFilter) return false;
    if (deptFilter && b.deptName !== deptFilter) return false;
    if (search && !(`${b.patientName}${b.patientMrn}${b.id}`.toLowerCase().includes(search.toLowerCase()))) return false;
    return true;
  }), [search, statusFilter, deptFilter]);

  const stats = useMemo(() => {
    const total = billingCharges.reduce((s, b) => s + b.amountYuan, 0);
    const received = billingCharges.filter((b) => b.hisPushStatus === 'acked').reduce((s, b) => s + b.amountYuan, 0);
    const failed = billingCharges.filter((b) => b.hisPushStatus === 'failed' || b.hisPushStatus === 'dead').length;
    const capped = billingCharges.filter((b) => b.cappedReached).length;
    return { total, received, failed, capped };
  }, []);

  return (
    <div style={{ margin: -24, minHeight: '100vh', background: '#fafaf9' }}>
      {/* 顶部 Banner */}
      <div style={{
        padding: '20px 32px 16px', background: '#ffffff',
        borderBottom: '1px solid rgba(9,9,11,0.08)',
      }}>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginBottom: 16,
        }}>
          <div>
            <div style={{
              fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: '#16a34a', marginBottom: 4,
            }}>院内集成 · BILLING</div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em' }}>
              15 元服务费收入
            </h1>
            <div style={{ marginTop: 4, fontSize: 12, color: '#71717a' }}>
              三方签字闭环触发 · 自动写入 HIS 加收医嘱 · 医保抽查证据齐全
            </div>
          </div>
          <Space>
            <Button icon={<ExportOutlined />}>导出 CSV</Button>
          </Space>
        </div>

        {/* 4 大头部小卡 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
          <KpiCard label="本月累计应收" value={`¥${stats.total.toLocaleString()}`}
            sub={`${billingCharges.length} 笔 × ¥15`} color="#2563eb" />
          <KpiCard label="本月实收" value={`¥${stats.received.toLocaleString()}`}
            sub={`HIS ACKED ${billingCharges.filter((b) => b.hisPushStatus === 'acked').length} 笔`} color="#16a34a" />
          <KpiCard label="失败笔数" value={`${stats.failed}`}
            sub="待人工重试" color="#dc2626" />
          <KpiCard label="累计封顶规则命中" value={`${stats.capped}`}
            sub="单患者 7 天封顶 · 不再加收" color="#d97706" />
        </div>
      </div>

      {/* 内容区 */}
      <div style={{ padding: 24 }}>
        {/* Toolbar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12, flexWrap: 'wrap' }}>
          <Space size={8} wrap>
            <DatePicker.RangePicker size="small" placeholder={['开始', '结束']} />
            <Select size="small" placeholder="HIS 回写状态" allowClear value={statusFilter === 'all' ? undefined : statusFilter}
              onChange={(v) => setStatusFilter(v ?? 'all')} style={{ minWidth: 140 }}
              options={[
                { value: 'pending', label: 'PENDING' },
                { value: 'sent', label: 'SENT' },
                { value: 'acked', label: 'ACKED' },
                { value: 'failed', label: 'FAILED' },
                { value: 'dead', label: 'DEAD' },
              ]} />
            <Select size="small" placeholder="科室" allowClear value={deptFilter}
              onChange={(v) => setDeptFilter(v)} style={{ minWidth: 130 }}
              options={depts.map((d) => ({ value: d, label: d }))} />
            <Input size="small" placeholder="患者 / MRN / 编码" prefix={<SearchOutlined />}
              style={{ width: 220 }} value={search} onChange={(e) => setSearch(e.target.value)} allowClear />
          </Space>
          <span style={{ fontSize: 11, fontFamily: mono, color: '#71717a' }}>
            {filtered.length} / {billingCharges.length}
          </span>
        </div>

        <Surface padding={0}>
          <Table
            dataSource={filtered} rowKey="id" size="middle"
            pagination={{ pageSize: 20 }} scroll={{ x: 'max-content' }}
            columns={[
              { title: '编码', dataIndex: 'id', width: 156,
                render: (v: string) => <span style={{ fontFamily: mono, fontSize: 11, color: '#2563eb' }}>{v}</span> },
              { title: '患者', width: 130,
                render: (_, b: BillingCharge) => (
                  <div>
                    <div style={{ fontWeight: 500 }}>{b.patientName}</div>
                    <div style={{ fontFamily: mono, fontSize: 11, color: '#71717a' }}>{b.patientMrn}</div>
                  </div>
                ) },
              { title: '科室', dataIndex: 'deptName', width: 100 },
              { title: '床号', dataIndex: 'bedNo', width: 70,
                render: (v: string) => <span style={{ fontFamily: mono, fontSize: 11 }}>{v}</span> },
              { title: '入院日', dataIndex: 'admittedDate', width: 100,
                render: (v: string) => <span style={{ fontFamily: mono, fontSize: 11, color: '#71717a' }}>{v}</span> },
              { title: '应收金额', dataIndex: 'amountYuan', width: 90,
                render: (v: number) => (
                  <span style={{ fontFamily: mono, fontSize: 13, fontWeight: 600, color: '#16a34a' }}>
                    ¥{v}
                  </span>
                ) },
              { title: '当月累计', dataIndex: 'monthlyAccumYuan', width: 110,
                render: (v: number, b: BillingCharge) => (
                  <div>
                    <span style={{ fontFamily: mono, fontSize: 12, color: '#09090b' }}>¥{v}</span>
                    {b.cappedReached && <Tag color="warning" style={{ marginLeft: 4 }}>触顶</Tag>}
                  </div>
                ) },
              { title: '收费状态', width: 100,
                render: (_, b: BillingCharge) => (
                  b.hisPushStatus === 'acked'
                    ? <Tag color="success">已收</Tag>
                    : b.hisPushStatus === 'failed' || b.hisPushStatus === 'dead'
                    ? <Tag color="error">失败</Tag>
                    : <Tag>处理中</Tag>
                ) },
              { title: 'HIS 回写', width: 100,
                render: (_, b: BillingCharge) => <HisBadge status={b.hisPushStatus} /> },
              { title: '回写时间', dataIndex: 'hisPushedAt', width: 130,
                render: fmt },
              { title: '重试次数', dataIndex: 'retryCount', width: 80,
                render: (v: number) => (
                  <span style={{ fontFamily: mono, fontSize: 12, color: v > 0 ? '#dc2626' : '#71717a' }}>
                    {v}
                  </span>
                ) },
              { title: '操作', width: 220, fixed: 'right' as const,
                render: (_, b: BillingCharge) => (
                  <Space size={4}>
                    <Button size="small" icon={<FileSearchOutlined />} onClick={() => setDrawerItem(b)}>
                      证据包
                    </Button>
                    {(b.hisPushStatus === 'failed' || b.hisPushStatus === 'dead') && (
                      <>
                        <Button size="small" type="primary" danger icon={<ReloadOutlined />}
                          onClick={() => message.success(`已加入重试 · ${b.id}`)}>
                          重试
                        </Button>
                        <Button size="small" icon={<UserSwitchOutlined />}
                          onClick={() => message.info(`已标记 ${b.id} 为人工处理`)}>
                          人工
                        </Button>
                      </>
                    )}
                  </Space>
                ) },
            ]}
          />
        </Surface>
      </div>

      {/* 详情 Drawer */}
      <Drawer
        open={!!drawerItem} onClose={() => setDrawerItem(null)}
        width={620}
        title={
          <Space>
            <DollarCircleOutlined style={{ color: '#16a34a' }} />
            <span style={{ fontFamily: mono, fontSize: 13 }}>{drawerItem?.id}</span>
          </Space>
        }
      >
        {drawerItem && <BillingDetail item={drawerItem} />}
      </Drawer>
    </div>
  );
}

function KpiCard({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  return (
    <div style={{
      padding: '14px 16px', background: '#ffffff',
      border: '1px solid rgba(9,9,11,0.08)', borderLeft: `3px solid ${color}`,
      borderRadius: 6,
    }}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.05em', color: '#71717a', marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, color, letterSpacing: '-0.02em', fontFamily: mono }}>
        {value}
      </div>
      <div style={{ marginTop: 4, fontSize: 11, color: '#71717a' }}>{sub}</div>
    </div>
  );
}

function BillingDetail({ item }: { item: BillingCharge }) {
  const fields: Array<[string, React.ReactNode]> = [
    ['Prescription ID', <span style={{ fontFamily: mono, color: '#2563eb' }}>#{item.prescriptionId}</span>],
    ['患者', `${item.patientName} · ${item.patientMrn}`],
    ['科室 / 床位', `${item.deptName} · ${item.bedNo}`],
    ['入院日', <span style={{ fontFamily: mono }}>{item.admittedDate}</span>],
    ['收费日期', <span style={{ fontFamily: mono }}>{item.chargeDate}</span>],
    ['应收金额', <span style={{ fontFamily: mono, color: '#16a34a', fontWeight: 600 }}>¥{item.amountYuan}</span>],
    ['当月累计', <span style={{ fontFamily: mono }}>¥{item.monthlyAccumYuan} {item.cappedReached && <Tag color="warning">触顶</Tag>}</span>],
    ['HIS 单号', <span style={{ fontFamily: mono, fontSize: 12 }}>{item.hisOrderNo ?? '—'}</span>],
    ['HIS 回写状态', <HisBadge status={item.hisPushStatus} />],
    ['回写时间', fmt(item.hisPushedAt)],
    ['ACK 时间', fmt(item.hisAckedAt)],
    ['重试次数', <span style={{ fontFamily: mono }}>{item.retryCount}</span>],
    ['下次重试', fmt(item.nextRetryAt)],
  ];
  return (
    <div>
      <div style={{ marginBottom: 14, padding: '12px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 6 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: '#16a34a', letterSpacing: '0.05em', marginBottom: 4 }}>
          医保抽查证据包
        </div>
        <div style={{ fontSize: 11, color: '#15803d', lineHeight: 1.6 }}>
          GET /prescriptions/{item.prescriptionId}/_evidence-bundle<br />
          含：AI 标红 · 药师签字 · 医生回复 · HIS 加收回执 · 病程 doc_id · 完整 sha256 哈希链
        </div>
      </div>

      <div style={{
        fontSize: 11, fontWeight: 600, letterSpacing: '0.05em',
        textTransform: 'uppercase', color: '#71717a', marginBottom: 8,
      }}>
        收费记录详情
      </div>
      <div style={{ background: '#ffffff', border: '1px solid rgba(9,9,11,0.08)', borderRadius: 6, padding: '6px 0' }}>
        {fields.map(([k, v], i) => (
          <div key={i} style={{
            display: 'grid', gridTemplateColumns: '120px 1fr',
            padding: '8px 14px', gap: 12, fontSize: 12,
            borderBottom: i < fields.length - 1 ? '1px solid rgba(9,9,11,0.04)' : 'none',
          }}>
            <span style={{ color: '#71717a' }}>{k}</span>
            <span style={{ color: '#09090b' }}>{v}</span>
          </div>
        ))}
      </div>

      {item.errorMessage && (
        <div style={{ marginTop: 12, padding: '10px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: '#991b1b', marginBottom: 4 }}>错误信息</div>
          <div style={{ fontSize: 11, color: '#7f1d1d', fontFamily: mono, lineHeight: 1.5 }}>{item.errorMessage}</div>
        </div>
      )}
    </div>
  );
}
