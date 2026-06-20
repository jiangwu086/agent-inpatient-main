import { call } from './client';
import type { SystemSettings, AvailableLLM, MonitorAlert } from '@/types';
import { systemSettings, availableLLMs, monitoringData } from '@/mock';

/**
 * L15 系统设置 - 8 个 section 独立读写
 *
 * 真接口：GET/PUT /api/v1/settings/{section}
 *   section ∈ llm | embedding | smtp | sms | password | security | backup | system
 *
 * 兼容 `settings/_all` 一次性聚合读，方便页面初始化。
 */

export type SettingsSection = keyof SystemSettings;

export const settingsApi = {
  all(): Promise<SystemSettings> {
    return call<SystemSettings>(
      `/api/v1/settings/_all`,
      { method: 'GET' },
      () => systemSettings,
    );
  },

  get<S extends SettingsSection>(section: S): Promise<SystemSettings[S]> {
    return call<SystemSettings[S]>(
      `/api/v1/settings/${section}`,
      { method: 'GET' },
      () => systemSettings[section],
    );
  },

  update<S extends SettingsSection>(section: S, payload: Partial<SystemSettings[S]>): Promise<SystemSettings[S]> {
    return call<SystemSettings[S]>(
      `/api/v1/settings/${section}`,
      { method: 'PUT', data: payload },
      () => ({ ...systemSettings[section], ...payload } as SystemSettings[S]),
    );
  },

  /* 便捷分项 */
  llm: () => settingsApi.get('llm'),
  embedding: () => settingsApi.get('embedding'),
  smtp: () => settingsApi.get('smtp'),
  sms: () => settingsApi.get('sms'),
  password: () => settingsApi.get('password'),
  security: () => settingsApi.get('security'),
  backup: () => settingsApi.get('backup'),
  system: () => settingsApi.get('system'),

  /* LLM 健康检查 */
  llmHealthCheck(): Promise<{ status: 'healthy' | 'degraded' | 'down'; checkedAt: string; models?: AvailableLLM[] }> {
    return call(
      `/api/v1/settings/llm/_health-check`,
      { method: 'POST' },
      () => ({ status: 'healthy', checkedAt: new Date().toISOString(), models: availableLLMs }),
    );
  },

  llmModels(): Promise<AvailableLLM[]> {
    return call<AvailableLLM[]>(
      `/api/v1/settings/llm/models`,
      { method: 'GET' },
      () => availableLLMs,
    );
  },

  /* SMTP / SMS 测试 */
  smtpTest(payload?: { recipient?: string }): Promise<{ ok: boolean; message?: string }> {
    return call(
      `/api/v1/settings/smtp/_test`,
      { method: 'POST', data: payload },
      () => ({ ok: true, message: '测试邮件已发送' }),
    );
  },

  smsTest(payload?: { phone?: string; templateCode?: string }): Promise<{ ok: boolean; message?: string }> {
    return call(
      `/api/v1/settings/sms/_test`,
      { method: 'POST', data: payload },
      () => ({ ok: true, message: '测试短信已发送' }),
    );
  },

  /* 备份立即触发 */
  backupNow(): Promise<{ taskId: string }> {
    return call(
      `/api/v1/settings/backup/_run`,
      { method: 'POST' },
      () => ({ taskId: `bk-${Date.now()}` }),
    );
  },
};

/* ───────────────────────────── LLM Endpoint CRUD ─────────────────────────
 * 真实表 sys_llm_endpoint 的增删改查 + 健康巡检 + 设默认。
 * 后端：business-app /api/v1/settings/llm/endpoints
 */

export interface LlmEndpointView {
  id: number;
  code: string;
  name: string;
  provider: string;        // vllm / openai / mindie / deepseek / ...
  endpoint: string;
  model: string;
  contextLen?: number;
  gpuCount?: number;
  gpuType?: string;
  isDefault: boolean;
  isEmbedding: boolean;
  status: 'active' | 'standby' | 'inactive';
  apiKey?: string;         // masked from backend (e.g. "sk-****abc")
  rateLimitQpm?: number;
  timeoutSeconds?: number;
  unitPriceCentsPer1kIn?: number;
  unitPriceCentsPer1kOut?: number;
  healthCheckedAt?: string | null;
  healthStatus?: 'healthy' | 'degraded' | 'down' | null;
  avgLatencyMs?: number;
  tps?: number;
  qps7d?: number;
}

export interface LlmEndpointCreatePayload {
  code: string;
  name: string;
  provider: string;
  endpoint: string;
  model: string;
  contextLength?: number;  // 后端字段名为 contextLength，列表回显改 contextLen
  gpuCount?: number;
  gpuType?: string;
  isDefault?: boolean;
  isEmbedding?: boolean;
  status?: 'active' | 'standby' | 'inactive';
  apiKeyEncrypted?: string;  // 明文提交，后端加密
  rateLimitQpm?: number;
  timeoutSeconds?: number;
  unitPriceCentsPer1kIn?: number;
  unitPriceCentsPer1kOut?: number;
}

export type LlmEndpointUpdatePayload = Partial<LlmEndpointCreatePayload>;

export const llmEndpointApi = {
  list(embedding?: boolean): Promise<LlmEndpointView[]> {
    const qs = embedding === undefined ? '' : `?embedding=${embedding}`;
    return call<LlmEndpointView[]>(
      `/api/v1/settings/llm/endpoints${qs}`,
      { method: 'GET' },
      () => [],
    );
  },
  create(payload: LlmEndpointCreatePayload): Promise<LlmEndpointView> {
    return call<LlmEndpointView>(
      `/api/v1/settings/llm/endpoints`,
      { method: 'POST', data: payload },
    );
  },
  update(id: number, payload: LlmEndpointUpdatePayload): Promise<LlmEndpointView> {
    return call<LlmEndpointView>(
      `/api/v1/settings/llm/endpoints/${id}`,
      { method: 'PUT', data: payload },
    );
  },
  remove(id: number): Promise<void> {
    return call<void>(
      `/api/v1/settings/llm/endpoints/${id}`,
      { method: 'DELETE' },
    );
  },
  setDefault(id: number): Promise<LlmEndpointView> {
    return call<LlmEndpointView>(
      `/api/v1/settings/llm/endpoints/${id}/_set-default`,
      { method: 'POST' },
    );
  },
  test(id: number): Promise<{ id: number; status: string; checkedAt: string }> {
    return call<{ id: number; status: string; checkedAt: string }>(
      `/api/v1/settings/llm/_test`,
      { method: 'POST', data: { id } },
    );
  },
  testAll(): Promise<Array<{ id: number; status: string; checkedAt: string }>> {
    return call<Array<{ id: number; status: string; checkedAt: string }>>(
      `/api/v1/settings/llm/_test-all`,
      { method: 'POST' },
    );
  },
};

/* ───────────────────────────── Alerts (跨设置 / 监控告警) ────────────── */

export interface AlertQuery {
  status?: MonitorAlert['status'];
  level?: MonitorAlert['level'];
  component?: string;
}

export const alertApi = {
  list(query?: AlertQuery): Promise<MonitorAlert[]> {
    const u = new URLSearchParams();
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null && v !== '') u.append(k, String(v));
      }
    }
    const path = `/api/v1/settings/alerts${u.toString() ? `?${u}` : ''}`;
    return call<MonitorAlert[]>(
      path,
      { method: 'GET' },
      () => {
        const alerts: MonitorAlert[] = monitoringData.alerts ?? [];
        return alerts.filter((a) => {
          if (query?.status && a.status !== query.status) return false;
          if (query?.level && a.level !== query.level) return false;
          if (query?.component && a.component !== query.component) return false;
          return true;
        });
      },
    );
  },

  ack(id: string): Promise<MonitorAlert> {
    return call<MonitorAlert>(
      `/api/v1/settings/alerts/${id}/_ack`,
      { method: 'POST' },
      () => ({ id, ts: new Date().toISOString(), level: 'info', component: 'mock', message: '', status: 'acked' }),
    );
  },

  resolve(id: string): Promise<MonitorAlert> {
    return call<MonitorAlert>(
      `/api/v1/settings/alerts/${id}/_resolve`,
      { method: 'POST' },
      () => ({ id, ts: new Date().toISOString(), level: 'info', component: 'mock', message: '', status: 'resolved', resolvedAt: new Date().toISOString() }),
    );
  },
};
