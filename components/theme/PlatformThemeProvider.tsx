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

