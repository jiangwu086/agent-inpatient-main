import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

export type UrlPrimitive = string | number | boolean | undefined | null;

/**
 * URL query 同步 state，单个 key。
 * 支持字符串 / 数字 / 布尔；undefined / null 移除该 key。
 */
export function useUrlState<T extends UrlPrimitive = string>(
  key: string,
  defaultValue?: T,
): [T | undefined, (v: T | undefined) => void] {
  const [sp, setSp] = useSearchParams();
  const raw = sp.get(key);
  const value = useMemo<T | undefined>(() => {
    if (raw === null) return defaultValue;
    if (typeof defaultValue === 'number') return Number(raw) as T;
    if (typeof defaultValue === 'boolean') return (raw === 'true' || raw === '1') as unknown as T;
    return raw as T;
  }, [raw, defaultValue]);

  const setValue = useCallback(
    (v: T | undefined) => {
      const next = new URLSearchParams(sp);
      if (v === undefined || v === null || v === '') {
        next.delete(key);
      } else {
        next.set(key, String(v));
      }
      setSp(next, { replace: false });
    },
    [key, sp, setSp],
  );

  return [value, setValue];
}

/**
 * 多 key 批量同步。
 */
export function useUrlStateMulti<T extends Record<string, UrlPrimitive>>(
  defaults: T,
): [T, (patch: Partial<T>) => void] {
  const [sp, setSp] = useSearchParams();
  const value = useMemo(() => {
    const out: Record<string, UrlPrimitive> = { ...defaults };
    for (const k of Object.keys(defaults)) {
      const raw = sp.get(k);
      if (raw === null) continue;
      const def = defaults[k];
      if (typeof def === 'number') out[k] = Number(raw);
      else if (typeof def === 'boolean') out[k] = raw === 'true' || raw === '1';
      else out[k] = raw;
    }
    return out as T;
  }, [sp, defaults]);

  const patch = useCallback(
    (p: Partial<T>) => {
      const next = new URLSearchParams(sp);
      for (const [k, v] of Object.entries(p)) {
        if (v === undefined || v === null || v === '') next.delete(k);
        else next.set(k, String(v));
      }
      setSp(next, { replace: false });
    },
    [sp, setSp],
  );

  return [value, patch];
}
