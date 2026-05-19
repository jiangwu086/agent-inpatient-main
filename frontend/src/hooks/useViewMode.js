import { useEffect, useState } from 'react';
/**
 * 持久化的视图模式 hook · 每个列表页可记住用户偏好
 */
export function useViewMode(key, defaultMode = 'cards') {
    const storageKey = `view:${key}`;
    const [mode, setMode] = useState(() => {
        if (typeof window === 'undefined')
            return defaultMode;
        return localStorage.getItem(storageKey) ?? defaultMode;
    });
    useEffect(() => {
        try {
            localStorage.setItem(storageKey, mode);
        }
        catch { /* ignore */ }
    }, [storageKey, mode]);
    return [mode, setMode];
}
