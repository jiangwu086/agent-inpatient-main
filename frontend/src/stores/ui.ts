import { create } from 'zustand';

interface UiState {
  chromeHidden: boolean;          // 顶栏 + 单据标题条是否隐藏
  setChromeHidden: (v: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  chromeHidden: false,
  setChromeHidden: (v) => set({ chromeHidden: v }),
}));
