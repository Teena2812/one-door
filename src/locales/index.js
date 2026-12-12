import en from './en.js';
import hi from './hi.js';
import hinglish from './hinglish.js';

export const LOCALES = { en, hi, hinglish };
export const SUPPORTED_LANGS = ['en', 'hi', 'hinglish'];

const STORAGE_KEY = 'onedoor_lang_v1';

let currentLang = (() => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return SUPPORTED_LANGS.includes(saved) ? saved : 'en';
  } catch {
    return 'en';
  }
})();

export function getLang() {
  return currentLang;
}

export function setLang(lang) {
  if (!SUPPORTED_LANGS.includes(lang)) return;
  currentLang = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore storage failures
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-lang', lang);
    document.documentElement.setAttribute('lang', lang === 'hi' ? 'hi' : 'en');
  }
}

export function t(path, vars = null) {
  const dict = LOCALES[currentLang] || LOCALES.en;
  const parts = path.split('.');
  let val = dict;
  for (const p of parts) {
    val = val?.[p];
  }
  if (val === undefined) {
    val = LOCALES.en;
    for (const p of parts) val = val?.[p];
  }
  if (typeof val === 'string' && vars) {
    return val.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
  }
  return val;
}
