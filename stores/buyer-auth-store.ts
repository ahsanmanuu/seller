import { create } from 'zustand';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

export interface BuyerUser {
  id: string;
  email: string;
  name: string;
  phone?: string;
  storeId?: string;
  avatar?: string;
  createdAt?: string;
}

export interface OrderSummary {
  id: string;
  total: number;
  status: string;
  fulfillmentStatus?: string;
  paymentStatus?: string;
  createdAt: string;
  items?: any[];
}

export type AuthTab = 'signin' | 'register' | 'profile';

export interface BuyerAuthState {
  user: BuyerUser | null;
  token: string | null;
  orders: OrderSummary[];
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  isAuthModalOpen: boolean;
  activeTab: AuthTab;
  sessionExpiry: number | null;

  // Actions
  openAuthModal: (tab?: AuthTab) => void;
  closeAuthModal: () => void;
  setActiveTab: (tab: AuthTab) => void;
  setError: (error: string | null) => void;
  initSession: (storeId?: string) => void;
  login: (params: { email: string; password: string; storeId?: string }) => Promise<{ success: boolean; error?: string }>;
  register: (params: { name: string; email: string; password: string; phone?: string; storeId?: string }) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  fetchProfile: () => Promise<void>;
  updateProfile: (params: { name?: string; phone?: string; avatar?: string }) => Promise<{ success: boolean; error?: string }>;
  uploadAvatar: (file: File, storeId?: string) => Promise<{ success: boolean; avatarUrl?: string; error?: string }>;
  changePassword: (params: { currentPassword?: string; newPassword: string }) => Promise<{ success: boolean; error?: string }>;
  refreshToken: () => Promise<{ success: boolean; error?: string }>;
}

function resolveAuthStoreId(explicitStoreId?: string): string {
  if (explicitStoreId && explicitStoreId.trim()) {
    return normalizeTenantStoreId(explicitStoreId);
  }
  if (typeof window !== 'undefined') {
    try {
      const q = new URLSearchParams(window.location.search);
      const param = q.get('store') || q.get('storeId');
      if (param && param.trim()) return normalizeTenantStoreId(param);
      const match = window.location.pathname.match(/^\/(?:store|published)\/([^/?#]+)/);
      if (match?.[1]) return normalizeTenantStoreId(match[1]);
      const raw = localStorage.getItem('sellerhub_current_store');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.slug || parsed?.id) return normalizeTenantStoreId(parsed.slug || parsed.id);
      }
    } catch {}
  }
  return normalizeTenantStoreId();
}

function getTenantAuthKeys(storeId?: string) {
  const safeStore = resolveAuthStoreId(storeId);
  return {
    storeId: safeStore,
    tokenKey: `sovereign_auth_token_${safeStore}`,
    userKey: `sovereign_auth_user_${safeStore}`,
    expiryKey: `sovereign_auth_expiry_${safeStore}`,
  };
}

function parseJwtExpiry(token: string): number | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    if (payload.exp) {
      return payload.exp * 1000;
    }
  } catch {}
  return null;
}

export const useBuyerAuthStore = create<BuyerAuthState>((set, get) => {
  let refreshTimeoutId: ReturnType<typeof setTimeout> | null = null;

  function clearRefreshTimeout() {
    if (refreshTimeoutId) {
      clearTimeout(refreshTimeoutId);
      refreshTimeoutId = null;
    }
  }

  function scheduleTokenRefresh(expiry: number) {
    clearRefreshTimeout();
    const now = Date.now();
    const fiveMinutes = 5 * 60 * 1000;
    const delay = expiry - fiveMinutes - now;
    if (delay <= 0) {
      // Already expired or about to expire, trigger refresh immediately
      get().refreshToken();
      return;
    }
    refreshTimeoutId = setTimeout(() => {
      get().refreshToken();
    }, delay);
  }

  return {
    user: null,
    token: null,
    orders: [],
    isAuthenticated: false,
    isLoading: false,
    error: null,
    isAuthModalOpen: false,
    activeTab: 'signin',
    sessionExpiry: null,

    openAuthModal: (tab) => {
      const { isAuthenticated } = get();
      const targetTab = tab || (isAuthenticated ? 'profile' : 'signin');
      set({
        isAuthModalOpen: true,
        activeTab: targetTab,
        error: null,
      });
      if (isAuthenticated) {
        get().fetchProfile();
      }
    },

    closeAuthModal: () => {
      set({
        isAuthModalOpen: false,
        error: null,
      });
    },

    setActiveTab: (tab) => {
      set({ activeTab: tab, error: null });
    },

    setError: (error) => {
      set({ error });
    },

    initSession: (storeId?: string) => {
      if (typeof window === 'undefined') return;
      try {
        const { tokenKey, userKey, expiryKey } = getTenantAuthKeys(storeId);
        const token = localStorage.getItem(tokenKey);
        const rawUser = localStorage.getItem(userKey);
        const rawExpiry = localStorage.getItem(expiryKey);
        if (token && rawUser) {
          const user = JSON.parse(rawUser) as BuyerUser;
          const expiry = rawExpiry ? parseInt(rawExpiry, 10) : parseJwtExpiry(token);
          set({
            token,
            user,
            isAuthenticated: true,
            sessionExpiry: expiry,
          });
          if (expiry) scheduleTokenRefresh(expiry);
          // Fetch fresh profile in background
          get().fetchProfile();
        } else {
          set({
            token: null,
            user: null,
            orders: [],
            isAuthenticated: false,
          });
        }
      } catch (e) {
        console.warn('[BuyerAuthStore] Error initializing session:', e);
      }
    },

    login: async ({ email, password, storeId }) => {
      set({ isLoading: true, error: null });
      try {
        const { storeId: activeStoreId, tokenKey, userKey } = getTenantAuthKeys(storeId);
        const res = await fetch('/api/auth/buyer/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, storeId: activeStoreId }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          const errMsg = data.error || 'Failed to authenticate user.';
          set({ isLoading: false, error: errMsg });
          return { success: false, error: errMsg };
        }

        let jwtExpiry: number | null = null;
        let expiry: number;

        if (typeof window !== 'undefined') {
          localStorage.setItem(tokenKey, data.token);
          localStorage.setItem(userKey, JSON.stringify(data.user));
          jwtExpiry = parseJwtExpiry(data.token);
          expiry = jwtExpiry || Date.now() + 24 * 60 * 60 * 1000;
          const { expiryKey } = getTenantAuthKeys(storeId);
          localStorage.setItem(expiryKey, String(expiry));
          scheduleTokenRefresh(expiry);
        } else {
          expiry = Date.now() + 24 * 60 * 60 * 1000;
        }

        set({
          user: data.user,
          token: data.token,
          isAuthenticated: true,
          isLoading: false,
          error: null,
          activeTab: 'profile',
          sessionExpiry: jwtExpiry || Date.now() + 24 * 60 * 60 * 1000,
        });

        get().fetchProfile();
        return { success: true };
      } catch (err: any) {
        const errMsg = err?.message || 'Network error during login.';
        set({ isLoading: false, error: errMsg });
        return { success: false, error: errMsg };
      }
    },

    register: async ({ name, email, password, phone, storeId }) => {
      set({ isLoading: true, error: null });
      try {
        const { storeId: activeStoreId, tokenKey, userKey } = getTenantAuthKeys(storeId);
        const res = await fetch('/api/auth/buyer/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password, phone, storeId: activeStoreId }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          const errMsg = data.error || 'Registration failed.';
          set({ isLoading: false, error: errMsg });
          return { success: false, error: errMsg };
        }

        let jwtExpiry: number | null = null;
        let expiry: number;

        if (typeof window !== 'undefined') {
          localStorage.setItem(tokenKey, data.token);
          localStorage.setItem(userKey, JSON.stringify(data.user));
          jwtExpiry = parseJwtExpiry(data.token);
          expiry = jwtExpiry || Date.now() + 24 * 60 * 60 * 1000;
          const { expiryKey } = getTenantAuthKeys(storeId);
          localStorage.setItem(expiryKey, String(expiry));
          scheduleTokenRefresh(expiry);
        } else {
          expiry = Date.now() + 24 * 60 * 60 * 1000;
        }

        set({
          user: data.user,
          token: data.token,
          isAuthenticated: true,
          isLoading: false,
          error: null,
          activeTab: 'profile',
          sessionExpiry: jwtExpiry || Date.now() + 24 * 60 * 60 * 1000,
        });

        get().fetchProfile();
        return { success: true };
      } catch (err: any) {
        const errMsg = err?.message || 'Network error during registration.';
        set({ isLoading: false, error: errMsg });
        return { success: false, error: errMsg };
      }
    },

    logout: () => {
      if (typeof window !== 'undefined') {
        const { tokenKey, userKey, expiryKey } = getTenantAuthKeys(get().user?.storeId);
        localStorage.removeItem(tokenKey);
        localStorage.removeItem(userKey);
        localStorage.removeItem(expiryKey);
      }
      clearRefreshTimeout();
      set({
        user: null,
        token: null,
        orders: [],
        isAuthenticated: false,
        isAuthModalOpen: false,
        activeTab: 'signin',
        error: null,
        sessionExpiry: null,
      });
    },

    fetchProfile: async () => {
      if (typeof window === 'undefined') return;
      const { token } = get();
      if (!token) return;

      try {
        const res = await fetch('/api/auth/buyer/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.user) {
            set({
              user: data.user,
              orders: Array.isArray(data.orders) ? data.orders : [],
            });
            if (typeof window !== 'undefined') {
              const { userKey } = getTenantAuthKeys(data.user.storeId);
              localStorage.setItem(userKey, JSON.stringify(data.user));
            }
          }
        }
      } catch (e) {
        console.warn('[BuyerAuthStore] Error fetching profile:', e);
      }
    },

    updateProfile: async ({ name, phone, avatar }) => {
      const { token, user } = get();
      if (!token) return { success: false, error: 'Not authenticated' };

      set({ isLoading: true, error: null });
      try {
        const res = await fetch('/api/auth/buyer/me', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ name, phone, avatar }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          const errMsg = data.error || 'Failed to update profile';
          set({ isLoading: false, error: errMsg });
          return { success: false, error: errMsg };
        }

        const updatedUser = data.user || { ...user, name: name || user?.name, phone: phone || user?.phone, avatar: avatar || user?.avatar };
        if (typeof window !== 'undefined') {
          const { tokenKey, userKey } = getTenantAuthKeys(updatedUser?.storeId || user?.storeId);
          localStorage.setItem(userKey, JSON.stringify(updatedUser));
          if (data.token) localStorage.setItem(tokenKey, data.token);
        }

        set({
          user: updatedUser,
          token: data.token || token,
          isLoading: false,
          error: null,
        });

        return { success: true };
      } catch (err: any) {
        const errMsg = err?.message || 'Network error updating profile';
        set({ isLoading: false, error: errMsg });
        return { success: false, error: errMsg };
      }
    },

    changePassword: async ({ currentPassword, newPassword }) => {
      const { token } = get();
      if (!token) return { success: false, error: 'Not authenticated' };

      set({ isLoading: true, error: null });
      try {
        const res = await fetch('/api/auth/buyer/me', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            action: 'change_password',
            currentPassword,
            newPassword,
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          const errMsg = data.error || 'Failed to change password';
          set({ isLoading: false, error: errMsg });
          return { success: false, error: errMsg };
        }

        set({ isLoading: false, error: null });
        return { success: true };
      } catch (err: any) {
        const errMsg = err?.message || 'Network error changing password';
        set({ isLoading: false, error: errMsg });
        return { success: false, error: errMsg };
      }
    },

    uploadAvatar: async (file, storeId) => {
      const { token, user } = get();
      if (!token) return { success: false, error: 'Not authenticated' };

      set({ isLoading: true, error: null });
      try {
        const activeStore = resolveAuthStoreId(storeId || user?.storeId);
        const formData = new FormData();
        formData.append('file', file);
        formData.append('storeId', activeStore);

        const res = await fetch('/api/auth/buyer/avatar', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });

        const data = await res.json();
        if (!res.ok || !data.success || !data.avatarUrl) {
          const errMsg = data.error || 'Failed to upload avatar';
          set({ isLoading: false, error: errMsg });
          return { success: false, error: errMsg };
        }

        const updatedUser = data.user || (user ? { ...user, avatar: data.avatarUrl } : user);
        if (typeof window !== 'undefined') {
          const { tokenKey, userKey } = getTenantAuthKeys(updatedUser?.storeId || activeStore);
          if (updatedUser) localStorage.setItem(userKey, JSON.stringify(updatedUser));
          if (data.token) localStorage.setItem(tokenKey, data.token);
        }

        set({
          user: updatedUser,
          token: data.token || token,
          isLoading: false,
          error: null,
        });

        return { success: true, avatarUrl: data.avatarUrl };
      } catch (err: any) {
        const errMsg = err?.message || 'Network error uploading avatar';
        set({ isLoading: false, error: errMsg });
        return { success: false, error: errMsg };
      }
    },

    refreshToken: async () => {
      const { token, user } = get();
      if (!token) return { success: false, error: 'No token to refresh' };

      let retried = false;
      const attemptRefresh = async (): Promise<{ success: boolean; error?: string }> => {
        try {
          const res = await fetch('/api/auth/buyer/refresh', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
          });

          const data = await res.json();
          if (!res.ok || !data.success) {
            if (data.error === 'TOKEN_EXPIRED' && !retried) {
              retried = true;
              return attemptRefresh();
            }
            const errMsg = data.error || 'Token refresh failed';
            return { success: false, error: errMsg };
          }

          if (typeof window !== 'undefined') {
            const storeId = user?.storeId;
            const { tokenKey, expiryKey } = getTenantAuthKeys(storeId);
            localStorage.setItem(tokenKey, data.token);
            const jwtExpiry = parseJwtExpiry(data.token);
            const expiry = jwtExpiry || Date.now() + 24 * 60 * 60 * 1000;
            localStorage.setItem(expiryKey, String(expiry));
            scheduleTokenRefresh(expiry);
          }

          set({
            token: data.token,
            user: data.user || user,
            sessionExpiry: parseJwtExpiry(data.token) || Date.now() + 24 * 60 * 60 * 1000,
          });

          return { success: true };
        } catch (err: any) {
          if (!retried) {
            retried = true;
            return attemptRefresh();
          }
          const errMsg = err?.message || 'Network error refreshing token';
          // Redirect to login on final failure
          if (typeof window !== 'undefined') {
            get().logout();
            window.location.href = `/store/${user?.storeId || normalizeTenantStoreId()}?login=required`;
          }
          return { success: false, error: errMsg };
        }
      };

      return attemptRefresh();
    },
  };
});