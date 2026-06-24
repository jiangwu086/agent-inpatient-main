// 审方详情 v3 · 三方签字 5 步流程时间线 + 决策区
import { Space, Button, Input, message, Tooltip } from 'antd';
import {
  ArrowLeftOutlined, LinkOutlined, CheckCircleFilled,
  CloseCircleFilled, SwapOutlined, BulbOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useHideChromeOnMount } from '@/stores/ui';
import { useState, useEffect } from 'react';
import { RiskBadge, Surface, KeyValue } from '@/components/ui';
import { EmptyState } from '@/components/EmptyState';
import { useApiQuery, useApiMutation } from '@/hooks/useApi';
import { prescriptionApi } from '@/api/workbench';
import { patientApi } from '@/api/cdr';
import { SignoffTimeline } from '@/components/clinical/his';
import { signoffApi, getMockSsoTicket } from '@/api/his';
import type { AiFinding, PrescriptionSignoff } from '@/types';

const { TextArea } = Input;

const mono = "ui-monospace, SFMono-Regular, Menlo, monospace";

// ─── SignoffTimeline 已迁移到 components/clinical/his.tsx ─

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

  // Snowflake bigint 超过 JS MAX_SAFE_INTEGER — 必须保留 string，禁 Number()
  const reviewId = String(id ?? '');
  const { data: reviewData } = useApiQuery(
    ['prescription-review', reviewId],
    () => prescriptionApi.detail(reviewId as any),
    { enabled: reviewId !== '' },
  );
  const review = reviewData;

  const { data: patientData } = useApiQuery(
    ['cdr', 'patient', review?.patientId],
    () => patientApi.detail(review!.patientId),
    { enabled: !!review?.patientId },
  );
  const patient = patientData;

  const approveMut = useApiMutation((vars: { note?: string }) => prescriptionApi.approve(reviewId as any, vars));
  const amendMut = useApiMutation((vars: { note?: string }) => prescriptionApi.amend(reviewId as any, vars));
  const rejectMut = useApiMutation((vars: { note?: string }) => prescriptionApi.reject(reviewId as any, vars));

  const aiRecommendation: Decision = review?.aiRiskLevel === 'normal' ? 'approve' : 'amend';
  const [decision, setDecision] = useState<Decision>(aiRecommendation);
  const [note, setNote] = useState('');
  const [showDetail, setShowDetail] = useState(false);

  // L16 · 签字时间线接通 /api/v1/his/signoffs/{id}
  const [signoff, setSignoff] = useState<PrescriptionSignoff | undefined>(review?.signoff);
  useEffect(() => {
    setSignoff(review?.signoff);
    if (!review?.id) return;
    let alive = true;
    signoffApi.get(review.id).then((r) => {
      if (alive && r.signoff) setSignoff(r.signoff);
    }).catch(() => { /* 不展示假签字 */ });
    return () => { alive = false; };
  }, [review?.id, review?.signoff]);

  // keyboard shortcuts hook must come BEFORE the early return (Rules of Hooks)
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

  if (!review || !patient) {
    return (
      <div style={{ padding: 24 }}>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/prescription-review')} style={{ marginBottom: 12 }}>返回审方列表</Button>
        <Surface padding={0}>
          <EmptyState
            icon="rx"
            title="审方记录不存在"
            action={{ label: '返回列表', onClick: () => navigate('/prescription-review'), type: 'default' }}
          />
        </Surface>
      </div>
    );
  }

  const judgment = riskJudgment(review.aiRiskLevel);

  const submit = async () => {
    let signed = false;
    try {
      const mut = decision === 'approve' ? approveMut : decision === 'amend' ? amendMut : rejectMut;
      await mut.mutateAsync({ note });
    } catch { /* 错误已在 client 拦截 toast，本页继续 */ }
    // L16 · 同步走签字接口（带 mock SSO 票据），更新本地 timeline
    try {
      const r = await signoffApi.pharmacistDecide(reviewId, {
        decision, note, ssoTicket: getMockSsoTicket(),
      });
      if (r.signoff) {
        setSignoff(r.signoff);
        signed = true;
      }
    } catch { /* 拦截器已 toast */ }
    message.success(`决策已提交 · ${decision === 'approve' ? '通过' : decision === 'amend' ? '退改' : '驳回'}${signed ? ' · 已写签字哈希' : ''}`);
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
              <div style={{ marginTop: 3, fontSize: 12, color: '#71717a', fontFamily: mono }}>
                MRN {patient.mrn || '—'}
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
      {signoff && <SignoffTimeline signoff={signoff} />}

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
              <KeyValue label="MRN" mono>{patient.mrn || '—'}</KeyValue>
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
