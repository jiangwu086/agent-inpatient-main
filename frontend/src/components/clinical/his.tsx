/* HIS 风临床数据展示组件 —— 工作台右栏 + 患者详情页共用 */
import React, { useState } from 'react';
import { DatePicker, Tooltip } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';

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
