// 发起住院诊查 —— 两条渠道共用：
//  1) 患者页 1 对 1：<StartReviewButton patientId={..} />
//  2) 诊查页多维筛选：<StartReviewDrawer />（科室/医生/出入院日期/疾病/药品/项目组合）
import { useState } from 'react';
import { Button, Drawer, Input, DatePicker, Table, Tag, Empty, Spin, message } from 'antd';
import { ExperimentOutlined, SearchOutlined, ReloadOutlined } from '@ant-design/icons';
import type { Dayjs } from 'dayjs';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { inpatientReviewApi, type ReviewCandidate, type CandidateFilter } from '@/api/inpatientReview';

const { RangePicker } = DatePicker;

const REVIEW_STATUS: Record<string, { label: string; color: string }> = {
  running:        { label: '分析中',   color: 'processing' },
  pending_review: { label: '待复核',   color: 'warning' },
  approved:       { label: '已通过',   color: 'success' },
  dismissed:      { label: '已驳回',   color: 'default' },
  failed:         { label: '失败',     color: 'error' },
};

/** 启动一次诊查（同步 30–60s），成功后跳转到该患者最新报告。 */
async function runReview(patientId: string): Promise<string | null> {
  await inpatientReviewApi.start(patientId);
  const reports = await inpatientReviewApi.list({ patientId });
  return reports[0]?.id ?? null;
}

// ──────────────────────────────────────────────────────────────
// 1 对 1：患者页直接发起
export function StartReviewButton({ patientId, block, size = 'middle', type = 'primary' }: {
  patientId: string | number;
  block?: boolean;
  size?: 'small' | 'middle' | 'large';
  type?: 'primary' | 'default';
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [loading, setLoading] = useState(false);

  const start = async () => {
    setLoading(true);
    const hide = message.loading('正在对该患者运行六步诊查（约 30–60 秒）…', 0);
    try {
      const reportId = await runReview(String(patientId));
      qc.invalidateQueries({ queryKey: ['inpatient-reviews', 'list'] });
      message.success('诊查完成，已生成报告');
      if (reportId) navigate(`/inpatient-reviews/${reportId}`);
    } catch (e: any) {
      message.error(e?.message ?? '发起诊查失败');
    } finally {
      hide();
      setLoading(false);
    }
  };

  return (
    <Button type={type} size={size} block={block} icon={<ExperimentOutlined />} loading={loading} onClick={start}>
      发起住院诊查
    </Button>
  );
}

// ──────────────────────────────────────────────────────────────
// 多维筛选：诊查页发起
export function StartReviewDrawer({ open, onClose, onStarted }: {
  open: boolean;
  onClose: () => void;
  onStarted?: (reportId: string | null) => void;
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<CandidateFilter>({});
  const [admitRange, setAdmitRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [rows, setRows] = useState<ReviewCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [startingId, setStartingId] = useState<string | null>(null);

  const set = (k: keyof CandidateFilter, v?: string) => setFilter((f) => ({ ...f, [k]: v || undefined }));

  const search = async () => {
    setLoading(true);
    setSearched(true);
    try {
      const params: CandidateFilter = {
        ...filter,
        admittedFrom: admitRange?.[0]?.format('YYYY-MM-DD'),
        admittedTo: admitRange?.[1]?.format('YYYY-MM-DD'),
      };
      setRows(await inpatientReviewApi.candidates(params));
    } catch (e: any) {
      message.error(e?.message ?? '查询失败');
    } finally {
      setLoading(false);
    }
  };

  const reset = () => { setFilter({}); setAdmitRange(null); setRows([]); setSearched(false); };

  const start = async (c: ReviewCandidate) => {
    setStartingId(c.id);
    const hide = message.loading(`正在对 ${c.name ?? '患者'} 运行六步诊查（约 30–60 秒）…`, 0);
    try {
      const reportId = await runReview(c.id);
      qc.invalidateQueries({ queryKey: ['inpatient-reviews', 'list'] });
      message.success('诊查完成，已生成报告');
      onStarted?.(reportId);
      onClose();
      if (reportId) navigate(`/inpatient-reviews/${reportId}`);
    } catch (e: any) {
      message.error(e?.message ?? '发起诊查失败');
    } finally {
      hide();
      setStartingId(null);
    }
  };

  const columns = [
    {
      title: '患者', dataIndex: 'name', width: 150,
      render: (_: any, c: ReviewCandidate) => (
        <div>
          <div style={{ fontWeight: 600, color: '#09090b' }}>
            {c.name || '—'}
            <span style={{ fontSize: 11, color: '#a1a1aa', fontWeight: 400, marginLeft: 6 }}>
              {c.gender === 'male' ? '男' : c.gender === 'female' ? '女' : ''}
            </span>
          </div>
          <div style={{ fontSize: 11, color: '#a1a1aa' }}>{c.bedNo || '—'} · {c.deptName || '—'}</div>
        </div>
      ),
    },
    {
      title: '主治 / 入院', dataIndex: 'attending', width: 130,
      render: (_: any, c: ReviewCandidate) => (
        <div style={{ fontSize: 12 }}>
          <div>{c.attending || '—'}</div>
          <div style={{ fontSize: 11, color: '#a1a1aa' }}>{c.admittedAt ? String(c.admittedAt).slice(0, 10) : '—'}</div>
        </div>
      ),
    },
    {
      title: '诊断', dataIndex: 'diagnosesText',
      render: (v: string, c: ReviewCandidate) => (
        <span style={{ fontSize: 12, color: '#3f3f46' }}>{v || c.admitDiagnosis || '—'}</span>
      ),
    },
    {
      title: '诊查', dataIndex: 'lastReviewStatus', width: 130,
      render: (v: string, c: ReviewCandidate) => {
        const m = v ? REVIEW_STATUS[v] : null;
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {m
              ? <Tag color={m.color} style={{ marginInlineEnd: 0 }}>{m.label}</Tag>
              : <span style={{ fontSize: 12, color: '#a1a1aa' }}>未诊查</span>}
            <Button type="link" size="small" loading={startingId === c.id} style={{ padding: 0 }}
              onClick={() => start(c)}>
              {v ? '重新诊查' : '发起'}
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={920}
      title={<span style={{ fontWeight: 600 }}><ExperimentOutlined style={{ color: '#2563eb', marginRight: 8 }} />发起住院诊查 · 按条件筛选患者</span>}
      styles={{ body: { paddingTop: 16 } }}
    >
      {/* 多维筛选 */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10,
        padding: 14, background: '#fafafa', border: '1px solid rgba(9,9,11,0.06)', borderRadius: 8, marginBottom: 14,
      }}>
        <Input allowClear placeholder="科室" value={filter.dept} onChange={(e) => set('dept', e.target.value)} onPressEnter={search} />
        <Input allowClear placeholder="主治医生" value={filter.doctor} onChange={(e) => set('doctor', e.target.value)} onPressEnter={search} />
        <RangePicker placeholder={['入院起', '入院止']} value={admitRange as any} onChange={(v) => setAdmitRange(v as any)} style={{ width: '100%' }} />
        <Input allowClear placeholder="疾病 / 诊断关键词" value={filter.diagnosis} onChange={(e) => set('diagnosis', e.target.value)} onPressEnter={search} />
        <Input allowClear placeholder="药品名称" value={filter.drug} onChange={(e) => set('drug', e.target.value)} onPressEnter={search} />
        <Input allowClear placeholder="诊疗项目 / 手术" value={filter.procedure} onChange={(e) => set('procedure', e.target.value)} onPressEnter={search} />
        <Input allowClear placeholder="姓名 / 床号 / MRN" value={filter.q} onChange={(e) => set('q', e.target.value)} onPressEnter={search} style={{ gridColumn: 'span 2' }} />
        <div style={{ display: 'flex', gap: 8 }}>
          <Button icon={<ReloadOutlined />} onClick={reset}>重置</Button>
          <Button type="primary" icon={<SearchOutlined />} loading={loading} onClick={search} style={{ flex: 1 }}>查询</Button>
        </div>
      </div>

      {!searched ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="设置筛选条件后点「查询」，从结果中选择患者发起诊查" style={{ margin: '40px 0' }} />
      ) : loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
      ) : (
        <Table
          size="small"
          rowKey="id"
          dataSource={rows}
          columns={columns as any}
          pagination={rows.length > 12 ? { pageSize: 12, size: 'small' } : false}
          locale={{ emptyText: '无符合条件的患者' }}
        />
      )}
    </Drawer>
  );
}
