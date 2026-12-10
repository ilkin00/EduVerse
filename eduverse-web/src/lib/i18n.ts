import { tr } from '../locales/tr';
import { en } from '../locales/en';
import { ru } from '../locales/ru';

export type Lang = 'tr' | 'en' | 'ru';
export const LANGS: { code: Lang; label: string }[] = [
  { code: 'tr', label: 'Türkçe' },
  { code: 'en', label: 'English' },
  { code: 'ru', label: 'Русский' },
];

const dictionaries: Record<Lang, Record<string, string>> = { tr, en, ru };

export function translate(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  let s = dictionaries[lang]?.[key] ?? en[key] ?? key;
  if (vars) Object.entries(vars).forEach(([k, v]) => { s = s.split(`{${k}}`).join(String(v)); });
  return s;
}

export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem('ev_lang') as Lang | null;
    if (saved && dictionaries[saved]) return saved;
  } catch { /* ignore */ }
  const nav = (navigator.language || 'tr').slice(0, 2) as Lang;
  return dictionaries[nav] ? nav : 'tr';
}
