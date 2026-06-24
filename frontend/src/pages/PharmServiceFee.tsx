import { useEffect, useState } from 'react';
import { Table, Tag, message, Card, Row, Col, Statistic, DatePicker } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { pharmApi, type ServiceFeeRecord } from '@/api/pharm';

const statusColor: Record<string, string> = {
  pending_bill: 'orange', billed: 'green', disputed: 'red', voided: 'default',
};
const statusLabel: Record<string, string> = {
  pending_bill: '待结算', billed: '已结算', disputed: '争议中', voided: '已撤销',
};
const typeLabel: Record<string, string> = {
  rx_review: '处方审核', mtm: 'MTM 治疗管理', tdm: 'TDM 监测', antibiotic_eval: '抗菌评估', therapy_adjust: '治疗调整', other: '其他',
};

export default function PharmServiceFee() {
  const [period, setPeriod] = useState<Dayjs | null>(dayjs());
  const [list, setList] = useState<ServiceFeeRecord[]>([]);
  const [summary, setSummary] = useState<{ period: string; count: number; totalAmount: number }[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const p = period ? period.format('YYYYMM') : undefined;
      const [fees, sum] = await Promise.all([pharmApi.fees({ period: p }), pharmApi.feeSummary()]);
      setList(fees);
      setSummary(sum);
    } catch (e: any) { message.error(e?.message ?? '加载失败'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [period]);

  const total = list.reduce((s, r) => s + Number(r.feeAmount || 0), 0);
  const currentMonth = list.length;
  const currentMonthSettled = list.filter((r) => r.status === 'billed').length;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ margin:0, fontSize: 20, fontWeight: 600 }}>药师服务费</h1>
        <div style={{ marginTop: 4, fontSize: 12, color:'#71717a' }}>
          AI 推荐 → 药师审核 → 医生采纳 → T+24h 兑现校验后入账；每一笔都附完整证据链
        </div>
      </div>

      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card>
            <Statistic title="本月条目数" value={currentMonth} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title="本月已结算" value={currentMonthSettled} valueStyle={{ color: '#16a34a' }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title="本月金额" value={total} precision={2} prefix="¥" valueStyle={{ color: '#1e40af' }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title="累计 12 月条目" value={summary.reduce((s, r) => s + r.count, 0)} />
          </Card>
        </Col>
      </Row>

      <Card title="按月汇总（近 12 月）" style={{ marginBottom: 16 }}>
        <Table
          size="small"
          rowKey="period"
          dataSource={summary}
          pagination={false}
          columns={[
            { title: '月份', dataIndex: 'period', render: (v) => v.slice(0,4) + '-' + v.slice(4) },
            { title: '条目数', dataIndex: 'count' },
            { title: '金额合计', dataIndex: 'totalAmount', render: (v) => '¥' + Number(v).toFixed(2) },
          ]}
        />
      </Card>

      <Card title={
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <span>明细</span>
          <DatePicker picker="month" value={period} onChange={setPeriod} placeholder="选择月份" />
        </div>
      }>
        <Table
          size="middle"
          rowKey="id"
          loading={loading}
          dataSource={list}
          pagination={{ pageSize: 20 }}
          columns={[
            { title: 'ID', dataIndex: 'id', width: 140, render: (v) => <code style={{ fontSize: 11 }}>{v}</code> },
            { title: '推荐 ID', dataIndex: 'recommendationId', width: 120 },
            { title: '采纳 ID', dataIndex: 'adoptionId', width: 120 },
            { title: '类型', dataIndex: 'feeType', width: 110, render: (v) => <Tag>{typeLabel[v] || v}</Tag> },
            { title: '金额', dataIndex: 'feeAmount', width: 90, render: (v) => '¥' + Number(v).toFixed(2) },
            { title: '账期', dataIndex: 'billingPeriod', width: 90, render: (v) => v.slice(0,4)+'-'+v.slice(4) },
            { title: '状态', dataIndex: 'status', width: 100, render: (s) => <Tag color={statusColor[s]}>{statusLabel[s] || s}</Tag> },
            { title: '生成时间', dataIndex: 'generatedAt', render: (v) => new Date(v).toLocaleString('zh-CN'), width: 160 },
            { title: '链长', dataIndex: 'evidenceChainLength', width: 60 },
            { title: '链头 hash', dataIndex: 'evidenceChainHeadHash', render: (v) => <code style={{ fontSize: 10 }}>{(v || '').slice(0,16)}…</code> },
          ]}
        />
      </Card>
    </div>
  );
}
