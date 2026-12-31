import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Locale } from './locales';
import { DEFAULT_LOCALE, isLocale, readStoredLocale, writeStoredLocale, localeToDir, localeToHtmlLang } from './locales';
import { dictionaries } from './dictionaries';
import type { Dictionary, DictValue, PluralForms } from './translate';
import { interpolate, pickPlural } from './translate';

type TParams = Record<string, string | number>;

interface LanguageContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string, params?: TParams) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function isPlural(v: unknown): v is PluralForms {
  return typeof v === 'object' && v !== null && 'other' in (v as object);
}

function lookup(dict: Dictionary, key: string): DictValue | undefined {
  return dict[key];
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => readStoredLocale());

  useEffect(() => {
    try {
      document.documentElement.lang = localeToHtmlLang(locale);
      document.documentElement.dir = localeToDir(locale);
    } catch {
      // ignore
    }
  }, [locale]);

  const setLocale = (l: Locale) => {
    if (!isLocale(l)) return;
    setLocaleState(l);
    writeStoredLocale(l);
  };

  const t = (key: string, params?: TParams): string => {
    const arDict = dictionaries.ar;
    const enDict = dictionaries.en;
    const frDict = dictionaries.fr;
    const dicts = locale === 'ar' ? [arDict, enDict] : locale === 'en' ? [enDict, arDict] : [frDict, enDict, arDict];

    let value: DictValue | undefined;
    for (const d of dicts) {
      value = lookup(d, key);
      if (value !== undefined) break;
    }
    if (value === undefined) {
      if (import.meta.env.DEV) console.warn(`[i18n] missing key: ${key}`);
      return key;
    }
    let template: string;
    if (isPlural(value)) {
      const count = typeof params?.count === 'number' ? params.count : 0;
      template = pickPlural(value, locale, count);
    } else {
      template = value as string;
    }
    return interpolate(template, params);
  };

  const value = useMemo(() => ({ locale, setLocale, t }), [locale]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}

export function useT() {
  return useLanguage().t;
}
