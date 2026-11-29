import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface BranchOption {
  _id: string;
  branchId?: string;
  branchCode?: string;
  name: string;
  city?: string;
  isHeadquarters?: boolean;
  status?: string;
}

interface ClinicState {
  clinicId: string | null;
  clinicName: string;
  clinicCode: string;
  branches: BranchOption[];
  activeBranchId: string | null;

  setClinicInfo: (info: { clinicId?: string | null; clinicName?: string; clinicCode?: string }) => void;
  setBranches: (branches: BranchOption[]) => void;
  setActiveBranch: (branchId: string) => void;
  resetClinicContext: () => void;
}

const DEFAULT_BRANCH: BranchOption = {
  _id: 'main',
  branchId: 'main',
  branchCode: 'MAIN',
  name: 'Main Branch',
  isHeadquarters: true,
  status: 'active'
};

export const useClinicStore = create<ClinicState>()(
  persist(
    (set, get) => ({
      clinicId: null,
      clinicName: 'Clinic OS Medical Center',
      clinicCode: 'CLINIC',
      branches: [DEFAULT_BRANCH],
      activeBranchId: 'main',

      setClinicInfo: (info) =>
        set((state) => ({
          clinicId: info.clinicId !== undefined ? info.clinicId : state.clinicId,
          clinicName: info.clinicName ?? state.clinicName,
          clinicCode: info.clinicCode ?? state.clinicCode
        })),

      setBranches: (branches) => {
        const list = branches.length > 0 ? branches : [DEFAULT_BRANCH];
        const currentId = get().activeBranchId;
        const exists = list.some((b) => b._id === currentId || b.branchId === currentId);
        const first = list[0] ?? DEFAULT_BRANCH;
        set({
          branches: list,
          activeBranchId: exists ? currentId : first._id
        });
      },

      setActiveBranch: (branchId) => set({ activeBranchId: branchId }),

      resetClinicContext: () =>
        set({
          clinicId: null,
          clinicName: 'Clinic OS Medical Center',
          clinicCode: 'CLINIC',
          branches: [DEFAULT_BRANCH],
          activeBranchId: 'main'
        })
    }),
    {
      name: 'clinic-os-clinic',
      storage: createJSONStorage(() => localStorage)
    }
  )
);
