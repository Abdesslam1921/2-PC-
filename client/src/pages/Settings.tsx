import { useAuth } from "@/_core/hooks/useAuth";
import { PageIntro } from "@/components/PageIntro";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/i18n/LanguageContext";
import { formatNumber } from "@/i18n/format";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import {
  ArrowRight,
  Bell,
  Check,
  ChevronLeft,
  CreditCard,
  FileText,
  Globe2,
  LockKeyhole,
  Menu,
  Package,
  Save,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import {
  EMPTY_STORE_PUBLIC_SETTINGS,
  LEGAL_PAGE_KEYS,
  type LegalPageKey,
  type StoreContactInfo,
  type StorePublicSettings,
} from "@shared/storefront/storePublicSettings";

type Section =
  | "profile"
  | "legal"
  | "subscription"
  | "payments"
  | "markets"
  | "domain"
  | "notifications"
  | "security";

type Connecteur = {
  kind: string;
  label?: string | null;
  domain?: string | null;
  verificationCode?: string | null;
  enabled?: boolean | null;
};

const menu: {
  id: Section;
  titleKey: string;
  descKey: string;
  icon: typeof UserRound;
}[] = [
  {
    id: "profile",
    titleKey: "settings.menu.profile.title",
    descKey: "settings.menu.profile.desc",
    icon: UserRound,
  },
  {
    id: "legal",
    titleKey: "settings.menu.legal.title",
    descKey: "settings.menu.legal.desc",
    icon: FileText,
  },
  {
    id: "subscription",
    titleKey: "settings.menu.subscription.title",
    descKey: "settings.menu.subscription.desc",
    icon: Sparkles,
  },
  {
    id: "payments",
    titleKey: "settings.menu.payments.title",
    descKey: "settings.menu.payments.desc",
    icon: CreditCard,
  },
  {
    id: "markets",
    titleKey: "settings.menu.markets.title",
    descKey: "settings.menu.markets.desc",
    icon: Globe2,
  },
  {
    id: "domain",
    titleKey: "settings.menu.domain.title",
    descKey: "settings.menu.domain.desc",
    icon: Globe2,
  },
  {
    id: "notifications",
    titleKey: "settings.menu.notifications.title",
    descKey: "settings.menu.notifications.desc",
    icon: Bell,
  },
  {
    id: "security",
    titleKey: "settings.menu.security.title",
    descKey: "settings.menu.security.desc",
    icon: ShieldCheck,
  },
];

function Panel({
  title,
  eyebrow,
  description,
  children,
}: {
  title: string;
  eyebrow?: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="home-card animate-fade-up overflow-hidden">
      <div className="border-b border-[#EEF0E8] bg-[rgba(255,255,255,0.6)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-xs font-extrabold tracking-[0.08em] text-[var(--brand)]">
          {eyebrow}
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1F2A25] sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#79837D]">
            {description}
          </p>
        )}
      </div>
      <div className="p-5 sm:p-8">{children}</div>
    </section>
  );
}

function Row({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof UserRound;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-[#EEF0E8] bg-white p-4 transition duration-200 hover:border-[#DCE5DD] hover:shadow-soft">
      <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)]">
        <Icon className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-extrabold text-[#1F2A25]">{title}</p>
        <p className="mt-1 text-xs leading-5 text-[#8A938D]">{description}</p>
      </div>
      {children}
    </div>
  );
}

export default function Settings() {
  const { t, locale } = useLanguage();
  const { user, loading, logout } = useAuth();
  const [, setLocation] = useLocation();
  const [active, setActive] = useState<Section>("profile");
  const [menuOpen, setMenuOpen] = useState(false);
  const [domain, setDomain] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [domainEnabled, setDomainEnabled] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [storeName, setStoreName] = useState("");
  const [storeNameError, setStoreNameError] = useState("");
  const connecteurs = trpc.connecteurs.list.useQuery();
  const activeStore = trpc.stores.active.useQuery(undefined, {
    retry: false,
  });
  const legalSettings = trpc.stores.getPublicSettings.useQuery(undefined, {
    retry: false,
  });
  const [legalForm, setLegalForm] = useState<StorePublicSettings>(() => ({
    contact: { ...EMPTY_STORE_PUBLIC_SETTINGS.contact },
    legal: { ...EMPTY_STORE_PUBLIC_SETTINGS.legal },
  }));
  const lastSyncedLegalRef = useRef("");
  useEffect(() => {
    const data = legalSettings.data;
    if (data?.contact && data?.legal) {
      const next: StorePublicSettings = {
        contact: { ...data.contact },
        legal: { ...data.legal },
      };
      const serialized = JSON.stringify(next);
      if (serialized === lastSyncedLegalRef.current) return;
      lastSyncedLegalRef.current = serialized;
      setLegalForm(next);
    }
  }, [legalSettings.data]);
  const updateLegalSettings = trpc.stores.updatePublicSettings.useMutation({
    onSuccess: data => {
      toast.success(t("settings.toast.legalSaved"));
      const next: StorePublicSettings = {
        contact: { ...data.contact },
        legal: { ...data.legal },
      };
      lastSyncedLegalRef.current = JSON.stringify(next);
      setLegalForm(next);
      void legalSettings.refetch?.();
    },
    onError: error => toast.error(error.message),
  });
  const updateContactField = (key: keyof StoreContactInfo, value: string) =>
    setLegalForm(current => ({
      ...current,
      contact: { ...current.contact, [key]: value },
    }));
  const updateLegalField = (key: LegalPageKey, value: string) =>
    setLegalForm(current => ({
      ...current,
      legal: { ...current.legal, [key]: value },
    }));
  const submitLegalSettings = (event: React.FormEvent) => {
    event.preventDefault();
    const email = legalForm.contact.email.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error(t("settings.error.emailInvalid"));
      return;
    }
    updateLegalSettings.mutate({
      contact: { ...legalForm.contact },
      legal: { ...legalForm.legal },
    });
  };
  useEffect(() => {
    if (activeStore.data?.name) setStoreName(activeStore.data.name);
  }, [activeStore.data?.name]);
  const updateStoreName = trpc.stores.updateName.useMutation({
    onSuccess: updated => {
      toast.success(t("settings.toast.storeNameUpdated"));
      setStoreName(updated.name);
      setStoreNameError("");
      void activeStore.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const submitStoreName = (event: React.FormEvent) => {
    event.preventDefault();
    setStoreNameError("");
    const trimmed = storeName.trim();
    if (trimmed.length < 2) {
      setStoreNameError(t("settings.error.storeNameRequired"));
      return;
    }
    if (trimmed.length > 160) {
      setStoreNameError(t("settings.error.storeNameLong"));
      return;
    }
    updateStoreName.mutate({ name: trimmed });
  };
  const changePassword = trpc.auth.changePassword.useMutation({
    onSuccess: () => {
      toast.success(t("settings.toast.passwordChanged"));
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordError("");
    },
    onError: error => toast.error(error.message),
  });
  const submitPasswordChange = (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordError("");
    if (!currentPassword) {
      setPasswordError(t("settings.error.currentPasswordRequired"));
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError(t("settings.error.newPasswordLength"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t("settings.error.passwordMismatch"));
      return;
    }
    changePassword.mutate({ currentPassword, newPassword });
  };
  const saveDomain = trpc.connecteurs.save.useMutation({
    onSuccess: async () => {
      toast.success(t("settings.toast.domainSaved"));
      await connecteurs.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const domainConnector = (connecteurs.data as Connecteur[] | undefined)?.find(
    item => item.kind === "facebook_domain"
  );
  const enabledChannels = (
    (connecteurs.data as Connecteur[] | undefined) ?? []
  ).filter(item => item.enabled).length;
  const selected = menu.find(item => item.id === active) ?? menu[0];

  const openSection = (id: Section) => {
    setActive(id);
    setMenuOpen(false);
    if (id === "domain" && domainConnector) {
      setDomain(domainConnector.domain ?? "");
      setVerificationCode(domainConnector.verificationCode ?? "");
      setDomainEnabled(Boolean(domainConnector.enabled));
    }
  };

  return (
    <div className="home-scope mx-auto max-w-[1080px] pb-10">
      <PageIntro
        eyebrow={t("settings.eyebrow")}
        title={t("settings.title")}
        description={t("settings.description")}
        action={
          <Button
            variant="outline"
            onClick={() => setMenuOpen(true)}
            className="btn-press rounded-2xl border-[#E3E1D8] bg-white px-4 font-extrabold text-[#46524C] shadow-soft lg:hidden"
          >
            <Menu className="ms-2 size-4" />
            {t("settings.menuButton")}
          </Button>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="home-card hidden h-fit p-3 lg:block">
          <div className="mb-3 rounded-2xl bg-[var(--brand-soft)] p-4">
            <p className="text-xs font-bold text-[#5E7268]">
              {t("settings.account.title")}
            </p>
            <p className="mt-1 truncate font-extrabold text-[#1F2A25]">
              {user?.name || t("settings.account.manager")}
            </p>
            <p className="mt-1 truncate text-xs text-[#79837D]">
              {user?.email || t("settings.account.disconnected")}
            </p>
          </div>
          <nav className="space-y-1" aria-label={t("settings.navAria")}>
            {menu.map(item => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => openSection(item.id)}
                  className={`btn-press flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-start transition duration-200 ${active === item.id ? "bg-[var(--brand-soft)] text-[var(--brand-strong)]" : "text-[#5C665F] hover:bg-[#F4F5F0]"}`}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-extrabold">
                      {t(item.titleKey)}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] opacity-70">
                      {t(item.descKey)}
                    </span>
                  </span>
                  <ChevronLeft
                    className={`size-3.5 opacity-50 ${locale === "ar" ? "" : "rotate-180"}`}
                  />
                </button>
              );
            })}
          </nav>
          <div className="mt-4 border-t border-[#EEF0E8] pt-3">
            <button
              onClick={() => setLocation("/dashboard")}
              className="btn-press flex w-full items-center gap-2 rounded-2xl px-3 py-3 text-sm font-extrabold text-[var(--brand)] transition duration-200 hover:bg-[var(--brand-soft)]"
            >
              <ArrowRight
                className={`size-4 ${locale === "ar" ? "" : "rotate-180"}`}
              />
              {t("settings.backToDashboard")}
            </button>
          </div>
        </aside>
        {menuOpen && (
          <div
            className="fixed inset-0 z-50 bg-[#182420]/45 backdrop-blur-sm lg:hidden"
            onClick={() => setMenuOpen(false)}
          >
            <aside
              onClick={event => event.stopPropagation()}
              className="absolute inset-y-0 end-0 w-[min(88vw,360px)] overflow-y-auto bg-white p-4 shadow-lift"
            >
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-[#79837D]">
                    {t("settings.mobile.title")}
                  </p>
                  <p className="mt-1 font-extrabold text-[#1F2A25]">
                    {user?.name || t("settings.account.manager")}
                  </p>
                </div>
                <button
                  onClick={() => setMenuOpen(false)}
                  className="btn-press grid size-10 place-items-center rounded-xl bg-[#F4F5F0] text-[#5C665F]"
                  aria-label={t("settings.mobile.closeAria")}
                >
                  <X className="size-5" />
                </button>
              </div>
              {menu.map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => openSection(item.id)}
                    className={`btn-press mb-1 flex w-full items-center gap-3 rounded-2xl px-3 py-4 text-start transition duration-200 ${active === item.id ? "bg-[var(--brand-soft)] text-[var(--brand-strong)]" : "text-[#5C665F] hover:bg-[#F4F5F0]"}`}
                  >
                    <Icon className="size-5" />
                    <span className="flex-1">
                      <span className="block font-extrabold">
                        {t(item.titleKey)}
                      </span>
                      <span className="mt-1 block text-xs opacity-70">
                        {t(item.descKey)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </aside>
          </div>
        )}
        <main>
          {active === "profile" && (
            <Panel
              eyebrow={t("settings.profile.eyebrow")}
              title={t("settings.profile.title")}
              description={t("settings.profile.desc")}
            >
              <div className="space-y-3">
                {loading ? (
                  <div className="h-48 animate-pulse rounded-2xl bg-[#F1F2EC]" />
                ) : (
                  <>
                    <div className="flex items-center gap-4 rounded-2xl bg-[var(--brand-soft)] p-4">
                      <div className="grid size-14 place-items-center rounded-2xl bg-[var(--brand)] text-xl font-black text-white">
                        {user?.name?.charAt(0) || t("settings.profile.avatar")}
                      </div>
                      <div>
                        <p className="font-extrabold text-[#1F2A25]">
                          {user?.name || t("settings.account.manager")}
                        </p>
                        <p className="mt-1 text-sm text-[#79837D]">
                          {user?.email || t("settings.profile.noEmail")}
                        </p>
                      </div>
                    </div>
                    <form
                      onSubmit={submitStoreName}
                      noValidate
                      className="rounded-2xl border border-[#EEF0E8] p-4"
                    >
                      <label className="block">
                        <span className="text-xs font-extrabold text-[#5C665F]">
                          {t("settings.profile.storeName")}
                        </span>
                        <input
                          value={storeName}
                          onChange={event => setStoreName(event.target.value)}
                          placeholder={t("settings.profile.storeNamePlaceholder")}
                          autoComplete="organization"
                          className="mt-2 h-11 w-full rounded-xl border border-[#E3E1D8] px-3 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                        />
                      </label>
                      {storeNameError && (
                        <p
                          role="alert"
                          className="mt-3 rounded-xl border border-[#F3D2CB] bg-[#FCE8E4] px-3 py-2 text-xs font-bold text-[#A63D28]"
                        >
                          {storeNameError}
                        </p>
                      )}
                      <Button
                        type="submit"
                        disabled={
                          updateStoreName.isPending || !storeName.trim()
                        }
                        className="btn-press mt-4 min-h-11 w-full rounded-xl bg-[var(--brand)] font-extrabold text-white shadow-cta hover:bg-[var(--brand-strong)]"
                      >
                        <Save className="ms-2 size-4" />
                        {updateStoreName.isPending
                          ? t("settings.profile.saving")
                          : t("settings.profile.saveStoreName")}
                      </Button>
                    </form>
                    <label className="block rounded-2xl border border-[#EEF0E8] p-4">
                      <span className="text-xs font-extrabold text-[#5C665F]">
                        {t("settings.profile.fullName")}
                      </span>
                      <input
                        value={user?.name || ""}
                        readOnly
                        className="mt-2 h-11 w-full rounded-xl bg-[#F6F7F2] px-3 text-sm font-bold text-[#3D4A43] outline-none"
                      />
                    </label>
                    <label className="block rounded-2xl border border-[#EEF0E8] p-4">
                      <span className="text-xs font-extrabold text-[#5C665F]">
                        {t("settings.profile.email")}
                      </span>
                      <input
                        value={user?.email || ""}
                        dir="ltr"
                        readOnly
                        className="mt-2 h-11 w-full rounded-xl bg-[#F6F7F2] px-3 text-sm font-bold text-[#3D4A43] outline-none"
                      />
                    </label>
                    <label className="block rounded-2xl border border-[#EEF0E8] p-4">
                      <span className="text-xs font-extrabold text-[#5C665F]">
                        {t("settings.profile.phone")}
                      </span>
                      <input
                        placeholder={t("settings.profile.phoneSoon")}
                        disabled
                        className="mt-2 h-11 w-full rounded-xl bg-[#F6F7F2] px-3 text-sm text-[#9AA39C] outline-none"
                      />
                    </label>
                    <form
                      onSubmit={submitPasswordChange}
                      noValidate
                      className="rounded-2xl border border-[#EEF0E8] p-4"
                    >
                      <div className="flex items-center gap-2">
                        <LockKeyhole className="size-4 text-[var(--brand)]" />
                        <p className="font-extrabold text-[#1F2A25]">
                          {t("settings.profile.changePassword")}
                        </p>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-[#8A938D]">
                        {t("settings.profile.changePasswordDesc")}
                      </p>
                      <div className="mt-4 space-y-3">
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-extrabold text-[#5C665F]">
                            {t("settings.profile.currentPassword")}
                          </span>
                          <input
                            type="password"
                            dir="ltr"
                            autoComplete="current-password"
                            value={currentPassword}
                            onChange={event =>
                              setCurrentPassword(event.target.value)
                            }
                            className="h-11 w-full rounded-xl border border-[#E3E1D8] px-3 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-extrabold text-[#5C665F]">
                            {t("settings.profile.newPassword")}
                          </span>
                          <input
                            type="password"
                            dir="ltr"
                            autoComplete="new-password"
                            value={newPassword}
                            onChange={event =>
                              setNewPassword(event.target.value)
                            }
                            className="h-11 w-full rounded-xl border border-[#E3E1D8] px-3 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-extrabold text-[#5C665F]">
                            {t("settings.profile.confirmPassword")}
                          </span>
                          <input
                            type="password"
                            dir="ltr"
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={event =>
                              setConfirmPassword(event.target.value)
                            }
                            className="h-11 w-full rounded-xl border border-[#E3E1D8] px-3 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                          />
                        </label>
                      </div>
                      {passwordError && (
                        <p
                          role="alert"
                          className="mt-3 rounded-xl border border-[#F3D2CB] bg-[#FCE8E4] px-3 py-2 text-xs font-bold text-[#A63D28]"
                        >
                          {passwordError}
                        </p>
                      )}
                      <Button
                        type="submit"
                        disabled={changePassword.isPending}
                        className="btn-press mt-4 min-h-11 w-full rounded-xl bg-[var(--brand)] font-extrabold text-white shadow-cta hover:bg-[var(--brand-strong)]"
                      >
                        {changePassword.isPending
                          ? t("settings.profile.updating")
                          : t("settings.profile.updatePassword")}
                      </Button>
                    </form>
                    <Button
                      variant="outline"
                      onClick={logout}
                      className="btn-press w-full rounded-xl border-[#F3D2CB] font-extrabold text-[#A63D28] transition duration-200 hover:bg-[#FCE8E4]"
                    >
                      {t("settings.profile.logout")}
                    </Button>
                  </>
                )}
              </div>
            </Panel>
          )}
          {active === "legal" && (
            <Panel
              eyebrow={t("settings.legal.eyebrow")}
              title={t("settings.legal.title")}
              description={t("settings.legal.desc")}
            >
              <form onSubmit={submitLegalSettings} noValidate className="space-y-5">
                <div className="rounded-2xl border border-[#EEF0E8] p-4">
                  <h2 className="text-sm font-extrabold text-[#1F2A25]">
                    {t("settings.legal.contactTitle")}
                  </h2>
                  <p className="mt-1 text-xs leading-6 text-[#79837D]">
                    {t("settings.legal.contactDesc")}
                  </p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-xs font-extrabold text-[#5C665F]">
                        {t("settings.legal.phone")}
                      </span>
                      <input
                        value={legalForm.contact.phone}
                        onChange={event =>
                          updateContactField("phone", event.target.value)
                        }
                        dir="ltr"
                        inputMode="tel"
                        autoComplete="tel"
                        maxLength={60}
                        placeholder="0550000000"
                        className="mt-2 h-11 w-full rounded-xl border border-[#E3E1D8] px-3 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-extrabold text-[#5C665F]">
                        {t("settings.legal.email")}
                      </span>
                      <input
                        value={legalForm.contact.email}
                        onChange={event =>
                          updateContactField("email", event.target.value)
                        }
                        type="email"
                        dir="ltr"
                        autoComplete="email"
                        maxLength={320}
                        placeholder="contact@example.com"
                        className="mt-2 h-11 w-full rounded-xl border border-[#E3E1D8] px-3 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                      />
                    </label>
                    <label className="block sm:col-span-2">
                      <span className="text-xs font-extrabold text-[#5C665F]">
                        {t("settings.legal.address")}
                      </span>
                      <input
                        value={legalForm.contact.address}
                        onChange={event =>
                          updateContactField("address", event.target.value)
                        }
                        maxLength={400}
                        placeholder={t("settings.legal.addressPlaceholder")}
                        className="mt-2 h-11 w-full rounded-xl border border-[#E3E1D8] px-3 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-extrabold text-[#5C665F]">
                        {t("settings.legal.rc")}
                      </span>
                      <input
                        value={legalForm.contact.rc}
                        onChange={event =>
                          updateContactField("rc", event.target.value)
                        }
                        maxLength={80}
                        placeholder={t("settings.legal.optional")}
                        className="mt-2 h-11 w-full rounded-xl border border-[#E3E1D8] px-3 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-extrabold text-[#5C665F]">
                        {t("settings.legal.nif")}
                      </span>
                      <input
                        value={legalForm.contact.nif}
                        onChange={event =>
                          updateContactField("nif", event.target.value)
                        }
                        maxLength={80}
                        placeholder={t("settings.legal.optional")}
                        className="mt-2 h-11 w-full rounded-xl border border-[#E3E1D8] px-3 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                      />
                    </label>
                  </div>
                </div>
                <div className="rounded-2xl border border-[#EEF0E8] p-4">
                  <h2 className="text-sm font-extrabold text-[#1F2A25]">
                    {t("settings.legal.pagesTitle")}
                  </h2>
                  <p className="mt-1 text-xs leading-6 text-[#79837D]">
                    {t("settings.legal.pagesDesc")}
                  </p>
                  <div className="mt-4 space-y-4">
                    {LEGAL_PAGE_KEYS.map(key => (
                      <label key={key} className="block">
                        <span className="text-xs font-extrabold text-[#5C665F]">
                          {t(`settings.legal.${key}`)}
                        </span>
                        <textarea
                          value={legalForm.legal[key]}
                          onChange={event =>
                            updateLegalField(key, event.target.value)
                          }
                          rows={6}
                          maxLength={20000}
                          placeholder={t("settings.legal.pagePlaceholder")}
                          className="mt-2 w-full rounded-xl border border-[#E3E1D8] px-3 py-2.5 text-sm font-semibold leading-7 text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                        />
                      </label>
                    ))}
                  </div>
                </div>
                <Button
                  type="submit"
                  disabled={updateLegalSettings.isPending}
                  className="btn-press min-h-11 w-full rounded-xl bg-[var(--brand)] font-extrabold text-white shadow-cta hover:bg-[var(--brand-strong)]"
                >
                  <Save className="ms-2 size-4" />
                  {updateLegalSettings.isPending
                    ? t("settings.profile.saving")
                    : t("settings.legal.save")}
                </Button>
              </form>
            </Panel>
          )}
          {active === "subscription" && (
            <Panel
              eyebrow={t("settings.sub.eyebrow")}
              title={t("settings.sub.title")}
              description={t("settings.sub.desc")}
            >
              <div className="rounded-3xl border border-[#DCE7DF] bg-gradient-to-br from-[var(--brand-soft)] to-white p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold text-[var(--brand)]">
                      {t("settings.sub.currentPlan")}
                    </p>
                    <h2 className="mt-2 text-3xl font-black text-[#1F2A25]">
                      {t("settings.sub.planName")}
                    </h2>
                    <p className="mt-2 text-sm text-[#79837D]">
                      {t("settings.sub.planDesc")}
                    </p>
                  </div>
                  <div className="grid size-12 place-items-center rounded-2xl bg-white text-[var(--brand)] shadow-soft">
                    <Sparkles className="size-6" />
                  </div>
                </div>
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#EEF0E8] bg-white p-4">
                    <p className="text-xs text-[#8A938D]">{t("settings.sub.status")}</p>
                    <p className="mt-2 font-black text-[var(--brand)]">
                      {t("settings.sub.statusActive")}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#EEF0E8] bg-white p-4">
                    <p className="text-xs text-[#8A938D]">
                      {t("settings.sub.expiry")}
                    </p>
                    <p className="mt-2 font-black text-[#1F2A25]">
                      {t("settings.sub.expiryNone")}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#EEF0E8] bg-white p-4">
                    <p className="text-xs text-[#8A938D]">
                      {t("settings.sub.invoices")}
                    </p>
                    <p className="mt-2 font-black text-[#1F2A25]">
                      {t("settings.sub.invoicesNone")}
                    </p>
                  </div>
                </div>
              </div>
              <p className="mt-4 text-center text-xs text-[#8A938D]">
                {t("settings.sub.footer")}
              </p>
            </Panel>
          )}
          {active === "payments" && (
            <Panel
              eyebrow={t("settings.legal.eyebrow")}
              title={t("settings.pay.title")}
              description={t("settings.pay.desc")}
            >
              <div className="space-y-3">
                <Row
                  icon={Package}
                  title={t("settings.pay.codTitle")}
                  description={t("settings.pay.codDesc")}
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-extrabold text-[var(--brand-strong)]">
                    <Check className="size-3.5" />
                    {t("settings.pay.default")}
                  </span>
                </Row>
                <Row
                  icon={CreditCard}
                  title={t("settings.pay.onlineTitle")}
                  description={t("settings.pay.onlineDesc")}
                >
                  <span className="rounded-full bg-[#F3F4EE] px-3 py-1.5 text-xs font-bold text-[#8A938D]">
                    {t("settings.pay.soon")}
                  </span>
                </Row>
              </div>
            </Panel>
          )}
          {active === "markets" && (
            <Panel
              eyebrow={t("settings.markets.eyebrow")}
              title={t("settings.markets.title")}
              description={t("settings.markets.desc")}
            >
              <div className="space-y-3">
                <Row
                  icon={Globe2}
                  title={t("settings.markets.algeriaTitle")}
                  description={t("settings.markets.algeriaDesc")}
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-extrabold text-[var(--brand-strong)]">
                    <Check className="size-3.5" />
                    {t("settings.markets.enabled")}
                  </span>
                </Row>
                <Row
                  icon={CreditCard}
                  title={t("settings.markets.currencyTitle")}
                  description={t("settings.markets.currencyDesc")}
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-extrabold text-[var(--brand-strong)]">
                    <Check className="size-3.5" />
                    {t("settings.markets.currentCurrency")}
                  </span>
                </Row>
                <p className="pt-3 text-center text-xs text-[#8A938D]">
                  {t("settings.markets.footer")}
                </p>
              </div>
            </Panel>
          )}
          {active === "domain" && (
            <Panel
              eyebrow={t("settings.domain.eyebrow")}
              title={t("settings.domain.title")}
              description={t("settings.domain.desc")}
            >
              <div className="rounded-2xl bg-[var(--brand-soft)] p-4 text-sm leading-6 text-[#3F5A4D]">
                {t("settings.domain.note")}
              </div>
              <div className="mt-5 space-y-4">
                <label className="block">
                  <span className="mb-2 block text-xs font-extrabold text-[#46524C]">
                    {t("settings.domain.custom")}
                  </span>
                  <input
                    value={domain}
                    onChange={event => setDomain(event.target.value)}
                    placeholder="store.example.com"
                    className="h-12 w-full rounded-xl border border-[#E3E1D8] px-4 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-extrabold text-[#46524C]">
                    {t("settings.domain.metaCode")}
                  </span>
                  <input
                    value={verificationCode}
                    onChange={event => setVerificationCode(event.target.value)}
                    placeholder={t("settings.legal.optional")}
                    className="h-12 w-full rounded-xl border border-[#E3E1D8] px-4 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                  />
                </label>
                <div className="flex items-center justify-between rounded-2xl border border-[#EEF0E8] p-4">
                  <div>
                    <p className="font-extrabold text-[#1F2A25]">
                      {t("settings.domain.enable")}
                    </p>
                    <p className="mt-1 text-xs text-[#8A938D]">
                      {t("settings.domain.enableDesc")}
                    </p>
                  </div>
                  <Switch
                    checked={domainEnabled}
                    onCheckedChange={setDomainEnabled}
                  />
                </div>
                <Button
                  disabled={!domain.trim() || saveDomain.isPending}
                  onClick={() =>
                    saveDomain.mutate({
                      kind: "facebook_domain",
                      label: t("settings.domain.label"),
                      domain: domain.trim(),
                      verificationCode: verificationCode.trim(),
                      enabled: domainEnabled,
                    })
                  }
                  className="brand-shine cta-gradient btn-press w-full rounded-xl font-extrabold shadow-cta transition duration-200"
                >
                  <Save className="ms-2 size-4" />
                  {t("settings.domain.save")}
                </Button>
              </div>
            </Panel>
          )}
          {active === "notifications" && (
            <Panel
              eyebrow={t("settings.notif.eyebrow")}
              title={t("settings.notif.title")}
              description={t("settings.notif.desc")}
            >
              <div className="space-y-3">
                <Row
                  icon={Bell}
                  title={t("settings.notif.channelsTitle")}
                  description={t("settings.notif.channelsDesc")}
                >
                  <span className="whitespace-nowrap rounded-full bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-extrabold text-[var(--brand-strong)]">
                    {t("settings.notif.enabledChannels", {
                      count: formatNumber(locale, enabledChannels),
                    })}
                  </span>
                </Row>
                <div className="rounded-2xl border border-dashed border-[#D8E2DA] bg-[#F8FAF7] p-4 text-xs leading-6 text-[#5C665F]">
                  {t("settings.notif.note")}
                </div>
                <Button
                  onClick={() => setLocation("/connecteurs")}
                  variant="outline"
                  className="btn-press mt-3 min-h-11 w-full rounded-xl border-[#DCE5DD] font-extrabold text-[var(--brand)] transition duration-200 hover:bg-[var(--brand-soft)]"
                >
                  {t("settings.notif.open")}
                </Button>
              </div>
            </Panel>
          )}
          {active === "security" && (
            <Panel
              eyebrow={t("settings.sec.eyebrow")}
              title={t("settings.sec.title")}
              description={t("settings.sec.desc")}
            >
              <div className="space-y-3">
                <Row
                  icon={LockKeyhole}
                  title="OrderClean"
                  description={t("settings.sec.ordercleanDesc")}
                >
                  <span className="text-xs font-extrabold text-[var(--brand)]">
                    {t("settings.sec.manage")}
                  </span>
                </Row>
                <Row
                  icon={ShieldCheck}
                  title="ContentGuard"
                  description={t("settings.sec.contentguardDesc")}
                >
                  <span className="text-xs font-extrabold text-[var(--brand)]">
                    {t("settings.sec.manage")}
                  </span>
                </Row>
                <Row
                  icon={ShieldCheck}
                  title="Cloudflare Turnstile"
                  description={t("settings.sec.turnstileDesc")}
                >
                  <span className="text-xs font-extrabold text-[var(--brand)]">
                    {t("settings.sec.manage")}
                  </span>
                </Row>
                <Button
                  onClick={() => setLocation("/connecteurs")}
                  className="brand-shine cta-gradient btn-press mt-3 w-full rounded-xl font-extrabold shadow-cta transition duration-200"
                >
                  <ShieldCheck className="ms-2 size-4" />
                  {t("settings.sec.openCenter")}
                </Button>
              </div>
            </Panel>
          )}
        </main>
      </div>
    </div>
  );
}
