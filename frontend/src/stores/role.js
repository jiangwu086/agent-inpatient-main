import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { roleProfiles, defaultRoleId } from '@/mock/roles';
export const useRoleStore = create()(persist((set) => ({
    currentRoleId: defaultRoleId,
    setRole: (id) => set({ currentRoleId: id }),
}), { name: 'inpatient-role' }));
export function useCurrentRole() {
    const id = useRoleStore((s) => s.currentRoleId);
    return roleProfiles.find((r) => r.id === id) ?? roleProfiles[0];
}
