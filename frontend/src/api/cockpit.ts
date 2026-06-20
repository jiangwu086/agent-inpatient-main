import { call } from './client';
import type {
  CockpitDirectorData,
  CockpitHospitalData,
  CockpitOperationsData,
} from '@/types';
import {
  cockpitDirector as mockDirector,
  cockpitHospital as mockHospital,
  cockpitOperations as mockOperations,
} from '@/mock/cockpit';

/**
 * 驾驶舱接口响应 envelope。
 * - asOf:        快照时间（后端物化视图刷新时刻，~60s 刷新）
 * - generatedAt: 本次请求生成时间（服务端时钟）
 * - data:        实际业务数据，结构与 CockpitXxxData 完全一致
 *
 * 真接口由 business-app 提供：
 *   GET /api/v1/cockpit/director
 *   GET /api/v1/cockpit/hospital
 *   GET /api/v1/cockpit/operations
 *
 * 离线 / 联调失败时回退 mock，保持页面可用。
 */
export interface CockpitEnvelope<T> {
  asOf: string;
  generatedAt: string;
  data: T;
}

function wrapMock<T extends { asOf: string }>(data: T): CockpitEnvelope<T> {
  return {
    asOf: data.asOf,
    generatedAt: new Date().toISOString(),
    data,
  };
}

/**
 * 把 mock 数据递归"清零"成同构空骨架：
 *   - number  → 0
 *   - string  → '' （但保留枚举/分类字段如 level/category/name —— 见 KEEP_STRINGS）
 *   - boolean → false
 *   - array   → 保留数组元素数量，每项递归清零（避免 arr[0].xxx 崩）
 *   - object  → 对每个 key 递归清零
 * 这样得到"结构完整但数值全空"的默认值，叠加真后端返回的字段后：
 *   - 后端返回 = 真值（0/[] 也是真）
 *   - 后端缺失 = 同构空值（layout 不崩，但显示为 0 / —）
 */
// 驱动渲染逻辑的"结构性枚举/标识"字段：值需要保留以让 switch / class 选择起作用。
// 凡是给用户看的"内容"字符串（hospital/department/name/label/title/...）一律清成 '—'，
// 避免空 DB 状态下显示假的医院名/科室名/药师姓名。
const STRUCTURAL_KEYS = new Set([
  'level',     // high/medium/low → 颜色
  'type',      // 分类枚举
  'kind',      // 分类枚举
  'category',  // 分类枚举
  'status',    // 状态枚举
  'tone',      // 颜色/语义枚举
  'severity',  // 严重度枚举
  'id',        // 主键
  'key',       // React key
  'code',      // 业务编码
]);

function makeEmptyShape<T>(sample: T, key?: string): T {
  if (sample === null || sample === undefined) return sample;
  if (Array.isArray(sample)) {
    return sample.map((item) => makeEmptyShape(item, key)) as unknown as T;
  }
  switch (typeof sample) {
    case 'number':  return 0 as unknown as T;
    case 'string':
      if (key && STRUCTURAL_KEYS.has(key)) return sample;
      // 内容字符串：清成 '—' （含 hospital/department/name/label/title/asOf/date/...）
      return '—' as unknown as T;
    case 'boolean': return false as unknown as T;
    case 'object': {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(sample as Record<string, unknown>)) {
        out[k] = makeEmptyShape((sample as Record<string, unknown>)[k], k);
      }
      return out as T;
    }
    default: return sample;
  }
}

function shapeMerge<T>(dft: T, real: Partial<T> | undefined | null): T {
  if (real === undefined || real === null) return dft;
  if (typeof dft !== 'object' || dft === null) return (real as T);
  // 数组：仅在 real 非空数组时才覆盖。real 是 [] 时保留 dft 中的 zeroed 骨架，
  // 避免索引访问（如 byRisk[0].count）因数组被 [] 替换而崩。
  if (Array.isArray(dft)) {
    return (Array.isArray(real) && real.length > 0 ? real : dft) as T;
  }
  const out: Record<string, unknown> = { ...(dft as Record<string, unknown>) };
  for (const k of Object.keys(real as Record<string, unknown>)) {
    const r = (real as Record<string, unknown>)[k];
    const d = (dft as Record<string, unknown>)[k];
    if (r === undefined) {
      out[k] = d;
    } else if (Array.isArray(d)) {
      // 数组字段：仅在 real 非空数组时才覆盖；否则保留 dft 的 zeroed 骨架
      out[k] = (Array.isArray(r) && r.length > 0) ? r : d;
    } else if (typeof d === 'object' && d !== null) {
      out[k] = shapeMerge(d, r as never);
    } else {
      out[k] = r;
    }
  }
  return out as T;
}

const emptyDirector    = makeEmptyShape(mockDirector);
const emptyHospital    = makeEmptyShape(mockHospital);
const emptyOperations  = makeEmptyShape(mockOperations);

async function loadCockpit<T extends { asOf: string }>(
  path: string,
  emptyShape: T,
  mockShape: T,
): Promise<CockpitEnvelope<T>> {
  // 真后端 404 / 5xx 由 client.ts 兜底为 wrapMock(mockShape) —— 这是离线 / 联调失败的最后防线；
  // 后端成功响应时，real.data 与 emptyShape 做 shape 合并，缺失字段补空（非 mock 假数据）。
  const resp = await call<CockpitEnvelope<T>>(path, { method: 'GET' }, () => wrapMock(mockShape));
  return {
    asOf: resp.asOf ?? '',
    generatedAt: resp.generatedAt ?? new Date().toISOString(),
    data: shapeMerge(emptyShape, resp.data),
  };
}

export const cockpitApi = {
  director():   Promise<CockpitEnvelope<CockpitDirectorData>>   { return loadCockpit('/api/v1/cockpit/director',   emptyDirector,   mockDirector); },
  hospital():   Promise<CockpitEnvelope<CockpitHospitalData>>   { return loadCockpit('/api/v1/cockpit/hospital',   emptyHospital,   mockHospital); },
  operations(): Promise<CockpitEnvelope<CockpitOperationsData>> { return loadCockpit('/api/v1/cockpit/operations', emptyOperations, mockOperations); },
};

/** 物化视图 60s 刷新 -> 前端 5 分钟缓存即可 */
export const COCKPIT_STALE_MS = 5 * 60 * 1000;
