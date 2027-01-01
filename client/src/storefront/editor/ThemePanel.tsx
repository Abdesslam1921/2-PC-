import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { templateDefaultTokens } from "@/storefront/themeDefaults";
import { applyThemeColorChange } from "@shared/storefront/themeResolve";
import { ColorField } from "@/storefront/editor/ColorField";
import { useLanguage } from "@/i18n/LanguageContext";
import { editorLabel } from "@/i18n/editorLabels";
import type { StorefrontConfig } from "@shared/storefront/storefrontConfig";

type SavedTheme = {
  id: string;
  name: string;
  theme: Record<string, unknown>;
  savedAt: string;
};
const SAVED_THEMES_KEY = "sf-saved-themes";
const MAX_SAVED_THEMES = 3;

function readSavedThemes(): SavedTheme[] {
  try {
    const raw = localStorage.getItem(SAVED_THEMES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED_THEMES) : [];
  } catch {
    return [];
  }
}
function writeSavedThemes(list: SavedTheme[]) {
  try {
    localStorage.setItem(SAVED_THEMES_KEY, JSON.stringify(list.slice(0, MAX_SAVED_THEMES)));
  } catch {
    /* ignore quota errors */
  }
}

type Category =
  | "colors"
  | "typography"
  | "radius"
  | "spacing"
  | "layout"
  | "borders"
  | "effects"
  | "density";

const CATEGORIES: Array<{ id: Category; labelKey: string; icon: string }> = [
  { id: "colors", labelKey: "ed.theme.cat.colors", icon: "◐" },
  { id: "typography", labelKey: "ed.theme.cat.typography", icon: "Aa" },
  { id: "radius", labelKey: "ed.theme.cat.radius", icon: "◜" },
  { id: "spacing", labelKey: "ed.theme.cat.spacing", icon: "↔" },
  { id: "layout", labelKey: "ed.theme.cat.layout", icon: "▭" },
  { id: "borders", labelKey: "ed.theme.cat.borders", icon: "▤" },
  { id: "effects", labelKey: "ed.theme.cat.effects", icon: "✷" },
  { id: "density", labelKey: "ed.theme.cat.density", icon: "≣" },
];

const COLOR_FIELDS: Array<{ token: string; labelKey: string }> = [
  { token: "--sf-color-primary", labelKey: "ed.theme.color.primary" },
  { token: "--sf-color-primary-hover", labelKey: "ed.theme.color.primaryHover" },
  { token: "--sf-color-primary-foreground", labelKey: "ed.theme.color.primaryForeground" },
  { token: "--sf-color-background", labelKey: "ed.theme.color.background" },
  { token: "--sf-color-surface", labelKey: "ed.theme.color.surface" },
  { token: "--sf-color-surface-raised", labelKey: "ed.theme.color.surfaceRaised" },
  { token: "--sf-color-surface-muted", labelKey: "ed.theme.color.surfaceMuted" },
  { token: "--sf-color-text", labelKey: "ed.theme.color.text" },
  { token: "--sf-color-text-muted", labelKey: "ed.theme.color.textMuted" },
  { token: "--sf-color-text-inverted", labelKey: "ed.theme.color.textInverted" },
  { token: "--sf-color-accent", labelKey: "ed.theme.color.accent" },
  { token: "--sf-color-accent-soft", labelKey: "ed.theme.color.accentSoft" },
];
const FONT_OPTIONS = ["Cairo", "Tajawal", "Rubik"];

type Ctrl = {
  group: string;
  token: string;
  labelKey: string;
  type: "px" | "ms" | "select";
  options?: Array<{ value: string; labelKey: string }>;
};
const CONTROLS: Record<Category, Ctrl[]> = {
  colors: [],
  typography: [],
  radius: [],
  spacing: [
    { group: "spacing", token: "--sf-space-section", labelKey: "ed.theme.ctrl.sectionSpace", type: "px" },
  ],
  layout: [
    { group: "layout", token: "--sf-container-max", labelKey: "ed.theme.ctrl.containerMax", type: "px" },
  ],
  borders: [
    { group: "borders", token: "--sf-border-width-base", labelKey: "ed.theme.ctrl.borderWidth", type: "px" },
    {
      group: "borders",
      token: "--sf-border-style",
      labelKey: "ed.theme.ctrl.borderStyle",
      type: "select",
      options: [
        { value: "solid", labelKey: "ed.theme.opt.solid" },
        { value: "dashed", labelKey: "ed.theme.opt.dashed" },
      ],
    },
  ],
  effects: [
    {
      group: "shadows",
      token: "--sf-shadow-soft",
      labelKey: "ed.theme.ctrl.shadow",
      type: "select",
      options: [
        { value: "none", labelKey: "ed.theme.opt.none" },
        { value: "0 8px 24px rgba(12,42,38,0.10)", labelKey: "ed.theme.opt.soft" },
        { value: "0 20px 44px rgba(12,42,38,0.22)", labelKey: "ed.theme.opt.strong" },
      ],
    },
    { group: "effects", token: "--sf-effect-transition-base", labelKey: "ed.theme.ctrl.transition", type: "ms" },
  ],
  density: [],
};
const DENSITY_PRESETS = [
  { id: "compact", labelKey: "ed.theme.opt.compact", pad: "40px" },
  { id: "comfortable", labelKey: "ed.theme.opt.comfortable", pad: "64px" },
  { id: "spacious", labelKey: "ed.theme.opt.spacious", pad: "88px" },
];

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Which theme category owns a token, so a preview click can open it. */
function categoryForToken(token: string): Category | null {
  if (token.startsWith("--sf-color-")) return "colors";
  if (token.startsWith("--sf-font-")) return "typography";
  if (token.startsWith("--sf-radius-")) return "radius";
  if (token.startsWith("--sf-space-")) return "spacing";
  if (token.startsWith("--sf-container") || token.startsWith("--sf-grid"))
    return "layout";
  if (token.startsWith("--sf-border")) return "borders";
  if (token.startsWith("--sf-shadow") || token.startsWith("--sf-effect"))
    return "effects";
  return null;
}

/**
 * Same rule as the theme schema (`colorValueSchema`). The text input keeps its
 * raw draft locally and only commits values that pass this check — otherwise a
 * half-typed hex would make the whole theme object invalid, silently dropping
 * EVERY token override (which looked like "changing one color changed the text
 * color").
 */
const isValidColorValue = (value: string) =>
  /^#[0-9a-fA-F]{3,8}$/.test(value) ||
  /^oklch\([^()]*\)$/.test(value) ||
  /^rgba?\([^()]*\)$/.test(value) ||
  /^hsla?\([^()]*\)$/.test(value) ||
  value === "transparent" ||
  value === "currentColor";
const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const luminance = (hex: string) => {
  const h = hex.replace("#", "");
  return (
    0.2126 * lin(parseInt(h.slice(0, 2), 16)) +
    0.7152 * lin(parseInt(h.slice(2, 4), 16)) +
    0.0722 * lin(parseInt(h.slice(4, 6), 16))
  );
};
const contrast = (a: string, b: string) => {
  const A = luminance(a);
  const B = luminance(b);
  return (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05);
};

/** "Use template default" checkbox: when checked, the token is removed. */
/**
 * The ONLY reset affordance per field: shown when an override exists (so it
 * always does something) and replaced by a plain hint of the effective value
 * when the field already follows the template default.
 */
function ResetOverride({
  isDefault,
  onReset,
  hint,
}: {
  isDefault: boolean;
  onReset: () => void;
  hint: string;
}) {
  const { t } = useLanguage();
  if (isDefault) {
    return (
      <span className="shrink-0 text-[10.5px] font-bold text-[#576B66]">
        {t("ed.settings.defaultValue", { value: hint })}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onReset}
      title={t("ed.theme.resetDefaultTitle")}
      className="inline-flex min-h-11 shrink-0 items-center rounded-md px-2 text-[11px] font-bold text-[#0B5D57] hover:bg-[#f7faf9]"
    >
      {t("ed.theme.default")}
    </button>
  );
}

export function ThemePanel({
  config,
  onChange,
  focusToken,
  liveColors,
}: {
  config: StorefrontConfig;
  onChange: (next: StorefrontConfig) => void;
  /** Theme token clicked inside the preview: open its category and focus it. */
  focusToken?: { key: string; nonce: number } | null;
  /** Colors actually rendered by the selected section (preferred over defaults). */
  liveColors?: Record<string, string>;
}) {
  const { t } = useLanguage();
  const [category, setCategory] = useState<Category>("colors");
  const [savedThemes, setSavedThemes] = useState<SavedTheme[]>(() =>
    readSavedThemes()
  );
  const [themeName, setThemeName] = useState("");
  const tokenRefs = useRef<Record<string, HTMLElement | null>>({});
  const [flashToken, setFlashToken] = useState<string | null>(null);

  // Open the owning category, then scroll to + focus the clicked token control.
  useEffect(() => {
    if (!focusToken) return;
    const owner = categoryForToken(focusToken.key);
    if (owner && owner !== category) {
      setCategory(owner);
      return;
    }
    const el = tokenRefs.current[focusToken.key];
    if (!el) return;
    el.scrollIntoView?.({ behavior: "smooth", block: "center" });
    el.querySelector<HTMLElement>(
      "input:not([type=file]), select, textarea"
    )?.focus({ preventScroll: true });
    setFlashToken(focusToken.key);
    const timer = setTimeout(() => setFlashToken(null), 1600);
    return () => clearTimeout(timer);
  }, [focusToken, category]);
  const theme = (config.theme ?? {}) as Record<string, unknown>;
  const defaults = useMemo(
    () => templateDefaultTokens(config.templateKey),
    [config.templateKey]
  );
  const colors = (theme.colors ?? {}) as Record<string, string>;
  const fills = (theme.fills ?? {}) as Record<string, string>;
  const brandFill = fills["--sf-brand-fill"];
  /** Solid vs gradient for every brand fill in all templates. */
  const brandFillIsGradient = brandFill
    ? brandFill.includes("gradient")
    : (defaults["--sf-brand-fill"] ?? "").includes("gradient");
  const setBrandFillMode = (mode: "solid" | "gradient") =>
    setToken(
      "fills",
      "--sf-brand-fill",
      mode === "gradient"
        ? "linear-gradient(135deg, var(--sf-color-primary), var(--sf-color-primary-hover))"
        : "none"
    );
  const radius = (theme.radius ?? {}) as Record<string, string>;
  const fontFamilies = (theme.fontFamilies ?? {}) as Record<string, string>;
  const spacingTokens = (theme.spacing ?? {}) as Record<string, string>;
  const spacingPad = spacingTokens["--sf-space-section"] ?? "";
  /**
   * Current value of a token: an explicit choice wins, then the color actually
   * rendered by the selected section, then the template default.
   */
  const effective = (token: string) =>
    colors[token] ?? liveColors?.[token] ?? defaults[token] ?? "#000000";

  const patchTheme = (patch: Record<string, unknown>) =>
    onChange({ ...config, theme: { ...theme, ...patch } });
  const setColor = (token: string, value: string) =>
    patchTheme({ colors: applyThemeColorChange(colors, token, value) });
  const setFont = (value: string) =>
    patchTheme({ fontFamilies: { ...fontFamilies, "--sf-font-heading": value } });
  const setToken = (group: string, token: string, value?: string) => {
    const current = { ...((theme[group] as Record<string, string>) ?? {}) };
    if (!value) delete current[token];
    else current[token] = value;
    patchTheme({ [group]: current });
  };

  /** Reset the currently selected theme category to template defaults. */
  const resetCategory = () => {
    if (category === "density") {
      const next = { ...((theme.spacing as Record<string, string>) ?? {}) };
      delete next["--sf-space-section"];
      onChange({ ...config, theme: { ...theme, spacing: next } });
      return;
    }
    const groups: Record<Exclude<Category, "density">, string[]> = {
      colors: ["colors"],
      typography: ["fontFamilies"],
      radius: ["radius"],
      spacing: ["spacing"],
      layout: ["layout"],
      borders: ["borders"],
      effects: ["shadows", "effects"],
    };
    const nextTheme: Record<string, unknown> = { ...theme };
    for (const group of groups[category]) delete nextTheme[group];
    onChange({ ...config, theme: nextTheme });
  };

  /** Save the current theme under a name (max 3, stored in this browser). */
  const saveTheme = () => {
    if (savedThemes.length >= MAX_SAVED_THEMES) {
      toast.error(t("ed.theme.saveLimit"));
      return;
    }
    const entry: SavedTheme = {
      id: Date.now().toString(36),
      name:
        themeName.trim() ||
        t("ed.theme.defaultName", { n: savedThemes.length + 1 }),
      theme: JSON.parse(JSON.stringify(theme)) as Record<string, unknown>,
      savedAt: new Date().toISOString(),
    };
    const next = [entry, ...savedThemes].slice(0, MAX_SAVED_THEMES);
    setSavedThemes(next);
    writeSavedThemes(next);
    setThemeName("");
    toast.success(t("ed.theme.savedToast"));
  };
  const restoreTheme = (saved: SavedTheme) => {
    onChange({
      ...config,
      theme: saved.theme as unknown as StorefrontConfig["theme"],
    });
    toast.success(t("ed.theme.restoredToast", { name: saved.name }));
  };
  const deleteTheme = (id: string) => {
    const next = savedThemes.filter(t => t.id !== id);
    setSavedThemes(next);
    writeSavedThemes(next);
  };

  const pairs: Array<[string, string, string]> = [
    ["ed.theme.pair.textBg", effective("--sf-color-text"), effective("--sf-color-background")],
    ["ed.theme.pair.buttonText", effective("--sf-color-primary-foreground") || "#FFFFFF", effective("--sf-color-primary")],
    ["ed.theme.pair.accentBg", effective("--sf-color-accent"), effective("--sf-color-background")],
    ["ed.theme.pair.primaryBg", effective("--sf-color-primary"), effective("--sf-color-background")],
  ];

  return (
    <div>
      <div className="flex items-center justify-between border-b border-[#e7e9e8] px-3.5 py-3">
        <span className="text-[13.5px] font-black">{t("ed.theme.title")}</span>
        <button
          type="button"
          onClick={resetCategory}
          title={t("ed.theme.resetCategoryTitle")}
          className="grid size-11 place-items-center rounded-md text-[#0F766E] hover:bg-[#f7faf9]"
        >
          <RotateCcw className="size-3.5" />
        </button>
      </div>
      <div className="flex flex-wrap gap-2 border-b border-[#e7e9e8] px-3.5 py-3">
        {CATEGORIES.map(c => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-[13px] font-extrabold ${
              category === c.id
                ? "border-[#0F766E] bg-[#e4f3ef] text-[#0B5D57]"
                : "border-[#e7e9e8] bg-white text-[#576B66]"
            }`}
          >
            {t(c.labelKey)}
          </button>
        ))}
      </div>

      <div>
        {category === "colors" ? (
          <>
            <div className="space-y-3 p-3.5">
              {COLOR_FIELDS.map(field => {
                const value = effective(field.token);
                const isDefault = !(field.token in colors);
                return (
                  <div
                    key={field.token}
                    ref={el => {
                      tokenRefs.current[field.token] = el;
                    }}
                    className={`rounded-xl p-1 transition ${
                      flashToken === field.token
                        ? "bg-[#f0faf8] ring-2 ring-[#0F766E]/50"
                        : ""
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label className="block text-[11.5px] font-bold text-[#576B66]">
                        {t(field.labelKey)}
                      </label>
                      {isDefault ? (
                        <span className="shrink-0 text-[10.5px] font-bold text-[#576B66]">
                          {t("ed.settings.defaultValue", {
                            value: defaults[field.token] ?? "—",
                          })}
                        </span>
                      ) : null}
                    </div>
                    <ColorField
                      value={value}
                      onChange={next => setColor(field.token, next)}
                      defaultValue={defaults[field.token]}
                      ariaLabel={t(field.labelKey)}
                    />
                  </div>
                );
              })}
            </div>

            {/* Global fill style: solid vs gradient for every brand surface. */}
            <div className="border-t border-[#e7e9e8] px-3.5 py-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-black">
                  {t("ed.theme.brandFill")}
                </span>
                <ResetOverride
                  isDefault={!brandFill}
                  onReset={() => setToken("fills", "--sf-brand-fill", undefined)}
                  hint={
                    (defaults["--sf-brand-fill"] ?? "").includes("gradient")
                      ? t("ed.theme.defaultGradient")
                      : t("ed.theme.defaultSolid")
                  }
                />
              </div>
              <div className="inline-flex rounded-[10px] bg-[#f1f3f2] p-1">
                <button
                  type="button"
                  onClick={() => setBrandFillMode("solid")}
                  className={`inline-flex min-h-11 items-center rounded-lg px-3.5 py-1.5 text-[12px] font-bold ${
                    !brandFillIsGradient ? "bg-white text-[#0C2A26]" : "text-[#576B66]"
                  }`}
                >
                  {t("ed.theme.defaultSolid")}
                </button>
                <button
                  type="button"
                  onClick={() => setBrandFillMode("gradient")}
                  className={`inline-flex min-h-11 items-center rounded-lg px-3.5 py-1.5 text-[12px] font-bold ${
                    brandFillIsGradient ? "bg-white text-[#0C2A26]" : "text-[#576B66]"
                  }`}
                >
                  {t("ed.theme.defaultGradient")}
                </button>
              </div>
              <p className="mt-2 text-[11px] leading-6 text-[#576B66]">
                {t("ed.theme.brandFillHint")}
              </p>
            </div>

            <div className="border-y border-[#e7e9e8] px-3.5 py-3 text-[12.5px] font-black">
              {t("ed.theme.contrastTitle")}
            </div>
            <div className="space-y-2 p-3.5">
              {pairs.map(([labelKey, a, b]) => {
                if (!HEX.test(a) || !HEX.test(b)) return null;
                const ratio = contrast(a, b);
                const ok = ratio >= 4.5;
                return (
                  <div key={labelKey} className="flex items-center justify-between gap-2 text-[12px]">
                    <span>{t(labelKey)}</span>
                    <span className="flex items-center gap-2">
                      <b>{ratio.toFixed(2)}:1</b>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${
                          ok ? "bg-[#e4f3ef] text-[#0B5D57]" : "bg-[#fdeaea] text-[#B03A2E]"
                        }`}
                      >
                        {ok ? "AA ✓" : t("ed.theme.contrastWarn")}
                      </span>
                    </span>
                  </div>
                );
              })}
              <p className="pt-1 text-[11px] text-[#576B66]">
                {t("ed.theme.contrastNote")}
              </p>
            </div>
          </>
        ) : null}

        {category === "typography" ? (
          <div className="space-y-3 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-[11.5px] font-bold text-[#576B66]">
                {t("ed.theme.headingFont")}
              </label>
              <span className="shrink-0 text-[10.5px] font-bold text-[#576B66]">
                {t("ed.settings.defaultValue", { value: "Cairo" })}
              </span>
            </div>
            <select
              value={fontFamilies["--sf-font-heading"] ?? ""}
              onChange={e => setFont(e.target.value)}
                      className="h-11 w-full rounded-[10px] border border-[#e7e9e8] bg-white px-2 text-[13px] font-bold"
            >
              <option value="">{t("ed.theme.default")}</option>
              {FONT_OPTIONS.map(f => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {category === "radius" ? (
          <div className="space-y-3 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-[11.5px] font-bold text-[#576B66]">
                {t("ed.theme.radiusCards")}
              </label>
              <ResetOverride
                isDefault={!radius["--sf-radius-lg"]}
                onReset={() => setToken("radius", "--sf-radius-lg", undefined)}
                hint={`${parseInt(defaults["--sf-radius-lg"] ?? "22", 10)}px`}
              />
            </div>
            <input
              type="number"
              value={radius["--sf-radius-lg"] ? parseInt(radius["--sf-radius-lg"], 10) : ""}
              placeholder={t("ed.settings.defaultValue", {
                value: parseInt(defaults["--sf-radius-lg"] ?? "22", 10),
              })}
              onChange={e =>
                setToken(
                  "radius",
                  "--sf-radius-lg",
                  e.target.value ? `${Number(e.target.value)}px` : undefined
                )
              }
                    className="h-11 w-full rounded-[10px] border border-[#e7e9e8] p-2.5 text-[13px] outline-none focus:border-[#0F766E]"
            />
            <p className="text-[11px] text-[#576B66]">
              {t("ed.theme.radiusNote")}
            </p>
          </div>
        ) : null}

        {["spacing", "layout", "borders", "effects"].includes(category) ? (
          <div className="space-y-3 p-3.5">
            {CONTROLS[category].map(ctrl => {
              const current = ((theme[ctrl.group] as Record<string, string>) ?? {})[ctrl.token] ?? "";
              const isDefault = !current;
              if (ctrl.type === "select") {
                return (
                  <div key={ctrl.token}>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label className="block text-[11.5px] font-bold text-[#576B66]">
                        {t(ctrl.labelKey)}
                      </label>
                      <span className="shrink-0 text-[10.5px] font-bold text-[#576B66]">
                        {t("ed.settings.defaultValue", {
                          value: defaults[ctrl.token] ?? "—",
                        })}
                      </span>
                    </div>
                    <select
                      value={current}
                      onChange={e => setToken(ctrl.group, ctrl.token, e.target.value || undefined)}
              className="h-11 w-full rounded-[10px] border border-[#e7e9e8] bg-white px-2 text-[13px] font-bold"
                    >
                      <option value="">{t("ed.theme.default")}</option>
                      {(ctrl.options ?? []).map(o => (
                        <option key={o.value} value={o.value}>
                          {t(o.labelKey)}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              }
              const unit = ctrl.type === "ms" ? "ms" : "px";
              return (
                <div
                  key={ctrl.token}
                  ref={el => {
                    tokenRefs.current[ctrl.token] = el;
                  }}
                  className={`rounded-xl p-1 transition ${
                    flashToken === ctrl.token
                      ? "bg-[#f0faf8] ring-2 ring-[#0F766E]/50"
                      : ""
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="block text-[11.5px] font-bold text-[#576B66]">
                      {t(ctrl.labelKey)}
                    </label>
                    <ResetOverride
                      isDefault={isDefault}
                      onReset={() => setToken(ctrl.group, ctrl.token, undefined)}
                      hint={defaults[ctrl.token] ?? "—"}
                    />
                  </div>
                  <input
                    type="number"
                    value={current ? parseInt(current, 10) : ""}
                    placeholder={t("ed.settings.defaultValue", {
                      value: defaults[ctrl.token] ?? "",
                    })}
                    onChange={e => setToken(ctrl.group, ctrl.token, e.target.value ? `${Number(e.target.value)}${unit}` : undefined)}
              className="h-11 w-full rounded-[10px] border border-[#e7e9e8] p-2.5 text-[13px] outline-none focus:border-[#0F766E]"
                  />
                </div>
              );
            })}
            <p className="text-[11px] text-[#576B66]">
              {t("ed.theme.sectionNote")}
            </p>
          </div>
        ) : null}

        {category === "density" ? (
          <div className="space-y-3 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-[11.5px] font-bold text-[#576B66]">
                {t("ed.theme.densityLabel")}
              </label>
              <ResetOverride
                isDefault={!spacingPad}
                onReset={() => setToken("spacing", "--sf-space-section", undefined)}
                hint={t("ed.theme.densityDefaultHint")}
              />
            </div>
            <div className="inline-flex rounded-[10px] bg-[#f1f3f2] p-1">
              {DENSITY_PRESETS.map(d => {
                const active = spacingPad === d.pad;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setToken("spacing", "--sf-space-section", d.pad)}
                    className={`inline-flex min-h-11 items-center rounded-lg px-3 py-1.5 text-[12px] font-bold ${
                      active ? "bg-white text-[#0C2A26]" : "text-[#576B66]"
                    }`}
                  >
                    {t(d.labelKey)}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={spacingPad ? parseInt(spacingPad, 10) : ""}
                onChange={e =>
                  setToken(
                    "spacing",
                    "--sf-space-section",
                    e.target.value ? `${Number(e.target.value)}px` : undefined
                  )
                }
                className="h-11 w-28 rounded-[10px] border border-[#e7e9e8] p-2.5 text-[13px] outline-none focus:border-[#0F766E]"
              />
              <span className="text-[12px] font-bold text-[#576B66]">
                {t("ed.theme.densityUnit")}
              </span>
            </div>
            <p className="text-[11px] text-[#576B66]">
              {t("ed.theme.densityNote")}
            </p>
          </div>
        ) : null}
      </div>

      {/* Saved themes (max 3, browser-local) */}
      <div className="border-t border-[#e7e9e8] p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[12.5px] font-black">
            {t("ed.theme.savedTitle")}
          </span>
          <span className="text-[11px] font-bold text-[#576B66]">
            {savedThemes.length}/{MAX_SAVED_THEMES}
          </span>
        </div>
        <div className="mb-2 flex gap-2">
          <input
            value={themeName}
            onChange={e => setThemeName(e.target.value)}
            placeholder={t("ed.theme.themeNamePlaceholder")}
            className="h-11 flex-1 rounded-lg border border-[#e7e9e8] px-2.5 text-[12.5px] outline-none focus:border-[#0F766E]"
          />
          <Button
            onClick={saveTheme}
            disabled={savedThemes.length >= MAX_SAVED_THEMES}
            className="h-11 rounded-lg px-3 text-xs font-extrabold"
          >
            {t("ed.theme.saveTheme")}
          </Button>
        </div>
        <div className="space-y-1.5">
          {savedThemes.length === 0 ? (
            <p className="text-[11.5px] text-[#576B66]">
              {t("ed.theme.noSaved")}
            </p>
          ) : null}
          {savedThemes.map(saved => (
            <div
              key={saved.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-[#e7e9e8] px-2.5 py-1.5"
            >
              <span className="truncate text-[12px] font-bold">{saved.name}</span>
              <span className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => restoreTheme(saved)}
                  className="inline-flex min-h-11 items-center rounded-md px-2 text-[11px] font-extrabold text-[#0B5D57] hover:bg-[#f7faf9]"
                >
                  {t("ed.theme.restore")}
                </button>
                <button
                  type="button"
                  onClick={() => deleteTheme(saved.id)}
                  className="inline-flex min-h-11 items-center rounded-md px-2 text-[11px] font-extrabold text-[#b03a2e] hover:bg-[#f7faf9]"
                >
                  {t("ed.theme.delete")}
                </button>
              </span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[10.5px] text-[#576B66]">
          {t("ed.theme.savedNote")}
        </p>
      </div>
    </div>
  );
}
