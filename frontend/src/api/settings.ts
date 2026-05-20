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
