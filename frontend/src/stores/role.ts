import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { roleProfiles, defaultRoleId, type RoleProfile } from '@/mock/roles';

interface RoleState {
  currentRoleId: string;
  setRole: (id: string) => void;
}

export const useRoleStore = create<RoleState>()(
  persist(
    (set) => ({
      currentRoleId: defaultRoleId,
      setRole: (id) => set({ currentRoleId: id }),
    }),
    { name: 'inpatient-role' },
  ),
);

export function useCurrentRole(): RoleProfile {
  const id = useRoleStore((s) => s.currentRoleId);
  return roleProfiles.find((r) => r.id === id) ?? roleProfiles[0];
}
