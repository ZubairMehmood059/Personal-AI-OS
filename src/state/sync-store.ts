import { create } from 'zustand';

export type SyncStatus = 'idle' | 'loading' | 'syncing' | 'error';

interface SyncState {
  status: SyncStatus;
  hydrated: boolean;
  error: string | null;
  lastSyncedAt: number | null;
  pending: number;
  beginHydrate: () => void;
  finishHydrate: () => void;
  setPending: (pending: number) => void;
  fail: (message: string) => void;
  clearError: () => void;
  reset: () => void;
}

export const useSyncStore = create<SyncState>()((set) => ({
  status: 'idle',
  hydrated: false,
  error: null,
  lastSyncedAt: null,
  pending: 0,

  beginHydrate: () =>
    set((state) => ({
      status: 'loading',
      hydrated: state.hydrated,
    })),

  finishHydrate: () =>
    set((state) => ({
      status: state.error ? 'error' : state.pending > 0 ? 'syncing' : 'idle',
      hydrated: true,
      lastSyncedAt: Date.now(),
    })),

  setPending: (pending) =>
    set((state) => {
      let status = state.status;
      if (state.error) status = 'error';
      else if (pending > 0) status = 'syncing';
      else if (status === 'syncing') status = 'idle';
      return { pending, status };
    }),

  fail: (message) => set({ status: 'error', error: message }),

  clearError: () =>
    set((state) => ({
      error: null,
      status: state.pending > 0 ? 'syncing' : 'idle',
    })),

  reset: () =>
    set({
      status: 'idle',
      hydrated: false,
      error: null,
      lastSyncedAt: null,
      pending: 0,
    }),
}));
