import { create } from 'zustand';
export const useUiStore = create((set) => ({
    chromeHidden: false,
    setChromeHidden: (v) => set({ chromeHidden: v }),
}));
