import { call } from './client';
import type { MonitoringData, ConnectorSyncRate } from '@/types';
import { monitoringData, connectorSyncRates } from '@/mock';

/**
 * L15 监控 - 集群快照 / Connector 同步速率
 *
 * 真接口：
 *   GET /api/v1/monitoring/snapshot           - 全量快照（默认 24h）
 *   GET /api/v1/monitoring/snapshot/cluster   - 集群层面快照
 *   GET /api/v1/monitoring/connector-rates    - Connector 速率清单
 */

export interface SnapshotQuery {
  range?: '1h' | '6h' | '24h' | '7d';
}

function qs(params?: object): string {
  if (!params) return '';
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    u.append(k, String(v));
  }
  const s = u.toString();
  return s ? `?${s}` : '';
}

export const sysMonitoringApi = {
  snapshot(query?: SnapshotQuery): Promise<MonitoringData> {
    return call<MonitoringData>(
      `/api/v1/monitoring/snapshot${qs(query)}`,
      { method: 'GET' },
      () => monitoringData,
    );
  },

  cluster(query?: SnapshotQuery): Promise<MonitoringData> {
    return call<MonitoringData>(
      `/api/v1/monitoring/snapshot/cluster${qs(query)}`,
      { method: 'GET' },
      () => monitoringData,
    );
  },

  connectorRates(query?: SnapshotQuery): Promise<ConnectorSyncRate[]> {
    return call<ConnectorSyncRate[]>(
      `/api/v1/monitoring/connector-rates${qs(query)}`,
      { method: 'GET' },
      () => connectorSyncRates,
    );
  },
};
