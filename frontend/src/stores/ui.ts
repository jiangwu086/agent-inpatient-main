import { useEffect } from 'react';
import { create } from 'zustand';

interface UiState {
  chromeHidden: boolean;          // 顶栏 + 单据标题条是否隐藏
  setChromeHidden: (v: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  chromeHidden: false,
  setChromeHidden: (v) => set({ chromeHidden: v }),
}));

/** 进入二级详情页时调用，挂载隐藏顶部 AppHeader，卸载还原 */
export function useHideChromeOnMount() {
  const setChromeHidden = useUiStore((s) => s.setChromeHidden);
  useEffect(() => {
    setChromeHidden(true);
    return () => setChromeHidden(false);
  }, [setChromeHidden]);
}
