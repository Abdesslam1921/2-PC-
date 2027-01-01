import { useLanguage } from './LanguageContext';
import type { Locale } from './locales';

const LABELS: Record<Locale, string> = {
  ar: 'العربية',
  en: 'English',
  fr: 'Français',
};

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useLanguage();
  return (
    <select
      aria-label={t("shell.language")}
      value={locale}
      onChange={(e) => setLocale(e.target.value as Locale)}
      className={`rounded border px-2 py-1 text-sm ${className ?? ""}`}
    >
      {(['ar', 'en', 'fr'] as Locale[]).map((l) => (
        <option key={l} value={l}>{LABELS[l]}</option>
      ))}
    </select>
  );
}
