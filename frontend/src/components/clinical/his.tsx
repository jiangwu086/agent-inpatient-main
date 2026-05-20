/* HIS 风临床数据展示组件 —— 工作台右栏 + 患者详情页共用 */
import React, { useState } from 'react';
import { Button, DatePicker, Tooltip, message } from 'antd';
import {
  CheckOutlined, DownloadOutlined,
  RobotOutlined, UserOutlined, MedicineBoxOutlined, ApiOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { Surface } from '@/components/ui';
import type {
  HisPushStatus, PrescriptionSignoff, SignoffStage, SignoffStatus,
} from '@/types';

const MONO_FONT = "ui-monospace, SFMono-Regular, Menlo, monospace";

export type DataSource = 'HIS' | 'LIS' | 'PACS' | 'EMR' | '护理' | 'Skill' | 'AI';

const sourceColor: Record<DataSource, string> = {
  HIS:   '#2563eb',
  LIS:   '#7c3aed',
  PACS:  '#0891b2',
  EMR:   '#0369a1',
  '护理': '#16a34a',
  Skill: '#d97706',
  AI:    '#dc2626',
};

/* Section Box —— 柔化无边框 + anchor + 数据来源徽章 */
export function HisBox({ id, title, children, danger, source }: {
  id?: string;
  title: React.ReactNode;
  children: React.ReactNode;
  danger?: boolean;
  source?: DataSource | DataSource[];
}) {
  const sources = Array.isArray(source) ? source : source ? [source] : [];
  return (
    <div
      id={id}
      style={{
        background: '#ffffff',
        borderRadius: 10,
        marginBottom: 10,
        overflow: 'hidden',
        boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.04)',
        scrollMarginTop: 16,
      }}>
      <div style={{
        padding: '10px 16px 6px',
        color: '#0f172a',
        fontSize: 12, fontWeight: 600,
        letterSpacing: '0.01em',
        display: 'flex', alignItems: 'center', gap: 8,
      }}>
        <span style={{
          width: 3, height: 12,
          background: danger ? '#dc2626' : '#2563eb',
          borderRadius: 2,
        }} />
        <span style={{ flex: 1 }}>{title}</span>
        {sources.map((s) => (
          <span key={s} style={{
            fontSize: 9, padding: '1px 6px', borderRadius: 3,
            background: sourceColor[s] + '14',
            color: sourceColor[s],
            fontFamily: "'JetBrains Mono'", fontWeight: 600, letterSpacing: '0.04em',
          }}>{s}</span>
        ))}
      </div>
      {children}
    </div>
  );
}

/* 病史长文本行 */
export function BlockLine({ k, v }: { k: string; v?: string | null }) {
  if (!v || v.trim() === '；；' || v.trim() === '') return null;
  return (
    <div style={{ display: 'flex', gap: 10, marginBottom: 6 }}>
      <span style={{ width: 64, flexShrink: 0, color: '#71717a', fontSize: 11, paddingTop: 1 }}>{k}</span>
      <span style={{ flex: 1, color: '#0f172a' }}>{v}</span>
    </div>
  );
}

/* 信息网格 —— 2 或 3 列标签:值 */
export function HisGrid({ items, cols = 2 }: {
  items: { k: string; v?: string | null; bold?: boolean; danger?: boolean; warn?: boolean; success?: boolean; span?: number }[];
  cols?: 2 | 3;
}) {
  const labelW = cols === 2 ? '90px' : '76px';
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: cols === 2
        ? `${labelW} 1fr ${labelW} 1fr`
        : `${labelW} 1fr ${labelW} 1fr ${labelW} 1fr`,
      fontSize: 12,
      padding: '4px 8px 10px',
    }}>
      {items.map((it, i) => (
        <div key={i} style={{ display: 'contents' }}>
          <div style={{
            padding: '5px 8px',
            color: '#71717a', fontSize: 11,
            whiteSpace: 'nowrap', display: 'flex', alignItems: 'center',
            gridColumnStart: it.span === 2 ? 1 : undefined,
          }}>{it.k}</div>
          <div style={{
            padding: '5px 8px',
            color: it.danger ? '#dc2626' : it.warn ? '#d97706' : it.success ? '#16a34a' : '#0f172a',
            fontWeight: it.bold ? 600 : 400,
            gridColumn: it.span === 2 ? '2 / -1' : undefined,
            display: 'flex', alignItems: 'center',
            wordBreak: 'break-word',
          }}>{it.v ?? '—'}</div>
        </div>
      ))}
    </div>
  );
}

/* 右栏 ToC 浮岛导航 —— 始终展开 + 高度按内容自适应 */
export function SectionNav({ sections, scrollRef, activeId }: {
  sections: { id: string; label: string; accent?: boolean }[];
  scrollRef: React.RefObject<HTMLDivElement | null>;
  activeId: string;
}) {
  const scrollTo = (id: string) => {
    const root = scrollRef.current;
    const el = root?.querySelector('#' + id) as HTMLElement | null;
    if (!root || !el) return;
    const elTop = el.getBoundingClientRect().top - root.getBoundingClientRect().top;
    root.scrollTo({ top: root.scrollTop + elTop - 8, behavior: 'smooth' });
  };

  return (
    <div style={{
      position: 'absolute',
      top: 120, right: 10,
      width: 78,
      height: 'fit-content',
      maxHeight: 'calc(100% - 136px)',
      padding: '6px 0',
      overflowY: 'auto', overflowX: 'hidden',
      background: 'rgba(255,255,255,0.22)',
      backdropFilter: 'saturate(180%) blur(16px)',
      WebkitBackdropFilter: 'saturate(180%) blur(16px)',
      borderRadius: 12,
      border: '1px solid rgba(255,255,255,0.4)',
      boxShadow: '0 1px 2px rgba(15,23,42,0.03), 0 6px 20px -12px rgba(15,23,42,0.08)',
      pointerEvents: 'auto',
      zIndex: 5,
    }}>
      {sections.map((s) => {
        const active = s.id === activeId;
        return (
          <button
            key={s.id}
            onClick={() => scrollTo(s.id)}
            style={{
              width: '100%',
              height: 22,
              padding: '0 8px 0 10px',
              display: 'flex', alignItems: 'center', gap: 6,
              border: 'none', background: 'transparent', cursor: 'pointer',
              borderLeft: active ? '2px solid #2563eb' : '2px solid transparent',
              color: active ? '#2563eb' : (s.accent ? '#3f3f46' : '#71717a'),
              fontSize: 11, fontWeight: active ? 600 : 400, textAlign: 'left',
              whiteSpace: 'nowrap', overflow: 'hidden',
              lineHeight: 1,
              transition: 'color 120ms',
            }}
          >
            <span style={{
              width: 4, height: 4, borderRadius: 2, flexShrink: 0,
              background: active ? '#2563eb' : (s.accent ? '#d97706' : '#cbd5e1'),
            }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* 单元工具：用 sec-id 自动同步 IntersectionObserver */
export function useSectionSpy(scrollRef: React.RefObject<HTMLDivElement | null>, defaultId: string, depKey: any) {
  const [activeId, setActiveId] = React.useState<string>(defaultId);
  React.useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;

    const sections = Array.from(root.querySelectorAll<HTMLElement>('[id^="sec-"]'));
    if (sections.length === 0) return;

    const compute = () => {
      // 已经滚到底部：高亮最后一个 section
      if (root.scrollTop + root.clientHeight >= root.scrollHeight - 4) {
        const last = sections[sections.length - 1];
        if (last?.id) setActiveId(last.id);
        return;
      }
      const rootRect = root.getBoundingClientRect();
      const trigger = rootRect.top + 80;
      let current = sections[0];
      for (const el of sections) {
        const top = el.getBoundingClientRect().top;
        if (top <= trigger) current = el;
        else break;
      }
      if (current?.id) setActiveId(current.id);
    };

    compute();
    root.addEventListener('scroll', compute, { passive: true });
    const ro = new ResizeObserver(compute);
    ro.observe(root);
    return () => {
      root.removeEventListener('scroll', compute);
      ro.disconnect();
    };
  }, [depKey]);
  return [activeId, setActiveId] as const;
}

/* 住院日时间轴：左 D# chips（最近 7 天）/ 右 RangePicker（最长 1 年）*/
export type DateTimelineProps = {
  days: { day: number; date: string; label: string }[];
  selectedDay: 'all' | number;
  setSelectedDay: (v: 'all' | number) => void;
  admissionDate: Date;
  totalDays: number;
  dateRange: [Dayjs, Dayjs] | null;
  setDateRange: (r: [Dayjs, Dayjs] | null) => void;
};

export function DateTimeline({ days, selectedDay, setSelectedDay, admissionDate, totalDays, dateRange, setDateRange }: DateTimelineProps) {
  const SHOW = 7;
  let windowStart = Math.max(0, totalDays - SHOW);
  if (typeof selectedDay === 'number' && selectedDay - 1 < windowStart) {
    windowStart = Math.max(0, selectedDay - 4);
  }
  const visibleDays = days.slice(windowStart, windowStart + SHOW);
  const hasMoreBefore = windowStart > 0;

  // RangePicker 最长 1 年回溯；最远到 1 年前的今天；最晚到入院日 + 总天数
  const today = dayjs();
  const maxBack = today.subtract(1, 'year');
  const maxForward = dayjs(admissionDate).add(totalDays - 1, 'day');
  const [hoverStart, setHoverStart] = useState<Dayjs | null>(null);

  return (
    <div style={{
      marginBottom: 10,
      display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap',
    }}>
      {/* 左侧：D# chips */}
      <button
        onClick={() => setSelectedDay('all')}
        style={dayChip(selectedDay === 'all' && !dateRange)}
      >全部</button>

      {hasMoreBefore && (
        <Tooltip title={`早于 D${windowStart + 1} 的日期请用右侧区间选择器`}>
          <button style={{ ...dayChip(false), color: '#71717a', cursor: 'help' }}>
            …D{windowStart} 之前
          </button>
        </Tooltip>
      )}

      {visibleDays.map((d) => (
        <button
          key={d.day}
          onClick={() => setSelectedDay(d.day)}
          style={dayChip(selectedDay === d.day)}
        >
          <span style={{ fontWeight: 600 }}>D{d.day}</span>
          <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 10, marginLeft: 4, color: selectedDay === d.day ? '#ffffff' : '#71717a' }}>{d.label}</span>
        </button>
      ))}

      {/* 右侧：RangePicker（推到最右）*/}
      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
        {dateRange && (
          <span style={{ fontSize: 11, color: '#71717a' }}>
            区间 <strong style={{ color: '#0f172a', fontFamily: "'JetBrains Mono'" }}>
              {dateRange[1].diff(dateRange[0], 'day') + 1}
            </strong> 天
          </span>
        )}
        <DatePicker.RangePicker
          size="small"
          value={dateRange ?? undefined}
          format="YYYY-MM-DD"
          placeholder={['起始日', '结束日']}
          disabledDate={(current) => {
            if (!current) return false;
            // 1) 不能早于一年前 / 晚于住院结束日
            if (current.isBefore(maxBack, 'day') || current.isAfter(maxForward, 'day')) return true;
            // 2) 选中起始日后限制范围最长 1 年
            if (hoverStart) {
              const diff = Math.abs(current.diff(hoverStart, 'day'));
              if (diff > 365) return true;
            }
            return false;
          }}
          onCalendarChange={(dates) => {
            // 第一段选完时记录 hoverStart 限制第二段范围
            if (dates && dates[0] && !dates[1]) setHoverStart(dates[0]);
            else setHoverStart(null);
          }}
          onChange={(r) => {
            if (!r || !r[0] || !r[1]) { setDateRange(null); return; }
            setDateRange([r[0], r[1]]);
          }}
          style={{ width: 240 }}
        />
      </div>
    </div>
  );
}

export function dayChip(active: boolean): React.CSSProperties {
  return {
    padding: '4px 10px',
    border: 'none', cursor: 'pointer',
    borderRadius: 6,
    background: active ? '#2563eb' : '#ffffff',
    color: active ? '#ffffff' : '#3f3f46',
    boxShadow: active ? 'none' : '0 0 0 1px rgba(15,23,42,0.06)',
    fontSize: 12,
    flexShrink: 0,
    transition: 'all 120ms',
    whiteSpace: 'nowrap',
  };
}

/* ─── 三方签字 5 步流程时间线（PrescriptionDetail / BillingChargeDetail 共用） ─── */

export const HIS_STATUS_CONF: Record<HisPushStatus, { color: string; label: string; bg: string; mark?: string }> = {
  pending: { color: '#71717a', label: 'pending', bg: '#f4f4f5' },
  sent:    { color: '#2563eb', label: 'sent',    bg: '#eff6ff' },
  acked:   { color: '#16a34a', label: 'acked',   bg: '#f0fdf4' },
  failed:  { color: '#dc2626', label: 'failed',  bg: '#fef2f2' },
  dead:    { color: '#dc2626', label: 'dead',    bg: '#fef2f2', mark: '!' },
};

export function HisStatusBadge({ status }: { status: HisPushStatus }) {
  const c = HIS_STATUS_CONF[status];
  return (
    <span style={{
      padding: '2px 8px', borderRadius: 4, fontSize: 10, fontWeight: 600,
      fontFamily: MONO_FONT, letterSpacing: '0.05em', textTransform: 'uppercase',
      background: c.bg, color: c.color, border: `1px solid ${c.color}33`,
      display: 'inline-flex', alignItems: 'center', gap: 4,
    }}>
      {c.mark && <span style={{ fontWeight: 700 }}>{c.mark}</span>}
      {c.label}
    </span>
  );
}

export function SignoffStatusPill({ status }: { status: SignoffStatus }) {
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
  if (!hash) return <span style={{ fontSize: 11, color: '#cbd5e1', fontFamily: MONO_FONT }}>—</span>;
  return (
    <Tooltip title={<span style={{ fontFamily: MONO_FONT }}>{hash}</span>}>
      <span style={{
        fontFamily: MONO_FONT, fontSize: 11, color: '#71717a', background: '#fafaf9',
        padding: '2px 6px', borderRadius: 4, border: '1px solid rgba(9,9,11,0.06)',
        cursor: 'default',
      }}>
        {hash.slice(0, 8)}
      </span>
    </Tooltip>
  );
}

function fmtTimeSec(s?: string) {
  if (!s) return '—';
  const d = new Date(s);
  return d.toLocaleString('zh-CN', {
    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

const SIGNOFF_STAGES: Array<{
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

export function SignoffTimeline({ signoff, evidenceLink }: {
  signoff: PrescriptionSignoff;
  evidenceLink?: string;
}) {
  const status = signoff.status;
  const stageState = (key: string, stage?: SignoffStage): 'done' | 'current' | 'pending' | 'failed' => {
    if (status === 'closed_no_charge') {
      if (key === 'aiFlagged' || key === 'pharmacistDecided') return 'done';
      return 'pending';
    }
    if (stage?.hisStatus === 'failed' || stage?.hisStatus === 'dead') return 'failed';
    if (stage?.occurredAt || (stage?.hisStatus && stage.hisStatus !== 'pending')) {
      const stageDef = SIGNOFF_STAGES.find((s) => s.key === key)!;
      const isLastReached = stageDef.reachedAt.includes(status);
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
    const stageDef = SIGNOFF_STAGES.find((s) => s.key === key)!;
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
        <SignoffStatusPill status={status} />
      </div>

      <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${SIGNOFF_STAGES.length}, 1fr)`, gap: 8, marginBottom: 18 }}>
        <div style={{
          position: 'absolute', top: 16, left: 16, right: 16, height: 2,
          background: 'rgba(9,9,11,0.06)', zIndex: 0,
        }} />
        {SIGNOFF_STAGES.map((s, idx) => {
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
                  : <span style={{ fontSize: 11, fontFamily: MONO_FONT, fontWeight: 600 }}>{idx + 1}</span>}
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

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
        {SIGNOFF_STAGES.map((s) => {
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
              <div style={{ fontSize: 11, fontFamily: MONO_FONT, color: '#71717a', marginBottom: 6 }}>
                {fmtTimeSec(stage?.occurredAt)}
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

      {signoff.closeReason && (
        <div style={{
          marginTop: 12, padding: '10px 12px', background: '#fef2f2',
          border: '1px solid #fecaca', borderRadius: 6, fontSize: 12, color: '#991b1b',
        }}>
          <strong>未收费原因：</strong>{signoff.closeReason}
        </div>
      )}

      <div style={{
        marginTop: 14, paddingTop: 14, borderTop: '1px dashed rgba(9,9,11,0.08)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <span style={{ fontSize: 11, color: '#71717a' }}>
          签字哈希 = SSO 票据 + 时间戳 sha256 · 合规可取证
        </span>
        <Button
          icon={<DownloadOutlined />}
          onClick={() => message.success(evidenceLink ? `下载证据包 · ${evidenceLink}` : '正在下载证据包')}
        >
          医保抽查证据包
        </Button>
      </div>
    </Surface>
  );
}
