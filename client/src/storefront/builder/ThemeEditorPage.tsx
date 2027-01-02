import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ColorField } from "@/storefront/editor/ColorField";
import { Link } from "wouter";
import { toast } from "sonner";
import { ArrowRight, Loader2, Rocket, RotateCcw, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { ModernStorefront } from "@/storefront/ModernStorefront";
import { MinimalStorefront } from "@/storefront/MinimalStorefront";
import { BoldStorefront } from "@/storefront/BoldStorefront";
import { BoutiqueStorefront } from "@/storefront/BoutiqueStorefront";
import { ShowcaseStorefront } from "@/storefront/ShowcaseStorefront";
import { LuxuryMinimalStorefront } from "@/storefront/LuxuryMinimalStorefront";
import { AthleticEditorialStorefront } from "@/storefront/AthleticEditorialStorefront";
import { TechShowcaseStorefront } from "@/storefront/TechShowcaseStorefront";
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

const CATEGORIES: Array<{ id: Category; label: string; icon: string }> = [
  { id: "colors", label: "الألوان", icon: "◐" },
  { id: "typography", label: "الطباعة", icon: "Aa" },
  { id: "radius", label: "الحواف", icon: "◜" },
  { id: "spacing", label: "المسافات", icon: "↔" },
  { id: "layout", label: "التخطيط", icon: "▭" },
  { id: "borders", label: "الحدود", icon: "▤" },
  { id: "effects", label: "الظلال والتأثيرات", icon: "✷" },
  { id: "density", label: "الكثافة", icon: "≣" },
];

const COLOR_FIELDS: Array<{ token: string; label: string }> = [
  { token: "--sf-color-primary", label: "اللون الأساسي" },
  { token: "--sf-color-primary-hover", label: "الأساسي (عند المرور)" },
  { token: "--sf-color-background", label: "الخلفية" },
  { token: "--sf-color-surface", label: "السطح" },
  { token: "--sf-color-text", label: "النص" },
  { token: "--sf-color-text-muted", label: "النص الباهت" },
  { token: "--sf-color-accent", label: "التمييز" },
];
const FONT_OPTIONS = ["Cairo", "Tajawal", "Rubik"];

type Ctrl = {
  group: string;
  token: string;
  label: string;
  type: "px" | "ms" | "select";
  options?: Array<{ value: string; label: string }>;
};
const CONTROLS: Record<Category, Ctrl[]> = {
  colors: [],
  typography: [],
  radius: [],
  spacing: [
    { group: "spacing", token: "--sf-space-section", label: "المسافة الرأسية بين الأقسام (px)", type: "px" },
  ],
  layout: [
    { group: "layout", token: "--sf-container-max", label: "أقصى عرض للمحتوى (px)", type: "px" },
  ],
  borders: [
    { group: "borders", token: "--sf-border-width-base", label: "سماكة حدود الأقسام (px)", type: "px" },
    {
      group: "borders",
      token: "--sf-border-style",
      label: "نمط الحدود",
      type: "select",
      options: [
        { value: "solid", label: "متصل" },
        { value: "dashed", label: "متقطع" },
      ],
    },
  ],
  effects: [
    {
      group: "shadows",
      token: "--sf-shadow-soft",
      label: "ظل الأقسام",
      type: "select",
      options: [
        { value: "none", label: "بدون" },
        { value: "0 8px 24px rgba(12,42,38,0.10)", label: "ناعم" },
        { value: "0 20px 44px rgba(12,42,38,0.22)", label: "قوي" },
      ],
    },
    { group: "effects", token: "--sf-effect-transition-base", label: "مدة الانتقال (ms)", type: "ms" },
  ],
  density: [],
};
const DENSITY_PRESETS = [
  { id: "compact", label: "مدمجة", pad: "40px" },
  { id: "comfortable", label: "مريحة", pad: "64px" },
  { id: "spacious", label: "واسعة", pad: "88px" },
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
        toast.error("المسودة تغيّرت من مكان آخر — لم يُنشر.");
        return;
      }
      if (!saved.version) {
        toast.error("تعذّر تحديد نسخة المسودة للنشر. أعد المحاولة.");
        return;
      }
      setBaseVersion(saved.version);
      setDirty(false);
      const res = await publish.mutateAsync({
        // Publish exactly the draft version that was just flushed.
        expectedDraftVersion: saved.version,
      });
      toast.success(`تم نشر الثيم — الإصدار ${res.versionNumber}`);
      await utils.storefront.managed.invalidate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تعذّر النشر.");
    }
  };
  const doRollback = async (versionNumber: number) => {
    try {
      const res = await rollback.mutateAsync({ versionNumber });
      toast.success(`تم التراجع — الإصدار ${res.versionNumber}`);
      if (res.draftConflict) {
        toast.message(
          "المسودة تغيّرت من تبويب آخر، فلم نكتب فوقها. حُمّلت أحدث مسودة."
        );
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
      toast.error(e instanceof Error ? e.message : "تعذّر التراجع.");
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
          <p className="text-[15px] font-black">لا توجد مسودة قالب بعد. اختر قالبًا وفعّله أولًا.</p>
          <Link href="/templates">
            <Button className="mt-4">فتح القوالب</Button>
          </Link>
        </div>
      </div>
    );
  }

  const storeName = "المتجر";
  const preview = (
    <div data-sf-root style={previewStyle} className="pointer-events-none">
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
      ) : templateKey === "athletic-editorial" ? (
        <AthleticEditorialStorefront config={baseConfig} storeName={storeName} allowDemo />
      ) : templateKey === "tech-showcase" ? (
        <TechShowcaseStorefront config={baseConfig} storeName={storeName} allowDemo />
      ) : (
        <ModernStorefront config={baseConfig} storeName={storeName} />
      )}
    </div>
  );

  const pairs: Array<[string, string, string]> = [
    ["النص على الخلفية", effective("--sf-color-text"), effective("--sf-color-background")],
    ["نص الزر على الأساسي", effective("--sf-color-primary-foreground") || "#FFFFFF", effective("--sf-color-primary")],
    ["التمييز على الخلفية", effective("--sf-color-accent"), effective("--sf-color-background")],
    ["الأساسي على الخلفية", effective("--sf-color-primary"), effective("--sf-color-background")],
  ];

  const unimplemented = (
    <p className="rounded-xl bg-[#f7faf9] p-3 text-[11.5px] leading-6 text-[#576B66]">
      واجهة تحرير هذه الفئة لم تُبنَ بعد. المتاح الآن: الألوان، الطباعة (خط
      العناوين)، والحواف.
    </p>
  );

  return (
    <div dir="rtl" className="flex h-screen flex-col bg-[#f4f1ea] text-[#0C2A26]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e7e9e8] bg-white px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <Link
            href="/store/builder"
            className="inline-flex min-h-11 items-center gap-1.5 text-[12.5px] font-extrabold text-[#576B66]"
          >
            <ArrowRight className="size-4" /> رجوع
          </Link>
          <span className="text-[14px] font-black">محرّر ثيم المتجر</span>
          <span className="rounded-full bg-[#e4f3ef] px-2.5 py-1 text-[11px] font-bold text-[#0B5D57]">
            القالب: {templateKey}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#576B66]">
            <span className={`size-2 rounded-full ${dirty ? "bg-[#d97706]" : "bg-[#0F766E]"}`} />
            {saving ? "جارٍ الحفظ…" : dirty ? "غير محفوظ" : "محفوظ"}
          </span>
          <Button
            variant="outline"
            onClick={() => {
              setTheme({});
              setDirty(true);
            }}
            className="h-11 gap-1.5 rounded-lg px-3 text-xs font-extrabold"
          >
            <RotateCcw className="size-4" /> إعادة تعيين
          </Button>
          <Button
            onClick={doPublish}
            disabled={publish.isPending || conflict !== null}
            className="h-11 gap-1.5 rounded-lg px-3 text-xs font-extrabold"
          >
            <Rocket className="size-4" /> نشر
          </Button>
          {managed.data?.published ? (
            <span className="rounded-full bg-[#e4f3ef] px-2.5 py-1 text-[11px] font-bold text-[#0B5D57]">
              منشور: v{managed.data.published.versionNumber}
            </span>
          ) : null}
        </div>
      </div>

      {conflict !== null ? (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FEF3E2] px-3.5 py-2 text-[12.5px] font-bold text-[#8A4B00]">
          <span>
            المسودة تغيّرت من مكان آخر (نسخة {conflict}). أوقفنا الحفظ التلقائي
            ولم نكتب فوق النسخة الأحدث.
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
            تحميل الأحدث
          </Button>
        </div>
      ) : null}
      {templateKey === "bold" ? (
        <div className="bg-[#f7faf9] px-3.5 py-2 text-[11.5px] text-[#576B66]">
          ملاحظة: خلفيات Bold الداكنة (الهيرو/الترويسة/التذييل) جزء ثابت من هوية
          القالب ولا تتغيّر مع توكن «الخلفية».
        </div>
      ) : null}

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[280px_1fr_340px]">
        {/* Categories (RTL start / right) */}
        <aside className="hidden min-h-0 flex-col overflow-hidden border-inline-start border-[#e7e9e8] bg-white lg:flex">
          <div className="border-b border-[#e7e9e8] px-3.5 py-3 text-[13.5px] font-black">
            فئات الثيم
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {CATEGORIES.map(c => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`flex min-h-11 w-full items-center gap-2.5 border-b border-[#f1f3f2] px-3.5 py-3 text-right text-[13px] font-bold ${
                  category === c.id ? "bg-[#e4f3ef] text-[#0B5D57]" : "text-[#2F433F]"
                }`}
              >
                <span className="grid size-6 place-items-center rounded-lg bg-[#f1f3f2] text-[12px]">
                  {c.icon}
                </span>
                {c.label}
              </button>
            ))}
          </div>
        </aside>

        {/* Live preview (center) */}
        <main className="min-h-0 overflow-auto p-4">
          <p className="mb-3 text-center text-[11.5px] font-bold text-[#576B66]">
            معاينة حيّة (المسودة)
          </p>
          <div className="mx-auto max-w-[900px] overflow-hidden rounded-[18px] border border-[#e7e9e8] shadow-[0_24px_60px_-40px_rgba(12,42,38,0.5)]">
            {preview}
          </div>
        </main>

        {/* Controls (RTL end / left) */}
        <aside className="min-h-0 overflow-y-auto border-inline-end border-[#e7e9e8] bg-white">
          <div className="border-b border-[#e7e9e8] px-3.5 py-3 text-[13.5px] font-black">
            {CATEGORIES.find(c => c.id === category)?.label}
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
                        {field.label}
                      </label>
                      <ColorField
                        value={value}
                        onChange={next => setColor(field.token, next)}
                        defaultValue={defaults[field.token]}
                        ariaLabel={field.label}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="border-y border-[#e7e9e8] px-3.5 py-3 text-[12.5px] font-black">
                نسبة التباين (WCAG AA)
              </div>
              <div className="space-y-2 p-3.5">
                {pairs.map(([label, a, b]) => {
                  if (!HEX.test(a) || !HEX.test(b)) return null;
                  const ratio = contrast(a, b);
                  const ok = ratio >= 4.5;
                  return (
                    <div key={label} className="flex items-center justify-between gap-2 text-[12px]">
                      <span>{label}</span>
                      <span className="flex items-center gap-2">
                        <b>{ratio.toFixed(2)}:1</b>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${
                            ok ? "bg-[#e4f3ef] text-[#0B5D57]" : "bg-[#fdeaea] text-[#B03A2E]"
                          }`}
                        >
                          {ok ? "AA ✓" : "تحذير <4.5"}
                        </span>
                      </span>
                    </div>
                  );
                })}
                <p className="pt-1 text-[11px] text-[#576B66]">التحذير بصري فقط ولا يمنع الحفظ.</p>
              </div>
            </>
          ) : null}

          {category === "typography" ? (
            <div className="space-y-3 p-3.5">
              <label className="mb-1.5 block text-[11.5px] font-bold text-[#576B66]">
                خط العناوين
              </label>
              <select
                value={fontFamilies["--sf-font-heading"] ?? ""}
                onChange={e => setFont(e.target.value)}
                className="h-11 w-full rounded-[10px] border border-[#e7e9e8] bg-white px-2 text-[13px] font-bold"
              >
                <option value="">افتراضي القالب</option>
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
                انحناء حواف البطاقات (px)
              </label>
              <input
                type="number"
                value={parseInt(radius["--sf-radius-lg"] ?? defaults["--sf-radius-lg"] ?? "22", 10)}
                onChange={e => setRadius("--sf-radius-lg", `${Number(e.target.value) || 0}px`)}
                className="h-10 w-full rounded-[10px] border border-[#e7e9e8] p-2.5 text-[13px] outline-none focus:border-[#0F766E]"
              />
              <p className="text-[11px] text-[#576B66]">
                الحواف مصدرها الوحيد توكن الثيم (لا يوجد إعداد حواف لكل قسم).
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
                        {ctrl.label}
                      </label>
                      <select
                        value={current}
                        onChange={e =>
                          setToken(ctrl.group, ctrl.token, e.target.value || undefined)
                        }
                        className="h-11 w-full rounded-[10px] border border-[#e7e9e8] bg-white px-2 text-[13px] font-bold"
                      >
                        <option value="">افتراضي القالب</option>
                        {(ctrl.options ?? []).map(o => (
                          <option key={o.value} value={o.value}>
                            {o.label}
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
                      {ctrl.label}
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
                تُطبَّق على الأقسام مباشرةً؛ وعند غياب القيمة يبقى مظهر القالب كما هو.
              </p>
            </div>
          ) : null}

          {category === "density" ? (
            <div className="space-y-3 p-3.5">
              <label className="mb-1.5 block text-[11.5px] font-bold text-[#576B66]">
                الكثافة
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
                      {d.label}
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
                  px (نفس رقم فئة «المسافات»)
                </span>
              </div>
              <p className="text-[11px] text-[#576B66]">
                الكثافة تُطبَّق حاليًا كمسافة رأسية للأقسام؛ وربطها الكامل بالمسافات
                يبقى مشروعًا منفصلًا.
              </p>
            </div>
          ) : null}

          {/* Version history + rollback */}
          <div className="border-y border-[#e7e9e8] px-3.5 py-3 text-[12.5px] font-black">
            سجل الإصدارات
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
                  <Undo2 className="size-3.5" /> تراجع
                </Button>
              </div>
            ))}
            {!managed.data?.versions.length ? (
              <p className="text-[12px] text-[#576B66]">لا توجد إصدارات منشورة بعد.</p>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
