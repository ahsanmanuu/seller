'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export type ThemeMode = 'light' | 'dark';

interface PlatformThemeContextType {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const PlatformThemeContext = createContext<PlatformThemeContextType>({
  themeMode: 'dark',
  setThemeMode: () => {},
  toggleTheme: () => {},
});

export const usePlatformTheme = () => useContext(PlatformThemeContext);

export const PlatformThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>('dark');

  const applyThemeMode = useCallback((mode: ThemeMode) => {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    if (mode === 'light') {
      html.classList.remove('dark');
      html.classList.add('light');
      html.setAttribute('data-theme', 'light');
    } else {
      html.classList.remove('light');
      html.classList.add('dark');
      html.setAttribute('data-theme', 'dark');
    }
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    applyThemeMode(mode);
    try {
      localStorage.setItem('sellerhub_mode', mode);
      localStorage.setItem('sellerhub_theme', mode);
      localStorage.setItem('theme', mode);
      window.dispatchEvent(
        new CustomEvent('sellerhub_theme_change', { detail: { mode } })
      );
    } catch {}
  }, [applyThemeMode]);

  const toggleTheme = useCallback(() => {
    setThemeModeState((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      applyThemeMode(next);
      try {
        localStorage.setItem('sellerhub_mode', next);
        localStorage.setItem('sellerhub_theme', next);
        localStorage.setItem('theme', next);
        window.dispatchEvent(
          new CustomEvent('sellerhub_theme_change', { detail: { mode: next } })
        );
      } catch {}
      return next;
    });
  }, [applyThemeMode]);

  // Install global same-origin CSRF header injector for mutating /api/* fetches
  useEffect(() => {
    if (typeof window === 'undefined' || (window as any).__shCsrfFetchInstalled) return;
    (window as any).__shCsrfFetchInstalled = true;
    const origFetch = window.fetch.bind(window);
    const readCsrfCookie = () => {
      try {
        const m = document.cookie.match(/(?:^|;\s*)(?:sellerhub_csrf_token|csrf_token)=([^;]+)/);
        const w = window as unknown as { __shCsrfTokenCache?: string };
        return (m ? decodeURIComponent(m[1]) : '') || w.__shCsrfTokenCache || '';
      } catch {
        return '';
      }
    };
    const fetchCsrfSerialized = async () => {
      const w = window as unknown as { __shCsrfTokenCache?: string; __shCsrfPromise?: Promise<string> | null };
      const existing = readCsrfCookie();
      if (existing) return existing;
      if (w.__shCsrfPromise) return w.__shCsrfPromise;
      w.__shCsrfPromise = origFetch('/api/admin/csrf', { credentials: 'same-origin' })
        .then((r) => r.json().catch(() => null))
        .then((j) => {
          const tok = (j && j.token) || '';
          if (tok) w.__shCsrfTokenCache = tok;
          return tok;
        })
        .catch(() => '')
        .finally(() => {
          w.__shCsrfPromise = null;
        });
      return w.__shCsrfPromise;
    };
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      try {
        const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
        const method = String(init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
        const isSameOriginApi =
          url.startsWith('/api/') ||
          (url.startsWith(window.location.origin + '/api/'));
        if (isSameOriginApi && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
          const token = await fetchCsrfSerialized();
          if (token) {
            const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
            if (!headers.has('x-csrf-token')) {
              headers.set('x-csrf-token', token);
            }
            const res = await origFetch(input, { ...init, headers, credentials: init?.credentials || 'same-origin' });
            if (res.status === 403) {
              const w = window as unknown as { __shCsrfTokenCache?: string };
              w.__shCsrfTokenCache = '';
              const fresh = await fetchCsrfSerialized();
              if (fresh) {
                headers.set('x-csrf-token', fresh);
                return origFetch(input, { ...init, headers, credentials: init?.credentials || 'same-origin' });
              }
            }
            return res;
          }
        }
      } catch {}
      return origFetch(input, init);
    };
  }, []);

  // Initial mount: load saved theme from localStorage
  useEffect(() => {
    try {
      const saved =
        localStorage.getItem('sellerhub_mode') ||
        localStorage.getItem('sellerhub_theme') ||
        localStorage.getItem('theme');
      
      const effectiveMode: ThemeMode = saved === 'light' ? 'light' : 'dark';
      setThemeModeState(effectiveMode);
      applyThemeMode(effectiveMode);
    } catch {}
  }, [applyThemeMode]);

  // Cross-tab and custom event real-time synchronization
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (
        e.key === 'sellerhub_mode' ||
        e.key === 'sellerhub_theme' ||
        e.key === 'theme'
      ) {
        const newMode: ThemeMode = e.newValue === 'light' ? 'light' : 'dark';
        setThemeModeState(newMode);
        applyThemeMode(newMode);
      }
    };

    const handleCustomChange = (e: any) => {
      if (e?.detail?.mode) {
        const newMode: ThemeMode = e.detail.mode === 'light' ? 'light' : 'dark';
        setThemeModeState(newMode);
        applyThemeMode(newMode);
      }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('sellerhub_theme_change', handleCustomChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('sellerhub_theme_change', handleCustomChange);
    };
  }, [applyThemeMode]);

  return (
    <PlatformThemeContext.Provider value={{ themeMode, setThemeMode, toggleTheme }}>
      {children}
    </PlatformThemeContext.Provider>
  );
};

