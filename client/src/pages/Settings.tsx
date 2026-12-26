import { useAuth } from "@/_core/hooks/useAuth";
import { PageIntro } from "@/components/PageIntro";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { trpc } from "@/lib/trpc";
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
  LEGAL_PAGE_META,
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
  title: string;
  description: string;
  icon: typeof UserRound;
}[] = [
  {
    id: "profile",
    title: "الملف الشخصي",
    description: "بيانات الحساب والمعلومات الأساسية",
    icon: UserRound,
  },
  {
    id: "legal",
    title: "المتجر والقانونية",
    description: "معلومات الاتصال والصفحات القانونية",
    icon: FileText,
  },
  {
    id: "subscription",
    title: "الاشتراك والفواتير",
    description: "الخطة الحالية والفواتير",
    icon: Sparkles,
  },
  {
    id: "payments",
    title: "وسائل الدفع",
    description: "طريقة الدفع الافتراضية للمتجر",
    icon: CreditCard,
  },
  {
    id: "markets",
    title: "العملات والأسواق",
    description: "العملة والسوق المحلي",
    icon: Globe2,
  },
  {
    id: "domain",
    title: "اسم النطاق",
    description: "ربط نطاقك بصفحات المتجر",
    icon: Globe2,
  },
  {
    id: "notifications",
    title: "الإشعارات",
    description: "اختيارات التنبيهات والقنوات",
    icon: Bell,
  },
  {
    id: "security",
    title: "الحماية",
    description: "حماية الطلبات والمحتوى",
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
      toast.success("تم حفظ معلومات المتجر والصفحات القانونية.");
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
      toast.error("البريد الإلكتروني غير صالح.");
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
      toast.success("تم تحديث اسم المتجر.");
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
      setStoreNameError("اسم المتجر مطلوب (حرفان على الأقل).");
      return;
    }
    if (trimmed.length > 160) {
      setStoreNameError("اسم المتجر طويل جدًا.");
      return;
    }
    updateStoreName.mutate({ name: trimmed });
  };
  const changePassword = trpc.auth.changePassword.useMutation({
    onSuccess: () => {
      toast.success("تم تغيير كلمة المرور وإبطال الجلسات الأخرى.");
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
      setPasswordError("أدخل كلمة المرور الحالية.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("تأكيد كلمة المرور غير مطابق.");
      return;
    }
    changePassword.mutate({ currentPassword, newPassword });
  };
  const saveDomain = trpc.connecteurs.save.useMutation({
    onSuccess: async () => {
      toast.success("تم حفظ إعدادات النطاق");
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
    <div dir="rtl" className="home-scope mx-auto max-w-[1080px] pb-10">
      <PageIntro
        eyebrow="مركز الحساب"
        title="الإعدادات"
        description="كل إعدادات المتجر والحساب في مكان واحد."
        action={
          <Button
            variant="outline"
            onClick={() => setMenuOpen(true)}
            className="btn-press rounded-2xl border-[#E3E1D8] bg-white px-4 font-extrabold text-[#46524C] shadow-soft lg:hidden"
          >
            <Menu className="ml-2 size-4" />
            القائمة
          </Button>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="home-card hidden h-fit p-3 lg:block">
          <div className="mb-3 rounded-2xl bg-[var(--brand-soft)] p-4">
            <p className="text-xs font-bold text-[#5E7268]">حساب المتجر</p>
            <p className="mt-1 truncate font-extrabold text-[#1F2A25]">
              {user?.name || "حساب المدير"}
            </p>
            <p className="mt-1 truncate text-xs text-[#79837D]">
              {user?.email || "غير متصل"}
            </p>
          </div>
          <nav className="space-y-1" aria-label="قائمة الإعدادات">
            {menu.map(item => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => openSection(item.id)}
                  className={`btn-press flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-right transition duration-200 ${active === item.id ? "bg-[var(--brand-soft)] text-[var(--brand-strong)]" : "text-[#5C665F] hover:bg-[#F4F5F0]"}`}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-extrabold">
                      {item.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] opacity-70">
                      {item.description}
                    </span>
                  </span>
                  <ChevronLeft className="size-3.5 opacity-50" />
                </button>
              );
            })}
          </nav>
          <div className="mt-4 border-t border-[#EEF0E8] pt-3">
            <button
              onClick={() => setLocation("/dashboard")}
              className="btn-press flex w-full items-center gap-2 rounded-2xl px-3 py-3 text-sm font-extrabold text-[var(--brand)] transition duration-200 hover:bg-[var(--brand-soft)]"
            >
              <ArrowRight className="size-4" />
              العودة إلى لوحة التحكم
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
              className="absolute inset-y-0 right-0 w-[min(88vw,360px)] overflow-y-auto bg-white p-4 shadow-lift"
            >
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-[#79837D]">
                    إعدادات المتجر
                  </p>
                  <p className="mt-1 font-extrabold text-[#1F2A25]">
                    {user?.name || "حساب المدير"}
                  </p>
                </div>
                <button
                  onClick={() => setMenuOpen(false)}
                  className="btn-press grid size-10 place-items-center rounded-xl bg-[#F4F5F0] text-[#5C665F]"
                  aria-label="إغلاق القائمة"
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
                    className={`btn-press mb-1 flex w-full items-center gap-3 rounded-2xl px-3 py-4 text-right transition duration-200 ${active === item.id ? "bg-[var(--brand-soft)] text-[var(--brand-strong)]" : "text-[#5C665F] hover:bg-[#F4F5F0]"}`}
                  >
                    <Icon className="size-5" />
                    <span className="flex-1">
                      <span className="block font-extrabold">{item.title}</span>
                      <span className="mt-1 block text-xs opacity-70">
                        {item.description}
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
              eyebrow="الحساب"
              title="الملف الشخصي"
              description="بياناتك الأساسية المرتبطة بحساب Abdou Store. يتم جلب الاسم والبريد من جلسة الدخول الرسمية."
            >
              <div className="space-y-3">
                {loading ? (
                  <div className="h-48 animate-pulse rounded-2xl bg-[#F1F2EC]" />
                ) : (
                  <>
                    <div className="flex items-center gap-4 rounded-2xl bg-[var(--brand-soft)] p-4">
                      <div className="grid size-14 place-items-center rounded-2xl bg-[var(--brand)] text-xl font-black text-white">
                        {user?.name?.charAt(0) || "ع"}
                      </div>
                      <div>
                        <p className="font-extrabold text-[#1F2A25]">
                          {user?.name || "حساب المدير"}
                        </p>
                        <p className="mt-1 text-sm text-[#79837D]">
                          {user?.email || "لا يوجد بريد إلكتروني"}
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
                          اسم المتجر
                        </span>
                        <input
                          value={storeName}
                          onChange={event => setStoreName(event.target.value)}
                          placeholder="اسم المتجر"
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
                        <Save className="ml-2 size-4" />
                        {updateStoreName.isPending
                          ? "جارٍ الحفظ…"
                          : "حفظ اسم المتجر"}
                      </Button>
                    </form>
                    <label className="block rounded-2xl border border-[#EEF0E8] p-4">
                      <span className="text-xs font-extrabold text-[#5C665F]">
                        الاسم الكامل
                      </span>
                      <input
                        value={user?.name || ""}
                        readOnly
                        className="mt-2 h-11 w-full rounded-xl bg-[#F6F7F2] px-3 text-sm font-bold text-[#3D4A43] outline-none"
                      />
                    </label>
                    <label className="block rounded-2xl border border-[#EEF0E8] p-4">
                      <span className="text-xs font-extrabold text-[#5C665F]">
                        البريد الإلكتروني
                      </span>
                      <input
                        value={user?.email || ""}
                        readOnly
                        className="mt-2 h-11 w-full rounded-xl bg-[#F6F7F2] px-3 text-sm font-bold text-[#3D4A43] outline-none"
                      />
                    </label>
                    <label className="block rounded-2xl border border-[#EEF0E8] p-4">
                      <span className="text-xs font-extrabold text-[#5C665F]">
                        رقم الهاتف
                      </span>
                      <input
                        placeholder="سنضيف رقم الهاتف قريبًا"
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
                          تغيير كلمة المرور
                        </p>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-[#8A938D]">
                        سيتم إبطال الجلسات الأخرى تلقائيًا بعد التغيير.
                      </p>
                      <div className="mt-4 space-y-3">
                        <label className="block">
                          <span className="mb-1.5 block text-xs font-extrabold text-[#5C665F]">
                            كلمة المرور الحالية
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
                            كلمة المرور الجديدة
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
                            تأكيد كلمة المرور الجديدة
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
                          ? "جارٍ التحديث…"
                          : "تحديث كلمة المرور"}
                      </Button>
                    </form>
                    <Button
                      variant="outline"
                      onClick={logout}
                      className="btn-press w-full rounded-xl border-[#F3D2CB] font-extrabold text-[#A63D28] transition duration-200 hover:bg-[#FCE8E4]"
                    >
                      تسجيل الخروج
                    </Button>
                  </>
                )}
              </div>
            </Panel>
          )}
          {active === "legal" && (
            <Panel
              eyebrow="المتجر"
              title="المتجر والقانونية"
              description="معلومات الاتصال وحقول السجل وNIF اختيارية ولا تظهر في المتجر إلا إذا عُمرت. الصفحات القانونية قابلة للتعديل وتظهر روابطها في التذييل وتحت نموذج الطلب."
            >
              <form onSubmit={submitLegalSettings} noValidate className="space-y-5">
                <div className="rounded-2xl border border-[#EEF0E8] p-4">
                  <h2 className="text-sm font-extrabold text-[#1F2A25]">
                    معلومات الاتصال والتسجيل
                  </h2>
                  <p className="mt-1 text-xs leading-6 text-[#79837D]">
                    جميع الحقول اختيارية — يُعرض الحقل فقط إذا تم تعميره.
                  </p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-xs font-extrabold text-[#5C665F]">
                        رقم الهاتف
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
                        البريد الإلكتروني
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
                        العنوان
                      </span>
                      <input
                        value={legalForm.contact.address}
                        onChange={event =>
                          updateContactField("address", event.target.value)
                        }
                        maxLength={400}
                        placeholder="العنوان أو مقر النشاط"
                        className="mt-2 h-11 w-full rounded-xl border border-[#E3E1D8] px-3 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-extrabold text-[#5C665F]">
                        رقم السجل التجاري (RC)
                      </span>
                      <input
                        value={legalForm.contact.rc}
                        onChange={event =>
                          updateContactField("rc", event.target.value)
                        }
                        maxLength={80}
                        placeholder="اختياري"
                        className="mt-2 h-11 w-full rounded-xl border border-[#E3E1D8] px-3 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-extrabold text-[#5C665F]">
                        رقم التعريف الجبائي (NIF)
                      </span>
                      <input
                        value={legalForm.contact.nif}
                        onChange={event =>
                          updateContactField("nif", event.target.value)
                        }
                        maxLength={80}
                        placeholder="اختياري"
                        className="mt-2 h-11 w-full rounded-xl border border-[#E3E1D8] px-3 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                      />
                    </label>
                  </div>
                </div>
                <div className="rounded-2xl border border-[#EEF0E8] p-4">
                  <h2 className="text-sm font-extrabold text-[#1F2A25]">
                    الصفحات القانونية
                  </h2>
                  <p className="mt-1 text-xs leading-6 text-[#79837D]">
                    اترك أي حقل فارغًا لاستخدام النص الافتراضي. تُعرض الصفحات
                    على روابط /store/privacy و/store/terms و/store/returns.
                  </p>
                  <div className="mt-4 space-y-4">
                    {LEGAL_PAGE_KEYS.map(key => (
                      <label key={key} className="block">
                        <span className="text-xs font-extrabold text-[#5C665F]">
                          {LEGAL_PAGE_META[key].label}
                        </span>
                        <textarea
                          value={legalForm.legal[key]}
                          onChange={event =>
                            updateLegalField(key, event.target.value)
                          }
                          rows={6}
                          maxLength={20000}
                          placeholder="اتركه فارغًا لاستخدام النص الافتراضي"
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
                  <Save className="ml-2 size-4" />
                  {updateLegalSettings.isPending
                    ? "جارٍ الحفظ…"
                    : "حفظ معلومات المتجر والصفحات القانونية"}
                </Button>
              </form>
            </Panel>
          )}
          {active === "subscription" && (
            <Panel
              eyebrow="الخطة"
              title="الاشتراك والفواتير"
              description="تظهر هنا خطتك الحالية والفواتير عند تفعيل نظام الاشتراكات. هذه الصفحة جاهزة لإضافة الخطط لاحقًا دون تغيير بنية المتجر."
            >
              <div className="rounded-3xl border border-[#DCE7DF] bg-gradient-to-br from-[var(--brand-soft)] to-white p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold text-[var(--brand)]">
                      الخطة الحالية
                    </p>
                    <h2 className="mt-2 text-3xl font-black text-[#1F2A25]">
                      Earth
                    </h2>
                    <p className="mt-2 text-sm text-[#79837D]">
                      الخطة الأساسية النشطة حاليًا
                    </p>
                  </div>
                  <div className="grid size-12 place-items-center rounded-2xl bg-white text-[var(--brand)] shadow-soft">
                    <Sparkles className="size-6" />
                  </div>
                </div>
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#EEF0E8] bg-white p-4">
                    <p className="text-xs text-[#8A938D]">الحالة</p>
                    <p className="mt-2 font-black text-[var(--brand)]">نشطة</p>
                  </div>
                  <div className="rounded-2xl border border-[#EEF0E8] bg-white p-4">
                    <p className="text-xs text-[#8A938D]">تاريخ الانتهاء</p>
                    <p className="mt-2 font-black text-[#1F2A25]">لا يوجد</p>
                  </div>
                  <div className="rounded-2xl border border-[#EEF0E8] bg-white p-4">
                    <p className="text-xs text-[#8A938D]">الفواتير</p>
                    <p className="mt-2 font-black text-[#1F2A25]">لا توجد</p>
                  </div>
                </div>
              </div>
              <p className="mt-4 text-center text-xs text-[#8A938D]">
                سيتم تفعيل اختيار الخطط والدفع عند إطلاق باقات Abdou Store.
              </p>
            </Panel>
          )}
          {active === "payments" && (
            <Panel
              eyebrow="المتجر"
              title="وسائل الدفع"
              description="إعدادات الدفع التي تظهر في رحلة الشراء. الدفع عند الاستلام هو الخيار الافتراضي للمتجر حاليًا."
            >
              <div className="space-y-3">
                <Row
                  icon={Package}
                  title="الدفع عند الاستلام"
                  description="الخيار الافتراضي المتاح لطلبات المتجر."
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-extrabold text-[var(--brand-strong)]">
                    <Check className="size-3.5" />
                    افتراضي
                  </span>
                </Row>
                <Row
                  icon={CreditCard}
                  title="الدفع الإلكتروني"
                  description="ستتم إضافة بوابات الدفع الإلكتروني وربط الحساب لاحقًا."
                >
                  <span className="rounded-full bg-[#F3F4EE] px-3 py-1.5 text-xs font-bold text-[#8A938D]">
                    قريبًا
                  </span>
                </Row>
              </div>
            </Panel>
          )}
          {active === "markets" && (
            <Panel
              eyebrow="البيع"
              title="العملات والأسواق"
              description="حدد السوق والعملة التي يستعملها متجرك في الأسعار والتقارير. الإعدادات الحالية مناسبة للسوق الجزائري."
            >
              <div className="space-y-3">
                <Row
                  icon={Globe2}
                  title="السوق الجزائري"
                  description="الدولة الافتراضية للمتجر والطلبات."
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-extrabold text-[var(--brand-strong)]">
                    <Check className="size-3.5" />
                    مفعّل
                  </span>
                </Row>
                <Row
                  icon={CreditCard}
                  title="الدينار الجزائري · DZD"
                  description="العملة المستخدمة في الأسعار والتوصيل وProfitability Engine."
                >
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-extrabold text-[var(--brand-strong)]">
                    <Check className="size-3.5" />
                    العملة الحالية
                  </span>
                </Row>
                <p className="pt-3 text-center text-xs text-[#8A938D]">
                  إضافة عملات وأسواق أخرى ستتوفر ضمن تحديث قادم.
                </p>
              </div>
            </Panel>
          )}
          {active === "domain" && (
            <Panel
              eyebrow="الربط"
              title="اسم النطاق"
              description="اربط نطاقك المخصص بصفحات المتجر. يتم حفظ بيانات التحقق في إعدادات النطاق الخاصة بحسابك فقط."
            >
              <div className="rounded-2xl bg-[var(--brand-soft)] p-4 text-sm leading-6 text-[#3F5A4D]">
                أضف النطاق بدون `https://`، ثم أنشئ سجل DNS المطلوب لدى مزود
                النطاق. بعد انتشار السجل يمكن متابعة التحقق من هنا.
              </div>
              <div className="mt-5 space-y-4">
                <label className="block">
                  <span className="mb-2 block text-xs font-extrabold text-[#46524C]">
                    النطاق المخصص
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
                    رمز التحقق من Meta
                  </span>
                  <input
                    value={verificationCode}
                    onChange={event => setVerificationCode(event.target.value)}
                    placeholder="اختياري"
                    className="h-12 w-full rounded-xl border border-[#E3E1D8] px-4 text-sm font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                  />
                </label>
                <div className="flex items-center justify-between rounded-2xl border border-[#EEF0E8] p-4">
                  <div>
                    <p className="font-extrabold text-[#1F2A25]">
                      تفعيل النطاق
                    </p>
                    <p className="mt-1 text-xs text-[#8A938D]">
                      يظهر النطاق في صفحات المتجر بعد ربط DNS بنجاح.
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
                      label: "التحقق من نطاق المتجر",
                      domain: domain.trim(),
                      verificationCode: verificationCode.trim(),
                      enabled: domainEnabled,
                    })
                  }
                  className="brand-shine cta-gradient btn-press w-full rounded-xl font-extrabold shadow-cta transition duration-200"
                >
                  <Save className="ml-2 size-4" />
                  حفظ إعدادات النطاق
                </Button>
              </div>
            </Panel>
          )}
          {active === "notifications" && (
            <Panel
              eyebrow="التنبيهات"
              title="الإشعارات"
              description="قنوات الإشعارات الفعلية (WhatsApp وTelegram وبريد الطلبات وغيرها) تُدار وتُحفظ من مركز Connecteurs."
            >
              <div className="space-y-3">
                <Row
                  icon={Bell}
                  title="قنوات الإشعارات"
                  description="لا توجد مفاتيح إشعارات محلية غير محفوظة في هذه الصفحة؛ كل قناة تُفعّل من Connecteurs."
                >
                  <span className="whitespace-nowrap rounded-full bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-extrabold text-[var(--brand-strong)]">
                    {enabledChannels} قناة مفعّلة
                  </span>
                </Row>
                <div className="rounded-2xl border border-dashed border-[#D8E2DA] bg-[#F8FAF7] p-4 text-xs leading-6 text-[#5C665F]">
                  لتفعيل إشعارات الطلبات أو WhatsApp أو Telegram أو بريد
                  Call Center، افتح Connecteurs واضبط القناة المطلوبة هناك.
                </div>
                <Button
                  onClick={() => setLocation("/connecteurs")}
                  variant="outline"
                  className="btn-press mt-3 min-h-11 w-full rounded-xl border-[#DCE5DD] font-extrabold text-[var(--brand)] transition duration-200 hover:bg-[var(--brand-soft)]"
                >
                  فتح Connecteurs لإدارة الإشعارات
                </Button>
              </div>
            </Panel>
          )}
          {active === "security" && (
            <Panel
              eyebrow="الأمان"
              title="الحماية"
              description="إعدادات حماية الطلبات والمحتوى من مركز واحد. لا توجد حماية مطلقة، لكن هذه الطبقات تقلل الطلبات الوهمية والنسخ السطحي للمحتوى."
            >
              <div className="space-y-3">
                <Row
                  icon={LockKeyhole}
                  title="OrderClean"
                  description="حماية الطلبات من التكرار والأنماط المشبوهة."
                >
                  <span className="text-xs font-extrabold text-[var(--brand)]">
                    إدارة
                  </span>
                </Row>
                <Row
                  icon={ShieldCheck}
                  title="ContentGuard"
                  description="حماية الصور والمحتوى مع العلامة المائية والإعدادات المتدرجة."
                >
                  <span className="text-xs font-extrabold text-[var(--brand)]">
                    إدارة
                  </span>
                </Row>
                <Row
                  icon={ShieldCheck}
                  title="Cloudflare Turnstile"
                  description="التحقق من نماذج الطلب ضد البوتات."
                >
                  <span className="text-xs font-extrabold text-[var(--brand)]">
                    إدارة
                  </span>
                </Row>
                <Button
                  onClick={() => setLocation("/connecteurs")}
                  className="brand-shine cta-gradient btn-press mt-3 w-full rounded-xl font-extrabold shadow-cta transition duration-200"
                >
                  <ShieldCheck className="ml-2 size-4" />
                  فتح مركز الحماية
                </Button>
              </div>
            </Panel>
          )}
        </main>
      </div>
    </div>
  );
}
