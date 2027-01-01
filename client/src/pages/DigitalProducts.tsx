import { PageIntro } from "@/components/PageIntro";
import { Button } from "@/components/ui/button";
import { EntityCard } from "@/components/dashboard/EntityCard";
import { ResponsiveView } from "@/components/dashboard/ResponsiveView";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/i18n/LanguageContext";
import { localeToTag } from "@/i18n/locales";
import { formatNumber } from "@/i18n/format";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileArchive,
  FileCheck2,
  Loader2,
  PackageOpen,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";

const formatPrice = (
  value: string | null | undefined,
  currency: string,
  locale: string
) =>
  value
    ? `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(Number(value))} ${currency}`
    : "—";
const formatDate = (value: Date | string, locale: string) =>
  new Date(value).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

type DigitalOrder = {
  id: number;
  orderNumber: string;
  customerName: string;
  customerEmail: string | null;
  total: string;
  currency: string;
  paymentStatus: string;
  createdAt: Date | string;
};

function DigitalPaymentBadge({ order }: { order: DigitalOrder }) {
  const { t } = useLanguage();
  return (
    <span
      className={`rounded-full px-2 py-1 text-[10px] font-extrabold ${order.paymentStatus === "paid" ? "bg-[var(--brand-soft)] text-[var(--brand)]" : "bg-[var(--warm-soft)] text-[var(--warm)]"}`}
    >
      {order.paymentStatus === "paid"
        ? t("digital.payment.paid")
        : t("digital.payment.pending")}
    </span>
  );
}

function DigitalOrderActions({
  order,
  links,
  confirming,
  regenerating,
  onConfirm,
  onRegenerate,
  card = false,
}: {
  order: DigitalOrder;
  links: string[] | undefined;
  confirming: boolean;
  regenerating: boolean;
  onConfirm: () => void;
  onRegenerate: () => void;
  card?: boolean;
}) {
  const { t, locale } = useLanguage();
  const buttonHeight = card ? "min-h-11" : "h-8";
  if (order.paymentStatus === "paid") {
    if (links?.length) {
      return (
        <div className={`flex flex-wrap gap-2 ${card ? "flex-col" : ""}`}>
          {links.map((url, index) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center justify-center gap-1 rounded-lg bg-[var(--brand-soft)] px-2 py-1.5 text-[10px] font-extrabold text-[var(--brand)] transition-colors duration-200 hover:bg-[#DDEBE1] ${card ? "min-h-11" : ""}`}
            >
              <Download className="size-3" />
              {t("digital.link", { n: formatNumber(locale, index + 1) })}
            </a>
          ))}
          <Button
            size="sm"
            variant="outline"
            disabled={regenerating}
            onClick={onRegenerate}
            className={`btn-press ${buttonHeight} rounded-lg border-[#E3E1D8] px-2 text-[10px] font-extrabold`}
          >
            {regenerating ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              t("digital.newLink")
            )}
          </Button>
        </div>
      );
    }
    return (
      <Button
        size="sm"
        variant="outline"
        disabled={regenerating}
        onClick={onRegenerate}
        className={`btn-press ${buttonHeight} rounded-lg border-[#E3E1D8] px-2 text-[10px] font-extrabold ${card ? "w-full" : ""}`}
      >
        {regenerating ? (
          <Loader2 className="size-3 animate-spin" />
        ) : (
          t("digital.restoreLink")
        )}
      </Button>
    );
  }
  return (
    <Button
      size="sm"
      disabled={confirming}
      onClick={onConfirm}
      className={`btn-press ${buttonHeight} rounded-lg bg-[var(--brand)] px-3 text-[10px] font-extrabold shadow-cta transition-colors duration-200 hover:bg-[var(--brand-strong)] ${card ? "w-full" : ""}`}
    >
      {confirming ? (
        <Loader2 className="size-3 animate-spin" />
      ) : (
        t("digital.confirmPayment")
      )}
    </Button>
  );
}

function DigitalOrdersTable({
  orders,
  mode,
  links,
  confirming,
  regenerating,
  onConfirm,
  onRegenerate,
}: {
  orders: DigitalOrder[];
  mode: "tablet" | "desktop";
  links: Record<number, string[]>;
  confirming: boolean;
  regenerating: boolean;
  onConfirm: (order: DigitalOrder) => void;
  onRegenerate: (order: DigitalOrder) => void;
}) {
  const { t, locale } = useLanguage();
  const compact = mode === "tablet";
  const cell = compact ? "px-2 py-3 align-top" : "px-3 py-4";
  const head = compact
    ? "bg-[#F5F6F2] text-[10px] font-extrabold text-[#79837D]"
    : "bg-[#F5F6F2] text-[11px] font-extrabold text-[#79837D]";
  return (
    <div className="mt-5" data-testid="digital-orders-table">
      <table className="w-full table-fixed text-start">
        {compact && (
          <colgroup>
            <col className="w-[20%]" />
            <col className="w-[22%]" />
            <col className="w-[14%]" />
            <col className="w-[12%]" />
            <col className="w-[32%]" />
          </colgroup>
        )}
        <thead className={head}>
          <tr>
            <th className={`${compact ? "rounded-s-xl px-2 py-3" : "rounded-s-xl px-3 py-3"}`}>
              {t("digital.col.order")}
            </th>
            <th className={compact ? "px-2 py-3" : "px-3 py-3"}>
              {t("digital.col.customer")}
            </th>
            <th className={compact ? "px-2 py-3" : "px-3 py-3"}>
              {t("digital.col.total")}
            </th>
            <th className={compact ? "px-2 py-3" : "px-3 py-3"}>
              {t("digital.col.payment")}
            </th>
            <th
              className={`${compact ? "rounded-e-xl px-2 py-3" : "rounded-e-xl px-3 py-3"}`}
            >
              {t("digital.col.action")}
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.map(order => (
            <tr
              key={order.id}
              className="border-b border-[#EDEFE8] text-xs transition-colors duration-200 hover:bg-[#FAFBF7]"
            >
              <td className={cell}>
                <p className="font-extrabold text-[#1F2A25]">
                  <bdi dir="ltr">{order.orderNumber}</bdi>
                </p>
                <p
                  className={`mt-1 text-[#8A938D] ${compact ? "text-[9px]" : "text-[10px]"}`}
                >
                  {formatDate(order.createdAt, localeToTag(locale))}
                </p>
              </td>
              <td className={cell}>
                <p
                  className={`font-bold text-[#4A554F] ${compact ? "break-words text-[11px]" : ""}`}
                >
                  {order.customerName}
                </p>
                <p
                  className={`mt-1 break-all text-[#8A938D] ${compact ? "text-[9px]" : "text-[10px]"}`}
                >
                  {order.customerEmail ?? t("digital.noEmail")}
                </p>
              </td>
              <td
                className={`${cell} font-extrabold text-[var(--brand)] ${compact ? "text-[11px]" : ""}`}
              >
                <bdi dir="ltr">
                  {formatPrice(order.total, order.currency, localeToTag(locale))}
                </bdi>
              </td>
              <td className={cell}>
                <DigitalPaymentBadge order={order} />
              </td>
              <td className={cell}>
                <DigitalOrderActions
                  order={order}
                  links={links[order.id]}
                  confirming={confirming}
                  regenerating={regenerating}
                  onConfirm={() => onConfirm(order)}
                  onRegenerate={() => onRegenerate(order)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DigitalOrderCard({
  order,
  links,
  confirming,
  regenerating,
  onConfirm,
  onRegenerate,
}: {
  order: DigitalOrder;
  links: string[] | undefined;
  confirming: boolean;
  regenerating: boolean;
  onConfirm: () => void;
  onRegenerate: () => void;
}) {
  const { t, locale } = useLanguage();
  return (
    <EntityCard testId="digital-order-card" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-extrabold text-[#1F2A25]">
            <bdi dir="ltr">{order.orderNumber}</bdi>
          </p>
          <p className="mt-1 text-[10px] text-[#8A938D]">
            {formatDate(order.createdAt, localeToTag(locale))}
          </p>
        </div>
        <DigitalPaymentBadge order={order} />
      </div>
      <div className="rounded-xl bg-[#FAFBF7] p-3">
        <p className="font-bold text-[#4A554F]">{order.customerName}</p>
        <p className="mt-1 break-all text-[11px] text-[#8A938D]">
          {order.customerEmail ?? t("digital.noEmail")}
        </p>
        <p className="mt-2 flex items-center justify-between border-t border-[#EDEFE8] pt-2 text-xs">
          <span className="font-extrabold text-[#79837D]">
            {t("digital.col.total")}
          </span>
          <b className="font-extrabold text-[var(--brand)]">
            <bdi dir="ltr">
                  {formatPrice(order.total, order.currency, localeToTag(locale))}
                </bdi>
          </b>
        </p>
      </div>
      <div className="border-t border-[#F0F1EA] pt-3">
        <DigitalOrderActions
          order={order}
          links={links}
          confirming={confirming}
          regenerating={regenerating}
          onConfirm={onConfirm}
          onRegenerate={onRegenerate}
          card
        />
      </div>
    </EntityCard>
  );
}

export default function DigitalProducts() {
  const { t, locale } = useLanguage();
  const [, setLocation] = useLocation();
  const productsQuery = trpc.digital.products.useQuery();
  const ordersQuery = trpc.digital.orders.useQuery();
  const statsQuery = trpc.digital.stats.useQuery();
  const saveLinks = (result: {
    orderId: number;
    links: Array<{ url: string }>;
  }) =>
    setLinks(current => ({
      ...current,
      [result.orderId]: result.links.map(link => link.url),
    }));
  const confirmPayment = trpc.digital.confirmPayment.useMutation({
    onSuccess: result => {
      saveLinks(result);
      void ordersQuery.refetch();
      void statsQuery.refetch();
      result.emailStatus === "sent"
        ? toast.success(t("digital.toast.paidEmailSent"))
        : result.emailStatus === "failed"
          ? toast.warning(
              t("digital.toast.paidEmailFailed")
            )
          : toast.success(t("digital.toast.paidLinks"));
    },
    onError: error => toast.error(error.message || t("digital.error.links")),
  });
  const regenerateLinks = trpc.digital.regenerateLinks.useMutation({
    onSuccess: result => {
      saveLinks(result);
      void statsQuery.refetch();
      result.emailStatus === "sent"
        ? toast.success(t("digital.toast.regenEmailSent"))
        : result.emailStatus === "failed"
          ? toast.warning(t("digital.toast.regenEmailFailed"))
          : toast.success(t("digital.toast.regenLink"));
    },
    onError: error => toast.error(error.message || t("digital.error.regen")),
  });
  const [links, setLinks] = useState<Record<number, string[]>>({});
  const products = productsQuery.data ?? [];
  const orders = ordersQuery.data ?? [];
  const handleConfirmPayment = (order: DigitalOrder) => {
    if (
      !window.confirm(
        t("digital.confirmPaymentDialog", { number: order.orderNumber })
      )
    )
      return;
    confirmPayment.mutate({
      orderId: order.id,
      baseUrl: window.location.origin,
    });
  };
  const paidOrders = orders.filter(
    order => order.paymentStatus === "paid"
  ).length;
  const totalDownloads = statsQuery.data?.downloads ?? 0;

  return (
    <div>
      <PageIntro
        eyebrow={t("digital.eyebrow")}
        title={t("digital.title")}
        description={t("digital.desc")}
        action={
          <Button
            onClick={() => setLocation("/products/create")}
            className="btn-press h-11 rounded-xl bg-[var(--brand)] font-extrabold shadow-cta transition-colors duration-200 hover:bg-[var(--brand-strong)]"
          >
            <FileArchive className="ms-2 size-4" />
            {t("digital.addProduct")}
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: t("digital.stat.products"),
            value: products.length,
            icon: FileArchive,
            tone: "var(--brand)",
          },
          {
            label: t("digital.stat.orders"),
            value: orders.length,
            icon: PackageOpen,
            tone: "#182420",
          },
          {
            label: t("digital.stat.paidOrders"),
            value: paidOrders,
            icon: CheckCircle2,
            tone: "#DE7C2A",
          },
          {
            label: t("digital.stat.downloads"),
            value: totalDownloads,
            icon: Download,
            tone: "#4A554F",
          },
        ].map(item => (
          <section
            key={item.label}
            className="rounded-[20px] border border-[#E7E9E2] bg-white p-5 shadow-soft transition-shadow duration-200 hover:shadow-lift"
          >
            <div className="flex items-center justify-between">
              <div
                className="grid size-10 place-items-center rounded-xl"
                style={{
                  backgroundColor: `color-mix(in srgb, ${item.tone} 8%, transparent)`,
                  color: item.tone,
                }}
              >
                <item.icon className="size-5" />
              </div>
              <span className="text-2xl font-extrabold text-[#1F2A25]">
                {formatNumber(locale, item.value)}
              </span>
            </div>
            <p className="mt-4 text-xs font-extrabold text-[#79837D]">
              {item.label}
            </p>
          </section>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.2fr]">
        <section className="rounded-[24px] border border-[#E7E9E2] bg-white p-5 shadow-soft sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-[#1F2A25]">
                {t("digital.catalog.title")}
              </h2>
              <p className="mt-1 text-xs text-[#8A938D]">
                {t("digital.catalog.desc")}
              </p>
            </div>
            <FileCheck2 className="size-5 text-[var(--brand)]" />
          </div>
          {products.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-[#D8DCD0] bg-[#FAFBF7] p-8 text-center text-sm leading-6 text-[#79837D]">
              {t("digital.catalog.empty")}
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {products.map(product => (
                <article
                  key={product.id}
                  className="flex items-center gap-3 rounded-2xl border border-[#EDEFE8] bg-[#FAFBF7] p-3 transition-colors duration-200 hover:border-[#D9E5DD] hover:bg-white"
                >
                  <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
                    <FileArchive className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold text-[#1F2A25]">
                      {product.title}
                    </p>
                    <p className="mt-1 text-xs text-[#8A938D]">
                      {product.digitalFileName ?? t("digital.fileUnset")} ·{" "}
                      {product.digitalFileSize
                        ? `${(product.digitalFileSize / 1024 / 1024).toFixed(2)} MB`
                        : "—"}
                    </p>
                  </div>
                  <div className="text-start">
                    <p className="text-sm font-extrabold text-[var(--brand)]">
                      <bdi dir="ltr">
                        {formatPrice(
                          product.price,
                          product.currency,
                          localeToTag(locale)
                        )}
                      </bdi>
                    </p>
                    <p className="mt-1 text-[10px] font-bold text-[#8A938D]">
                      {t("digital.downloadsPerLink", {
                        count: formatNumber(
                          locale,
                          product.digitalMaxDownloads ?? 0
                        ),
                      })}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        <section className="rounded-[24px] border border-[#E7E9E2] bg-white p-5 shadow-soft sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-[#1F2A25]">
                {t("digital.orders.title")}
              </h2>
              <p className="mt-1 text-xs text-[#8A938D]">
                {t("digital.orders.desc")}
              </p>
            </div>
            <ShieldCheck className="size-5 text-[var(--brand)]" />
          </div>
          {orders.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-[#D8DCD0] bg-[#FAFBF7] p-8 text-center text-sm leading-6 text-[#79837D]">
              {t("digital.orders.empty")}
            </div>
          ) : (
            <ResponsiveView
              cards={() => (
                <div
                  className="mt-5 space-y-3"
                  data-testid="digital-orders-cards"
                >
                  {orders.map(order => (
                    <DigitalOrderCard
                      key={order.id}
                      order={order}
                      links={links[order.id]}
                      confirming={confirmPayment.isPending}
                      regenerating={regenerateLinks.isPending}
                      onConfirm={() => handleConfirmPayment(order)}
                      onRegenerate={() =>
                        regenerateLinks.mutate({
                          orderId: order.id,
                          baseUrl: window.location.origin,
                        })
                      }
                    />
                  ))}
                </div>
              )}
              table={mode => (
                <DigitalOrdersTable
                  orders={orders}
                  mode={mode}
                  links={links}
                  confirming={confirmPayment.isPending}
                  regenerating={regenerateLinks.isPending}
                  onConfirm={handleConfirmPayment}
                  onRegenerate={order =>
                    regenerateLinks.mutate({
                      orderId: order.id,
                      baseUrl: window.location.origin,
                    })
                  }
                />
              )}
            />
          )}
        </section>
      </div>
      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[#D9E5DD] bg-[var(--brand-soft)] p-4 text-xs leading-6 text-[#47624F]">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[var(--brand)]" />
        <p>
          {t("digital.note")}
        </p>
      </div>
    </div>
  );
}
