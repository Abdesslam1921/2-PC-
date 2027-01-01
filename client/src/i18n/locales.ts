export type Locale = 'ar' | 'en' | 'fr';

export const LOCALES: Locale[] = ['ar', 'en', 'fr'];
export const DEFAULT_LOCALE: Locale = 'ar';
export const STORAGE_KEY = 'ordream:locale';

export function isLocale(v: unknown): v is Locale {
  return v === 'ar' || v === 'en' || v === 'fr';
}

export function readStoredLocale(): Locale {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (isLocale(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_LOCALE;
}

export function writeStoredLocale(locale: Locale): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // ignore storage errors
  }
}

export function localeToHtmlLang(locale: Locale): string {
  return locale === 'ar' ? 'ar' : locale === 'en' ? 'en' : 'fr';
}

export function localeToDir(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

export function localeToTag(locale: Locale): string {
  if (locale === 'ar') return 'ar-DZ';
  if (locale === 'en') return 'en-US';
  return 'fr-DZ';
}
