import { call } from './client';
import type { PageQuery, PageResult, UnreadCountDto } from './types';
import type { MessageItem, MessageCategory, MessageStatus, MessagePriority } from '@/types';
import { messages as mockMessages } from '@/mock/messages';

/**
 * L9 消息 API
 * 真接口：business-app /api/v1/message/messages*
 *         /api/v1/inbox/unread-count
 * Mock 兜底：@/mock/messages
 */

export interface MessageQuery extends PageQuery {
  keyword?: string;
  category?: MessageCategory;
  status?: MessageStatus;
  priority?: MessagePriority;
  from?: string;
  to?: string;
}

function filterMock(q?: MessageQuery): MessageItem[] {
  if (!q) return mockMessages;
  return mockMessages.filter((m) => {
    if (q.keyword && !(m.title.includes(q.keyword) || m.summary.includes(q.keyword) || m.body.includes(q.keyword))) return false;
    if (q.category && m.category !== q.category) return false;
    if (q.status && m.status !== q.status) return false;
    if (q.priority && m.priority !== q.priority) return false;
    return true;
  });
}

function buildQs(query?: MessageQuery): string {
  if (!query) return '';
  const q = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  });
  const qs = q.toString();
  return qs ? `?${qs}` : '';
}

function computeUnread(): UnreadCountDto {
  const byCategory: Record<string, number> = {};
  let total = 0;
  for (const m of mockMessages) {
    if (m.status === 'unread') {
      byCategory[m.category] = (byCategory[m.category] ?? 0) + 1;
      total += 1;
    }
  }
  return { total, byCategory };
}

export const messagesApi = {
  list(query?: MessageQuery) {
    return call<PageResult<MessageItem>>(
      `/api/v1/message/messages${buildQs(query)}`,
      { method: 'GET' },
      () => {
        const items = filterMock(query);
        const page = query?.page ?? 1;
        const size = query?.size ?? 50;
        const start = (page - 1) * size;
        return {
          items: items.slice(start, start + size),
          total: items.length,
          page,
          size,
          totalPages: Math.max(1, Math.ceil(items.length / size)),
        };
      },
    );
  },

  detail(id: string) {
    return call<MessageItem>(
      `/api/v1/message/messages/${id}`,
      { method: 'GET' },
      () => mockMessages.find((m) => m.id === id) ?? mockMessages[0],
    );
  },

  read(id: string) {
    return call<MessageItem>(
      `/api/v1/message/messages/${id}/_read`,
      { method: 'POST' },
      () => ({ ...(mockMessages.find((m) => m.id === id) ?? mockMessages[0]), status: 'read' } as MessageItem),
    );
  },

  batchRead(ids: string[]) {
    return call<{ updated: number }>(
      `/api/v1/message/messages/_batch-read`,
      { method: 'POST', data: { ids } },
      () => ({ updated: ids.length }),
    );
  },

  readAll(category?: MessageCategory) {
    return call<{ updated: number }>(
      `/api/v1/message/messages/_read-all${category ? `?category=${category}` : ''}`,
      { method: 'POST' },
      () => {
        const target = category
          ? mockMessages.filter((m) => m.category === category && m.status === 'unread')
          : mockMessages.filter((m) => m.status === 'unread');
        return { updated: target.length };
      },
    );
  },

  archive(id: string) {
    return call<MessageItem>(
      `/api/v1/message/messages/${id}/_archive`,
      { method: 'POST' },
      () => ({ ...(mockMessages.find((m) => m.id === id) ?? mockMessages[0]), status: 'archived' } as MessageItem),
    );
  },

  unreadCount() {
    return call<UnreadCountDto>(
      `/api/v1/message/inbox/unread-count`,
      { method: 'GET' },
      () => computeUnread(),
    );
  },
};
