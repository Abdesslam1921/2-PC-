import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import {
  Check,
  Languages,
  LayoutTemplate,
  Link2,
  Loader2,
  Phone,
  Store,
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/i18n/LanguageSwitcher";
import TemplatePreview from "@/components/onboarding/TemplatePreview";
import type { StorefrontTemplateKey } from "@shared/storefront/storefrontConfig";
import "@/styles/auth.css";
import "@/styles/onboarding.css";

const TEMPLATES: Array<{
  key: StorefrontTemplateKey;
  hintKey: string;
}> = [
  { key: "modern", hintKey: "tp.hint.modern" },
  { key: "minimal", hintKey: "tp.hint.minimal" },
  { key: "bold", hintKey: "tp.hint.bold" },
  { key: "boutique", hintKey: "tp.hint.boutique" },
  { key: "showcase", hintKey: "tp.hint.showcase" },
  { key: "luxury-minimal", hintKey: "tp.hint.luxury" },
];

const PLAN_CODES = [
  "free",
  "trial",
  "18k",
  "21k",
  "24k",
  "enterprise",
] as const;
type PlanCode = (typeof PLAN_CODES)[number];

const TEMPLATE_KEYS = TEMPLATES.map(template => template.key);

function isTemplateKey(value: unknown): value is StorefrontTemplateKey {
  return (
    typeof value === "string" &&
    (TEMPLATE_KEYS as readonly string[]).includes(value)
  );
}

function isPlanCode(value: unknown): value is PlanCode {
  return (
    typeof value === "string" && (PLAN_CODES as readonly string[]).includes(value)
  );
}

function templateDisplayName(
  t: (key: string) => string,
  key: StorefrontTemplateKey
): string {
  if (key === "showcase") return t("tp.label.showcase");
  if (key === "luxury-minimal") return "Luxury Minimal";
  return key.charAt(0).toUpperCase() + key.slice(1);
}

export default function Onboarding() {
  const { t, locale } = useLanguage();
  const [, setLocation] = useLocation();
  const auth = useAuth({
    redirectOnUnauthenticated: true,
    redirectPath: "/login",
  });
  const utils = trpc.useUtils();
  const stateQuery = trpc.onboarding.getState.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const saveStep = trpc.onboarding.saveStep.useMutation();
  const complete = trpc.onboarding.complete.useMutation();

  const [hydrated, setHydrated] = useState(false);
  const [step, setStep] = useState(1);
  const [showResume, setShowResume] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [storeLocale, setStoreLocale] = useState<"ar" | "en" | "fr">("ar");
  const [draftSlug, setDraftSlug] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [activityCode, setActivityCode] = useState("");
  const [templateId, setTemplateId] = useState<StorefrontTemplateKey | null>(
    null
  );
  const [selectedPlanCode, setSelectedPlanCode] = useState<PlanCode | null>(
    null
  );
  const [stepError, setStepError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [debouncedSlug, setDebouncedSlug] = useState("");

  useEffect(() => {
    if (!stateQuery.data || hydrated) return;
    const data = stateQuery.data;
    if (data.onboardingStatus === "completed") {
      setLocation("/dashboard", { replace: true });
      return;
    }
    setName(data.draftStore?.name ?? "");
    setSlug(data.draftStore?.slug ?? "");
    setDraftSlug(data.draftStore?.slug ?? null);
    setStoreLocale(
      data.draftStore?.storeLocale === "en" ||
        data.draftStore?.storeLocale === "fr"
        ? data.draftStore.storeLocale
        : "ar"
    );
    setPhone(data.phone ?? "");
    setActivityCode(data.activityCode ?? "");
    setTemplateId(isTemplateKey(data.draftStore?.templateId) ? data.draftStore.templateId : null);
    setSelectedPlanCode(isPlanCode(data.selectedPlanCode) ? data.selectedPlanCode : null);
    const resumeStep = Math.min(4, Math.max(1, data.currentStep || 1));
    setStep(resumeStep);
    setShowResume(resumeStep > 1);
    setHydrated(true);
  }, [stateQuery.data, hydrated, setLocation]);

  const normalizedSlug = slug.trim().toLowerCase();
  const slugFormatValid =
    normalizedSlug.length >= 2 &&
    normalizedSlug.length <= 80 &&
    /^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(normalizedSlug);
  const slugIsOwn = Boolean(draftSlug && normalizedSlug === draftSlug);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSlug(normalizedSlug), 350);
    return () => window.clearTimeout(id);
  }, [normalizedSlug]);

  const slugQuery = trpc.stores.checkSlugAvailability.useQuery(
    { slug: debouncedSlug || "aa" },
    {
      enabled:
        step === 1 &&
        Boolean(debouncedSlug) &&
        slugFormatValid &&
        !slugIsOwn,
      retry: false,
      refetchOnWindowFocus: false,
    }
  );

  const slugStatus: "idle" | "invalid" | "checking" | "available" | "taken" | "error" =
    !normalizedSlug
      ? "idle"
      : !slugFormatValid
        ? "invalid"
        : slugIsOwn
          ? "available"
          : normalizedSlug !== debouncedSlug || slugQuery.isFetching
            ? "checking"
            : slugQuery.error
              ? "error"
              : slugQuery.data?.available === false
                ? "taken"
                : slugQuery.data?.available
                  ? "available"
                  : "idle";

  const stepsMeta = [
    { number: 1, label: t("onb.steps.name") },
    { number: 2, label: t("onb.steps.contact") },
    { number: 3, label: t("onb.steps.template") },
    { number: 4, label: t("onb.steps.plan") },
  ];

  const goBack = () => {
    if (busy) return;
    setStepError(null);
    setStep(current => Math.max(1, current - 1));
  };

  const selectPlan = (code: PlanCode) => {
    if (busy) return;
    setSelectedPlanCode(code);
    setStepError(null);
    void saveStep
      .mutateAsync({ step: 4, selectedPlanCode: code })
      .catch(() => {});
  };

  const handleNext = async () => {
    if (busy) return;
    setStepError(null);

    if (step === 1) {
      const cleanName = name.trim();
      if (cleanName.length < 2) {
        setStepError(t("onb.name.error"));
        return;
      }
      if (!normalizedSlug) {
        setStepError(t("onb.slug.required"));
        return;
      }
      if (!slugFormatValid) {
        setStepError(t("onb.slug.invalid"));
        return;
      }
      if (!slugIsOwn && slugStatus !== "available") {
        setStepError(
          slugStatus === "checking"
            ? t("onb.slug.checking")
            : t("onb.slug.taken")
        );
        return;
      }
      setBusy(true);
      try {
        const next = await saveStep.mutateAsync({
          step: 1,
          name: cleanName,
          slug: normalizedSlug,
          storeLocale,
        });
        setSlug(next.draftStore?.slug ?? normalizedSlug);
        setDraftSlug(next.draftStore?.slug ?? normalizedSlug);
        setStep(2);
      } catch {
        setStepError(t("onb.saveError"));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (step === 2) {
      const cleanPhone = phone.trim();
      if (!cleanPhone) {
        setStepError(t("onb.phone.error"));
        return;
      }
      const cleanActivity = activityCode.trim();
      if (
        cleanActivity &&
        (cleanActivity.length > 64 ||
          !/^[a-z][a-z0-9_]*$/.test(cleanActivity))
      ) {
        setStepError(t("onb.activity.error"));
        return;
      }
      setBusy(true);
      try {
        await saveStep.mutateAsync({
          step: 2,
          phone: cleanPhone,
          activityCode: cleanActivity || null,
        });
        setActivityCode(cleanActivity);
        setStep(3);
      } catch {
        setStepError(t("onb.saveError"));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (step === 3) {
      if (!templateId) {
        setStepError(t("onb.step3.error"));
        return;
      }
      setBusy(true);
      try {
        await saveStep.mutateAsync({ step: 3, templateId });
        setStep(4);
      } catch {
        setStepError(t("onb.saveError"));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!selectedPlanCode) {
      setStepError(t("onb.step4.error"));
      return;
    }
    setBusy(true);
    try {
      await saveStep.mutateAsync({
        step: 4,
        selectedPlanCode,
      });
      await complete.mutateAsync();
      await utils.auth.me.invalidate();
      await utils.onboarding.getState.invalidate();
      setLocation("/dashboard", { replace: true });
    } catch {
      setStepError(t("onb.completeError"));
    } finally {
      setBusy(false);
    }
  };

  if (auth.loading || !hydrated) {
    return (
      <div className="auth-page onboarding-page" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
        <div className="auth-bg" aria-hidden="true">
          <div className="auth-aurora">
            <span className="auth-orb auth-orb-1" />
            <span className="auth-orb auth-orb-2" />
            <span className="auth-orb auth-orb-3" />
          </div>
          <div className="auth-zellige" />
          <div className="auth-grain" />
          <div className="auth-gold-dust">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>
        <main className="onboarding-main">
          <section className="onboarding-card onboarding-loading" role="status">
            {stateQuery.error ? (
              <p className="auth-error-box">{t("onb.loadError")}</p>
            ) : (
              <>
                <Loader2 className="auth-spin" aria-hidden="true" />
                <p>{stateQuery.error ? t("onb.loadError") : t("onb.loading")}</p>
              </>
            )}
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="auth-page onboarding-page" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <div className="auth-bg" aria-hidden="true">
        <div className="auth-aurora">
          <span className="auth-orb auth-orb-1" />
          <span className="auth-orb auth-orb-2" />
          <span className="auth-orb auth-orb-3" />
        </div>
        <div className="auth-zellige" />
        <div className="auth-grain" />
        <div className="auth-gold-dust">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>

      <main className="onboarding-main">
        <header className="onboarding-top">
          <div className="auth-brand">
            <span className="auth-seal" aria-hidden="true">
              {t("auth.seal")}
            </span>
            <span>{t("auth.brand")}</span>
          </div>
          <LanguageSwitcher />
        </header>

        <section className="onboarding-card" aria-labelledby="onboarding-heading">
          <div className="onboarding-head">
            <p className="onboarding-eyebrow">{t("onb.eyebrow")}</p>
            <h1 id="onboarding-heading">{t("onb.title")}</h1>
            <p className="auth-sub">{t("onb.subtitle")}</p>
          </div>

          <ol className="onboarding-steps" aria-label={t("onb.eyebrow")}>
            {stepsMeta.map(item => {
              const state =
                item.number < step
                  ? "done"
                  : item.number === step
                    ? "current"
                    : "upcoming";
              return (
                <li key={item.number} className={`onboarding-step is-${state}`}>
                  <button
                    type="button"
                    disabled={item.number >= step || busy}
                    aria-current={item.number === step ? "step" : undefined}
                    onClick={() => {
                      if (item.number < step) setStep(item.number);
                    }}
                  >
                    <span className="onboarding-step__num">
                      {state === "done" ? (
                        <Check aria-hidden="true" />
                      ) : (
                        item.number
                      )}
                    </span>
                    <span>{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          <p className="onboarding-progress">
            {t("onb.stepOf", { step, total: 4 })}
          </p>

          {showResume && (
            <p className="onboarding-resume">{t("onb.resume")}</p>
          )}

          {stepError && (
            <p className="auth-error-box" role="alert">
              {stepError}
            </p>
          )}

          <form
            className="onboarding-form"
            noValidate
            onSubmit={event => {
              event.preventDefault();
              void handleNext();
            }}
          >
            {step === 1 && (
              <div className="onboarding-panel">
                <div className="onboarding-panel__head">
                  <h2>{t("onb.step1.title")}</h2>
                  <p>{t("onb.step1.desc")}</p>
                </div>

                <label className="auth-field">
                  <span className="auth-label">{t("onb.name.label")}</span>
                  <div className="auth-input-wrap">
                    <Store className="auth-input-icon" aria-hidden="true" />
                    <input
                      className="auth-input"
                      type="text"
                      autoComplete="organization"
                      placeholder={t("onb.name.placeholder")}
                      value={name}
                      onChange={event => {
                        setName(event.target.value);
                        setStepError(null);
                      }}
                      aria-invalid={stepError === t("onb.name.error") ? "true" : "false"}
                    />
                  </div>
                </label>

                <label className="auth-field">
                  <span className="auth-label">{t("onb.slug.label")}</span>
                  <div className="auth-input-wrap">
                    <Link2 className="auth-input-icon" aria-hidden="true" />
                    <input
                      className="auth-input"
                      dir="ltr"
                      type="text"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder={t("onb.slug.placeholder")}
                      value={slug}
                      onChange={event => {
                        setSlug(event.target.value);
                        setStepError(null);
                      }}
                      aria-invalid={
                        slugStatus === "invalid" || slugStatus === "taken"
                          ? "true"
                          : "false"
                      }
                    />
                  </div>
                  <p className="auth-hint">{t("onb.slug.hint")}</p>
                  <p
                    className={`onboarding-slug-status is-${slugStatus}`}
                    role="status"
                    aria-live="polite"
                  >
                    {slugStatus === "checking" && t("onb.slug.checking")}
                    {slugStatus === "available" && t("onb.slug.available")}
                    {slugStatus === "taken" && t("onb.slug.taken")}
                    {slugStatus === "invalid" && t("onb.slug.invalid")}
                    {slugStatus === "error" && t("onb.loadError")}
                  </p>
                </label>

                <fieldset className="onboarding-fieldset">
                  <legend className="auth-label">{t("onb.locale.label")}</legend>
                  <div className="onboarding-locale-options">
                    {(["ar", "en", "fr"] as const).map(value => (
                      <button
                        key={value}
                        type="button"
                        className={`onboarding-locale-btn${storeLocale === value ? " is-selected" : ""}`}
                        aria-pressed={storeLocale === value}
                        onClick={() => setStoreLocale(value)}
                      >
                        <Languages aria-hidden="true" />
                        {t(`onb.locale.${value}`)}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
            )}

            {step === 2 && (
              <div className="onboarding-panel">
                <div className="onboarding-panel__head">
                  <h2>{t("onb.step2.title")}</h2>
                  <p>{t("onb.step2.desc")}</p>
                </div>

                <label className="auth-field">
                  <span className="auth-label">{t("onb.phone.label")}</span>
                  <div className="auth-input-wrap">
                    <Phone className="auth-input-icon" aria-hidden="true" />
                    <input
                      className="auth-input"
                      dir="ltr"
                      type="tel"
                      autoComplete="tel"
                      placeholder={t("onb.phone.placeholder")}
                      value={phone}
                      onChange={event => {
                        setPhone(event.target.value);
                        setStepError(null);
                      }}
                    />
                  </div>
                  <p className="auth-hint">{t("onb.phone.hint")}</p>
                </label>

                <label className="auth-field">
                  <span className="auth-label">{t("onb.activity.label")}</span>
                  <div className="auth-input-wrap">
                    <LayoutTemplate className="auth-input-icon" aria-hidden="true" />
                    <input
                      className="auth-input"
                      dir="ltr"
                      type="text"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder={t("onb.activity.placeholder")}
                      value={activityCode}
                      onChange={event => {
                        setActivityCode(event.target.value);
                        setStepError(null);
                      }}
                    />
                  </div>
                  <p className="auth-hint">{t("onb.activity.hint")}</p>
                </label>
              </div>
            )}

            {step === 3 && (
              <div className="onboarding-panel">
                <div className="onboarding-panel__head">
                  <h2>{t("onb.step3.title")}</h2>
                  <p>{t("onb.step3.desc")}</p>
                </div>
                <div className="onboarding-template-grid">
                  {TEMPLATES.map(template => {
                    const selected = templateId === template.key;
                    return (
                      <button
                        key={template.key}
                        type="button"
                        className={`onboarding-template${selected ? " is-selected" : ""}`}
                        aria-pressed={selected}
                        onClick={() => {
                          setTemplateId(template.key);
                          setStepError(null);
                        }}
                      >
                        <TemplatePreview
                          templateKey={template.key}
                          storeName={name.trim() || undefined}
                        />
                        <span className="onboarding-template__body">
                          <span className="onboarding-template__title">
                            <strong>{templateDisplayName(t, template.key)}</strong>
                            {selected && (
                              <span className="onboarding-template__badge">
                                <Check aria-hidden="true" />
                                {t("onb.template.selected")}
                              </span>
                            )}
                          </span>
                          <span className="onboarding-template__hint">
                            {t(template.hintKey)}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="onboarding-panel">
                <div className="onboarding-panel__head">
                  <h2>{t("onb.step4.title")}</h2>
                  <p>{t("onb.step4.desc")}</p>
                </div>
                <p className="onboarding-notice">{t("onb.plans.notice")}</p>
                <div className="onboarding-plan-grid">
                  {PLAN_CODES.map(code => {
                    const selected = selectedPlanCode === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        className={`onboarding-plan${selected ? " is-selected" : ""}`}
                        aria-pressed={selected}
                        onClick={() => selectPlan(code)}
                      >
                        <strong>{t(`onb.plan.${code}.name`)}</strong>
                        <span>{t(`onb.plan.${code}.tag`)}</span>
                        {selected && (
                          <Check className="onboarding-plan__check" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
                <p className="onboarding-draft-note">{t("onb.draftNote")}</p>
              </div>
            )}

            <div className="onboarding-actions">
              {step > 1 && (
                <button
                  type="button"
                  className="onboarding-back"
                  onClick={goBack}
                  disabled={busy}
                >
                  {t("onb.back")}
                </button>
              )}
              <button
                type="submit"
                className="auth-submit onboarding-submit"
                disabled={busy}
              >
                {busy ? (
                  <>
                    <Loader2 className="auth-spin" aria-hidden="true" />
                    {step === 4 ? t("onb.creating") : t("onb.saving")}
                  </>
                ) : step === 4 ? (
                  t("onb.createStore")
                ) : (
                  t("onb.next")
                )}
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
