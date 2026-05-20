/**
 * 浏览器 Notification API 封装。
 * 用于桌面消息推送（消息中心 / 告警）。
 */

export type NotifyPermission = 'default' | 'granted' | 'denied' | 'unsupported';

export function notifyPermission(): NotifyPermission {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotifyPermission(): Promise<NotifyPermission> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return 'denied';
  }
}

export interface PushOptions {
  body?: string;
  icon?: string;
  tag?: string;
  data?: unknown;
  silent?: boolean;
  onClick?: () => void;
}

export function push(title: string, opts: PushOptions = {}): Notification | null {
  if (notifyPermission() !== 'granted') return null;
  try {
    const n = new Notification(title, {
      body: opts.body,
      icon: opts.icon,
      tag: opts.tag,
      data: opts.data,
      silent: opts.silent,
    });
    if (opts.onClick) {
      n.onclick = () => {
        try { window.focus(); } catch { /* noop */ }
        opts.onClick?.();
        n.close();
      };
    }
    return n;
  } catch {
    return null;
  }
}
