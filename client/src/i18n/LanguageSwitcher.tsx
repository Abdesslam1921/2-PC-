import { Check, Globe } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLanguage } from "./LanguageContext";
import type { Locale } from "./locales";

const LABELS: Record<Locale, string> = {
  ar: "العربية",
  en: "English",
  fr: "Français",
};

const LOCALES: Locale[] = ["ar", "en", "fr"];

export function LanguageSwitcher({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const { locale, setLocale, t } = useLanguage();

  if (compact) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={t("shell.language")}
            className={`grid size-9 place-items-center rounded-xl border border-[#E5E6DE] bg-white text-[#5D6862] shadow-soft transition hover:border-[#C6D8CC] hover:text-[var(--brand)] ${className ?? ""}`}
          >
            <Globe className="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-56 rounded-2xl border-[#E7E9E2] p-2 shadow-lift"
        >
          {LOCALES.map((l) => (
            <DropdownMenuItem
              key={l}
              onSelect={() => setLocale(l)}
              className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-2 text-sm font-medium"
            >
              <span className="min-w-0 flex-1 truncate">{LABELS[l]}</span>
              {locale === l && (
                <Check className="size-4 shrink-0 text-[var(--brand)]" />
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <select
      aria-label={t("shell.language")}
      value={locale}
      onChange={(e) => setLocale(e.target.value as Locale)}
      className={`rounded border px-2 py-1 text-sm ${className ?? ""}`}
    >
      {LOCALES.map((l) => (
        <option key={l} value={l}>
          {LABELS[l]}
        </option>
      ))}
    </select>
  );
}
