import type { Locale } from './locales';

export type PluralForms = { zero?: string; one?: string; two?: string; few?: string; many?: string; other: string };

export type DictValue = string | PluralForms;

export type Dictionary = Record<string, DictValue>;

export function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const v = params[key];
    return v === undefined ? `{${key}}` : String(v);
  });
}

export function pickPlural(forms: PluralForms, locale: Locale, count: number): string {
  try {
    const pr = new Intl.PluralRules(localeToTagForPlural(locale));
    const cat = pr.select(count) as keyof PluralForms;
    return (forms[cat] as string | undefined) ?? forms.other;
  } catch {
    return forms.other;
  }
}

function localeToTagForPlural(locale: Locale): string {
  if (locale === 'ar') return 'ar';
  if (locale === 'en') return 'en';
  return 'fr';
}
