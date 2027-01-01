import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ColorField } from "@/storefront/editor/ColorField";
import { Link } from "wouter";
import { toast } from "sonner";
import { ArrowRight, Loader2, Rocket, RotateCcw, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/i18n/LanguageContext";
import { ModernStorefront } from "@/storefront/ModernStorefront";
import { MinimalStorefront } from "@/storefront/MinimalStorefront";
import { BoldStorefront } from "@/storefront/BoldStorefront";
import { BoutiqueStorefront } from "@/storefront/BoutiqueStorefront";
import { ShowcaseStorefront } from "@/storefront/ShowcaseStorefront";
import { LuxuryMinimalStorefront } from "@/storefront/LuxuryMinimalStorefront";
import {
  applyThemeColorChange,
  resolveStorefrontTokens,
} from "@shared/storefront/themeResolve";
import { validateStorefrontThemeConfig } from "@shared/storefront/themeSchema";
import { templateDefaultTokens } from "@/storefront/themeDefaults";
import type { StorefrontConfig } from "@shared/storefront/storefrontConfig";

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
  { token: "--sf-color-background", labelKey: "ed.theme.color.background" },
  { token: "--sf-color-surface", labelKey: "ed.theme.color.surface" },
  { token: "--sf-color-text", labelKey: "ed.themeEditor.colorText" },
  { token: "--sf-color-text-muted", labelKey: "ed.theme.color.textMuted" },
  { token: "--sf-color-accent", labelKey: "ed.theme.color.accent" },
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

export default function ThemeEditorPage() {
  const { t } = useLanguage();
  const managed = trpc.storefront.managed.useQuery();
  trpc.products.publicList.useQuery();
  const saveDraft = trpc.storefront.saveDraft.useMutation();
  const publish = trpc.storefront.publish.useMutation();
  const rollback = trpc.storefront.rollback.useMutation();
  const utils = trpc.useUtils();

  const [baseConfig, setBaseConfig] = useState<StorefrontConfig | null>(null);
  const [theme, setTheme] = useState<Record<string, unknown>>({});
  const [baseVersion, setBaseVersion] = useState(0);
  const [conflict, setConflict] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [category, setCategory] = useState<Category>("colors");
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current || !managed.data?.draft?.config) return;
    setBaseConfig(managed.data.draft.config);
    setTheme((managed.data.draft.config.theme ?? {}) as Record<string, unknown>);
    setBaseVersion(managed.data.draft.version ?? 0);
    initialized.current = true;
  }, [managed.data]);

  const templateKey = baseConfig?.templateKey ?? "modern";
  const defaults = templateDefaultTokens(templateKey);
  const colors = (theme.colors ?? {}) as Record<string, string>;
  const radius = (theme.radius ?? {}) as Record<string, string>;
  const fontFamilies = (theme.fontFamilies ?? {}) as Record<string, string>;
  const spacingTokens = (theme.spacing ?? {}) as Record<string, string>;
  const spacingPad = spacingTokens["--sf-space-section"] ?? "";
  const effective = (token: string) => colors[token] ?? defaults[token] ?? "#000000";

  const previewStyle = useMemo(
    () =>
      resolveStorefrontTokens(templateKey, theme) as unknown as CSSProperties,
    [templateKey, theme]
  );

  const patchTheme = (patch: Record<string, unknown>) => {
    setTheme(prev => ({ ...prev, ...patch }));
    setDirty(true);
  };
  const setColor = (token: string, value: string) =>
    patchTheme({ colors: applyThemeColorChange(colors, token, value) });
  const setRadius = (token: string, value: string) =>
    patchTheme({ radius: { ...radius, [token]: value } });
  const setFont = (value: string) =>
    patchTheme({ fontFamilies: { ...fontFamilies, "--sf-font-heading": value } });
  const setToken = (group: string, token: string, value?: string) => {
    const current = { ...((theme[group] as Record<string, string>) ?? {}) };
    if (!value) delete current[token];
    else current[token] = value;
    patchTheme({ [group]: current });
  };

  useEffect(() => {
    if (!baseConfig || !dirty || conflict !== null) return;
    const handle = setTimeout(async () => {
      try {
        setSaving(true);
        const valid = validateStorefrontThemeConfig(theme);
        const res = await saveDraft.mutateAsync({
          config: { ...baseConfig, theme: valid.ok ? valid.data : {} },
          expectedVersion: baseVersion,
        });
        if (res.conflict) setConflict(res.currentVersion ?? 0);
        else {
          setBaseVersion(res.version ?? baseVersion);
          setDirty(false);
        }
      } catch {
        /* retry */
      } finally {
        setSaving(false);
      }
    }, 1000);
    return () => clearTimeout(handle);
  }, [theme, dirty, conflict, baseVersion, baseConfig, saveDraft]);

  const doPublish = async () => {
    if (!baseConfig) return;
    try {
      // Flush the current draft first, otherwise Publish would publish an older
      // saved draft (e.g. when clicked before the 1s autosave completes).
      const valid = validateStorefrontThemeConfig(theme);
      const payload = { ...baseConfig, theme: valid.ok ? valid.data : {} };
      const saved = await saveDraft.mutateAsync({
        config: payload,
        expectedVersion: baseVersion,
      });
      if (saved.conflict) {
        setConflict(saved.currentVersion ?? 0);
        toast.error(t("ed.builder.publishConflict"));
        return;
      }
      if (!saved.version) {
        toast.error(t("ed.builder.publishVersionError"));
        return;
      }
      setBaseVersion(saved.version);
      setDirty(false);
      const res = await publish.mutateAsync({
        // Publish exactly the draft version that was just flushed.
        expectedDraftVersion: saved.version,
      });
      toast.success(t("ed.themeEditor.published", { version: res.versionNumber }));
      await utils.storefront.managed.invalidate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("ed.draft.publishError"));
    }
  };
  const doRollback = async (versionNumber: number) => {
    try {
      const res = await rollback.mutateAsync({ versionNumber });
      toast.success(t("ed.themeEditor.rollbackDone", { version: res.versionNumber }));
      if (res.draftConflict) {
        toast.message(t("ed.builder.rollbackConflict"));
        const fresh = await managed.refetch();
        if (fresh.data?.draft?.config) {
          setBaseConfig(fresh.data.draft.config);
          setTheme(
            (fresh.data.draft.config.theme ?? {}) as Record<string, unknown>
          );
        }
        setBaseVersion(fresh.data?.draft?.version ?? 0);
        setConflict(null);
        setDirty(false);
      } else {
        if (res.config) {
          setBaseConfig(res.config);
          setTheme((res.config.theme ?? {}) as Record<string, unknown>);
          setDirty(false);
        }
        setBaseVersion(res.draftVersion ?? baseVersion);
      }
      await utils.storefront.managed.invalidate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("ed.draft.rollbackError"));
    }
  };

  if (managed.isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f4f1ea]">
        <Loader2 className="size-8 animate-spin text-[#0F766E]" />
      </div>
    );
  }
  if (!baseConfig) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f4f1ea] px-6 text-center">
        <div>
          <p className="text-[15px] font-black">{t("ed.page.noDraft")}</p>
          <Link href="/templates">
            <Button className="mt-4">{t("ed.page.openTemplates")}</Button>
          </Link>
        </div>
      </div>
    );
  }

  const storeName = t("ed.page.storeFallback");
  const preview = (
    <div data-sf-root dir="rtl" style={previewStyle} className="pointer-events-none">
      {templateKey === "minimal" ? (
        <MinimalStorefront config={baseConfig} storeName={storeName} />
      ) : templateKey === "bold" ? (
        <BoldStorefront config={baseConfig} storeName={storeName} />
      ) : templateKey === "boutique" ? (
        <BoutiqueStorefront config={baseConfig} storeName={storeName} />
      ) : templateKey === "showcase" ? (
        <ShowcaseStorefront config={baseConfig} storeName={storeName} allowDemo />
      ) : templateKey === "luxury-minimal" ? (
        <LuxuryMinimalStorefront config={baseConfig} storeName={storeName} allowDemo />
      ) : (
        <ModernStorefront config={baseConfig} storeName={storeName} />
      )}
    </div>
  );

  const pairs: Array<[string, string, string]> = [
    ["ed.theme.pair.textBg", effective("--sf-color-text"), effective("--sf-color-background")],
    ["ed.theme.pair.buttonText", effective("--sf-color-primary-foreground") || "#FFFFFF", effective("--sf-color-primary")],
    ["ed.theme.pair.accentBg", effective("--sf-color-accent"), effective("--sf-color-background")],
    ["ed.theme.pair.primaryBg", effective("--sf-color-primary"), effective("--sf-color-background")],
  ];

  const unimplemented = (
    <p className="rounded-xl bg-[#f7faf9] p-3 text-[11.5px] leading-6 text-[#576B66]">
      {t("ed.themeEditor.unimplemented")}
    </p>
  );

  return (
    <div className="flex h-screen flex-col bg-[#f4f1ea] text-[#0C2A26]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e7e9e8] bg-white px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <Link
            href="/store/builder"
            className="inline-flex min-h-11 items-center gap-1.5 text-[12.5px] font-extrabold text-[#576B66]"
          >
            <ArrowRight className="size-4" /> {t("ed.page.back")}
          </Link>
          <span className="text-[14px] font-black">
            {t("ed.themeEditor.title")}
          </span>
          <span className="rounded-full bg-[#e4f3ef] px-2.5 py-1 text-[11px] font-bold text-[#0B5D57]">
            {t("ed.page.templateBadge", { key: templateKey })}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#576B66]">
            <span className={`size-2 rounded-full ${dirty ? "bg-[#d97706]" : "bg-[#0F766E]"}`} />
            {saving
              ? t("ed.page.saving")
              : dirty
                ? t("ed.page.unsaved")
                : t("ed.page.saved")}
          </span>
          <Button
            variant="outline"
            onClick={() => {
              setTheme({});
              setDirty(true);
            }}
            className="h-11 gap-1.5 rounded-lg px-3 text-xs font-extrabold"
          >
            <RotateCcw className="size-4" /> {t("ed.themeEditor.reset")}
          </Button>
          <Button
            onClick={doPublish}
            disabled={publish.isPending || conflict !== null}
            className="h-11 gap-1.5 rounded-lg px-3 text-xs font-extrabold"
          >
            <Rocket className="size-4" /> {t("ed.page.publish")}
          </Button>
          {managed.data?.published ? (
            <span className="rounded-full bg-[#e4f3ef] px-2.5 py-1 text-[11px] font-bold text-[#0B5D57]">
              {t("ed.page.publishedVersion", {
                n: managed.data.published.versionNumber,
              })}
            </span>
          ) : null}
        </div>
      </div>

      {conflict !== null ? (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FEF3E2] px-3.5 py-2 text-[12.5px] font-bold text-[#8A4B00]">
          <span>
            {t("ed.themeEditor.conflict", { version: conflict })}
          </span>
          <Button
            variant="outline"
            className="h-11 rounded-lg text-xs"
            onClick={async () => {
              const fresh = await managed.refetch();
              if (fresh.data?.draft?.config) {
                setBaseConfig(fresh.data.draft.config);
                setTheme(
                  (fresh.data.draft.config.theme ?? {}) as Record<string, unknown>
                );
              }
              setBaseVersion(fresh.data?.draft?.version ?? 0);
              setConflict(null);
              setDirty(false);
            }}
          >
            {t("ed.page.reloadLatest")}
          </Button>
        </div>
      ) : null}
      {templateKey === "bold" ? (
        <div className="bg-[#f7faf9] px-3.5 py-2 text-[11.5px] text-[#576B66]">
          {t("ed.themeEditor.boldNote")}
        </div>
      ) : null}

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[280px_1fr_340px]">
        {/* Categories (RTL start / right) */}
        <aside className="hidden min-h-0 flex-col overflow-hidden border-inline-start border-[#e7e9e8] bg-white lg:flex">
          <div className="border-b border-[#e7e9e8] px-3.5 py-3 text-[13.5px] font-black">
            {t("ed.themeEditor.categoriesTitle")}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {CATEGORIES.map(c => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`flex min-h-11 w-full items-center gap-2.5 border-b border-[#f1f3f2] px-3.5 py-3 text-end text-[13px] font-bold ${
                  category === c.id ? "bg-[#e4f3ef] text-[#0B5D57]" : "text-[#2F433F]"
                }`}
              >
                <span className="grid size-6 place-items-center rounded-lg bg-[#f1f3f2] text-[12px]">
                  {c.icon}
                </span>
                {t(c.labelKey)}
              </button>
            ))}
          </div>
        </aside>

        {/* Live preview (center) */}
        <main className="min-h-0 overflow-auto p-4">
          <p className="mb-3 text-center text-[11.5px] font-bold text-[#576B66]">
            {t("ed.themeEditor.livePreview")}
          </p>
          <div className="mx-auto max-w-[900px] overflow-hidden rounded-[18px] border border-[#e7e9e8] shadow-[0_24px_60px_-40px_rgba(12,42,38,0.5)]">
            {preview}
          </div>
        </main>

        {/* Controls (RTL end / left) */}
        <aside className="min-h-0 overflow-y-auto border-inline-end border-[#e7e9e8] bg-white">
          <div className="border-b border-[#e7e9e8] px-3.5 py-3 text-[13.5px] font-black">
            {CATEGORIES.find(c => c.id === category)
              ? t(CATEGORIES.find(c => c.id === category)!.labelKey)
              : ""}
          </div>

          {category === "colors" ? (
            <>
              <div className="space-y-3 p-3.5">
                {COLOR_FIELDS.map(field => {
                  const value = effective(field.token);
                  const safe = HEX.test(value) ? value : "#000000";
                  return (
                    <div key={field.token}>
                      <label className="mb-1.5 block text-[11.5px] font-bold text-[#576B66]">
                        {t(field.labelKey)}
                      </label>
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
              <label className="mb-1.5 block text-[11.5px] font-bold text-[#576B66]">
                {t("ed.theme.headingFont")}
              </label>
              <select
                value={fontFamilies["--sf-font-heading"] ?? ""}
                onChange={e => setFont(e.target.value)}
                className="h-11 w-full rounded-[10px] border border-[#e7e9e8] bg-white px-2 text-[13px] font-bold"
              >
                <option value="">{t("ed.settings.defaultTemplate")}</option>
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
              <label className="mb-1.5 block text-[11.5px] font-bold text-[#576B66]">
                {t("ed.theme.radiusCards")}
              </label>
              <input
                type="number"
                value={parseInt(radius["--sf-radius-lg"] ?? defaults["--sf-radius-lg"] ?? "22", 10)}
                onChange={e => setRadius("--sf-radius-lg", `${Number(e.target.value) || 0}px`)}
                className="h-10 w-full rounded-[10px] border border-[#e7e9e8] p-2.5 text-[13px] outline-none focus:border-[#0F766E]"
              />
              <p className="text-[11px] text-[#576B66]">
                {t("ed.theme.radiusNote")}
              </p>
            </div>
          ) : null}

          {["spacing", "layout", "borders", "effects"].includes(category) ? (
            <div className="space-y-3 p-3.5">
              {CONTROLS[category].map(ctrl => {
                const current =
                  ((theme[ctrl.group] as Record<string, string>) ?? {})[ctrl.token] ?? "";
                if (ctrl.type === "select") {
                  return (
                    <div key={ctrl.token}>
                      <label className="mb-1.5 block text-[11.5px] font-bold text-[#576B66]">
                        {t(ctrl.labelKey)}
                      </label>
                      <select
                        value={current}
                        onChange={e =>
                          setToken(ctrl.group, ctrl.token, e.target.value || undefined)
                        }
                        className="h-11 w-full rounded-[10px] border border-[#e7e9e8] bg-white px-2 text-[13px] font-bold"
                      >
                        <option value="">{t("ed.settings.defaultTemplate")}</option>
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
                  <div key={ctrl.token}>
                    <label className="mb-1.5 block text-[11.5px] font-bold text-[#576B66]">
                      {t(ctrl.labelKey)}
                    </label>
                    <input
                      type="number"
                      value={current ? parseInt(current, 10) : ""}
                      onChange={e =>
                        setToken(
                          ctrl.group,
                          ctrl.token,
                          e.target.value ? `${Number(e.target.value)}${unit}` : undefined
                        )
                      }
                      className="h-10 w-full rounded-[10px] border border-[#e7e9e8] p-2.5 text-[13px] outline-none focus:border-[#0F766E]"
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
              <label className="mb-1.5 block text-[11.5px] font-bold text-[#576B66]">
                {t("ed.theme.densityLabel")}
              </label>
              <div className="inline-flex rounded-[10px] bg-[#f1f3f2] p-1">
                {DENSITY_PRESETS.map(d => {
                  const active =
                    ((theme.spacing as Record<string, string>) ?? {})[
                      "--sf-space-section"
                    ] === d.pad;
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
              {/* Synced with density: same token, shown together so the change is
                  visible immediately in both controls. */}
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
                  className="h-10 w-28 rounded-[10px] border border-[#e7e9e8] p-2.5 text-[13px] outline-none focus:border-[#0F766E]"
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

          {/* Version history + rollback */}
          <div className="border-y border-[#e7e9e8] px-3.5 py-3 text-[12.5px] font-black">
            {t("ed.builder.historyTitle")}
          </div>
          <div className="space-y-2 p-3.5">
            {(managed.data?.versions ?? []).slice(0, 8).map(v => (
              <div
                key={v.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#e7e9e8] p-2.5"
              >
                <span className="text-[12px] font-bold">v{v.versionNumber}</span>
                <Button
                  variant="outline"
                  onClick={() => doRollback(v.versionNumber)}
                  disabled={rollback.isPending}
                  className="h-11 gap-1 rounded-lg px-2.5 text-[11px] font-extrabold"
                >
                  <Undo2 className="size-3.5" /> {t("ed.page.undo")}
                </Button>
              </div>
            ))}
            {!managed.data?.versions.length ? (
              <p className="text-[12px] text-[#576B66]">
                {t("ed.builder.noVersions")}
              </p>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
