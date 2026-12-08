import { create } from 'zustand';
import { api } from '@/lib/api';
import type { SessionUser } from '@/lib/types';

interface RegisterPayload {
  email: string;
  password: string;
  displayName: string;
  accountType: 'listener' | 'artist';
  artistName?: string;
}

interface AuthState {
  user: SessionUser | null;
  /** True until the first /auth/me check finishes. */
  loading: boolean;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<SessionUser>;
  register: (payload: RegisterPayload) => Promise<SessionUser>;
  logout: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  loading: true,

  init: async () => {
    try {
      const { data } = await api.get<{ user: SessionUser }>('/auth/me');
      set({ user: data.user, loading: false });
    } catch {
      // Access token may be missing while the refresh cookie is still valid.
      try {
        const { data } = await api.post<{ user: SessionUser }>('/auth/refresh');
        set({ user: data.user, loading: false });
      } catch {
        set({ user: null, loading: false });
      }
    }
  },

  login: async (email, password) => {
    const { data } = await api.post<{ user: SessionUser }>('/auth/login', { email, password });
    set({ user: data.user });
    return data.user;
  },

  register: async (payload) => {
    const { data } = await api.post<{ user: SessionUser }>('/auth/register', payload);
    set({ user: data.user });
    return data.user;
  },

  logout: async () => {
    await api.post('/auth/logout').catch(() => undefined);
    set({ user: null });
  },
}));
