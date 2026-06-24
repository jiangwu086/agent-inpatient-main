import { useEffect, useState } from 'react';

export type ViewMode = 'cards' | 'list';

/**
 * 持久化的视图模式 hook · 每个列表页可记住用户偏好
 * 移动端（< 640px）强制 cards 模式，避免大表格横向溢出
 */
export function useViewMode(key: string, defaultMode: ViewMode = 'cards') {
  const storageKey = `view:${key}`;
  const isMobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches;

  const [mode, setMode] = useState<ViewMode>(() => {
    if (typeof window === 'undefined') return defaultMode;
    if (isMobile) return 'cards';  // 手机屏强制卡片
    return (localStorage.getItem(storageKey) as ViewMode) ?? defaultMode;
  });
  useEffect(() => {
    try { localStorage.setItem(storageKey, mode); } catch { /* ignore */ }
  }, [storageKey, mode]);

  // 监听屏宽变化（用户横竖屏切换 / 调整窗口）
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 640px)');
    const onChange = () => { if (mq.matches) setMode('cards'); };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return [mode, setMode] as const;
}
