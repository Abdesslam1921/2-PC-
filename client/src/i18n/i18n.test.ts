/**
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import { isLocale, readStoredLocale, writeStoredLocale, localeToDir, STORAGE_KEY } from './locales';
import { interpolate, pickPlural } from './translate';
import { formatNumber, formatCurrency } from './format';

describe('i18n locales', () => {
  it('default locale is ar', () => {
    localStorage.removeItem(STORAGE_KEY);
    expect(readStoredLocale()).toBe('ar');
  });
  it('stores and reads locale', () => {
    writeStoredLocale('fr');
    expect(readStoredLocale()).toBe('fr');
    writeStoredLocale('ar');
  });
  it('invalid stored value falls back to ar', () => {
    localStorage.setItem(STORAGE_KEY, 'xx');
    expect(readStoredLocale()).toBe('ar');
    localStorage.removeItem(STORAGE_KEY);
  });
  it('localeToDir', () => {
    expect(localeToDir('ar')).toBe('rtl');
    expect(localeToDir('en')).toBe('ltr');
    expect(localeToDir('fr')).toBe('ltr');
  });
});

describe('i18n translate', () => {
  it('interpolates variables', () => {
    expect(interpolate('Hello {name}', { name: 'Ali' })).toBe('Hello Ali');
  });
  it('keeps missing var', () => {
    expect(interpolate('Hi {x}')).toBe('Hi {x}');
  });
  it('plural ar', () => {
    const forms = { one: '{count} طلب', other: '{count} طلبات' };
    expect(pickPlural(forms, 'ar', 1)).toBe('{count} طلب');
    expect(pickPlural(forms, 'ar', 5)).toBe('{count} طلبات');
  });
});

describe('i18n format', () => {
  it('formatNumber ar uses latin digits', () => {
    const out = formatNumber('ar', 1234);
    expect(out).toContain('1');
  });
  it('formatCurrency ar uses دج', () => {
    expect(formatCurrency('ar', 100)).toContain('دج');
  });
  it('formatCurrency en uses DZD', () => {
    expect(formatCurrency('en', 100)).toContain('DZD');
  });
});
