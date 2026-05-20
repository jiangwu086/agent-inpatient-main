import { useEffect, useState } from 'react';
import { useIsFetching, useIsMutating } from '@tanstack/react-query';

/**
 * 顶部进度条。
 *
 * 不引入 nprogress，自实现 minimal 实现：
 * 监听 TanStack Query 的 in-flight 数量 + 全局事件，绘制顶部蓝色进度条。
 */
export function GlobalLoading() {
  const fetching = useIsFetching();
  const mutating = useIsMutating();
  const active = fetching + mutating > 0;
  const [percent, setPercent] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    if (active) {
      setVisible(true);
      setPercent((p) => (p < 30 ? 30 : p));
      timer = window.setInterval(() => {
        setPercent((p) => (p < 90 ? p + (90 - p) * 0.1 : p));
      }, 200);
    } else if (visible) {
      setPercent(100);
      window.setTimeout(() => {
        setVisible(false);
        setPercent(0);
      }, 200);
    }
    return () => {
      if (timer) window.clearInterval(timer);
    };
  }, [active, visible]);

  if (!visible) return null;
  return (
    <div
      aria-hidden
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: 2,
        zIndex: 9999,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          height: '100%',
          width: `${percent}%`,
          background: 'linear-gradient(90deg, #2563eb 0%, #3b82f6 100%)',
          boxShadow: '0 0 8px rgba(37,99,235,0.6)',
          transition: 'width 200ms ease-out',
        }}
      />
    </div>
  );
}
