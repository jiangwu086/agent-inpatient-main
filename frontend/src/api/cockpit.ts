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

export const cockpitApi = {
  director(): Promise<CockpitEnvelope<CockpitDirectorData>> {
    return call<CockpitEnvelope<CockpitDirectorData>>(
      '/api/v1/cockpit/director',
      { method: 'GET' },
      () => wrapMock(mockDirector),
    );
  },

  hospital(): Promise<CockpitEnvelope<CockpitHospitalData>> {
    return call<CockpitEnvelope<CockpitHospitalData>>(
      '/api/v1/cockpit/hospital',
      { method: 'GET' },
      () => wrapMock(mockHospital),
    );
  },

  operations(): Promise<CockpitEnvelope<CockpitOperationsData>> {
    return call<CockpitEnvelope<CockpitOperationsData>>(
      '/api/v1/cockpit/operations',
      { method: 'GET' },
      () => wrapMock(mockOperations),
    );
  },
};

/** 物化视图 60s 刷新 -> 前端 5 分钟缓存即可 */
export const COCKPIT_STALE_MS = 5 * 60 * 1000;
