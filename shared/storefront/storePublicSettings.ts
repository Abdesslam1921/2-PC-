export const STORE_PUBLIC_SETTINGS_KEY = "storePublicSettings";

export const LEGAL_PAGE_KEYS = ["privacy", "terms", "returns"] as const;
export type LegalPageKey = (typeof LEGAL_PAGE_KEYS)[number];

export type StoreContactInfo = {
  phone: string;
  email: string;
  address: string;
  rc: string;
  nif: string;
};

export type StoreLegalContent = {
  privacy: string;
  terms: string;
  returns: string;
};

export type StorePublicSettings = {
  contact: StoreContactInfo;
  legal: StoreLegalContent;
};

export type StorePublicPayload = StorePublicSettings & {
  storeName: string;
};

export const LEGAL_PAGE_META: Record<
  LegalPageKey,
  { path: string; label: string; shortLabel: string }
> = {
  privacy: {
    path: "/store/privacy",
    label: "سياسة الخصوصية",
    shortLabel: "الخصوصية",
  },
  terms: {
    path: "/store/terms",
    label: "الشروط والأحكام",
    shortLabel: "الشروط",
  },
  returns: {
    path: "/store/returns",
    label: "سياسة الإرجاع",
    shortLabel: "الإرجاع",
  },
};

export function legalPageFromPath(path: string): LegalPageKey | null {
  const clean = path.split("?")[0].split("#")[0];
  const match = clean.match(/^\/store\/(privacy|terms|returns)\/?$/);
  return match ? (match[1] as LegalPageKey) : null;
}

export const EMPTY_STORE_PUBLIC_SETTINGS: StorePublicSettings = {
  contact: { phone: "", email: "", address: "", rc: "", nif: "" },
  legal: { privacy: "", terms: "", returns: "" },
};

export const EMPTY_STORE_PUBLIC_PAYLOAD: StorePublicPayload = {
  storeName: "",
  ...EMPTY_STORE_PUBLIC_SETTINGS,
};

const LIMITS = {
  phone: 60,
  email: 320,
  address: 400,
  rc: 80,
  nif: 80,
  legal: 20000,
} as const;

function clean(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n/g, "\n").trim().slice(0, max);
}

export function normalizeStorePublicSettings(
  input: unknown
): StorePublicSettings {
  const raw = (input && typeof input === "object" ? input : {}) as {
    contact?: Record<string, unknown>;
    legal?: Record<string, unknown>;
  };
  const contact = raw.contact && typeof raw.contact === "object" ? raw.contact : {};
  const legal = raw.legal && typeof raw.legal === "object" ? raw.legal : {};
  return {
    contact: {
      phone: clean(contact.phone, LIMITS.phone),
      email: clean(contact.email, LIMITS.email),
      address: clean(contact.address, LIMITS.address),
      rc: clean(contact.rc, LIMITS.rc),
      nif: clean(contact.nif, LIMITS.nif),
    },
    legal: {
      privacy: clean(legal.privacy, LIMITS.legal),
      terms: clean(legal.terms, LIMITS.legal),
      returns: clean(legal.returns, LIMITS.legal),
    },
  };
}

export function hasAnyContactInfo(contact: StoreContactInfo): boolean {
  return Boolean(
    contact.phone || contact.email || contact.address
  );
}

export function hasAnyRegistrationInfo(contact: StoreContactInfo): boolean {
  return Boolean(contact.rc || contact.nif);
}

export function defaultLegalText(
  page: LegalPageKey,
  storeName: string
): string {
  const name = storeName.trim() || "المتجر";
  if (page === "privacy") {
    return `تحترم إدارة ${name} خصوصية زواره وعملائه. نجمع فقط البيانات اللازمة لمعالجة الطلبات والتوصيل والتواصل معك، مثل الاسم ورقم الهاتف والعنوان. لا نبيع بياناتك الشخصية لأي طرف ثالث، ولا نشاركها إلا مع جهات التوصيل أو الخدمات التقنية الضرورية لإتمام طلبك. يمكنك طلب تعديل بياناتك أو حذفها عبر معلومات الاتصال المنشورة في هذه الصفحة.`;
  }
  if (page === "terms") {
    return `باستخدامك متجر ${name} فإنك توافق على الشروط التالية: تُعرض المنتجات والأسعار لأغراض البيع بالتجزئة، ويتم تأكيد الطلب هاتفيًا قبل الإرسال. الدفع متاح عند الاستلام وفق منطقتك، وتُطبَّق رسوم التوصيل الموضحة عند الطلب. تحتفظ إدارة المتجر بحق إلغاء أي طلب غير مكتمل البيانات أو غير متوفر في المخزون مع إبلاغ العميل.`;
  }
  return `يمكنك طلب إرجاع أو استبدال المنتج خلال 7 أيام من الاستلام إذا كان المنتج بحالته الأصلية وغير مستعمل وبكامل تغليفه. لا تُقبل المنتجات التالفة بسبب سوء الاستخدام أو المنتجات الرقمية بعد تسليمها. لتقديم طلب إرجاع، تواصل مع إدارة ${name} عبر معلومات الاتصال المنشورة، وسيتم إرشادك إلى خطوات الإرجاع وتغطية مصاريف الشحن حسب الحالة.`;
}

export function resolveLegalText(
  settings: StorePublicSettings,
  page: LegalPageKey,
  storeName: string
): string {
  return settings.legal[page].trim() || defaultLegalText(page, storeName);
}

export function normalizeStorePublicPayload(
  input: unknown,
  fallbackStoreName = ""
): StorePublicPayload {
  const raw = (input && typeof input === "object" ? input : {}) as {
    storeName?: unknown;
  };
  const settings = normalizeStorePublicSettings(input);
  return {
    storeName:
      typeof raw.storeName === "string" && raw.storeName.trim()
        ? raw.storeName.trim().slice(0, 160)
        : fallbackStoreName,
    ...settings,
  };
}
