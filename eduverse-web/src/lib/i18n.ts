import { tr } from '../locales/tr';
import { en } from '../locales/en';
import { ru } from '../locales/ru';
import { lab_tr } from '../locales/lab_tr';
import { lab_en } from '../locales/lab_en';
import { lab_ru } from '../locales/lab_ru';

export type Lang = 'tr' | 'en' | 'ru';
export const LANGS: { code: Lang; label: string }[] = [
  { code: 'tr', label: 'Türkçe' },
  { code: 'en', label: 'English' },
  { code: 'ru', label: 'Русский' },
];

const dictionaries: Record<Lang, Record<string, string>> = { tr: { ...tr, ...lab_tr }, en: { ...en, ...lab_en }, ru: { ...ru, ...lab_ru } };

export function translate(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  let s = dictionaries[lang]?.[key] ?? dictionaries.en[key] ?? key;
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
