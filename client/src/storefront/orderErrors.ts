/**
 * Customer-facing order error mapping.
 *
 * tRPC puts Zod validation issues in the error message as raw JSON, and
 * internal failures can carry database/provider details. Public checkout pages
 * must never render either verbatim: every error is converted to a fixed
 * Arabic field/form message (or a generic retry message for unknown failures).
 */

export type OrderErrorField =
  | "customerName"
  | "customerPhone"
  | "customerEmail"
  | "wilaya"
  | "municipality"
  | "address"
  | "notes"
  | "quantity"
  | "lines"
  | "turnstile"
  | "form";

export type OrderFieldErrors = Partial<Record<OrderErrorField, string>>;

type OrderFieldsResult = OrderFieldErrors;

export type OrderErrorContext = "cod" | "digital";

type ZodLikeIssue = {
  path?: unknown;
  message?: unknown;
  code?: unknown;
};

type ErrorLike = {
  message?: unknown;
  data?: unknown;
  shape?: { data?: unknown } | unknown;
};

const MSG = {
  name: "اكتب اسمك الكامل (حرفان على الأقل).",
  nameTooLong: "الاسم طويل جدًا.",
  phone:
    "رقم الهاتف غير صالح. يجب أن يبدأ بـ 05 أو 06 أو 07 ويتكون من 10 أرقام.",
  email: "البريد الإلكتروني غير صالح. تأكد من كتابته مثل: name@example.com",
  wilaya: "اختر الولاية.",
  wilayaCode: "رمز الولاية غير صالح.",
  municipality: "اختر البلدية.",
  address: "أدخل العنوان بالتفصيل.",
  notes: "الملاحظات طويلة جدًا.",
  quantityInvalid: "الكمية المطلوبة غير صالحة أو غير متوفرة.",
  quantityMax: "الكمية المطلوبة غير متوفرة. الحد الأقصى 50 قطعة.",
  quantityUnavailable:
    "الكمية المطلوبة غير متوفرة حاليًا. عدّل الكمية أو اختر منتجًا آخر.",
  emptyCart: "السلة فارغة.",
  lines: "راجع منتجات السلة ثم حاول مرة أخرى.",
  offer: "أحد المنتجات أو العروض في طلبك لم يعد متاحًا. حدّث الطلب وحاول مرة أخرى.",
  delivery: "شركة التوصيل المختارة غير متاحة.",
  turnstile: "تعذر التحقق من الحماية. أعد المحاولة.",
  duplicate: "تم إيقاف الطلب لحماية المتجر من الطلبات المكررة.",
  price: "تعذر حساب سعر الطلب حاليًا. أعد المحاولة.",
  network: "تعذر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى.",
  generic:
    "تعذر إتمام الطلب حاليًا. تحقق من بياناتك وحاول مرة أخرى.",
} as const;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function flattenFieldErrors(value: unknown): ZodLikeIssue[] {
  const record = asRecord(value);
  if (!record) return [];
  const issues: ZodLikeIssue[] = [];
  for (const [field, raw] of Object.entries(record)) {
    if (Array.isArray(raw)) {
      for (const message of raw) {
        if (typeof message === "string") {
          issues.push({ path: field.split("."), message });
        }
      }
    } else if (typeof raw === "string") {
      issues.push({ path: field.split("."), message: raw });
    }
  }
  return issues;
}

function issuesFromContainer(container: unknown): ZodLikeIssue[] | null {
  if (!container) return null;
  if (Array.isArray(container)) {
    return container.filter(
      item => item && typeof item === "object"
    ) as ZodLikeIssue[];
  }
  const record = asRecord(container);
  if (!record) return null;
  if (Array.isArray(record.issues)) {
    return record.issues.filter(
      item => item && typeof item === "object"
    ) as ZodLikeIssue[];
  }
  if (record.fieldErrors) {
    const flattened = flattenFieldErrors(record.fieldErrors);
    if (flattened.length) return flattened;
  }
  return null;
}

function extractZodIssues(error: unknown): ZodLikeIssue[] {
  const record = asRecord(error);
  if (!record) return [];
  const shape = asRecord(record.shape);
  const data = asRecord(record.data);
  const shapeData = asRecord(shape?.data);

  for (const container of [
    data?.zodError,
    shapeData?.zodError,
    data,
    shapeData,
  ]) {
    const issues = issuesFromContainer(container);
    if (issues && issues.length) return issues;
  }

  if (typeof record.message === "string") {
    const trimmed = record.message.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            item => item && typeof item === "object"
          ) as ZodLikeIssue[];
        }
      } catch {
        return [];
      }
    }
  }
  return [];
}

function issuePath(issue: ZodLikeIssue): string[] {
  if (Array.isArray(issue.path)) return issue.path.map(String);
  if (typeof issue.path === "string") {
    return issue.path.split(".").filter(Boolean);
  }
  return [];
}

function mapIssue(
  issue: ZodLikeIssue
): { field: OrderErrorField; message: string } | null {
  const parts = issuePath(issue);
  const root = parts[0];
  const leaf = parts[parts.length - 1];
  const code = typeof issue.code === "string" ? issue.code : "";
  const rawMessage =
    typeof issue.message === "string" ? issue.message.toLowerCase() : "";

  if (!root) return null;

  switch (root) {
    case "customerName":
      return {
        field: "customerName",
        message: code === "too_big" ? MSG.nameTooLong : MSG.name,
      };
    case "customerPhone":
      return { field: "customerPhone", message: MSG.phone };
    case "customerEmail":
      return { field: "customerEmail", message: MSG.email };
    case "wilaya":
      return { field: "wilaya", message: MSG.wilaya };
    case "wilayaCode":
      return { field: "wilaya", message: MSG.wilayaCode };
    case "municipality":
      return { field: "municipality", message: MSG.municipality };
    case "address":
      return { field: "address", message: MSG.address };
    case "notes":
      return { field: "notes", message: MSG.notes };
    case "turnstileToken":
      return { field: "turnstile", message: MSG.turnstile };
    case "appliedOffers":
      return { field: "form", message: MSG.offer };
    case "carrierConnectionId":
      return { field: "form", message: MSG.delivery };
    case "lines": {
      if (parts.length === 1) {
        if (code === "too_small") {
          return { field: "lines", message: MSG.emptyCart };
        }
        return { field: "lines", message: MSG.lines };
      }
      if (leaf === "quantity") {
        if (
          code === "too_big" ||
          rawMessage.includes("50") ||
          rawMessage.includes("max")
        ) {
          return { field: "quantity", message: MSG.quantityMax };
        }
        return { field: "quantity", message: MSG.quantityInvalid };
      }
      if (leaf === "priceOverride") {
        return { field: "quantity", message: MSG.offer };
      }
      return { field: "lines", message: MSG.lines };
    }
    default:
      return null;
  }
}

function mapDomainMessage(
  message: string,
  _context: OrderErrorContext
): OrderFieldsResult | null {
  const text = message.trim();
  if (!text) return null;

  // Never try to interpret raw JSON/stack-like/technical payloads here.
  if (
    text.startsWith("[") ||
    text.startsWith("{") ||
    /\b(?:SQL|ER_[A-Z_]+|ECONN|ENOTFOUND|DATABASE_URL|stack|TypeError|ReferenceError|SyntaxError)\b/i.test(
      text
    )
  ) {
    return { form: MSG.generic };
  }

  if (/failed to fetch|networkerror|network error|fetch failed|load failed/i.test(text)) {
    return { form: MSG.network };
  }
  if (/turnstile|التحقق من الحماية/i.test(text)) {
    return { turnstile: MSG.turnstile };
  }
  if (/إيقاف الطلب|التكرار/i.test(text)) {
    return { form: MSG.duplicate };
  }
  if (/رقم الهاتف|الهاتف/i.test(text)) {
    return { customerPhone: MSG.phone };
  }
  if (/البريد الإلكتروني|البريد/i.test(text)) {
    return { customerEmail: MSG.email };
  }
  if (/اسم|الاسم الكامل/i.test(text)) {
    return { customerName: MSG.name };
  }
  if (/الولاية|رمز الولاية/i.test(text)) {
    return { wilaya: MSG.wilaya };
  }
  if (/البلدية/i.test(text)) {
    return { municipality: MSG.municipality };
  }
  if (/العنوان/i.test(text)) {
    return { address: MSG.address };
  }
  if (/الكمية|كمية|المخزون/i.test(text)) {
    if (/50/.test(text)) return { quantity: MSG.quantityMax };
    return { quantity: MSG.quantityUnavailable };
  }
  if (/السلة فارغة|طلب فارغ|لا يمكن إنشاء طلب/i.test(text)) {
    return { lines: MSG.emptyCart };
  }
  if (/شركة التوصيل/i.test(text)) {
    return { form: MSG.delivery };
  }
  if (/سعر المنتج|غير محدد|سعر الطلب/i.test(text)) {
    return { form: MSG.price };
  }
  if (
    /المنتج|المنتجات|المنتج الرقمي|العرض|العروض|الخيار|لم يعد|غير متاح/i.test(
      text
    )
  ) {
    return { form: MSG.offer };
  }
  return { form: MSG.generic };
}

export function parseOrderError(
  error: unknown,
  context: OrderErrorContext
): OrderFieldErrors {
  if (!error) return {};

  const issues = extractZodIssues(error);
  if (issues.length) {
    const mapped: OrderFieldErrors = {};
    for (const issue of issues) {
      const result = mapIssue(issue);
      if (result && !mapped[result.field]) {
        mapped[result.field] = result.message;
      }
    }
    if (Object.keys(mapped).length) return mapped;
    return { form: MSG.generic };
  }

  const record = asRecord(error);
  const message =
    typeof record?.message === "string"
      ? record.message
      : typeof error === "string"
        ? error
        : "";
  return (
    mapDomainMessage(message, context) ?? {
      form: MSG.generic,
    }
  );
}
