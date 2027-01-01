import { useAuth } from "@/_core/hooks/useAuth";
import { PageIntro } from "@/components/PageIntro";
import { Button } from "@/components/ui/button";
import { EntityCard } from "@/components/dashboard/EntityCard";
import { ResponsiveView } from "@/components/dashboard/ResponsiveView";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/i18n/LanguageContext";
import { localeToTag } from "@/i18n/locales";
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  MapPin,
  Package,
  Phone,
  Save,
  UserRound,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { buildOrderConfirmationTexts } from "@/lib/orderConfirmationText";
import { toast } from "sonner";
import { useLocation, useRoute } from "wouter";

type OrderForm = {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  wilaya: string;
  wilayaCode: string;
  municipality: string;
  carrierMunicipality: string;
  deliveryMethod: "office" | "home";
  address: string;
  notes: string;
  fulfillmentStatus:
    | "new"
    | "review"
    | "confirmed"
    | "processing"
    | "at_carrier"
    | "shipped"
    | "delivered"
    | "returned"
    | "cancelled"
    | "customer_unresponsive"
    | "phone_cancelled"
    | "fake"
    | "abandoned";
};

export default function OrderEdit() {
  const [, params] = useRoute("/orders/:id/edit");
  const [, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const { t, locale } = useLanguage();
  const numberLocale = localeToTag(locale);
  const formatQuantity = (value: number) =>
    new Intl.NumberFormat(numberLocale).format(value);
  const formatPriceNumber = (value: string | number) => {
    const formatted = new Intl.NumberFormat(numberLocale, {
      maximumFractionDigits: 2,
    }).format(Number(value));
    return locale === "fr"
      ? formatted.replace(/[\u202f\u00a0]/g, "\u00a0")
      : formatted;
  };
  // buildOrderConfirmationTexts (shared lib) returns Arabic field names; map known keys to localized labels.
  const missingFieldLabels: Record<string, string> = {
    "\u0627\u0644\u0627\u0633\u0645": t("orders.edit.fullName"),
    "\u0627\u0644\u0648\u0644\u0627\u064a\u0629": t("orders.manual.wilaya"),
    "\u0627\u0644\u0628\u0644\u062f\u064a\u0629": t(
      "orders.manual.municipality"
    ),
    "\u0627\u0644\u0639\u0646\u0648\u0627\u0646": t("orders.edit.address"),
    "\u0627\u0644\u0645\u0646\u062a\u062c\u0627\u062a": t("orders.edit.items"),
  };
  const activeStoreQuery = trpc.stores.active.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const storeName = activeStoreQuery.data?.name ?? "";
  const id = Number(params?.id);
  const orderQuery = trpc.orders.getById.useQuery(
    { orderId: id },
    { enabled: isAuthenticated && Number.isFinite(id) }
  );
  const updateOrder = trpc.orders.update.useMutation({
    onSuccess: () => {
      toast.success(t("orders.edit.saveSuccess"));
      setLocation("/orders");
    },
    onError: error => toast.error(error.message || t("orders.edit.saveError")),
  });

  const [form, setForm] = useState<OrderForm>({
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    wilaya: "",
    wilayaCode: "",
    municipality: "",
    carrierMunicipality: "",
    deliveryMethod: "home",
    address: "",
    notes: "",
    fulfillmentStatus: "new",
  });

  useEffect(() => {
    if (orderQuery.data) {
      const order = orderQuery.data;
      setForm({
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerEmail: order.customerEmail ?? "",
        wilaya: order.wilaya,
        wilayaCode: order.wilayaCode ?? "",
        municipality: order.municipality ?? "",
        carrierMunicipality: order.carrierMunicipality ?? "",
        deliveryMethod: order.deliveryMethod,
        address: order.address,
        notes: order.notes ?? "",
        fulfillmentStatus: order.fulfillmentStatus,
      });
    }
  }, [orderQuery.data]);

  const handleChange = <K extends keyof OrderForm>(
    field: K,
    value: OrderForm[K]
  ) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateOrder.mutate({
      orderId: id,
      ...form,
    });
  };

  const confirmationTexts = useMemo(() => {
    const order = orderQuery.data;
    if (!order) return null;
    return buildOrderConfirmationTexts({
      storeName,
      deliveryMethod: form.deliveryMethod,
      deliveryFee: order.deliveryFee,
      total: order.total,
      wilaya: form.wilaya,
      municipality: form.municipality,
      address: form.address,
      customerName: form.customerName,
      items: order.items as any,
    });
  }, [orderQuery.data, form, storeName]);

  if (orderQuery.isLoading) {
    return (
      <div className="grid min-h-72 place-items-center">
        <Loader2 className="size-7 animate-spin text-[var(--brand)]" />
      </div>
    );
  }

  if (!orderQuery.data) {
    return (
      <div className="flex min-h-72 items-center justify-center text-sm font-bold text-[#8A938D]">
        {t("orders.edit.notFound")}
      </div>
    );
  }

  const order = orderQuery.data;

  return (
    <div>
      <PageIntro
        eyebrow={t("orders.page.title")}
        title={t("orders.edit.title", { orderNumber: order.orderNumber })}
        description={t("orders.edit.description")}
        action={
          <Button
            variant="outline"
            onClick={() => setLocation("/orders")}
            className="rounded-xl border border-[#E3E1D8] bg-white px-5 font-bold text-[#4A5A52]"
          >
            {locale === "ar" ? (
              <ArrowRight className="me-2 size-4" />
            ) : (
              <ArrowLeft className="me-2 size-4" />
            )}
            {t("orders.edit.back")}
          </Button>
        }
      />
      <form
        onSubmit={handleSubmit}
        className="mt-5 space-y-4 rounded-[20px] border border-[#E7E9E2] bg-white p-5 shadow-soft"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-[#4A5A52]">
              <UserRound className="size-3.5 text-[var(--brand)]" />
              {t("orders.edit.fullName")}
            </label>
            <input
              value={form.customerName}
              onChange={e => handleChange("customerName", e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
            />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-[#4A5A52]">
              <Phone className="size-3.5 text-[var(--brand)]" />
              {t("orders.manual.customerPhone")}
            </label>
            <input
              dir="ltr"
              value={form.customerPhone}
              onChange={e => handleChange("customerPhone", e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-extrabold text-[#4A5A52]">
              {t("orders.edit.email")}
            </label>
            <input
              dir="ltr"
              value={form.customerEmail}
              onChange={e => handleChange("customerEmail", e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
            />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-[#4A5A52]">
              <MapPin className="size-3.5 text-[var(--brand)]" />
              {t("orders.manual.wilaya")}
            </label>
            <input
              value={form.wilaya}
              onChange={e => handleChange("wilaya", e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-extrabold text-[#4A5A52]">
              {t("orders.manual.municipality")}
            </label>
            <input
              value={form.municipality}
              onChange={e => handleChange("municipality", e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-extrabold text-[#4A5A52]">
              {t("orders.edit.address")}
            </label>
            <input
              value={form.address}
              onChange={e => handleChange("address", e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-extrabold text-[#4A5A52]">
              {t("orders.edit.deliveryMethod")}
            </label>
            <select
              value={form.deliveryMethod}
              onChange={e =>
                handleChange(
                  "deliveryMethod",
                  e.target.value as "office" | "home"
                )
              }
              className="h-10 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
            >
              <option value="home">{t("orders.edit.deliveryHome")}</option>
              <option value="office">{t("orders.edit.deliveryOffice")}</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-extrabold text-[#4A5A52]">
              {t("orders.edit.status")}
            </label>
            <select
              value={form.fulfillmentStatus}
              onChange={e =>
                handleChange(
                  "fulfillmentStatus",
                  e.target.value as OrderForm["fulfillmentStatus"]
                )
              }
              className="h-10 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
            >
              <option value="new">{t("orders.status.newOption")}</option>
              <option value="confirmed">{t("orders.status.confirmed")}</option>
              <option value="processing">
                {t("orders.status.processing")}
              </option>
              <option value="at_carrier">
                {t("orders.status.at_carrier")}
              </option>
              <option value="shipped">{t("orders.status.shipped")}</option>
              <option value="delivered">
                {t("orders.edit.statusDelivered")}
              </option>
              <option value="returned">
                {t("orders.edit.statusReturned")}
              </option>
              <option value="cancelled">{t("orders.status.cancelled")}</option>
            </select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-extrabold text-[#4A5A52]">
            {t("orders.edit.notes")}
          </label>
          <textarea
            value={form.notes}
            onChange={e => handleChange("notes", e.target.value)}
            rows={3}
            className="w-full rounded-xl border border-[#E3E1D8] bg-white px-3 py-2 text-sm text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
          />
        </div>
        <div className="rounded-[16px] border border-[#E7E9E2] bg-[#FAFAF7] p-4">
          <h3 className="mb-3 flex items-center gap-2 text-xs font-extrabold text-[#4A5A52]">
            <Package className="size-4 text-[var(--brand)]" />
            {t("orders.edit.items")}
          </h3>
          <ResponsiveView
            cards={() => (
              <div className="space-y-2" data-testid="order-items-cards">
                {(order.items as any[]).map(item => (
                  <EntityCard key={item.id} testId="order-item-card">
                    <p className="break-words text-xs font-extrabold text-[#1F2A25]">
                      {item.title}
                    </p>
                    <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <dt className="text-[10px] font-bold text-[#79837D]">
                          {t("orders.manual.quantity")}
                        </dt>
                        <dd className="mt-0.5 font-bold text-[#1F2A25]">
                          {formatQuantity(item.quantity)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold text-[#79837D]">
                          {t("orders.edit.price")}
                        </dt>
                        <dd className="mt-0.5 font-bold text-[#1F2A25]">
                          <bdi dir="ltr">
                            {formatPriceNumber(item.unitPrice)}
                          </bdi>{" "}
                          {t("orders.currency")}
                        </dd>
                      </div>
                    </dl>
                  </EntityCard>
                ))}
              </div>
            )}
            table={mode => {
              const compact = mode === "tablet";
              return (
                <div data-testid="order-items-table">
                  <table className="w-full table-fixed border-collapse text-start">
                    <thead>
                      <tr className="border-b border-[#E7E9E2] text-[11px] font-extrabold text-[#8A938D]">
                        <th className={compact ? "px-2 py-2" : "px-3 py-2"}>
                          {t("orders.table.product")}
                        </th>
                        <th className={compact ? "px-2 py-2" : "px-3 py-2"}>
                          {t("orders.manual.quantity")}
                        </th>
                        <th className={compact ? "px-2 py-2" : "px-3 py-2"}>
                          {t("orders.edit.price")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(order.items as any[]).map(item => (
                        <tr
                          key={item.id}
                          className="border-b border-[#F0F1EA] last:border-0"
                        >
                          <td
                            className={`${compact ? "px-2 py-2 text-[11px]" : "px-3 py-2 text-xs"} break-words font-bold text-[#1F2A25]`}
                          >
                            {item.title}
                          </td>
                          <td
                            className={`${compact ? "px-2 py-2 text-[11px]" : "px-3 py-2 text-xs"} font-bold text-[#1F2A25]`}
                          >
                            {formatQuantity(item.quantity)}
                          </td>
                          <td
                            className={`${compact ? "px-2 py-2 text-[11px]" : "px-3 py-2 text-xs"} font-bold text-[#1F2A25]`}
                          >
                            <bdi dir="ltr">
                              {formatPriceNumber(item.unitPrice)}
                            </bdi>{" "}
                            {t("orders.currency")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }}
          />
        </div>
        <div className="rounded-[16px] border border-[#E7E9E2] bg-[#FAFAF7] p-4">
          <h3 className="mb-3 text-xs font-extrabold text-[#4A5A52]">
            {t("orders.edit.confirmation")}
          </h3>
          {confirmationTexts?.missingFields?.length ? (
            <p className="mb-3 text-xs font-bold text-amber-700">
              {t("orders.edit.missingFields", {
                fields: confirmationTexts.missingFields
                  .map(f => missingFieldLabels[f] ?? f)
                  .join(locale === "ar" ? "\u060c " : ", "),
              })}
            </p>
          ) : null}
          <div className="mb-3">
            <label className="mb-1 block text-xs font-extrabold text-[#4A5A52]">
              {t("orders.edit.messageLabel")}
            </label>
            <textarea
              readOnly
              dir="auto"
              value={confirmationTexts?.message ?? ""}
              className="w-full rounded-xl border border-[#E3E1D8] bg-white px-3 py-2 text-sm text-[#1F2A25]"
              rows={6}
            />
            <Button
              type="button"
              variant="outline"
              className="mt-2"
              onClick={() => {
                if (confirmationTexts?.message)
                  navigator.clipboard.writeText(confirmationTexts.message);
                toast.success(t("orders.bulk.copied"));
              }}
            >
              {t("orders.edit.copyMessage")}
            </Button>
          </div>
          <div>
            <label className="mb-1 block text-xs font-extrabold text-[#4A5A52]">
              {t("orders.edit.callLabel")}
            </label>
            <textarea
              readOnly
              dir="auto"
              value={confirmationTexts?.callScript ?? ""}
              className="w-full rounded-xl border border-[#E3E1D8] bg-white px-3 py-2 text-sm text-[#1F2A25]"
              rows={6}
            />
            <Button
              type="button"
              variant="outline"
              className="mt-2"
              onClick={() => {
                if (confirmationTexts?.callScript)
                  navigator.clipboard.writeText(confirmationTexts.callScript);
                toast.success(t("orders.bulk.copied"));
              }}
            >
              {t("orders.edit.copyCall")}
            </Button>
          </div>
          <div className="mt-3 rounded-xl border border-[#E7E9E2] bg-white p-3 text-xs text-[#4A5A52]">
            <p className="font-extrabold">{t("orders.edit.weakOrderTitle")}</p>
            <ul className="mt-1 list-disc ps-4">
              <li>{t("orders.edit.weakReason.noAnswer")}</li>
              <li>{t("orders.edit.weakReason.missingAddress")}</li>
              <li>{t("orders.edit.weakReason.unknownOrder")}</li>
              <li>{t("orders.edit.weakReason.longDelay")}</li>
            </ul>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button
            type="submit"
            disabled={updateOrder.isPending}
            className="btn-press h-11 rounded-xl bg-[var(--brand)] px-5 text-xs font-extrabold text-white shadow-cta hover:bg-[var(--brand-strong)]"
          >
            {updateOrder.isPending ? (
              <Loader2 className="me-2 size-4 animate-spin" />
            ) : (
              <Save className="me-2 size-4" />
            )}
            {t("orders.edit.save")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setLocation("/orders")}
            className="rounded-xl border-[#E3E1D8] bg-white px-5 font-bold text-[#4A5A52]"
          >
            {t("orders.edit.cancel")}
          </Button>
        </div>
      </form>
    </div>
  );
}
