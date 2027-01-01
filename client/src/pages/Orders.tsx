import {
  AlertCircle,
  Banknote,
  ClipboardList,
  FileText,
  Loader2,
  MapPin,
  PackageCheck,
  Phone,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Truck,
  UserRound,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/i18n/LanguageContext";
import { EmptyState } from "@/components/EmptyState";
import { PageIntro } from "@/components/PageIntro";
import { EntityCard, PhoneLink } from "@/components/dashboard/EntityCard";
import { ResponsiveView } from "@/components/dashboard/ResponsiveView";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useLocation, useSearch } from "wouter";

const formatPrice = (value: string, locale: string, currency: string) =>
  `${new Intl.NumberFormat(locale === "ar" ? "ar-DZ" : locale === "fr" ? "fr-DZ" : "en-US", { maximumFractionDigits: 2 }).format(Number(value))} ${currency}`;
export const sameWilayaCode = (
  left?: string | number | null,
  right?: string | number | null
) =>
  String(left ?? "")
    .replace(/\D/g, "")
    .padStart(2, "0") ===
  String(right ?? "")
    .replace(/\D/g, "")
    .padStart(2, "0");
const STATUS_META = {
  new: {
    labelKey: "orders.status.new",
    className: "bg-[var(--warm-soft)] text-[#A8641F]",
    icon: PackageCheck,
  },
  review: {
    labelKey: "orders.status.review",
    className: "bg-[#FCE8E4] text-[#A63D28]",
    icon: ShieldAlert,
  },
  confirmed: {
    labelKey: "orders.status.confirmed",
    className: "bg-[var(--brand-soft)] text-[var(--brand-strong)]",
    icon: PackageCheck,
  },
  processing: {
    labelKey: "orders.status.processing",
    className: "bg-[#F1F3EE] text-[#4A5A52]",
    icon: Loader2,
  },
  at_carrier: {
    labelKey: "orders.status.at_carrier",
    className: "bg-[#DDEAE2] text-[var(--brand)]",
    icon: Truck,
  },
  shipped: {
    labelKey: "orders.status.shipped",
    className: "bg-[var(--brand-soft)] text-[var(--brand)]",
    icon: Send,
  },
  delivered: {
    labelKey: "orders.status.delivered",
    className: "bg-[#D8EBDF] text-[var(--brand-strong)]",
    icon: PackageCheck,
  },
  returned: {
    labelKey: "orders.status.returned",
    className: "bg-[#FBE6E1] text-[#A63D28]",
    icon: RotateCcw,
  },
  cancelled: {
    labelKey: "orders.status.cancelled",
    className: "bg-[#FCE8E4] text-[#A63D28]",
    icon: XCircle,
  },
  customer_unresponsive: {
    labelKey: "orders.status.customer_unresponsive",
    className: "bg-[var(--warm-soft)] text-[#A8641F]",
    icon: Phone,
  },
  phone_cancelled: {
    labelKey: "orders.status.phone_cancelled",
    className: "bg-[#FCE8E4] text-[#A63D28]",
    icon: Phone,
  },
  fake: {
    labelKey: "orders.status.fake",
    className: "bg-[#F1F2EE] text-[#6B7268]",
    icon: XCircle,
  },
  abandoned: {
    labelKey: "orders.status.abandoned",
    className: "bg-[#FCE8E4] text-[#A63D28]",
    icon: ClipboardList,
  },
} as const;
type OrderScope = "general" | "mine" | "abandoned";
type EditableStatus =
  | "review"
  | "confirmed"
  | "processing"
  | "at_carrier"
  | "shipped"
  | "returned"
  | "cancelled"
  | "customer_unresponsive"
  | "phone_cancelled"
  | "fake"
  | "abandoned";

type StockWarning = {
  kind: "stock_warning";
  at?: string;
  lines?: Array<{
    title?: string;
    requested?: number;
    available?: number | null;
  }>;
};

/** Carrier/webhook transitions persist shortages here instead of blocking. */
function stockWarningFor(order: {
  appliedOffers?: unknown;
}): StockWarning | null {
  const offers = Array.isArray(order.appliedOffers) ? order.appliedOffers : [];
  const entry = offers.find(
    item =>
      item &&
      typeof item === "object" &&
      (item as { kind?: unknown }).kind === "stock_warning"
  );
  return (entry as StockWarning | undefined) ?? null;
}

type Order = {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  wilaya: string;
  municipality?: string | null;
  address: string;
  total: string;
  fulfillmentStatus: keyof typeof STATUS_META;
  createdAt: string | Date;
  carrierTracking?: string | null;
  carrierStatus?: string | null;
  shippingLabelUrl?: string | null;
  appliedOffers?: unknown;
  items: Array<{ id: number; productId: number | null; title: string }>;
};

const shortDate = (value: string | Date, locale: string) =>
  new Intl.DateTimeFormat(
    locale === "ar" ? "ar-DZ" : locale === "fr" ? "fr-DZ" : "en-US",
    {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }
  ).format(new Date(value));

const listSeparator = (locale: string) => (locale === "ar" ? "، " : ", ");

const STATUS_ORDER: Array<keyof typeof STATUS_META> = [
  "review",
  "confirmed",
  "processing",
  "at_carrier",
  "shipped",
  "delivered",
  "returned",
  "cancelled",
  "customer_unresponsive",
  "phone_cancelled",
  "fake",
  "abandoned",
];

const statusOptions = STATUS_ORDER.map(value => ({
  value,
  labelKey: `orders.status.${value}`,
}));

function OrderStatusBadge({
  status,
  compact = false,
}: {
  status: keyof typeof STATUS_META;
  compact?: boolean;
}) {
  const { t } = useLanguage();
  const current = STATUS_META[status] ?? STATUS_META.new;
  const StatusIcon = current.icon;
  const label = t(current.labelKey);
  const text = compact ? label.split(" · ")[0] : label;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-extrabold ${compact ? "text-[10px]" : "text-[11px]"} ${current.className}`}
    >
      <StatusIcon
        className={`size-3.5 ${status === "processing" ? "animate-spin" : ""}`}
      />
      {text}
    </span>
  );
}

function OrderStatusSelect({
  order,
  disabled,
  onChange,
  compact = false,
  className = "",
}: {
  order: Order;
  disabled?: boolean;
  onChange: (status: EditableStatus) => void;
  compact?: boolean;
  className?: string;
}) {
  const { t } = useLanguage();
  return (
    <select
      disabled={
        disabled || ["delivered", "returned"].includes(order.fulfillmentStatus)
      }
      value={order.fulfillmentStatus}
      onChange={event => onChange(event.target.value as EditableStatus)}
      aria-label={t("orders.updateStatusAria", {
        orderNumber: order.orderNumber,
      })}
      className={`${compact ? "h-9 text-[10px]" : "h-9 text-[11px]"} w-full max-w-full rounded-xl border border-[#E3E1D8] bg-white px-2 font-extrabold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10 disabled:cursor-not-allowed disabled:bg-[#F5F6F2] ${className}`}
    >
      <option value="new" disabled>
        {t("orders.status.newOption")}
      </option>
      {statusOptions.map(option => (
        <option key={option.value} value={option.value}>
          {t(option.labelKey)}
        </option>
      ))}
    </select>
  );
}

function OrderEditButton({
  order,
  onEdit,
  card = false,
}: {
  order: Order;
  onEdit: () => void;
  card?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <button
      type="button"
      onClick={onEdit}
      aria-label={t("orders.editAria", { orderNumber: order.orderNumber })}
      className={`btn-press grid place-items-center rounded-lg border border-[#E3E1D8] bg-white text-[var(--brand)] transition-colors duration-200 hover:border-[var(--brand)] hover:bg-[var(--brand-soft)] ${
        card ? "size-11" : "size-8"
      }`}
    >
      <Pencil className="size-4" />
    </button>
  );
}

function OrderLabelActions({
  order,
  onLabel,
  pending,
  compact = false,
}: {
  order: Order;
  onLabel: () => void;
  pending: boolean;
  compact?: boolean;
}) {
  const { t } = useLanguage();
  const label = order.shippingLabelUrl
    ? t("orders.labelRedo")
    : t("orders.labelAction");
  return (
    <div
      className={`flex flex-col items-start ${compact ? "gap-0.5" : "gap-1.5"}`}
    >
      <button
        type="button"
        onClick={onLabel}
        disabled={pending}
        aria-label={label}
        className={`btn-press inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D8E4DC] bg-[var(--brand-soft)] px-3 text-xs font-extrabold text-[var(--brand-strong)] transition hover:bg-[#DDEAE2] disabled:opacity-50 ${
          compact ? "px-2" : ""
        }`}
      >
        <FileText className="size-3.5" />
        {compact ? <span className="sr-only">{label}</span> : label}
      </button>
      {order.carrierTracking && (
        <span
          className={`max-w-full truncate font-bold text-[#79837D] ${
            compact ? "text-[9px]" : "text-[10px]"
          }`}
        >
          {t("orders.trackingLabel", { tracking: order.carrierTracking })}
        </span>
      )}
      {!compact && order.carrierStatus && (
        <span
          className={`font-bold text-[#79837D] ${
            compact ? "text-[9px]" : "text-[10px]"
          }`}
        >
          {t("orders.carrierStatusLabel", { status: order.carrierStatus })}
        </span>
      )}
      {order.shippingLabelUrl && (
        <a
          href={order.shippingLabelUrl}
          target="_blank"
          rel="noreferrer"
          className="text-[10px] font-extrabold text-[var(--brand)] underline-offset-2 hover:underline"
        >
          {compact ? t("orders.pdfShort") : t("orders.pdfDownload")}
        </a>
      )}
    </div>
  );
}

function OrderCard({
  order,
  selected,
  selectable,
  onToggle,
  onStatus,
  onLabel,
  onEdit,
  onProduct,
  statusPending,
  labelPending,
}: {
  order: Order;
  selected: boolean;
  selectable: boolean;
  onToggle: () => void;
  onStatus: (status: EditableStatus) => void;
  onLabel: () => void;
  onEdit: () => void;
  onProduct: (productId: number) => void;
  statusPending: boolean;
  labelPending: boolean;
}) {
  const { t, locale } = useLanguage();
  const warning = stockWarningFor(order);
  return (
    <EntityCard testId="order-card" selected={selected} className="space-y-3">
      <div className="flex items-start gap-2">
        <label className="grid size-11 shrink-0 place-items-center">
          <input
            type="checkbox"
            aria-label={t("orders.selectAria", {
              orderNumber: order.orderNumber,
            })}
            checked={selected}
            disabled={!selectable}
            onChange={onToggle}
            className="size-4 accent-[var(--brand)]"
          />
        </label>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-extrabold text-[var(--brand)]">
              {order.orderNumber}
            </p>
            <span className="text-[10px] font-bold text-[#79837D]">
              {shortDate(order.createdAt, locale)}
            </span>
            {order.fulfillmentStatus === "abandoned" && (
              <span className="inline-flex rounded-full bg-[#A63D28] px-2.5 py-0.5 text-[10px] font-black text-white">
                {t("orders.abandonedBadge")}
              </span>
            )}
            <OrderStatusBadge status={order.fulfillmentStatus} />
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-[13px] font-extrabold text-[#1F2A25]">
            <UserRound className="size-3.5 shrink-0 text-[var(--brand)]" />
            {order.customerName}
          </p>
          <PhoneLink
            phone={order.customerPhone}
            ariaLabel={t("orders.callCustomerAria", {
              name: order.customerName,
            })}
          />
          <p className="flex items-center gap-1.5 text-xs font-bold text-[#4A5A52]">
            <MapPin className="size-3.5 shrink-0 text-[var(--brand)]" />
            {order.wilaya}
            {order.municipality ? ` · ${order.municipality}` : ""}
          </p>
          <p className="mt-1 line-clamp-2 text-xs leading-6 text-[#79837D]">
            {order.address}
          </p>
          {warning && (
            <p
              title={(warning.lines ?? [])
                .map(line =>
                  t("orders.stockLine", {
                    title: line.title ?? "",
                    requested: line.requested ?? "?",
                    available: line.available ?? t("orders.stockUnknown"),
                  })
                )
                .join("\n")}
              className="mt-1.5 flex items-start gap-1 rounded-lg bg-[#FCE8E4] px-2 py-1 text-[10px] font-bold leading-4 text-[#A63D28]"
            >
              <AlertCircle className="mt-0.5 size-3 shrink-0" />
              {t("orders.stockDiff")}{" "}
              {(warning.lines ?? [])
                .map(line => line.title)
                .filter(Boolean)
                .join(listSeparator(locale)) || t("orders.stockDiffFallback")}
            </p>
          )}
        </div>
      </div>

      <div className="rounded-xl bg-[#FAFAF7] p-3">
        <p className="text-[10px] font-extrabold text-[#79837D]">
          {t("orders.productsLabel")}
        </p>
        <div className="mt-1.5 flex flex-col gap-1">
          {order.items.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => item.productId && onProduct(item.productId)}
              className="truncate text-start text-xs font-extrabold text-[var(--brand)] transition-colors hover:text-[var(--brand-strong)]"
            >
              {item.title}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F0F1EA] pt-3">
        <div>
          <p className="text-[10px] font-extrabold text-[#79837D]">
            {t("orders.totalLabel")}
          </p>
          <p className="text-base font-extrabold text-[#1F2A25]">
            {formatPrice(order.total, locale, t("orders.currency"))}
          </p>
        </div>
        <OrderLabelActions
          order={order}
          onLabel={onLabel}
          pending={labelPending}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-[#F0F1EA] pt-3">
        <div className="min-w-48 flex-1">
          <OrderStatusSelect
            order={order}
            disabled={statusPending}
            onChange={onStatus}
          />
        </div>
        <OrderEditButton order={order} onEdit={onEdit} card />
      </div>
    </EntityCard>
  );
}

function OrdersTable({
  orders,
  mode,
  selectedIds,
  allSelected,
  onToggleAll,
  toggleOrder,
  onStatus,
  statusPending,
  onLabel,
  labelPending,
  onEdit,
  onProduct,
}: {
  orders: Order[];
  mode: "tablet" | "desktop";
  selectedIds: number[];
  allSelected: boolean;
  onToggleAll: () => void;
  toggleOrder: (id: number) => void;
  onStatus: (orderId: number, status: EditableStatus) => void;
  statusPending: boolean;
  onLabel: (order: Order) => void;
  labelPending: boolean;
  onEdit: (order: Order) => void;
  onProduct: (productId: number) => void;
}) {
  const { t, locale } = useLanguage();
  const compact = mode === "tablet";
  const cell = compact ? "px-2 py-3 align-top" : "px-5 py-4";
  const head = compact
    ? "border-b border-[#EEEFE8] bg-[#FAFAF7] text-[10px] font-extrabold text-[#8A938D]"
    : "border-b border-[#EEEFE8] bg-[#FAFAF7] text-xs font-extrabold text-[#8A938D]";
  const selectable = (order: Order) =>
    !["cancelled", "fake", "phone_cancelled", "review"].includes(
      order.fulfillmentStatus
    );
  return (
    <div className="home-card overflow-hidden" data-testid="orders-table">
      <table className="w-full table-fixed text-start">
        {compact && (
          <colgroup>
            <col className="w-[6%]" />
            <col className="w-[16%]" />
            <col className="w-[23%]" />
            <col className="w-[13%]" />
            <col className="w-[13%]" />
            <col className="w-[12%]" />
            <col className="w-[10%]" />
            <col className="w-[7%]" />
          </colgroup>
        )}
        <thead className={head}>
          <tr>
            <th className={cell}>
              <label className="grid min-h-11 place-items-center">
                <input
                  type="checkbox"
                  aria-label={t("orders.table.selectAllAria")}
                  checked={allSelected}
                  onChange={onToggleAll}
                  className="size-4 accent-[var(--brand)]"
                />
              </label>
            </th>
            <th className={cell}>{t("orders.table.order")}</th>
            <th className={cell}>{t("orders.table.customer")}</th>
            {!compact && <th className={cell}>{t("orders.table.address")}</th>}
            <th className={cell}>{t("orders.table.product")}</th>
            <th className={cell}>{t("orders.table.total")}</th>
            <th className={cell}>{t("orders.table.status")}</th>
            {!compact && (
              <th className={cell}>{t("orders.table.updateStatus")}</th>
            )}
            <th className={cell}>{t("orders.table.shipping")}</th>
            <th className={cell}>
              {compact
                ? t("orders.table.actionsCompact")
                : t("orders.table.actions")}
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.map(order => {
            const warning = stockWarningFor(order);
            return (
              <tr
                key={order.id}
                className="border-b border-[#F0F1EA] transition-colors duration-200 last:border-0 hover:bg-[#FAFBF7]"
                data-testid="order-row"
              >
                <td className={cell}>
                  <label className="grid min-h-11 place-items-center">
                    <input
                      type="checkbox"
                      aria-label={t("orders.selectAria", {
                        orderNumber: order.orderNumber,
                      })}
                      checked={selectedIds.includes(order.id)}
                      disabled={!selectable(order)}
                      onChange={() => toggleOrder(order.id)}
                      className="size-4 accent-[var(--brand)]"
                    />
                  </label>
                </td>
                <td className={cell}>
                  {order.fulfillmentStatus === "abandoned" && (
                    <span className="mb-1.5 inline-flex rounded-full bg-[#A63D28] px-2.5 py-0.5 text-[10px] font-black text-white">
                      {t("orders.abandonedBadge")}
                    </span>
                  )}
                  <p className="font-extrabold text-[var(--brand)]">
                    {order.orderNumber}
                  </p>
                  {warning && (
                    <p
                      title={(warning.lines ?? [])
                        .map(line =>
                          t("orders.stockLine", {
                            title: line.title ?? "",
                            requested: line.requested ?? "?",
                            available:
                              line.available ?? t("orders.stockUnknown"),
                          })
                        )
                        .join("\n")}
                      className="mt-1.5 flex items-start gap-1 rounded-lg bg-[#FCE8E4] px-2 py-1 text-[10px] font-bold leading-4 text-[#A63D28]"
                    >
                      <AlertCircle className="mt-0.5 size-3 shrink-0" />
                      {t("orders.stockDiff")}{" "}
                      {(warning.lines ?? [])
                        .map(line => line.title)
                        .filter(Boolean)
                        .join(listSeparator(locale)) ||
                        t("orders.stockDiffFallback")}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-[#8A938D]">
                    {shortDate(order.createdAt, locale)}
                  </p>
                </td>
                <td className={compact ? cell : "px-5 py-4"}>
                  <p className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-[#1F2A25]">
                    <UserRound className="size-3.5 shrink-0 text-[var(--brand)]" />
                    {order.customerName}
                  </p>
                  <PhoneLink
                    phone={order.customerPhone}
                    compact
                    ariaLabel={t("orders.callCustomerAria", {
                      name: order.customerName,
                    })}
                    className="mt-1"
                  />
                  {compact && (
                    <>
                      <p className="mt-1 flex items-center gap-1 text-[10px] font-bold text-[#4A5A52]">
                        <MapPin className="size-3 shrink-0 text-[var(--brand)]" />
                        {order.wilaya}
                        {order.municipality ? ` · ${order.municipality}` : ""}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[10px] leading-5 text-[#8A938D]">
                        {order.address}
                      </p>
                    </>
                  )}
                </td>
                {!compact && (
                  <td className="max-w-64 px-5 py-4">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[#4A5A52]">
                      <MapPin className="size-3.5 text-[var(--brand)]" />
                      {order.wilaya}
                      {order.municipality ? ` · ${order.municipality}` : ""}
                    </p>
                    <p className="mt-1 truncate text-xs text-[#8A938D]">
                      {order.address}
                    </p>
                  </td>
                )}
                <td className={compact ? cell : "px-5 py-4"}>
                  <div
                    className={
                      compact
                        ? "flex flex-col gap-0.5"
                        : "flex max-w-56 flex-col gap-1"
                    }
                  >
                    {order.items.map(item => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          item.productId && onProduct(item.productId)
                        }
                        className={`truncate text-end font-extrabold text-[var(--brand)] transition-colors duration-200 hover:text-[var(--brand-strong)] ${
                          compact ? "text-[10px]" : "text-xs"
                        }`}
                      >
                        {item.title}
                      </button>
                    ))}
                  </div>
                </td>
                <td
                  className={`${cell} ${compact ? "whitespace-nowrap text-[10px]" : "text-sm"} font-extrabold text-[#1F2A25]`}
                >
                  {formatPrice(order.total, locale, t("orders.currency"))}
                </td>
                <td className={cell}>
                  <OrderStatusBadge
                    status={order.fulfillmentStatus}
                    compact={compact}
                  />
                  {compact && (
                    <div className="mt-1.5">
                      <OrderStatusSelect
                        order={order}
                        compact
                        disabled={statusPending}
                        onChange={status => onStatus(order.id, status)}
                      />
                    </div>
                  )}
                </td>
                {!compact && (
                  <td className="px-5 py-4">
                    <OrderStatusSelect
                      order={order}
                      disabled={statusPending}
                      onChange={status => onStatus(order.id, status)}
                    />
                  </td>
                )}
                <td className={cell}>
                  <OrderLabelActions
                    order={order}
                    onLabel={() => onLabel(order)}
                    pending={labelPending}
                    compact={compact}
                  />
                </td>
                <td className={cell}>
                  <OrderEditButton order={order} onEdit={() => onEdit(order)} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export default function Orders() {
  const { t, locale } = useLanguage();
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [errorCopied, setErrorCopied] = useState(false);
  const [connectionId, setConnectionId] = useState<number | null>(null);
  const ordersQuery = trpc.orders.list.useQuery();
  const messageOrdersQuery = trpc.messageOrder.list.useQuery();
  const updateMessageOrderStatus = trpc.messageOrder.updateStatus.useMutation({
    onSuccess: async () => {
      await messageOrdersQuery.refetch();
      toast.success(
        t("orders.toast.statusUpdated", { status: t("orders.status.new") })
      );
    },
    onError: error => toast.error(error.message),
  });
  const carrierQuery = trpc.delivery.carriers.useQuery();
  const utils = trpc.useUtils();
  const productsQuery = trpc.products.list.useQuery();
  const [manualOpen, setManualOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    productId: "",
    quantity: "1",
    customerName: "",
    customerPhone: "",
    wilaya: "",
    municipality: "",
    address: "",
    fulfillmentStatus: "new" as "new" | "confirmed" | "abandoned",
  });
  const createManual = trpc.orders.createManual.useMutation({
    onSuccess: async () => {
      toast.success(t("orders.toast.manualCreated"));
      setManualOpen(false);
      await utils.orders.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const updateStatus = trpc.orders.updateStatus.useMutation({
    onMutate: async variables => {
      await utils.orders.list.cancel();
      const previousOrders = utils.orders.list.getData();
      utils.orders.list.setData(undefined, current =>
        current?.map(order =>
          order.id === variables.orderId
            ? { ...order, fulfillmentStatus: variables.fulfillmentStatus }
            : order
        )
      );
      return { previousOrders };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousOrders)
        utils.orders.list.setData(undefined, context.previousOrders);
    },
    onSuccess: async (_order, variables) => {
      toast.success(
        t("orders.toast.statusUpdated", {
          status: t(`orders.status.${variables.fulfillmentStatus}`),
        })
      );
      await utils.orders.list.invalidate();
    },
  });
  const bulkUpload = trpc.delivery.bulkUploadEcotrack.useMutation({
    onSuccess: async result => {
      setSelectedIds([]);
      const details = result.failed
        .map(item =>
          t("orders.bulk.errorLine", {
            orderNumber:
              item.orderNumber ?? t("orders.bulk.errorFallbackOrder"),
            error: item.error,
          })
        )
        .join("\n");
      setErrorCopied(false);
      setBulkError(
        result.tracked < result.submitted
          ? details || t("orders.bulk.noData")
          : null
      );
      if (result.tracked === result.submitted)
        toast.success(t("orders.bulk.success", { count: result.tracked }), {
          duration: 5000,
        });
      await utils.orders.list.invalidate();
    },
    onError: error => {
      setErrorCopied(false);
      setBulkError(error.message || t("orders.bulk.uploadFailed"));
    },
  });
  const createShippingLabel = trpc.delivery.createShippingLabel.useMutation({
    onSuccess: async () => {
      toast.success(t("orders.toast.labelCreated"));
      await utils.orders.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  /**
   * Sidebar sub-navigation scope:
   *   general  = كل الطلبات
   *   mine     = كل الطلبات باستثناء المتروكة
   *   abandoned= الطلبات المتروكة فقط
   */
  const scopeParam = new URLSearchParams(useSearch()).get("scope");
  const scope: OrderScope =
    scopeParam === "mine"
      ? "mine"
      : scopeParam === "abandoned"
        ? "abandoned"
        : "general";
  const orders = useMemo(
    () =>
      (ordersQuery.data ?? []).filter(order => {
        if (scope === "abandoned" && order.fulfillmentStatus !== "abandoned")
          return false;
        if (scope === "mine" && order.fulfillmentStatus === "abandoned")
          return false;
        const term = search.trim().toLocaleLowerCase("ar");
        return (
          !term ||
          order.orderNumber.toLocaleLowerCase("ar").includes(term) ||
          order.customerName.toLocaleLowerCase("ar").includes(term) ||
          order.customerPhone.includes(term)
        );
      }),
    [ordersQuery.data, search, scope]
  );
  const ecotrackConnections = useMemo(
    () =>
      (carrierQuery.data ?? []).filter(
        item => item.provider === "ecotrack" && item.status === "connected"
      ),
    [carrierQuery.data]
  );
  useEffect(() => {
    if (connectionId === null && ecotrackConnections[0])
      setConnectionId(ecotrackConnections[0].id);
  }, [connectionId, ecotrackConnections]);
  const selectableIds = orders
    .filter(
      order =>
        !["cancelled", "fake", "phone_cancelled", "review"].includes(
          order.fulfillmentStatus
        )
    )
    .map(order => order.id);
  const allSelected =
    selectableIds.length > 0 &&
    selectableIds.every(id => selectedIds.includes(id));
  const setStatus = (orderId: number, fulfillmentStatus: EditableStatus) =>
    updateStatus.mutate({ orderId, fulfillmentStatus });
  const toggleOrder = (id: number) =>
    setSelectedIds(current =>
      current.includes(id)
        ? current.filter(item => item !== id)
        : [...current, id]
    );
  const uploadSelected = () => {
    if (!selectedIds.length) return toast.error(t("orders.bulk.selectOne"));
    if (connectionId === null)
      return toast.error(t("orders.bulk.noConnection"));
    bulkUpload.mutate({ orderIds: selectedIds, connectionId });
  };
  const createLabel = (order: Order) => {
    if (!order.carrierTracking)
      return toast.error(t("orders.bulk.requireTracking"));
    createShippingLabel.mutate({
      orderId: order.id,
      tracking: order.carrierTracking,
    });
  };

  return (
    <div className="home-scope">
      <PageIntro
        eyebrow={t("orders.page.eyebrow")}
        title={t("orders.page.title")}
        description={t("orders.page.description")}
        action={
          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            <div className="-mt-1 rounded-xl bg-[var(--brand-soft)] px-4 py-2 text-center text-xs font-extrabold text-[var(--brand-strong)]">
              {t("orders.page.savedCount", {
                count: ordersQuery.data?.length ?? 0,
              })}
            </div>
            <Button
              variant="outline"
              onClick={() => setManualOpen(true)}
              className="btn-press h-10 rounded-xl border-[#D8E4DC] bg-white px-4 text-xs font-extrabold text-[var(--brand-strong)]"
            >
              <Plus className="ms-1.5 size-4" />
              {t("orders.page.manualCreate")}
            </Button>
          </div>
        }
      />
      <nav aria-label={t("orders.scope.label")} className="dash-tabs">
        {(
          [
            { id: "general", label: t("orders.scope.general"), to: "/orders" },
            {
              id: "mine",
              label: t("orders.scope.mine"),
              to: "/orders?scope=mine",
            },
            {
              id: "abandoned",
              label: t("orders.scope.abandoned"),
              to: "/orders?scope=abandoned",
            },
          ] as const
        ).map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => setLocation(item.to)}
            className={`dash-tab ${scope === item.id ? "is-active" : ""}`}
          >
            {item.label}
          </button>
        ))}
      </nav>
      <div className="home-card mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex h-11 w-full items-center gap-2 rounded-xl border border-transparent bg-[#F5F6F2] px-3 text-[#8A938D] transition focus-within:border-[var(--brand)] focus-within:bg-white focus-within:ring-4 focus-within:ring-[var(--brand)]/10 sm:max-w-xs">
          <Search className="size-4" />
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            className="w-full bg-transparent text-sm text-[#1F2A25] outline-none placeholder:text-[#A8AFA9]"
            placeholder={t("orders.search.placeholder")}
            aria-label={t("orders.search.aria")}
          />
        </label>
        <div className="inline-flex items-center gap-2 px-3 text-xs font-bold text-[#79837D]">
          <Banknote className="size-4 text-[var(--brand)]" />
          {t("orders.pickup")}
        </div>
      </div>
      <div className="home-card mb-5 flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <input
            type="checkbox"
            aria-label={t("orders.bulk.selectAllAria")}
            checked={allSelected}
            onChange={() => setSelectedIds(allSelected ? [] : selectableIds)}
            className="size-4 accent-[var(--brand)]"
          />
          <span className="text-xs font-extrabold text-[#4A5A52]">
            {selectedIds.length
              ? t("orders.bulk.selected", { count: selectedIds.length })
              : t("orders.bulk.prompt")}
          </span>
          {ecotrackConnections.length > 0 && (
            <label className="flex items-center gap-2 text-xs font-extrabold text-[#4A5A52]">
              {t("orders.bulk.accountLabel")}
              <select
                aria-label={t("orders.bulk.accountAria")}
                value={connectionId ?? ""}
                onChange={event => setConnectionId(Number(event.target.value))}
                className="h-9 max-w-48 rounded-xl border border-[#E3E1D8] bg-white px-2 text-[11px] font-extrabold text-[var(--brand)] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
              >
                <option value="" disabled>
                  {t("orders.bulk.accountPlaceholder")}
                </option>
                {ecotrackConnections.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.accountName}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <Button
          onClick={uploadSelected}
          disabled={!selectedIds.length || bulkUpload.isPending}
          className="brand-shine cta-gradient btn-press h-11 rounded-xl px-5 text-xs font-extrabold text-white shadow-cta"
        >
          {bulkUpload.isPending ? (
            <Loader2 className="ms-2 size-4 animate-spin" />
          ) : (
            <Send className="ms-2 size-4" />
          )}
          {t("orders.bulk.upload")}
        </Button>
      </div>
      {bulkError && (
        <div
          role="alert"
          className="sticky top-3 z-30 mb-5 rounded-[20px] border border-[#F3D2CB] bg-[#FCE8E4] px-4 py-4 text-sm font-bold leading-7 text-[#A63D28] shadow-lift"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 font-extrabold">
              <AlertCircle className="size-4 shrink-0" />
              {t("orders.bulk.errorTitle")}
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(bulkError);
                  setErrorCopied(true);
                }}
                className="btn-press text-xs font-extrabold underline"
              >
                {errorCopied ? t("orders.bulk.copied") : t("orders.bulk.copy")}
              </button>
              <button
                type="button"
                onClick={() => setBulkError(null)}
                className="btn-press text-xs font-extrabold underline"
              >
                {t("orders.bulk.hide")}
              </button>
            </div>
          </div>
          <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-white/70 p-3 text-start font-sans text-xs">
            {bulkError}
          </pre>
        </div>
      )}
      {updateStatus.error && (
        <p className="mb-5 flex items-center gap-2 rounded-xl border border-[#F3D2CB] bg-[#FCE8E4] px-4 py-3 text-sm font-bold text-[#A63D28]">
          <AlertCircle className="size-4 shrink-0" />
          {updateStatus.error.message}
        </p>
      )}
      {messageOrdersQuery.data?.length ? (
        <div className="home-card mb-6 overflow-hidden">
          <div className="border-b border-[#ECEDE6] bg-[var(--brand-soft)] p-4">
            <h3 className="text-sm font-extrabold text-[var(--brand-strong)]">
              {t("orders.message.section", {
                count: messageOrdersQuery.data.length,
              })}
            </h3>
            <p className="mt-1 text-xs text-[#5B6B62]">
              {t("orders.message.description")}
            </p>
          </div>
          <div className="divide-y divide-[#F0F1EA]">
            {messageOrdersQuery.data.map(msgOrder => (
              <div
                key={msgOrder.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="flex-1">
                  <p className="text-sm font-extrabold text-[#1F2A25]">
                    {msgOrder.customerName}
                  </p>
                  <p className="mt-1 text-xs font-bold text-[#79837D]">
                    {msgOrder.customerPhone} · {msgOrder.wilaya}
                  </p>
                  <p className="mt-1 text-xs leading-6 text-[#8A938D]">
                    {msgOrder.message}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                      msgOrder.status === "new"
                        ? "bg-[var(--warm-soft)] text-[#A8641F]"
                        : msgOrder.status === "converted"
                          ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                          : "bg-[#F1F3EE] text-[#4A554F]"
                    }`}
                  >
                    {msgOrder.status === "new"
                      ? t("orders.messageStatus.new")
                      : msgOrder.status === "converted"
                        ? t("orders.messageStatus.converted")
                        : msgOrder.status === "review"
                          ? t("orders.messageStatus.review")
                          : t("orders.messageStatus.archived")}
                  </span>
                  {msgOrder.status === "new" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-lg text-[10px] font-extrabold"
                      onClick={() =>
                        updateMessageOrderStatus.mutate({
                          id: msgOrder.id,
                          status: "review",
                        })
                      }
                    >
                      {t("orders.message.reviewButton")}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {ordersQuery.isLoading ? (
        <div className="grid min-h-80 place-items-center">
          <Loader2 className="size-7 animate-spin text-[var(--brand)]" />
        </div>
      ) : orders.length ? (
        <ResponsiveView
          cards={() => (
            <div className="space-y-3" data-testid="orders-cards">
              {orders.map(order => {
                const selectable = ![
                  "cancelled",
                  "fake",
                  "phone_cancelled",
                  "review",
                ].includes(order.fulfillmentStatus);
                return (
                  <OrderCard
                    key={order.id}
                    order={order}
                    selected={selectedIds.includes(order.id)}
                    selectable={selectable}
                    onToggle={() => toggleOrder(order.id)}
                    onStatus={status => setStatus(order.id, status)}
                    onLabel={() => createLabel(order)}
                    onEdit={() => setLocation(`/orders/${order.id}/edit`)}
                    onProduct={productId =>
                      setLocation(`/products/${productId}/edit`)
                    }
                    statusPending={updateStatus.isPending}
                    labelPending={createShippingLabel.isPending}
                  />
                );
              })}
            </div>
          )}
          table={mode => (
            <OrdersTable
              orders={orders}
              mode={mode}
              selectedIds={selectedIds}
              allSelected={allSelected}
              onToggleAll={() =>
                setSelectedIds(allSelected ? [] : selectableIds)
              }
              toggleOrder={toggleOrder}
              onStatus={setStatus}
              statusPending={updateStatus.isPending}
              onLabel={createLabel}
              labelPending={createShippingLabel.isPending}
              onEdit={order => setLocation(`/orders/${order.id}/edit`)}
              onProduct={productId =>
                setLocation(`/products/${productId}/edit`)
              }
            />
          )}
        />
      ) : (
        <EmptyState
          icon={ClipboardList}
          title={
            search
              ? t("orders.empty.search")
              : scope === "abandoned"
                ? t("orders.empty.abandoned")
                : t("orders.empty.none")
          }
          description={
            search
              ? t("orders.empty.searchHint")
              : scope === "abandoned"
                ? t("orders.empty.abandonedHint")
                : t("orders.empty.noneHint")
          }
          action={
            !search ? (
              <Button
                variant="outline"
                className="rounded-xl border-[#E3E1D8] bg-white px-5 font-bold text-[#4A5A52]"
              >
                {t("orders.empty.autoSaved")}
              </Button>
            ) : undefined
          }
        />
      )}
      {manualOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] overflow-y-auto bg-black/40 px-4 py-6 backdrop-blur-sm"
          >
            <div className="mx-auto max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-[20px] border border-[#E7E9E2] bg-white p-5 shadow-lift">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-[#0C2A26]">
                  {t("orders.manual.title")}
                </h3>
                <button
                  type="button"
                  onClick={() => setManualOpen(false)}
                  className="text-xs font-extrabold text-[#79837D]"
                >
                  {t("orders.manual.close")}
                </button>
              </div>
              <div className="mt-4 grid gap-3">
                <label className="grid gap-1 text-xs font-extrabold text-[#4A5A52]">
                  {t("orders.manual.product")}
                  <select
                    aria-label={t("orders.manual.productAria")}
                    value={manualForm.productId}
                    onChange={event =>
                      setManualForm(current => ({
                        ...current,
                        productId: event.target.value,
                      }))
                    }
                    className="h-10 rounded-xl border border-[#E3E1D8] bg-white px-2 text-xs"
                  >
                    <option value="">
                      {t("orders.manual.productPlaceholder")}
                    </option>
                    {(productsQuery.data ?? [])
                      .filter(
                        (product): product is NonNullable<typeof product> =>
                          Boolean(product)
                      )
                      .map(product => (
                        <option key={product.id} value={product.id}>
                          {product.title}
                        </option>
                      ))}
                  </select>
                </label>
                {(
                  [
                    ["customerName", "orders.manual.customerName"],
                    ["customerPhone", "orders.manual.customerPhone"],
                    ["wilaya", "orders.manual.wilaya"],
                    ["municipality", "orders.manual.municipality"],
                    ["quantity", "orders.manual.quantity"],
                  ] as const
                ).map(([key, labelKey]) => (
                  <label
                    key={key}
                    className="grid gap-1 text-xs font-extrabold text-[#4A5A52]"
                  >
                    {t(labelKey)}
                    <input
                      aria-label={t(labelKey)}
                      value={manualForm[key]}
                      onChange={event =>
                        setManualForm(current => ({
                          ...current,
                          [key]: event.target.value,
                        }))
                      }
                      className="h-10 rounded-xl border border-[#E3E1D8] bg-white px-2 text-xs"
                    />
                  </label>
                ))}
                <label className="grid gap-1 text-xs font-extrabold text-[#4A5A52]">
                  {t("orders.manual.status")}
                  <select
                    aria-label={t("orders.manual.statusAria")}
                    value={manualForm.fulfillmentStatus}
                    onChange={event =>
                      setManualForm(current => ({
                        ...current,
                        fulfillmentStatus: event.target.value as
                          "new" | "confirmed" | "abandoned",
                      }))
                    }
                    className="h-10 rounded-xl border border-[#E3E1D8] bg-white px-2 text-xs"
                  >
                    <option value="new">{t("orders.status.newOption")}</option>
                    <option value="confirmed">
                      {t("orders.status.confirmed")}
                    </option>
                    <option value="abandoned">
                      {t("orders.status.abandoned")}
                    </option>
                  </select>
                </label>
              </div>
              <Button
                onClick={() =>
                  createManual.mutate({
                    productId: Number(manualForm.productId),
                    quantity: Math.max(1, Number(manualForm.quantity) || 1),
                    customerName: manualForm.customerName,
                    customerPhone: manualForm.customerPhone,
                    wilaya: manualForm.wilaya,
                    municipality: manualForm.municipality || undefined,
                    address: manualForm.address || undefined,
                    fulfillmentStatus: manualForm.fulfillmentStatus,
                  })
                }
                disabled={createManual.isPending}
                className="btn-press mt-5 w-full rounded-xl bg-[var(--brand)] py-2.5 text-sm font-extrabold text-white"
              >
                {createManual.isPending
                  ? t("orders.manual.saving")
                  : t("orders.manual.save")}
              </Button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
