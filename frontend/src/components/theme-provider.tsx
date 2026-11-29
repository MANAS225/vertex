'use client';

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { MotionConfig } from 'framer-motion';

type Theme = 'light' | 'dark' | 'system';
const THEME_STORAGE_KEY = 'vertex-theme';
const LEGACY_THEME_STORAGE_KEY = 'murmur-theme';

interface ThemeContextValue {
  theme: Theme;
  resolvedTheme: 'light' | 'dark';
  setTheme: (t: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'system',
  resolvedTheme: 'light',
  setTheme: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('system');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');

  const applyTheme = useCallback((t: Theme) => {
    const root = document.documentElement;
    let resolved: 'light' | 'dark';

    if (t === 'system') {
      resolved = window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    } else {
      resolved = t;
    }

    root.classList.toggle('dark', resolved === 'dark');
    setResolvedTheme(resolved);
  }, []);

  const setTheme = useCallback(
    (t: Theme) => {
      setThemeState(t);
      localStorage.setItem(THEME_STORAGE_KEY, t);
      applyTheme(t);
    },
    [applyTheme]
  );

  useEffect(() => {
    const stored = localStorage.getItem(THEME_STORAGE_KEY) as Theme | null;
    const legacy = localStorage.getItem(LEGACY_THEME_STORAGE_KEY) as Theme | null;
    const initial = stored || legacy || 'system';
    if (!stored && legacy) localStorage.setItem(THEME_STORAGE_KEY, legacy);
    if (legacy !== null) localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
    const frame = requestAnimationFrame(() => {
      setThemeState(initial);
      applyTheme(initial);
    });

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      if (theme === 'system') applyTheme('system');
    };
    mq.addEventListener('change', handler);
    return () => {
      cancelAnimationFrame(frame);
      mq.removeEventListener('change', handler);
    };
  }, [applyTheme, theme]);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </ThemeContext.Provider>
  );
}
