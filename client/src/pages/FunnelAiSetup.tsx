import { useAuth } from "@/_core/hooks/useAuth";
import { EmptyState } from "@/components/EmptyState";
import { PageIntro } from "@/components/PageIntro";
import { Button } from "@/components/ui/button";
import type {
  LandingAngleValue,
  LandingFrameworkValue,
} from "@/lib/landingLabels";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/i18n/LanguageContext";
import { localeToTag } from "@/i18n/locales";
import {
  ANGLE_VALUES,
  FRAMEWORK_VALUES,
  angleDescription,
  angleLabel,
  frameworkName,
  frameworkTagline,
  pageLengthCopy,
  pageLengthLabel,
} from "@/i18n/funnelLabels";
import {
  ArrowRight,
  Check,
  ChevronDown,
  FileText,
  Flame,
  Image as ImageIcon,
  Loader2,
  MessageSquareText,
  Package,
  Palette,
  Settings2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

type PageLength = "short" | "medium" | "long";
type SetupStage = "brief" | "settings";

const lengths: Array<{
  value: PageLength;
  icon: typeof Flame;
}> = [
  { value: "short", icon: Flame },
  { value: "medium", icon: Palette },
  { value: "long", icon: FileText },
];

const frameworkIcons: Record<LandingFrameworkValue, typeof Flame> = {
  AIDA: Sparkles,
  PAS: Flame,
  BAB: Palette,
};

const fieldClass =
  "w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10";

export default function FunnelAiSetup() {
  const { t, locale } = useLanguage();
  const [, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const productsQuery = trpc.products.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const products = useMemo(
    () =>
      (productsQuery.data ?? []).filter(
        (product): product is NonNullable<typeof product> => Boolean(product)
      ),
    [productsQuery.data]
  );
  const [stage, setStage] = useState<SetupStage>("brief");
  const [framework, setFramework] = useState<LandingFrameworkValue>("AIDA");
  const [angle, setAngle] = useState<LandingAngleValue | "">("");
  const [productId, setProductId] = useState("");
  const [length, setLength] = useState<PageLength>("short");
  const [pageLocale, setPageLocale] = useState("dz-ar");
  const [notes, setNotes] = useState("");
  const [settings, setSettings] = useState({
    slug: "",
    delivery: "",
    metaPixel: "",
    tiktokPixel: "",
    snapchatPixel: "",
    thankYou: "",
  });
  const selectedProduct = products.find(
    product => String(product.id) === productId
  );
  const selectedFramework = framework;
  const createDraft = trpc.landings.createAiDraft.useMutation({
    onSuccess: page => {
      toast.success(t("funnelAi.savedToast"));
      window.open(
        `/funnels/ai/preview/${page.id}`,
        "_blank",
        "noopener,noreferrer"
      );
    },
    onError: error => toast.error(error.message),
  });

  const generate = () => {
    if (!selectedProduct) return;
    createDraft.mutate({
      productId: selectedProduct.id,
      pageLength: length,
      locale: pageLocale as "dz-ar" | "ar" | "fr-dz",
      notes: notes || undefined,
      settings: {
        ...settings,
        payment: "cod",
        framework,
        ...(angle ? { angle } : {}),
      },
    });
  };

  const brief = (
    <div className="space-y-8 p-5 sm:p-7">
      <section>
        <p className="mb-3 text-sm font-extrabold text-[#1F2A25]">
          {t("funnelAi.chooseFramework")}
        </p>
        <div
          role="group"
          aria-label={t("funnelAi.chooseFramework")}
          className="grid gap-3 sm:grid-cols-3"
        >
          {FRAMEWORK_VALUES.map(value => {
            const Icon = frameworkIcons[value];
            const active = framework === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setFramework(value)}
                className={`btn-press rounded-2xl border p-4 text-start transition duration-200 ${
                  active
                    ? "border-[var(--brand)] bg-[var(--brand-soft)] shadow-soft"
                    : "border-[#E7E9E2] bg-white hover:border-[#BFD3C8] hover:shadow-soft"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`grid size-10 place-items-center rounded-xl shadow-soft ${
                      active
                        ? "bg-[var(--brand)] text-white"
                        : "bg-white text-[var(--brand)]"
                    }`}
                  >
                    <Icon className="size-5" />
                  </span>
                  <span
                    aria-hidden={!active}
                    className={`grid size-5 place-items-center rounded-full border transition ${
                      active
                        ? "border-[var(--brand)] bg-[var(--brand)] text-white animate-check-pop"
                        : "border-[#D8DCD0] bg-white text-transparent"
                    }`}
                  >
                    <Check className="size-3" />
                  </span>
                </div>
                <p className="mt-3 text-sm font-extrabold text-[#1F2A25]">
                  {frameworkName(t, value)}
                </p>
                <p className="mt-1 text-xs leading-5 text-[#79837D]">
                  {frameworkTagline(t, value)}
                </p>
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <label
          htmlFor="landing-angle"
          className="mb-3 block text-sm font-extrabold text-[#1F2A25]"
        >
          {t("funnelAi.chooseAngle")}{" "}
          <span className="font-normal text-[#8A938D]">
            {t("funnelAi.optional")}
          </span>
        </label>
        <select
          id="landing-angle"
          aria-label={t("funnelAi.chooseAngle")}
          value={angle}
          onChange={event =>
            setAngle(event.target.value as LandingAngleValue | "")
          }
          className={`h-12 font-bold ${fieldClass}`}
        >
          <option value="">{t("funnelAi.angleAuto")}</option>
          {ANGLE_VALUES.map(value => (
            <option key={value} value={value}>
              {angleLabel(t, value)} — {angleDescription(t, value)}
            </option>
          ))}
        </select>
        <p className="mt-2 text-xs leading-6 text-[#79837D]">
          {angle
            ? t("funnelAi.angleSelected", {
                label: angleLabel(t, angle) ?? "",
                desc: angleDescription(t, angle),
              })
            : t("funnelAi.angleHint")}
        </p>
      </section>
      <section>
        <label className="mb-3 block text-sm font-extrabold text-[#1F2A25]">
          {t("funnelAi.chooseProduct")}
        </label>
        {productsQuery.isLoading ? (
          <div className="grid h-16 place-items-center rounded-xl border border-[#E7E9E2] bg-white">
            <Loader2 className="size-5 animate-spin text-[var(--brand)]" />
          </div>
        ) : products.length ? (
          <div className="relative">
            <select
              aria-label={t("funnelAi.chooseProduct")}
              value={productId}
              onChange={event => setProductId(event.target.value)}
              className="h-12 w-full appearance-none rounded-xl border border-[#E3E1D8] bg-white px-4 pe-12 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
            >
              <option value="">{t("funnelAi.productPlaceholder")}</option>
              {products.map(product => (
                <option key={product.id} value={product.id}>
                  {t("funnelAi.productPrice", {
                    title: product.title,
                    price: `\u2066${new Intl.NumberFormat(
                      localeToTag(locale),
                      { maximumFractionDigits: 2 }
                    ).format(
                      Number(product.price ?? product.variants[0]?.price ?? "0")
                    )} ${t("orders.currency")}\u2069`,
                  })}
                </option>
              ))}
            </select>
              <ChevronDown className="pointer-events-none absolute end-4 top-3.5 size-5 text-[#8A938D]" />
          </div>
        ) : (
          <EmptyState
            icon={Package}
            title={t("funnelAi.noProductsTitle")}
            description={t("funnelAi.noProductsDesc")}
          />
        )}
        {selectedProduct && (
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#D8E4DC] bg-[var(--brand-soft)] p-3 animate-fade-up">
            <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-white text-[var(--brand)] shadow-soft">
              {selectedProduct.images[0]?.url ? (
                <img
                  src={selectedProduct.images[0].url}
                  alt=""
                  className="size-full object-cover"
                />
              ) : (
                <ImageIcon className="size-4" />
              )}
            </span>
            <p className="text-xs font-extrabold text-[#1F2A25]">
              {selectedProduct.title}
              <span className="mt-1 block font-normal text-[#79837D]">
                {t("funnelAi.productReference")}
              </span>
            </p>
          </div>
        )}
      </section>
      <section>
        <p className="mb-3 text-sm font-extrabold text-[#1F2A25]">
          {t("funnelAi.chooseLength")}
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {lengths.map(option => {
            const Icon = option.icon;
            const active = length === option.value;
            return (
              <button
                key={option.value}
                aria-pressed={active}
                onClick={() => setLength(option.value)}
                className={`btn-press rounded-2xl border p-4 text-start transition duration-200 ${active ? "border-[var(--brand)] bg-[var(--brand-soft)] shadow-soft" : "border-[#E7E9E2] bg-white hover:border-[#BFD3C8] hover:shadow-soft"}`}
              >
                <Icon
                  className={`size-5 ${active ? "text-[var(--brand)]" : "text-[#8A938D]"}`}
                />
                <p className="mt-3 text-sm font-extrabold text-[#1F2A25]">
                  {pageLengthLabel(t, option.value)}
                </p>
                <p className="mt-1 text-xs text-[#79837D]">
                  {pageLengthCopy(t, option.value)}
                </p>
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <label className="mb-3 block text-sm font-extrabold text-[#1F2A25]">
          {t("funnelAi.chooseLocale")}
        </label>
        <select
          aria-label={t("funnelAi.chooseLocale")}
          value={pageLocale}
          onChange={event => setPageLocale(event.target.value)}
          className={`h-12 font-bold ${fieldClass}`}
        >
          <option value="dz-ar">{t("funnelAi.locale.dzAr")}</option>
          <option value="ar">{t("funnelAi.locale.ar")}</option>
          <option value="fr-dz">{t("funnelAi.locale.frDz")}</option>
        </select>
      </section>
      <section>
        <label className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#1F2A25]">
          <MessageSquareText className="size-4 text-[var(--brand)]" />
          {t("funnelAi.notesLabel")}
        </label>
        <textarea
          aria-label={t("funnelAi.notesLabel")}
          value={notes}
          maxLength={400}
          onChange={event => setNotes(event.target.value)}
          placeholder={t("funnelAi.notesPlaceholder")}
          className={`min-h-28 bg-[var(--paper)] px-4 py-3 leading-7 ${fieldClass}`}
        />
      </section>
      <div className="border-t border-[#ECEAE0] pt-6 text-center">
        <Button
          disabled={!selectedProduct}
          onClick={() => setStage("settings")}
          className="btn-press h-12 rounded-xl bg-[var(--brand)] px-7 font-extrabold shadow-cta hover:bg-[var(--brand-strong)]"
        >
          <Settings2 className="ms-2 size-4" />
          {t("funnelAi.continue")}
        </Button>
      </div>
    </div>
  );

  const optionalSettings = (
    <div className="space-y-7 p-5 sm:p-7">
      <div className="flex items-center gap-3 rounded-2xl border border-[#D8E4DC] bg-[var(--brand-soft)] p-4 text-sm font-bold text-[#1F2A25]">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-[var(--brand)] shadow-soft">
          <Sparkles className="size-4" />
        </span>
        {selectedProduct?.title} ·{" "}
        {t("funnelAi.summarySections", {
          count: length === "short" ? "4" : length === "medium" ? "6" : "8",
        })}{" "}
        {frameworkName(t, selectedFramework)} · {t("funnelAi.cod")}
      </div>
      <section className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm font-extrabold text-[#1F2A25]">
          {t("funnelAi.slug")}{" "}
          <span className="font-normal text-[#8A938D]">
            {t("funnelAi.optional")}
          </span>
          <input
            aria-label={t("funnelAi.slug")}
            value={settings.slug}
            onChange={event =>
              setSettings(current => ({
                ...current,
                slug: event.target.value
                  .toLowerCase()
                  .replace(/[^a-z0-9-]/g, "-"),
              }))
            }
            placeholder={t("funnelAi.slugPlaceholder")}
            className={`mt-2 h-11 ${fieldClass}`}
          />
        </label>
        <label className="text-sm font-extrabold text-[#1F2A25]">
          {t("funnelAi.delivery")}{" "}
          <span className="font-normal text-[#8A938D]">
            {t("funnelAi.optional")}
          </span>
          <select
            aria-label={t("funnelAi.deliveryAria")}
            value={settings.delivery}
            onChange={event =>
              setSettings(current => ({
                ...current,
                delivery: event.target.value,
              }))
            }
            className={`mt-2 h-11 ${fieldClass}`}
          >
            <option value="">{t("funnelAi.deliveryLater")}</option>
            <option value="free">{t("funnelAi.deliveryFree")}</option>
            <option value="500">{t("funnelAi.delivery500")}</option>
            <option value="حسب الولاية">
              {t("funnelAi.deliveryWilaya")}
            </option>
          </select>
        </label>
      </section>
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["Meta Pixel", "metaPixel"],
          ["TikTok Pixel", "tiktokPixel"],
          ["Snapchat Pixel", "snapchatPixel"],
        ].map(([label, key]) => (
          <label key={key} className="text-sm font-extrabold text-[#1F2A25]">
            {label}{" "}
            <span className="font-normal text-[#8A938D]">
              {t("funnelAi.optional")}
            </span>
            <input
              aria-label={label}
              value={settings[key as keyof typeof settings]}
              onChange={event =>
                setSettings(current => ({
                  ...current,
                  [key]: event.target.value,
                }))
              }
              className={`mt-2 h-11 ${fieldClass}`}
            />
          </label>
        ))}
      </section>
      <label className="block text-sm font-extrabold text-[#1F2A25]">
        {t("funnelAi.thankYou")}{" "}
        <span className="font-normal text-[#8A938D]">
          {t("funnelAi.optional")}
        </span>
        <input
          aria-label={t("funnelAi.thankYou")}
          value={settings.thankYou}
          onChange={event =>
            setSettings(current => ({
              ...current,
              thankYou: event.target.value,
            }))
          }
          placeholder="/thank-you"
          className={`mt-2 h-11 ${fieldClass}`}
        />
      </label>
      <div className="rounded-2xl border border-[#F0E3CF] bg-[var(--warm-soft)] p-4 text-xs leading-6 text-[#7A5B34]">
        {t("funnelAi.optionalNote")}
      </div>
      <div className="flex flex-wrap justify-center gap-3 border-t border-[#ECEAE0] pt-6">
        <Button
          variant="outline"
          onClick={() => setStage("brief")}
          className="btn-press rounded-xl border-[#D8DCD0] bg-white text-[#1F2A25] hover:bg-[var(--paper)]"
        >
          {t("funnelAi.previous")}
        </Button>
        <Button
          disabled={createDraft.isPending}
          onClick={generate}
          className="btn-press h-12 rounded-xl bg-[var(--brand)] px-7 font-extrabold shadow-cta hover:bg-[var(--brand-strong)]"
        >
          {createDraft.isPending ? (
            <>
              <Loader2 className="ms-2 size-4 animate-spin" />
              {t("funnelAi.creating")}
            </>
          ) : (
            <>
              <Wand2 className="ms-2 size-4" />
              {t("funnelAi.createDraft")}
            </>
          )}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-4xl pb-10">
      <PageIntro
        eyebrow={t("funnelAi.eyebrow")}
        title={
          stage === "brief"
            ? t("funnelAi.titleBrief")
            : t("funnelAi.titleSettings")
        }
        description={
          stage === "brief"
            ? t("funnelAi.descBrief", {
                name: frameworkName(t, selectedFramework),
                tagline: frameworkTagline(t, selectedFramework),
              })
            : t("funnelAi.descSettings")
        }
        action={
          <Button
            variant="outline"
            onClick={() =>
              stage === "settings" ? setStage("brief") : setLocation("/funnels")
            }
            className="btn-press rounded-xl border-[#D8DCD0] bg-white text-[#1F2A25] hover:bg-[var(--paper)]"
          >
            <ArrowRight
              className={`ms-2 size-4 ${locale === "ar" ? "" : "rotate-180"}`}
            />
            {stage === "settings"
              ? t("funnelAi.backSettings")
              : t("funnelAi.backFunnels")}
          </Button>
        }
      />
      <section className="overflow-hidden rounded-[24px] border border-[#E7E9E2] bg-white shadow-soft animate-fade-up">
        <div className="relative overflow-hidden bg-[radial-gradient(circle_at_80%_20%,rgba(222,124,42,.32),transparent_26%),linear-gradient(120deg,var(--brand-strong),var(--brand))] p-6 text-white sm:p-8">
          <p className="text-[10px] font-bold tracking-[.18em] text-[#F2D9B8]">
            AI LANDING STUDIO
          </p>
          <h2 className="mt-2 text-2xl font-extrabold">
            {stage === "brief"
              ? t("funnelAi.heroBrief", {
                  name: frameworkName(t, selectedFramework),
                })
              : t("funnelAi.heroSettings")}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-white/75">
            {t("funnelAi.heroDesc")}
          </p>
        </div>
        {stage === "brief" ? brief : optionalSettings}
      </section>
    </div>
  );
}
