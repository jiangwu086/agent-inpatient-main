import { useEffect, useState } from 'react';
import { Button, Drawer, Input, Modal, Space, Table, Tag, message, Tabs, Segmented } from 'antd';
import { CheckOutlined, CloseOutlined, EditOutlined, LinkOutlined } from '@ant-design/icons';
import { pharmApi, type Recommendation, type EvidenceEntry } from '@/api/pharm';

const statusColor: Record<string, string> = {
  candidate: 'orange', confirmed: 'blue', rejected: 'default',
  adopted: 'green', declined: 'red', expired: 'default', superseded: 'default',
};
const statusLabel: Record<string, string> = {
  candidate: '待审', confirmed: '已审通过', rejected: '已拒',
  adopted: '医生已采纳', declined: '医生拒绝', expired: '已过期', superseded: '已替代',
};
const stepLabel: Record<string, string> = {
  ai_generated: 'AI 生成', pharm_confirmed: '药师审核通过', pharm_rejected: '药师拒绝',
  hooked: 'HIS 拉单', doctor_adopted: '医生采纳', doctor_declined: '医生拒绝',
  order_active: '医嘱执行中', order_modified: '医嘱已改', order_cancelled: '医嘱已撤',
  billed: '服务费已结', voided: '已撤销', disputed: '争议中',
};

export default function PharmRecommendations() {
  const [status, setStatus] = useState<string>('candidate');
  const [list, setList] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    try { setList(await pharmApi.list(status === 'all' ? undefined : status)); }
    catch (e: any) { message.error(e?.message ?? '加载失败'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [status]);

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom: 16 }}>
        <div>
          <h1 style={{ margin:0, fontSize: 20, fontWeight: 600 }}>AI 推荐 · 药师审核</h1>
          <div style={{ marginTop: 4, fontSize: 12, color:'#71717a' }}>
            AI 生成的临床建议在此审核 → 通过后会在医生的 HIS 医嘱录入时弹卡 → 医生采纳后形成服务费证据链
          </div>
        </div>
        <Segmented
          value={status}
          onChange={(v) => setStatus(v as string)}
          options={[
            { label: '全部', value: 'all' },
            { label: '待审 candidate', value: 'candidate' },
            { label: '已审通过', value: 'confirmed' },
            { label: '已采纳', value: 'adopted' },
            { label: '已拒', value: 'rejected' },
          ]}
        />
      </div>

      <Table
        size="middle"
        rowKey="id"
        loading={loading}
        dataSource={list}
        pagination={{ pageSize: 20, showSizeChanger: false }}
        columns={[
          { title: 'ID', dataIndex: 'id', width: 120, render: (v) => <code style={{ fontSize: 11 }}>{v}</code> },
          { title: '患者', dataIndex: 'patientId', width: 90 },
          { title: '住院号', dataIndex: 'encounterId', width: 110 },
          { title: '建议类型', dataIndex: 'kind', width: 110, render: (v) => <Tag color="blue">{v}</Tag> },
          { title: 'AI 模型', dataIndex: 'aiModelVersion', width: 200, render: (v) => <code style={{ fontSize: 11 }}>{v}</code> },
          { title: '摘要', render: (_, r) => {
              try { return JSON.parse(r.candidatePayload).summary || '—'; } catch { return '—'; }
          }},
          { title: '生成时间', dataIndex: 'generatedAt', width: 160, render: (v) => v ? new Date(v).toLocaleString('zh-CN') : '—' },
          { title: '状态', dataIndex: 'status', width: 110, render: (s) => <Tag color={statusColor[s]}>{statusLabel[s] || s}</Tag> },
          { title: '审核药师', width: 130, render: (_, r) => r.review?.reviewerName ?? '—' },
          { title: '操作', width: 100, render: (_, r) => (
              <Button size="small" onClick={() => setOpenId(r.id)}>查看</Button>
          )},
        ]}
      />

      {openId && <RecDetailDrawer id={openId} onClose={() => { setOpenId(null); load(); }} />}
    </div>
  );
}

function RecDetailDrawer({ id, onClose }: { id: number; onClose: () => void }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [rationale, setRationale] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    try { setData(await pharmApi.detail(id)); }
    catch (e: any) { message.error(e?.message ?? '加载失败'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [id]);

  const review = async (action: 'confirm' | 'modify' | 'reject') => {
    if (!rationale.trim()) { message.warning('请填写审核理由'); return; }
    Modal.confirm({
      title: `确认${action === 'confirm' ? '通过' : action === 'modify' ? '修改通过' : '拒绝'}此建议？`,
      onOk: async () => {
        setSubmitting(true);
        try {
          const r = await pharmApi.review(id, { action, rationale });
          message.success(`已${action === 'reject' ? '拒绝' : '审核'}。证据链 hash: ${r.evidenceChainHead.slice(0,16)}…`);
          await load();
        } catch (e: any) { message.error(e?.message ?? '操作失败'); }
        finally { setSubmitting(false); }
      },
    });
  };

  if (loading || !data) return <Drawer open onClose={onClose} width={720}><div>加载中…</div></Drawer>;

  const r = data.recommendation;
  let payload: any = {};
  try { payload = JSON.parse(r.candidatePayload); } catch {}
  const chain: EvidenceEntry[] = data.chain || [];

  return (
    <Drawer
      open
      onClose={onClose}
      title={`AI 推荐详情 #${r.id}`}
      width={780}
      footer={
        r.status === 'candidate' ? (
          <div style={{ display:'flex', justifyContent:'flex-end', gap: 8 }}>
            <Button danger icon={<CloseOutlined />} loading={submitting} onClick={() => review('reject')}>拒绝</Button>
            <Button icon={<EditOutlined />} loading={submitting} onClick={() => review('modify')}>修改后通过</Button>
            <Button type="primary" icon={<CheckOutlined />} loading={submitting} onClick={() => review('confirm')}>通过</Button>
          </div>
        ) : null
      }
    >
      <Tabs items={[
        { key: 'overview', label: '概览', children: (
          <div>
            <div style={{ marginBottom: 16 }}>
              <Tag color={statusColor[r.status]}>{statusLabel[r.status] || r.status}</Tag>
              <Tag color="blue">{r.kind}</Tag>
              <code style={{ fontSize: 11, color:'#71717a' }}>{r.aiModelVersion}</code>
            </div>
            <Field label="患者 / 住院号" value={`${r.patientId} / ${r.encounterId ?? '—'}`} />
            <Field label="AI 建议摘要" value={<strong style={{ color:'#1e40af' }}>{payload.summary}</strong>} />
            {payload.drug && <Field label="建议医嘱" value={`${payload.drug} ${payload.dose ?? ''}${payload.unit ?? ''} ${payload.route ?? ''} ${payload.frequency ?? ''}`} />}
            {payload.reason && <Field label="推理依据" value={payload.reason} />}
            {payload.kbRefs && <Field label="参考资料" value={
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                {payload.kbRefs.map((k: string, i: number) => <li key={i}>{k}</li>)}
              </ul>
            } />}
            <Field label="生成时间" value={new Date(r.generatedAt).toLocaleString('zh-CN')} />
            <Field label="证据链状态" value={
              data.chainOk
                ? <Tag color="success" icon={<LinkOutlined />}>完整 · {chain.length} 步</Tag>
                : <Tag color="error">链断！{data.chainErr}</Tag>
            } />

            {r.status === 'candidate' && (
              <>
                <div style={{ marginTop: 24, marginBottom: 8, fontWeight: 600 }}>审核理由（必填）</div>
                <Input.TextArea
                  rows={4}
                  value={rationale}
                  onChange={(e) => setRationale(e.target.value)}
                  placeholder="请说明：是否同意药物选择 / 剂量 / 与患者过敏史和肾功的匹配性 / 替代方案的考量 …"
                />
              </>
            )}

            {data.adoption && (
              <div style={{ marginTop: 16, padding: 12, background: '#f0fdf4', border:'1px solid #16a34a', borderRadius: 6 }}>
                <div style={{ fontWeight: 600, color:'#15803d', marginBottom: 8 }}>✓ 医生已采纳</div>
                <div style={{ fontSize: 12 }}>采纳时间：{new Date(data.adoption.adoptedAt).toLocaleString('zh-CN')}</div>
                <div style={{ fontSize: 12 }}>HIS 医嘱 ID：<code>{data.adoption.hisOrderId ?? '—'}</code></div>
              </div>
            )}
          </div>
        )},
        { key: 'chain', label: `证据链 (${chain.length})`, children: (
          <Table
            size="small"
            rowKey="id"
            pagination={false}
            dataSource={chain}
            columns={[
              { title: '#', render: (_, __, i) => i + 1, width: 40 },
              { title: '步骤', dataIndex: 'step', render: (s) => <Tag>{stepLabel[s] || s}</Tag>, width: 140 },
              { title: '执行人类型', dataIndex: 'actorType', width: 100 },
              { title: '执行人ID', dataIndex: 'actorId', width: 80 },
              { title: '时间', dataIndex: 'at', render: (v) => new Date(v).toLocaleString('zh-CN'), width: 160 },
              { title: 'prev hash', dataIndex: 'prevHash', width: 110, render: (v) => v ? <code style={{ fontSize: 10 }}>{v.slice(0,16)}…</code> : <span style={{ color:'#a1a1aa' }}>(首节点)</span> },
              { title: 'this hash', dataIndex: 'thisHash', width: 110, render: (v) => <code style={{ fontSize: 10 }}>{v.slice(0,16)}…</code> },
            ]}
          />
        )},
      ]} />
    </Drawer>
  );
}

function Field({ label, value }: { label: string; value: any }) {
  return (
    <div style={{ display:'flex', marginBottom: 10, fontSize: 13 }}>
      <div style={{ width: 110, color:'#71717a', flexShrink: 0 }}>{label}</div>
      <div style={{ flex: 1 }}>{value || '—'}</div>
    </div>
  );
}
