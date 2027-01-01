import { dictionaries } from "./dictionaries";

export type RuntimeLocale = "ar" | "en" | "fr";

export function currentLocale(): RuntimeLocale {
  try {
    if (typeof localStorage !== "undefined") {
      const value = localStorage.getItem("ordream:locale");
      if (value === "en" || value === "fr" || value === "ar") return value;
    }
  } catch {
    // ignore storage access errors
  }
  return "ar";
}

export function translateRuntime(
  key: string,
  vars?: Record<string, string | number>,
  locale: RuntimeLocale = currentLocale()
): string {
  const dict = dictionaries[locale] as Record<string, string>;
  const fallback = dictionaries.ar as Record<string, string>;
  const template = dict[key] ?? fallback[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    vars && vars[name] !== undefined ? String(vars[name]) : match
  );
}
