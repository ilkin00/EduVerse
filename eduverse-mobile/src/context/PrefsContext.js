import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { translate, LANGS } from '../lib/i18n';
import { palettes, fontScales } from '../theme';

const Ctx = createContext(null);
const K = { lang: '@ev_lang', theme: '@ev_theme', font: '@ev_font' };

function guessLang() {
  try {
    // Cihaz dili (expo-localization eklemeden, Intl üzerinden)
    const loc = (Intl.DateTimeFormat().resolvedOptions().locale || 'tr').slice(0, 2);
    return LANGS.some((l) => l.code === loc) ? loc : 'tr';
  } catch (e) {
    return 'tr';
  }
}

export function PrefsProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [lang, setLangState] = useState('tr');
  const [theme, setThemeState] = useState('dark');
  const [fontSize, setFontSizeState] = useState('medium');
  const [system, setSystem] = useState(Appearance.getColorScheme() || 'dark');

  useEffect(() => {
    (async () => {
      try {
        const [l, t, f] = await Promise.all([
          AsyncStorage.getItem(K.lang),
          AsyncStorage.getItem(K.theme),
          AsyncStorage.getItem(K.font),
        ]);
        setLangState(l && LANGS.some((x) => x.code === l) ? l : guessLang());
        if (t === 'dark' || t === 'light' || t === 'system') setThemeState(t);
        if (f === 'small' || f === 'medium' || f === 'large') setFontSizeState(f);
      } catch (e) {
        setLangState(guessLang());
      }
      setReady(true);
    })();
    const sub = Appearance.addChangeListener(({ colorScheme }) => setSystem(colorScheme || 'dark'));
    return () => sub.remove();
  }, []);

  const setLang = useCallback((l) => { setLangState(l); AsyncStorage.setItem(K.lang, l).catch(() => {}); }, []);
  const setTheme = useCallback((x) => { setThemeState(x); AsyncStorage.setItem(K.theme, x).catch(() => {}); }, []);
  const setFontSize = useCallback((x) => { setFontSizeState(x); AsyncStorage.setItem(K.font, x).catch(() => {}); }, []);

  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);
  const scheme = theme === 'system' ? system : theme;
  const c = palettes[scheme] || palettes.dark;
  const scale = fontScales[fontSize] || 1;

  const value = useMemo(
    () => ({ ready, lang, theme, fontSize, scheme, c, scale, t, setLang, setTheme, setFontSize }),
    [ready, lang, theme, fontSize, scheme, c, scale, t, setLang, setTheme, setFontSize]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const usePrefs = () => useContext(Ctx);
export const useT = () => useContext(Ctx).t;
export const useColors = () => useContext(Ctx).c;
