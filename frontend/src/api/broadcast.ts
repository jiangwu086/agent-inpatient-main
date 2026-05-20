/**
 * BroadcastChannel 跨 tab 同步。
 * 主要场景：登录 / 登出 / 权限刷新需要让其他 tab 实时跟进。
 */

export type BroadcastMessage =
  | { type: 'auth:login'; payload: { token: string; userId: number } }
  | { type: 'auth:logout' }
  | { type: 'auth:user-updated' };

const CHANNEL = 'inpatient-broadcast';

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined') return null;
  if (typeof BroadcastChannel === 'undefined') return null;
  const w = window as unknown as { __ip_bc?: BroadcastChannel };
  if (!w.__ip_bc) {
    w.__ip_bc = new BroadcastChannel(CHANNEL);
  }
  return w.__ip_bc;
}

export function broadcast(msg: BroadcastMessage): void {
  try {
    getChannel()?.postMessage(msg);
  } catch {
    /* noop */
  }
}

export function subscribe(handler: (msg: BroadcastMessage) => void): () => void {
  const ch = getChannel();
  if (!ch) return () => undefined;
  const listener = (ev: MessageEvent<BroadcastMessage>) => handler(ev.data);
  ch.addEventListener('message', listener);
  return () => ch.removeEventListener('message', listener);
}
