// 审方详情 v3 · 三方签字 5 步流程时间线 + 决策区
import { Space, Button, Input, message, Tooltip } from 'antd';
import {
  ArrowLeftOutlined, LinkOutlined, CheckCircleFilled,
  CloseCircleFilled, SwapOutlined, BulbOutlined,
  RobotOutlined, UserOutlined, MedicineBoxOutlined, ApiOutlined,
  CheckOutlined, DownloadOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useHideChromeOnMount } from '@/stores/ui';
import { useState, useEffect } from 'react';
import { prescriptionReviews, patients } from '@/mock';
import { RiskBadge, Surface, KeyValue } from '@/components/ui';
import type {
  AiFinding, SignoffStatus, SignoffStage, HisPushStatus, PrescriptionSignoff,
} from '@/types';

const { TextArea } = Input;

const mono = "ui-monospace, SFMono-Regular, Menlo, monospace";

const hisStatusConf: Record<HisPushStatus, { color: string; label: string; bg: string; mark?: string }> = {
  pending: { color: '#71717a', label: 'pending', bg: '#f4f4f5' },
  sent:    { color: '#2563eb', label: 'sent',    bg: '#eff6ff' },
  acked:   { color: '#16a34a', label: 'acked',   bg: '#f0fdf4' },
  failed:  { color: '#dc2626', label: 'failed',  bg: '#fef2f2' },
  dead:    { color: '#dc2626', label: 'dead',    bg: '#fef2f2', mark: '!' },
};

const STAGES: Array<{
  key: keyof Omit<PrescriptionSignoff, 'status' | 'pharmacistDecision' | 'physicianResponse' | 'physicianReason' | 'closeReason'>;
  title: string;
  actorIcon: any;
  reachedAt: SignoffStatus[];
}> = [
  { key: 'aiFlagged',          title: 'AI 审方',     actorIcon: RobotOutlined,
    reachedAt: ['ai_flagged', 'pharmacist_decided', 'physician_replied', 'signoff_complete', 'billing_charged', 'writeback_done', 'closed_no_charge'] },
  { key: 'pharmacistDecided',  title: '药师决策',    actorIcon: UserOutlined,
    reachedAt: ['pharmacist_decided', 'physician_replied', 'signoff_complete', 'billing_charged', 'writeback_done', 'closed_no_charge'] },
  { key: 'physicianReplied',   title: '医生回复',    actorIcon: MedicineBoxOutlined,
    reachedAt: ['physician_replied', 'signoff_complete', 'billing_charged', 'writeback_done'] },
  { key: 'billingCharged',     title: '15 元加收 → HIS', actorIcon: ApiOutlined,
    reachedAt: ['billing_charged', 'writeback_done'] },
  { key: 'writebackDone',      title: '病程回写 → HIS', actorIcon: ApiOutlined,
    reachedAt: ['writeback_done'] },
];

function statusBadge(status: SignoffStatus) {
  const conf: Record<SignoffStatus, { label: string; color: string; bg: string }> = {
    ai_flagged:         { label: 'AI 已标红 · 等药师',  color: '#dc2626', bg: '#fef2f2' },
    pharmacist_decided: { label: '药师已决策 · 等医生', color: '#2563eb', bg: '#eff6ff' },
    physician_replied:  { label: '医生已回复',           color: '#7c3aed', bg: '#f5f3ff' },
    signoff_complete:   { label: '三方签字齐 · 待回写', color: '#16a34a', bg: '#f0fdf4' },
    billing_charged:    { label: '15 元已写入 HIS',      color: '#16a34a', bg: '#f0fdf4' },
    writeback_done:     { label: '病程已回写 · 全闭环',  color: '#16a34a', bg: '#f0fdf4' },
    closed_no_charge:   { label: '未收费 · 流程关闭',     color: '#71717a', bg: '#f4f4f5' },
  };
  const c = conf[status];
  return (
    <span style={{
      padding: '3px 10px', borderRadius: 999, fontSize: 11, fontWeight: 600,
      letterSpacing: '0.04em', background: c.bg, color: c.color, border: `1px solid ${c.color}33`,
    }}>{c.label}</span>
  );
}

function HashChip({ hash }: { hash?: string }) {
  if (!hash) return <span style={{ fontSize: 11, color: '#cbd5e1', fontFamily: mono }}>—</span>;
  return (
    <Tooltip title={<span style={{ fontFamily: mono }}>{hash}</span>}>
      <span style={{
        fontFamily: mono, fontSize: 11, color: '#71717a', background: '#fafaf9',
        padding: '2px 6px', borderRadius: 4, border: '1px solid rgba(9,9,11,0.06)',
        cursor: 'default',
      }}>
        {hash.slice(0, 8)}
      </span>
    </Tooltip>
  );
}

function HisStatusBadge({ status }: { status: HisPushStatus }) {
  const c = hisStatusConf[status];
  return (
    <span style={{
      padding: '2px 8px', borderRadius: 4, fontSize: 10, fontWeight: 600,
      fontFamily: mono, letterSpacing: '0.05em', textTransform: 'uppercase',
      background: c.bg, color: c.color, border: `1px solid ${c.color}33`,
      display: 'inline-flex', alignItems: 'center', gap: 4,
    }}>
      {c.mark && <span style={{ fontWeight: 700 }}>{c.mark}</span>}
      {c.label}
    </span>
  );
}

function fmtTime(s?: string) {
  if (!s) return '—';
  const d = new Date(s);
  return d.toLocaleString('zh-CN', {
    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

// ─── 5 步流程时间线 ─────────────────────────────────────────
function SignoffTimeline({ signoff }: { signoff: PrescriptionSignoff }) {
  const status = signoff.status;

  const stageState = (key: string, stage?: SignoffStage): 'done' | 'current' | 'pending' | 'failed' => {
    if (status === 'closed_no_charge') {
      // 关闭情况：AI + 药师标 done，其他标 pending
      if (key === 'aiFlagged' || key === 'pharmacistDecided') return 'done';
      return 'pending';
    }
    if (stage?.hisStatus === 'failed' || stage?.hisStatus === 'dead') return 'failed';
    if (stage?.occurredAt || (stage?.hisStatus && stage.hisStatus !== 'pending')) {
      // 是否是"当前"阶段
      const stageDef = STAGES.find((s) => s.key === key)!;
      const isLastReached = stageDef.reachedAt.includes(status);
      // 已到此阶段且 status 与该阶段对应 = current；否则 done
      const statusToStageKey: Partial<Record<SignoffStatus, string>> = {
        ai_flagged: 'aiFlagged',
        pharmacist_decided: 'pharmacistDecided',
        physician_replied: 'physicianReplied',
        billing_charged: 'billingCharged',
        writeback_done: 'writebackDone',
      };
      if (isLastReached && statusToStageKey[status] === key) return 'current';
      if (isLastReached) return 'done';
      return 'pending';
    }
    // 没有 stage 数据
    const stageDef = STAGES.find((s) => s.key === key)!;
    if (stageDef.reachedAt.includes(status)) return 'current';
    return 'pending';
  };

  return (
    <Surface padding={20} style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <div style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: '#71717a',
          }}>三方签字 + HIS 对接 · 5 步流程</div>
          <div style={{ marginTop: 4, fontSize: 12, color: '#3f3f46' }}>
            完整签字闭环触发 15 元/床日临床药学服务费
          </div>
        </div>
        {statusBadge(status)}
      </div>

      {/* 横向时间线 */}
      <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${STAGES.length}, 1fr)`, gap: 8, marginBottom: 18 }}>
        {/* 底部连线 */}
        <div style={{
          position: 'absolute', top: 16, left: 16, right: 16, height: 2,
          background: 'rgba(9,9,11,0.06)', zIndex: 0,
        }} />
        {STAGES.map((s) => {
          const stage = signoff[s.key] as SignoffStage | undefined;
          const state = stageState(s.key as string, stage);
          const color = state === 'done' ? '#16a34a'
                       : state === 'current' ? '#2563eb'
                       : state === 'failed' ? '#dc2626'
                       : '#d4d4d8';
          const bg = state === 'done' ? '#16a34a'
                    : state === 'current' ? '#2563eb'
                    : state === 'failed' ? '#dc2626'
                    : '#ffffff';
          const fg = state === 'pending' ? '#a1a1aa' : '#ffffff';
          return (
            <div key={s.key as string} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative', zIndex: 1 }}>
              <div style={{
                width: 32, height: 32, borderRadius: 16,
                background: bg, color: fg,
                border: `2px solid ${color}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                animation: state === 'current' ? 'signoff-pulse 1.4s ease-in-out infinite' : 'none',
                boxShadow: state === 'current' ? `0 0 0 4px ${color}22` : 'none',
                transition: 'all 200ms cubic-bezier(0.2,0.8,0.2,1)',
              }}>
                {state === 'done' ? <CheckOutlined style={{ fontSize: 14 }} />
                  : state === 'failed' ? '!'
                  : <span style={{ fontSize: 11, fontFamily: mono, fontWeight: 600 }}>
                      {STAGES.indexOf(s) + 1}
                    </span>}
              </div>
              <div style={{ marginTop: 8, fontSize: 11, fontWeight: 600, color: state === 'pending' ? '#a1a1aa' : '#09090b', textAlign: 'center' }}>
                {s.title}
              </div>
              <div style={{ fontSize: 10, color: '#a1a1aa', textAlign: 'center', marginTop: 2 }}>
                {state === 'done' ? '已完成' : state === 'current' ? '进行中' : state === 'failed' ? '失败' : '未到'}
              </div>
            </div>
          );
        })}
        <style>{`
          @keyframes signoff-pulse {
            0%, 100% { transform: scale(1); }
            50% { transform: scale(1.08); }
          }
        `}</style>
      </div>

      {/* 阶段详情卡片 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
        {STAGES.map((s) => {
          const stage = signoff[s.key] as SignoffStage | undefined;
          const state = stageState(s.key as string, stage);
          const muted = state === 'pending';
          const Icon = s.actorIcon;
          return (
            <div key={s.key as string} style={{
              padding: '12px 14px',
              background: muted ? '#fafaf9' : '#ffffff',
              border: `1px solid ${state === 'current' ? '#2563eb33' : state === 'failed' ? '#dc262633' : 'rgba(9,9,11,0.08)'}`,
              borderLeft: `3px solid ${state === 'done' ? '#16a34a' : state === 'current' ? '#2563eb' : state === 'failed' ? '#dc2626' : '#d4d4d8'}`,
              borderRadius: 6,
              opacity: muted ? 0.6 : 1,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: '#71717a', letterSpacing: '0.04em' }}>{s.title}</span>
                {stage?.hisStatus && <HisStatusBadge status={stage.hisStatus} />}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <div style={{
                  width: 24, height: 24, borderRadius: 12,
                  background: stage?.actor === 'ai' ? '#eff6ff'
                            : stage?.actor === 'pharmacist' ? '#f0fdf4'
                            : stage?.actor === 'physician' ? '#fef3c7'
                            : '#f4f4f5',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: stage?.actor === 'ai' ? '#2563eb'
                       : stage?.actor === 'pharmacist' ? '#16a34a'
                       : stage?.actor === 'physician' ? '#d97706'
                       : '#71717a',
                }}>
                  <Icon style={{ fontSize: 13 }} />
                </div>
                <div style={{ fontSize: 12, fontWeight: 500, color: '#09090b', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {stage?.actorName ?? '待发起'}
                </div>
              </div>
              <div style={{ fontSize: 11, fontFamily: mono, color: '#71717a', marginBottom: 6 }}>
                {fmtTime(stage?.occurredAt)}
              </div>
              <div style={{ marginBottom: 6 }}>
                <HashChip hash={stage?.signatureHash} />
              </div>
              {stage?.summary && (
                <div style={{
                  marginTop: 4, padding: '6px 8px', background: muted ? '#ffffff' : '#fafaf9',
                  borderRadius: 4, fontSize: 11, color: '#3f3f46', lineHeight: 1.5,
                  border: '1px solid rgba(9,9,11,0.04)',
                }}>
                  {stage.summary}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 关闭原因 */}
      {signoff.closeReason && (
        <div style={{
          marginTop: 12, padding: '10px 12px', background: '#fef2f2',
          border: '1px solid #fecaca', borderRadius: 6, fontSize: 12, color: '#991b1b',
        }}>
          <strong>未收费原因：</strong>{signoff.closeReason}
        </div>
      )}

      {/* 证据包按钮 */}
      <div style={{
        marginTop: 14, paddingTop: 14, borderTop: '1px dashed rgba(9,9,11,0.08)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <span style={{ fontSize: 11, color: '#71717a' }}>
          签字哈希 = SSO 票据 + 时间戳 sha256 · 合规可取证
        </span>
        <Button
          icon={<DownloadOutlined />}
          onClick={() => message.success('正在下载证据包 · GET /prescriptions/{id}/_evidence-bundle')}
        >
          医保抽查证据包
        </Button>
      </div>
    </Surface>
  );
}

// ─────────────────────────────────────────────────────────────

const riskJudgment = (level: 'high' | 'medium' | 'low' | 'normal') => {
  if (level === 'high') return { color: '#dc2626', bg: '#fef2f2', label: '不推荐通过', desc: '检测到高风险，建议退改或驳回' };
  if (level === 'medium') return { color: '#d97706', bg: '#fffbeb', label: '建议关注', desc: '存在中等风险，请仔细评估' };
  if (level === 'low') return { color: '#2563eb', bg: '#eff6ff', label: '可以使用', desc: '低风险，建议关注' };
  return { color: '#16a34a', bg: '#f0fdf4', label: '推荐通过', desc: '未发现问题，可以放心通过' };
};

type Decision = 'approve' | 'amend' | 'reject';

export default function PrescriptionDetail() {
  useHideChromeOnMount();
  const { id } = useParams();
  const navigate = useNavigate();
  const review = prescriptionReviews.find((r) => r.id === Number(id)) ?? prescriptionReviews[0];
  const patient = patients.find((p) => p.id === review.patientId) ?? patients[0];

  const aiRecommendation: Decision = review.aiRiskLevel === 'normal' ? 'approve' : 'amend';
  const [decision, setDecision] = useState<Decision>(aiRecommendation);
  const [note, setNote] = useState('');
  const [showDetail, setShowDetail] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      if (e.key === 'y') setDecision('approve');
      else if (e.key === 'r') setDecision('amend');
      else if (e.key === 'n') setDecision('reject');
      else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decision]);

  const judgment = riskJudgment(review.aiRiskLevel);

  const submit = () => {
    message.success(`决策已提交 · ${decision === 'approve' ? '通过' : decision === 'amend' ? '退改' : '驳回'} · 已写签字哈希`);
    setTimeout(() => navigate('/prescription-review'), 600);
  };

  const isPending = review.signoffStatus === 'ai_flagged' || !review.signoffStatus;

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ marginBottom: 16 }}>
        <Space style={{ marginBottom: 10 }}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/prescription-review')}>
            返回列表
          </Button>
        </Space>

        <Surface padding={16}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }}>
                审方 · #{review.id}
              </div>
              <div style={{ fontSize: 16, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                {patient.name} · 床 {patient.bedNo} · {patient.deptName}
              </div>
              <div style={{ marginTop: 4, fontSize: 13, color: '#3f3f46' }}>
                <strong>{review.drugName}</strong> <span style={{ fontFamily: mono }}>· {review.dosageText}</span>
                <span style={{ color: '#a1a1aa', marginLeft: 8 }}>开方 {review.prescriberName}</span>
              </div>
            </div>
            <Tooltip title="键盘快捷键">
              <Space size={4} style={{ fontSize: 11, color: '#a1a1aa' }}>
                <kbd>y</kbd> 通过 <kbd>r</kbd> 退改 <kbd>n</kbd> 驳回
              </Space>
            </Tooltip>
          </div>
        </Surface>
      </div>

      {/* ========== 5 步流程时间线 ========== */}
      {review.signoff && <SignoffTimeline signoff={review.signoff} />}

      {/* ========== AI 一句话判断 ========== */}
      <div style={{
        marginBottom: 16, padding: '20px 24px',
        background: judgment.bg,
        border: `1px solid ${judgment.color}33`,
        borderLeft: `4px solid ${judgment.color}`,
        borderRadius: 8,
      }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: judgment.color, marginBottom: 8 }}>
          AI 审查结论
        </div>
        <div style={{ fontSize: 22, fontWeight: 600, color: judgment.color, letterSpacing: '-0.02em', marginBottom: 8 }}>
          {judgment.label}
        </div>
        <div style={{ fontSize: 14, color: '#3f3f46', lineHeight: 1.6, marginBottom: 12 }}>
          <strong>{review.drugName} {review.dosageText}</strong> · {judgment.desc}
        </div>
        {review.aiSuggestion && (
          <div style={{
            display: 'flex', alignItems: 'flex-start', gap: 10,
            padding: '12px 14px', background: '#ffffff', borderRadius: 6,
            border: `1px dashed ${judgment.color}66`,
          }}>
            <BulbOutlined style={{ color: judgment.color, fontSize: 18, marginTop: 1, flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: judgment.color, marginBottom: 4 }}>AI 建议方案</div>
              <div style={{ fontSize: 14, color: '#09090b', fontWeight: 500 }}>{review.aiSuggestion}</div>
            </div>
          </div>
        )}
      </div>

      {/* ========== 决策按钮 (仅 ai_flagged 待药师阶段才显示) ========== */}
      {isPending && (
        <Surface padding={20} style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 14 }}>
            药师决策 · 点击下方任一按钮 · 签字后推送医生
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, marginBottom: 16 }}>
            <DecisionButton active={decision === 'approve'} recommended={aiRecommendation === 'approve'}
              color="#16a34a" bg="#f0fdf4" icon={<CheckCircleFilled />} label="通过" shortcut="y"
              desc="医嘱合理，通过审查" onClick={() => setDecision('approve')} />
            <DecisionButton active={decision === 'amend'} recommended={aiRecommendation === 'amend'}
              color="#d97706" bg="#fffbeb" icon={<SwapOutlined />} label="退改" shortcut="r"
              desc="按 AI 建议修改后重新提交" onClick={() => setDecision('amend')} />
            <DecisionButton active={decision === 'reject'} recommended={false}
              color="#dc2626" bg="#fef2f2" icon={<CloseCircleFilled />} label="驳回" shortcut="n"
              desc="医嘱不合理，拒绝执行" onClick={() => setDecision('reject')} />
          </div>

          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 6 }}>
              备注 {decision !== 'approve' && <span style={{ color: '#dc2626', textTransform: 'none', letterSpacing: 0 }}>· 必填</span>}
            </div>
            <TextArea value={note} onChange={(e) => setNote(e.target.value)} rows={2}
              placeholder={decision === 'approve' ? '可选...' : '请说明原因，将随消息推送给医生'} />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: '#a1a1aa' }}>
              点击提交 · 系统将生成签字哈希 (SSO 票据 + 时间戳 sha256) 并推送 HIS
            </span>
            <Button type="primary" size="large" onClick={submit}
              disabled={decision !== 'approve' && !note.trim()}
              style={{
                height: 44, padding: '0 32px', fontWeight: 600,
                background: decision === 'approve' ? '#16a34a' : decision === 'amend' ? '#d97706' : '#dc2626',
                border: 'none',
              }}>
              提交并签字 · {decision === 'approve' ? '通过' : decision === 'amend' ? '退改' : '驳回'}
            </Button>
          </div>
        </Surface>
      )}

      {/* ========== 折叠的详情区 ========== */}
      <Surface padding={0}>
        <div onClick={() => setShowDetail(!showDetail)}
          style={{
            padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            cursor: 'pointer', borderBottom: showDetail ? '1px solid rgba(9,9,11,0.06)' : 'none',
          }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
              详细信息
            </div>
            <div style={{ fontSize: 12, color: '#a1a1aa', marginTop: 2 }}>
              {showDetail ? '点击折叠' : '点击展开 · 患者档案 / AI 详细依据'}
            </div>
          </div>
          <span style={{ color: '#71717a', fontFamily: mono, fontSize: 18 }}>{showDetail ? '▴' : '▾'}</span>
        </div>

        {showDetail && (
          <div style={{ padding: 20, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 12 }}>
                患者档案
              </div>
              <KeyValue label="主诊">{patient.primaryDiagnosis}</KeyValue>
              <KeyValue label="年龄/性别" mono>{patient.age} · {patient.gender === 'male' ? '男' : '女'}</KeyValue>
              <KeyValue label="入院天数" mono>{patient.lengthOfStayDays} 天</KeyValue>
              <Button size="small" block style={{ marginTop: 10 }} onClick={() => navigate(`/patients/${patient.id}`)}>查看完整患者档案 →</Button>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 12 }}>
                AI 详细发现 · {review.aiFindings.length} 条
              </div>
              {review.aiFindings.map((f: AiFinding, i: number) => (
                <div key={i} style={{
                  marginBottom: 10,
                  border: '1px solid rgba(9,9,11,0.08)',
                  borderLeft: `3px solid ${f.level === 'high' ? '#dc2626' : f.level === 'medium' ? '#d97706' : '#2563eb'}`,
                  borderRadius: 4, padding: 12,
                  background: f.level === 'high' ? '#fef2f2' : f.level === 'medium' ? '#fffbeb' : '#eff6ff',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                    <RiskBadge level={f.level} />
                    <strong style={{ fontSize: 13, color: '#09090b' }}>{f.title}</strong>
                  </div>
                  <div style={{ fontSize: 12, color: '#3f3f46', lineHeight: 1.65, marginBottom: 8 }}>{f.detail}</div>
                  {f.evidence && (
                    <div style={{ background: '#ffffff', padding: 8, borderRadius: 3, fontSize: 11, color: '#475569', borderLeft: '2px solid #2563eb' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                        <LinkOutlined style={{ color: '#2563eb', fontSize: 11 }} />
                        <strong>{f.evidence.source}</strong>
                        {f.evidence.page && <span style={{ color: '#94a3b8', fontFamily: mono }}>p.{f.evidence.page}</span>}
                      </div>
                      <div style={{ fontStyle: 'italic', paddingLeft: 18 }}>"{f.evidence.quote}"</div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </Surface>
    </div>
  );
}

function DecisionButton({
  active, recommended, color, bg, icon, label, shortcut, desc, onClick,
}: {
  active: boolean; recommended: boolean;
  color: string; bg: string;
  icon: React.ReactNode; label: string; shortcut: string; desc: string;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      style={{
        position: 'relative', padding: '18px 16px',
        background: active ? bg : '#ffffff',
        border: active ? `2px solid ${color}` : '2px solid rgba(9,9,11,0.08)',
        borderRadius: 8, cursor: 'pointer',
        transition: 'all 140ms cubic-bezier(0.2,0.8,0.2,1)',
      }}
      onMouseEnter={(e) => {
        if (!active) {
          e.currentTarget.style.borderColor = color + '66';
          e.currentTarget.style.background = bg;
        }
      }}
      onMouseLeave={(e) => {
        if (!active) {
          e.currentTarget.style.borderColor = 'rgba(9,9,11,0.08)';
          e.currentTarget.style.background = '#ffffff';
        }
      }}
    >
      {recommended && (
        <div style={{
          position: 'absolute', top: -1, right: -1,
          background: color, color: '#ffffff',
          fontSize: 10, fontWeight: 600, letterSpacing: '0.05em',
          padding: '2px 8px', borderRadius: '0 6px 0 6px',
        }}>AI 推荐</div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <span style={{ fontSize: 20, color }}>{icon}</span>
        <span style={{ fontSize: 16, fontWeight: 600, color: active ? color : '#09090b' }}>{label}</span>
        <kbd style={{ marginLeft: 'auto' }}>{shortcut}</kbd>
      </div>
      <div style={{ fontSize: 12, color: '#71717a', lineHeight: 1.5 }}>{desc}</div>
    </div>
  );
}
