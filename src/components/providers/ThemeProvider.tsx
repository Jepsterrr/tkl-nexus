'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Theme } from '@/lib/types';

interface ThemeContextValue {
  theme: Theme;
  setTheme: (t: Theme) => void;
  resolved: 'dark' | 'light';
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('light');
  const [resolved, setResolved] = useState<'dark' | 'light'>('light');
  const [mounted, setMounted] = useState(false);

  // Läs localStorage en gång vid mount — batchas med setMounted så klass-effekten
  // aldrig körs med fel defaultvärde. Nyckel och giltiga värden måste matcha
  // det blockerande inline-skriptet i src/app/layout.tsx.
  useEffect(() => {
    // localStorage kastar när webbplatsdata är blockerad — temat ska ändå fungera
    let stored: Theme | null = null;
    try { stored = localStorage.getItem('tkl-theme') as Theme | null; } catch {}
    if (stored && ['dark', 'light', 'system'].includes(stored)) {
      setThemeState(stored);
    }
    setMounted(true);

    // Håll andra öppna flikar i synk när temat byts
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'tkl-theme' && e.newValue && ['dark', 'light', 'system'].includes(e.newValue)) {
        setThemeState(e.newValue as Theme);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Sätt klassen först när localStorage lästs (mounted = true). Inline-skriptet
  // i <head> har redan satt rätt klass före första paint, så att hoppa över
  // första renderingen ger ingen blink. .dark/.light styr alla CSS-variabler i globals.css.
  useEffect(() => {
    if (!mounted) return;
    const root = document.documentElement;

    const apply = () => {
      const actual: 'dark' | 'light' =
        theme === 'system'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
          : theme;
      setResolved(actual);
      root.classList.toggle('dark', actual === 'dark');
      root.classList.toggle('light', actual === 'light');
    };

    apply();
    try { localStorage.setItem('tkl-theme', theme); } catch {}

    // I system-läge: följ med när OS byter tema mitt i sessionen
    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [theme, mounted]);

  const setTheme = useCallback((t: Theme) => setThemeState(t), []);

  // Memoiserat värde — annars omrenderas alla konsumenter vid varje render
  const value = useMemo(() => ({ theme, setTheme, resolved }), [theme, setTheme, resolved]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
