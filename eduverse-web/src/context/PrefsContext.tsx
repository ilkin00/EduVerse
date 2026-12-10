import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { Lang, detectLang, translate } from '../lib/i18n';

export type Theme = 'dark' | 'light' | 'system';
export type FontSize = 'small' | 'medium' | 'large';

interface Prefs {
  lang: Lang;
  theme: Theme;
  fontSize: FontSize;
  setLang: (l: Lang) => void;
  setTheme: (t: Theme) => void;
  setFontSize: (f: FontSize) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const Ctx = createContext<Prefs>(null as any);

function read(key: string, fallback: string): string {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}
function write(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* ignore */ }
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectLang());
  const [theme, setThemeState] = useState<Theme>(read('ev_theme', 'dark') as Theme);
  const [fontSize, setFontSizeState] = useState<FontSize>(read('ev_font', 'medium') as FontSize);

  const setLang = useCallback((l: Lang) => { setLangState(l); write('ev_lang', l); }, []);
  const setTheme = useCallback((t: Theme) => { setThemeState(t); write('ev_theme', t); }, []);
  const setFontSize = useCallback((f: FontSize) => { setFontSizeState(f); write('ev_font', f); }, []);

  useEffect(() => {
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [theme]);

  useEffect(() => {
    const el = document.documentElement;
    el.classList.remove('fs-small', 'fs-large');
    if (fontSize === 'small') el.classList.add('fs-small');
    if (fontSize === 'large') el.classList.add('fs-large');
  }, [fontSize]);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const t = useCallback((key: string, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);

  const value = useMemo(() => ({ lang, theme, fontSize, setLang, setTheme, setFontSize, t }),
    [lang, theme, fontSize, setLang, setTheme, setFontSize, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const usePrefs = () => useContext(Ctx);
export const useT = () => useContext(Ctx).t;
