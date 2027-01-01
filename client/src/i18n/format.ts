import type { Locale } from './locales';
import { localeToTag } from './locales';

export function formatNumber(locale: Locale, value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(localeToTag(locale), { ...options, useGrouping: true }).format(value);
}

export function formatCurrency(locale: Locale, value: number, fractionDigits = 0): string {
  const tag = localeToTag(locale);
  if (locale === 'ar') {
    return new Intl.NumberFormat(tag, { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }).format(value) + ' دج';
  }
  return new Intl.NumberFormat(tag, { style: 'currency', currency: 'DZD', minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }).format(value);
}

export function formatDate(locale: Locale, value: Date | string | number): string {
  const d = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat(localeToTag(locale), { year: 'numeric', month: 'long', day: 'numeric' }).format(d);
}

export function formatDateTime(locale: Locale, value: Date | string | number): string {
  const d = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat(localeToTag(locale), { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
}
