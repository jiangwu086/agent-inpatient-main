// 审方详情 - 傻瓜化 v2 · 三大按钮决策 + 自动跳下一条 + 完成态
import { Space, Button, Input, message, Tooltip } from 'antd';
import {
  ArrowLeftOutlined, ArrowUpOutlined, ArrowDownOutlined,
  WarningOutlined, LinkOutlined, CheckCircleFilled,
  CloseCircleFilled, SwapOutlined, BulbOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useHideChromeOnMount } from '@/stores/ui';
import { useState, useEffect } from 'react';
import { prescriptionReviews, patients } from '@/mock';
import { RiskBadge, StatusPill, Surface, KeyValue } from '@/components/ui';
import type { AiFinding, PrescriptionReview } from '@/types';

const { TextArea } = Input;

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

  // 进度
  const pending = prescriptionReviews.filter((r) => r.reviewStatus === 'pending');
  const idx = pending.findIndex((r) => r.id === review.id);
  const total = pending.length;
  const currentNum = idx + 1;
  const hasNext = idx >= 0 && idx < total - 1;
  const nextId = hasNext ? pending[idx + 1].id : null;

  // AI 推荐的默认决策
  const aiRecommendation: Decision = review.aiRiskLevel === 'normal' ? 'approve' : review.aiRiskLevel === 'high' ? 'amend' : 'amend';
  const [decision, setDecision] = useState<Decision>(aiRecommendation);
  const [note, setNote] = useState('');
  const [showDetail, setShowDetail] = useState(false);

  // 键盘快捷键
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
  }, [decision]);

  const judgment = riskJudgment(review.aiRiskLevel);

  const submit = () => {
    message.success(`决策已提交 · ${decision === 'approve' ? '通过' : decision === 'amend' ? '退改' : '驳回'}`);
    setTimeout(() => {
      if (hasNext && nextId) {
        navigate(`/prescription-review/${nextId}`);
      } else {
        // 全部审完 → 完成页
        navigate('/prescription-review?done=true');
      }
    }, 600);
  };

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      {/* ========== 顶部 - 进度条 + 上下文 ========== */}
      <div style={{ marginBottom: 16 }}>
        <Space style={{ marginBottom: 10 }}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/prescription-review')}>
            返回列表
          </Button>
        </Space>

        <Surface padding={16} style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }}>
                你正在审查 · 第 {currentNum} / {total} 条
              </div>
              <div style={{ fontSize: 16, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }}>
                {patient.name} · 床 {patient.bedNo} · {patient.deptName}
              </div>
            </div>
            <Space size={8}>
              <Tooltip title="键盘快捷键">
                <Space size={4} style={{ fontSize: 11, color: '#a1a1aa' }}>
                  <kbd>y</kbd> 通过 <kbd>r</kbd> 退改 <kbd>n</kbd> 驳回
                </Space>
              </Tooltip>
            </Space>
          </div>

          {/* 进度条 */}
          <div style={{ height: 4, background: '#f4f4f5', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{
              width: `${(currentNum / total) * 100}%`,
              height: '100%',
              background: '#2563eb',
              transition: 'width 400ms cubic-bezier(0.2,0.8,0.2,1)',
            }} />
          </div>
          <div style={{ marginTop: 6, display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#71717a' }}>
            <span style={{ fontFamily: "'JetBrains Mono'" }}>已审 {currentNum - 1}</span>
            <span style={{ fontFamily: "'JetBrains Mono'" }}>还剩 {total - currentNum} 条</span>
          </div>
        </Surface>
      </div>

      {/* ========== AI 一句话判断 (大字 hero) ========== */}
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

      {/* ========== 三大决策按钮 (核心) ========== */}
      <Surface padding={20} style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 14 }}>
          你的决策 · 点击下方任一按钮
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, marginBottom: 16 }}>
          {/* 通过 */}
          <DecisionButton
            active={decision === 'approve'}
            recommended={aiRecommendation === 'approve'}
            color="#16a34a"
            bg="#f0fdf4"
            icon={<CheckCircleFilled />}
            label="通过"
            shortcut="y"
            desc="医嘱合理，通过审查"
            onClick={() => setDecision('approve')}
          />
          {/* 退改 (常见) */}
          <DecisionButton
            active={decision === 'amend'}
            recommended={aiRecommendation === 'amend'}
            color="#d97706"
            bg="#fffbeb"
            icon={<SwapOutlined />}
            label="退改"
            shortcut="r"
            desc="按 AI 建议修改后重新提交"
            onClick={() => setDecision('amend')}
          />
          {/* 驳回 */}
          <DecisionButton
            active={decision === 'reject'}
            recommended={false}
            color="#dc2626"
            bg="#fef2f2"
            icon={<CloseCircleFilled />}
            label="驳回"
            shortcut="n"
            desc="医嘱不合理，拒绝执行"
            onClick={() => setDecision('reject')}
          />
        </div>

        {/* 备注 */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 6 }}>
            备注 {decision !== 'approve' && <span style={{ color: '#dc2626', textTransform: 'none', letterSpacing: 0 }}>· 必填</span>}
          </div>
          <TextArea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder={decision === 'approve' ? '可选，添加备注...' : decision === 'amend' ? '请说明退改原因，将随消息推送给医师' : '请说明驳回原因（必填）'}
          />
        </div>

        {/* 提交按钮 */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: '#a1a1aa' }}>
            提交后自动跳转 {hasNext ? `下一条 (#${nextId})` : '完成页'} · 快捷键 <kbd>⌘ Enter</kbd>
          </span>
          <Button
            type="primary"
            size="large"
            onClick={submit}
            disabled={decision !== 'approve' && !note.trim()}
            style={{
              height: 44,
              padding: '0 32px',
              fontWeight: 600,
              background: decision === 'approve' ? '#16a34a' : decision === 'amend' ? '#d97706' : '#dc2626',
              border: 'none',
            }}
          >
            提交 · {decision === 'approve' ? '通过' : decision === 'amend' ? '退改' : '驳回'}{hasNext ? ' & 下一条' : ''}
          </Button>
        </div>
      </Surface>

      {/* ========== 折叠的详情区 ========== */}
      <Surface padding={0}>
        <div
          onClick={() => setShowDetail(!showDetail)}
          style={{
            padding: '12px 20px',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            cursor: 'pointer',
            borderBottom: showDetail ? '1px solid rgba(9,9,11,0.06)' : 'none',
            transition: 'background 100ms cubic-bezier(0.2,0.8,0.2,1)',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = '#fafaf9'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
        >
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }}>
              详细信息
            </div>
            <div style={{ fontSize: 12, color: '#a1a1aa', marginTop: 2 }}>
              {showDetail ? '点击折叠' : '点击展开 · 患者档案 / AI 详细依据 / 用药史'}
            </div>
          </div>
          <span style={{ color: '#71717a', fontFamily: "'JetBrains Mono'", fontSize: 18 }}>
            {showDetail ? '▴' : '▾'}
          </span>
        </div>

        {showDetail && (
          <div style={{ padding: 20, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            {/* 左 - 患者断面 */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 12 }}>
                患者档案
              </div>

              <div style={{
                padding: '12px 14px', background: '#fef3c7', borderRadius: 6,
                border: '1px solid #fde68a', marginBottom: 14,
              }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#92400e', marginBottom: 4 }}>本次医嘱</div>
                <div style={{ fontSize: 16, fontWeight: 600, color: '#09090b' }}>{review.drugName}</div>
                <div style={{ fontFamily: "'JetBrains Mono'", fontSize: 13, color: '#09090b', marginTop: 4 }}>
                  {review.dosageText} × 7d
                </div>
                <div style={{ marginTop: 6, fontSize: 11, color: '#92400e' }}>
                  开方 {review.prescriberName} · {new Date(review.submittedAt).toLocaleString('zh-CN')}
                </div>
              </div>

              <KeyValue label="主诊">{patient.primaryDiagnosis}</KeyValue>
              <KeyValue label="年龄/性别" mono>{patient.age} · {patient.gender === 'male' ? '男' : '女'}</KeyValue>
              <KeyValue label="体重/身高" mono>{patient.weightKg}kg / {patient.heightCm}cm</KeyValue>
              <KeyValue label="入院天数" mono>{patient.lengthOfStayDays} 天</KeyValue>

              <div style={{ marginTop: 14, marginBottom: 10 }}>
                <div style={{ fontSize: 11, color: '#71717a', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 6 }}>过敏史</div>
                <Space size={4} wrap>
                  {patient.allergies?.length ? patient.allergies.map((a) => <StatusPill key={a} tone="danger">{a}</StatusPill>) : <span style={{ fontSize: 12, color: '#a1a1aa' }}>无</span>}
                </Space>
              </div>

              <div style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 11, color: '#71717a', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 6 }}>关键检验</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 12 }}>
                  <div>
                    eGFR: <strong style={{ color: '#dc2626', fontFamily: "'JetBrains Mono'" }}>
                      28 ml/min <WarningOutlined style={{ fontSize: 10 }} />
                    </strong>
                  </div>
                  <div>
                    Scr: <strong style={{ fontFamily: "'JetBrains Mono'" }}>285 <ArrowUpOutlined style={{ fontSize: 10 }} /></strong>
                  </div>
                  <div>
                    K+: <strong style={{ color: '#d97706', fontFamily: "'JetBrains Mono'" }}>5.1 <ArrowUpOutlined style={{ fontSize: 10 }} /></strong>
                  </div>
                  <div>
                    Hb: <strong style={{ fontFamily: "'JetBrains Mono'" }}>128 g/L</strong>
                  </div>
                </div>
              </div>

              <Button size="small" block onClick={() => navigate(`/patients/${patient.id}`)}>查看完整患者档案 →</Button>
            </div>

            {/* 右 - AI 详细依据 */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 12 }}>
                AI 详细发现 · {review.aiFindings.length} 条
              </div>

              {review.aiFindings.map((f: AiFinding, i: number) => (
                <div key={i} style={{
                  marginBottom: 10,
                  border: '1px solid rgba(9,9,11,0.08)',
                  borderLeft: `3px solid ${f.level === 'high' ? '#dc2626' : f.level === 'medium' ? '#d97706' : '#2563eb'}`,
                  borderRadius: 4,
                  padding: 12,
                  background: f.level === 'high' ? '#fef2f2' : f.level === 'medium' ? '#fffbeb' : '#eff6ff',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                    <RiskBadge level={f.level} />
                    <strong style={{ fontSize: 13, color: '#09090b' }}>{f.title}</strong>
                  </div>
                  <div style={{ fontSize: 12, color: '#3f3f46', lineHeight: 1.65, marginBottom: 8 }}>
                    {f.detail}
                  </div>
                  {f.evidence && (
                    <div style={{ background: '#ffffff', padding: 8, borderRadius: 3, fontSize: 11, color: '#475569', borderLeft: '2px solid #2563eb' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                        <LinkOutlined style={{ color: '#2563eb', fontSize: 11 }} />
                        <strong>{f.evidence.source}</strong>
                        {f.evidence.page && <span style={{ color: '#94a3b8', fontFamily: "'JetBrains Mono'" }}>p.{f.evidence.page}</span>}
                      </div>
                      <div style={{ fontStyle: 'italic', paddingLeft: 18 }}>"{f.evidence.quote}"</div>
                    </div>
                  )}
                </div>
              ))}

              <div style={{ marginTop: 14, fontSize: 11, color: '#a1a1aa', textAlign: 'right' }}>
                生成耗时 2.3s · 抗菌药物审查 v3.2 · Qwen2.5-32B
              </div>
            </div>
          </div>
        )}
      </Surface>
    </div>
  );
}

// ========== 决策大按钮 ==========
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
        position: 'relative',
        padding: '18px 16px',
        background: active ? bg : '#ffffff',
        border: active ? `2px solid ${color}` : '2px solid rgba(9,9,11,0.08)',
        borderRadius: 8,
        cursor: 'pointer',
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
