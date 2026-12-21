import { DEFAULT_LOCALE, FALLBACK_LOCALE, dictionaries, isLocale, type Locale } from '@chess/i18n';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';

const STORAGE_KEY = 'chess.locale';

function initialLocale(): Locale {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && isLocale(stored)) return stored;
  } catch {
    // storage unavailable (private mode): use the default
  }
  return typeof navigator !== 'undefined' && navigator.language.startsWith('en')
    ? 'en'
    : DEFAULT_LOCALE;
}

/** One i18next instance on the shared dictionaries of packages/i18n (no string lives here). */
export const i18n = i18next.createInstance();
void i18n.use(initReactI18next).init({
  resources: {
    vi: { translation: dictionaries.vi },
    en: { translation: dictionaries.en },
  },
  lng: initialLocale(),
  fallbackLng: FALLBACK_LOCALE,
  interpolation: { escapeValue: false }, // React escapes
  returnNull: false,
});

export function setLocale(locale: Locale): void {
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // ignore
  }
  void i18n.changeLanguage(locale);
  document.documentElement.lang = locale;
}
