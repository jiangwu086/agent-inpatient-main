import type { CSSProperties, ReactNode } from 'react';
import { Button, Empty } from 'antd';

/**
 * 统一空态组件
 *
 * 视觉特征：
 *  - 圆形渐变底盘 + iconfont + 浅环（替代之前单调灰圆）
 *  - 标题 / 描述 / CTA 三段式
 *  - 紧凑模式 (compact) 给侧栏 / 表格 emptyText 用
 *
 * 用法：
 *   <EmptyState />                                          默认空收件箱
 *   <EmptyState icon="filter" title="..." action={...} />    清空筛选
 *   <EmptyState icon="patient" action={{ label: '新建', onClick }} />
 */
// 兼容旧 icon 参数，新实现统一用 AntD Empty 自带的 simple 灰色 SVG 插图
type IconName =
  | 'inbox' | 'search' | 'patient' | 'connector' | 'experiment'
  | 'knowledge' | 'message' | 'report' | 'team' | 'agent' | 'rx' | 'filter';

export interface EmptyStateAction {
  label: string;
  onClick: () => void;
  type?: 'primary' | 'default';
}

interface Props {
  icon?: IconName;
  title?: string;
  description?: ReactNode;
  action?: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
  minHeight?: number;
  compact?: boolean;
  style?: CSSProperties;
}

export function EmptyState({
  title = '暂无数据',
  description,
  action,
  secondaryAction,
  minHeight,
  compact = false,
  style,
}: Props) {
  return (
    <div
      style={{
        minHeight: minHeight ?? (compact ? 140 : 280),
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: compact ? '16px 12px' : '40px 24px',
        ...style,
      }}
    >
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <div style={{ fontSize: compact ? 13 : 14, color: '#71717a' }}>{title}</div>
            {description && (
              <div style={{ fontSize: 12, color: '#a1a1aa', maxWidth: 380, textAlign: 'center' }}>{description}</div>
            )}
          </div>
        }
        styles={{ image: { height: compact ? 40 : 60 } }}
      />
      {(action || secondaryAction) && (
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          {action && (
            <Button type={action.type ?? 'primary'} size={compact ? 'small' : 'middle'} onClick={action.onClick}>
              {action.label}
            </Button>
          )}
          {secondaryAction && (
            <Button type={secondaryAction.type ?? 'default'} size={compact ? 'small' : 'middle'} onClick={secondaryAction.onClick}>
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export function TableEmpty(props: Omit<Props, 'minHeight'>) {
  return <EmptyState compact minHeight={200} {...props} />;
}

/**
 * 数据面板状态机：
 *   - loading=true, count=0 → 骨架屏
 *   - loading=false, count=0 → 空态
 *   - 否则 → children
 *
 * 用于 list 页面统一处理三态：
 *   <ListStateView
 *     loading={isLoading}
 *     count={items.length}
 *     view="cards"|"list"
 *     emptyIcon="patient"
 *     emptyTitle="..."
 *     emptyDescription="..."
 *     emptyAction={{ label, onClick }}
 *   >
 *     {actual content}
 *   </ListStateView>
 */
export function ListStateView({
  loading, count, view = 'cards', cardCount = 9, tableRows = 10, tableCols = 7,
  emptyIcon = 'inbox', emptyTitle = '暂无数据', emptyDescription,
  emptyAction, hasActiveFilter, onClearFilter,
  filterIcon = 'filter', filterTitle = '没有匹配的结果', filterDescription = '调整或清空筛选条件后再试',
  children,
}: {
  loading?: boolean;
  count: number;
  view?: 'cards' | 'list';
  cardCount?: number;
  tableRows?: number;
  tableCols?: number;
  emptyIcon?: 'inbox' | 'search' | 'patient' | 'connector' | 'experiment' | 'knowledge' | 'message' | 'report' | 'team' | 'agent' | 'rx' | 'filter';
  emptyTitle?: string;
  emptyDescription?: ReactNode;
  emptyAction?: EmptyStateAction;
  hasActiveFilter?: boolean;
  onClearFilter?: () => void;
  filterIcon?: 'filter';
  filterTitle?: string;
  filterDescription?: ReactNode;
  children: ReactNode;
}) {
  if (loading && count === 0) {
    return view === 'list'
      ? <TableSkeleton rows={tableRows} cols={tableCols} />
      : <CardListSkeleton count={cardCount} />;
  }
  if (count === 0) {
    if (hasActiveFilter) {
      return (
        <EmptyState
          icon={filterIcon}
          title={filterTitle}
          description={filterDescription}
          action={onClearFilter ? { label: '清空筛选', onClick: onClearFilter, type: 'default' } : undefined}
        />
      );
    }
    return (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }
  return <>{children}</>;
}

/* ════════════════════════════════════════════════════════════════════
   骨架屏（Loading State）
   ════════════════════════════════════════════════════════════════════ */

/** 占位条 · keyframes + 渐变流光 */
const SkBar = ({ width, height = 12, radius = 4, style }: { width: number | string; height?: number; radius?: number; style?: CSSProperties }) => (
  <span
    className="cw-sk-bar"
    style={{
      display: 'inline-block', verticalAlign: 'middle',
      width, height, borderRadius: radius,
      background: 'linear-gradient(90deg, #f4f4f5 0%, #e4e4e7 50%, #f4f4f5 100%)',
      backgroundSize: '200% 100%',
      animation: 'cw-sk-shimmer 1.4s ease-in-out infinite',
      ...style,
    }}
  />
);

const SkKeyframes = () => (
  <style>{`
    @keyframes cw-sk-shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
  `}</style>
);

/** 列表骨架（卡片视图）—— 9 个卡片 grid */
export function CardListSkeleton({ count = 9, minCardW = 320 }: { count?: number; minCardW?: number }) {
  return (
    <>
      <SkKeyframes />
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${minCardW}px, 1fr))`, gap: 12 }}>
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} style={{
            padding: 14, borderRadius: 8, background: '#ffffff',
            border: '1px solid rgba(9,9,11,0.06)',
            display: 'flex', flexDirection: 'column', gap: 10,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <SkBar width={32} height={32} radius={6} />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <SkBar width="60%" height={13} />
                <SkBar width="40%" height={10} />
              </div>
            </div>
            <SkBar width="100%" height={10} />
            <SkBar width="85%" height={10} />
            <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
              <SkBar width={48} height={20} radius={4} />
              <SkBar width={48} height={20} radius={4} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/** 表格骨架（list 视图） */
export function TableSkeleton({ rows = 8, cols = 6 }: { rows?: number; cols?: number }) {
  const widths = ['80px', '120px', '140px', '160px', '100px', '120px', '90px', '80px'];
  return (
    <>
      <SkKeyframes />
      <div style={{ background: '#ffffff', borderRadius: 8, border: '1px solid rgba(9,9,11,0.06)', overflow: 'hidden' }}>
        {/* header */}
        <div style={{
          display: 'flex', gap: 16, padding: '12px 16px',
          background: '#fafafa',
          borderBottom: '1px solid rgba(9,9,11,0.06)',
        }}>
          {Array.from({ length: cols }).map((_, i) => (
            <div key={i} style={{ flex: '1 1 auto', minWidth: widths[i % widths.length] }}>
              <SkBar width="60%" height={10} />
            </div>
          ))}
        </div>
        {/* rows */}
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} style={{
            display: 'flex', gap: 16, padding: '14px 16px',
            borderBottom: r < rows - 1 ? '1px solid rgba(9,9,11,0.04)' : 'none',
          }}>
            {Array.from({ length: cols }).map((_, c) => (
              <div key={c} style={{ flex: '1 1 auto', minWidth: widths[c % widths.length] }}>
                <SkBar width={`${50 + ((r * cols + c) % 5) * 8}%`} height={12} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

/** 详情页骨架（左右两栏） */
export function DetailSkeleton() {
  return (
    <>
      <SkKeyframes />
      <div style={{ padding: 20 }}>
        {/* Banner */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
          <SkBar width={48} height={48} radius={8} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <SkBar width={180} height={18} />
            <SkBar width={260} height={12} />
          </div>
          <SkBar width={80} height={28} radius={6} />
          <SkBar width={80} height={28} radius={6} />
        </div>
        {/* tabs */}
        <div style={{ display: 'flex', gap: 18, padding: '12px 0', borderBottom: '1px solid rgba(9,9,11,0.06)', marginBottom: 20 }}>
          {[60, 80, 70, 90].map((w, i) => (
            <SkBar key={i} width={w} height={12} />
          ))}
        </div>
        {/* content grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {[1, 2, 3].map((i) => (
              <div key={i} style={{
                background: '#ffffff', padding: 16, borderRadius: 8,
                border: '1px solid rgba(9,9,11,0.06)',
                display: 'flex', flexDirection: 'column', gap: 10,
              }}>
                <SkBar width={120} height={12} />
                <SkBar width="100%" height={10} />
                <SkBar width="90%" height={10} />
                <SkBar width="75%" height={10} />
              </div>
            ))}
          </div>
          <div style={{
            background: '#ffffff', padding: 16, borderRadius: 8,
            border: '1px solid rgba(9,9,11,0.06)',
            display: 'flex', flexDirection: 'column', gap: 10,
          }}>
            <SkBar width={100} height={12} />
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between' }}>
                <SkBar width={70} height={10} />
                <SkBar width={90} height={10} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

/** 仪表板大屏骨架（暗底） */
export function CockpitSkeleton({ background = '#0b1220' }: { background?: string } = {}) {
  return (
    <>
      <style>{`@keyframes cw-sk-shimmer-dark { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }`}</style>
      <div style={{ background, padding: 24, minHeight: '100vh' }}>
        {/* header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24 }}>
          <SkBarDark width={240} height={20} />
          <SkBarDark width={140} height={28} />
        </div>
        {/* KPI 行 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 12, marginBottom: 16 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} style={{ background: '#111827', padding: 14, borderRadius: 6, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <SkBarDark width="60%" height={10} />
              <SkBarDark width="80%" height={22} />
              <SkBarDark width="40%" height={9} />
            </div>
          ))}
        </div>
        {/* chart 行 */}
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, marginBottom: 16 }}>
          <div style={{ background: '#111827', padding: 16, borderRadius: 6, height: 240, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <SkBarDark width={160} height={12} />
            <div style={{ flex: 1 }}>
              <SkBarDark width="100%" height="100%" radius={6} />
            </div>
          </div>
          <div style={{ background: '#111827', padding: 16, borderRadius: 6, height: 240, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <SkBarDark width={120} height={12} />
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <SkBarDark width={60} height={10} />
                <SkBarDark width={`${30 + i * 10}%`} height={8} radius={2} />
              </div>
            ))}
          </div>
        </div>
        {/* table */}
        <div style={{ background: '#111827', padding: 14, borderRadius: 6 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} style={{ display: 'flex', gap: 12, padding: '8px 0', borderBottom: i < 5 ? '1px solid #1f2937' : 'none' }}>
              <SkBarDark width="20%" height={10} />
              <SkBarDark width="30%" height={10} />
              <SkBarDark width="15%" height={10} />
              <SkBarDark width="20%" height={10} />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function SkBarDark({ width, height = 12, radius = 4 }: { width: number | string; height?: number | string; radius?: number }) {
  return (
    <span style={{
      display: 'inline-block', verticalAlign: 'middle',
      width, height, borderRadius: radius,
      background: 'linear-gradient(90deg, #1f2937 0%, #374151 50%, #1f2937 100%)',
      backgroundSize: '200% 100%',
      animation: 'cw-sk-shimmer-dark 1.6s ease-in-out infinite',
    }} />
  );
}
