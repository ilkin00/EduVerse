import { tr } from '../locales/tr';
import { en } from '../locales/en';
import { ru } from '../locales/ru';

export const LANGS = [
  { code: 'tr', label: 'Türkçe' },
  { code: 'en', label: 'English' },
  { code: 'ru', label: 'Русский' },
];

const dictionaries = { tr, en, ru };

export function translate(lang, key, vars) {
  const dict = dictionaries[lang] || tr;
  let s = dict[key];
  if (s === undefined) s = en[key];
  if (s === undefined) s = key;
  if (vars) {
    Object.keys(vars).forEach((k) => { s = s.split(`{${k}}`).join(String(vars[k])); });
  }
  return s;
}
