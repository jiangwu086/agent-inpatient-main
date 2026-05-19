import { useEffect, useState } from 'react';

export type ViewMode = 'cards' | 'list';

/**
 * 持久化的视图模式 hook · 每个列表页可记住用户偏好
 */
export function useViewMode(key: string, defaultMode: ViewMode = 'cards') {
  const storageKey = `view:${key}`;
  const [mode, setMode] = useState<ViewMode>(() => {
    if (typeof window === 'undefined') return defaultMode;
    return (localStorage.getItem(storageKey) as ViewMode) ?? defaultMode;
  });
  useEffect(() => {
    try { localStorage.setItem(storageKey, mode); } catch { /* ignore */ }
  }, [storageKey, mode]);
  return [mode, setMode] as const;
}
