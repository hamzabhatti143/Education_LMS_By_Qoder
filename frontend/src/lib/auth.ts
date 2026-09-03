import { create } from 'zustand';
import { User } from './types';
import { auth as authApi } from './api';

// The deployed JWT payload contains only { sub, role, exp } — the full profile
// (email, full_name, school_id) must come from GET /auth/me. getCurrentUser
// returns the minimal identity available synchronously from the token.
export function getCurrentUser(): User | null {
  if (typeof window === 'undefined') return null;
  const token = localStorage.getItem('access_token');
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    const storedSchoolId = localStorage.getItem('school_id') || undefined;
    return {
      id: String(payload.sub),
      email: payload.email || '',
      role: payload.role,
      full_name: payload.full_name || '',
      is_verified: true,
      school_id: payload.school_id ?? storedSchoolId,
    };
  } catch {
    return null;
  }
}

/**
 * Resolves the full authenticated user from the backend (/auth/me) and caches
 * school_id. Falls back to the token-derived identity if the call fails.
 */
export async function resolveCurrentUser(): Promise<User | null> {
  const base = getCurrentUser();
  if (!base) return null;
  try {
    const res = await authApi.me();
    const me = res.data;
    if (me?.school_id) localStorage.setItem('school_id', String(me.school_id));
    return {
      id: String(me.id ?? base.id),
      email: me.email ?? base.email,
      full_name: me.full_name ?? base.full_name,
      role: me.role ?? base.role,
      is_verified: me.is_verified ?? true,
      school_id: me.school_id ?? base.school_id,
    };
  } catch {
    return base;
  }
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  login: (user: User, token: string) => void;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  login: (user, token) => {
    localStorage.setItem('access_token', token);
    set({ user, isAuthenticated: true });
  },
  logout: async () => {
    await authApi.logout();
    set({ user: null, isAuthenticated: false });
  },
  setUser: (user) => set({ user }),
}));
