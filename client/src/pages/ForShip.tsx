import { useMemo, useState } from "react";
import {
  Archive,
  Package,
  RefreshCw,
  Search,
  Trash2,
  Truck,
} from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { PageIntro } from "@/components/PageIntro";
import { Button } from "@/components/ui/button";
import { EntityCard } from "@/components/dashboard/EntityCard";
import { ResponsiveView } from "@/components/dashboard/ResponsiveView";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/i18n/LanguageContext";
import { localeToTag } from "@/i18n/locales";
import { formatNumber } from "@/i18n/format";
import {
  FINAL_STATUSES,
  carrierLabel,
  orderStatusLabel,
  orderStatusOptions,
} from "@/i18n/callCenterLabels";
import { toast } from "sonner";
import { FileUpload } from "@/components/FileUpload";

type FulfillmentStatus =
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
  | "fake";

type ForShipOrder = {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  fulfillmentStatus: string;
  carrierTracking: string | null;
  carrierStatus: string | null;
  carrierStatusUpdatedAt: Date | string | null;
  items: Array<{
    productId?: number | null;
    title: string;
    quantity: number;
  }>;
};

function carrierSourceLabel(order: ForShipOrder, t: (key: string) => string) {
  return order.carrierStatus
    ? "Ecotrack"
    : order.carrierTracking
      ? t("af.carrierLinked")
      : t("forship.carrierNotUploaded");
}

function ForShipStatusBadge({ order }: { order: ForShipOrder }) {
  const { t } = useLanguage();
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-[11px] font-extrabold ${
        order.fulfillmentStatus === "returned"
          ? "bg-[#FCE8E4] text-[#A63D28]"
          : order.fulfillmentStatus === "delivered"
            ? "bg-[var(--brand-soft)] text-[var(--brand)]"
            : "bg-[var(--warm-soft)] text-[var(--warm)]"
      }`}
    >
      {carrierLabel(t, order.carrierStatus)}
    </span>
  );
}

function ForShipActions({
  order,
  tab,
  deletePending,
  syncing,
  onSync,
  onStatusChange,
  onDelete,
  uploadingFile,
  caption,
  onFileSelect,
  onCaptionChange,
  onSendToWhatsApp,
  sending,
  card = false,
}: {
  order: ForShipOrder;
  tab: "active" | "archive";
  deletePending: boolean;
  syncing: boolean;
  onSync: () => void;
  onStatusChange: (status: FulfillmentStatus) => void;
  onDelete: () => void;
  uploadingFile: File | undefined;
  caption: string;
  onFileSelect: (file: File) => void;
  onCaptionChange: (caption: string) => void;
  onSendToWhatsApp: () => void;
  sending: boolean;
  card?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <div
      className={`flex flex-col items-start gap-2 ${card ? "w-full" : ""}`}
    >
      {order.carrierTracking &&
        !FINAL_STATUSES.has(order.fulfillmentStatus) && (
          <Button
            variant="outline"
            size="sm"
            onClick={onSync}
            disabled={syncing}
            className={`btn-press rounded-xl border-[var(--brand)]/30 text-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand)] ${card ? "min-h-11 w-full" : ""}`}
          >
            <RefreshCw
              className={`ms-2 size-3.5 ${syncing ? "animate-spin" : ""}`}
            />
            {t("af.sync")}
          </Button>
        )}
      {tab === "archive" && (
        <Button
          variant="outline"
          size="sm"
          onClick={onDelete}
          disabled={deletePending}
          className={`btn-press rounded-xl border-[#F3D2CB] text-[#A63D28] hover:bg-[#FCE8E4] hover:text-[#A63D28] ${card ? "min-h-11 w-full" : ""}`}
        >
          <Trash2 className="ms-2 size-3.5" />
          {t("af.delete")}
        </Button>
      )}
      <div className={card ? "w-full" : "w-full max-w-xs"}>
        <FileUpload
          onFileSelect={onFileSelect}
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
          label={t("af.uploadLabel")}
        />
        {uploadingFile && (
          <div className="mt-2">
            <label className="mb-1 block text-xs font-extrabold text-[#46524C]">
              {t("af.captionLabel")}
            </label>
            <input
              type="text"
              value={caption}
              onChange={event => onCaptionChange(event.target.value)}
              placeholder={t("af.captionPlaceholder")}
              className={`w-full rounded-lg border border-[#E3E1D8] bg-white px-2 text-xs text-[#1F2A25] outline-none transition focus:border-[var(--brand)] ${card ? "h-11" : "h-8"}`}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={onSendToWhatsApp}
              disabled={sending}
              className={`btn-press mt-2 w-full rounded-xl border-[var(--brand)] text-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand)] ${card ? "min-h-11" : ""}`}
            >
              {sending ? (
                <>
                  <RefreshCw className="ms-2 size-3.5 animate-spin" />
                  {t("af.sending")}
                </>
              ) : (
                t("af.sendWhatsapp")
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function ForShipCard({
  order,
  tab,
  updatingPending,
  deletePending,
  syncing,
  onSync,
  onStatusChange,
  onDelete,
  uploadingFile,
  caption,
  onFileSelect,
  onCaptionChange,
  onSendToWhatsApp,
  sending,
}: {
  order: ForShipOrder;
  tab: "active" | "archive";
  updatingPending: boolean;
  deletePending: boolean;
  syncing: boolean;
  onSync: () => void;
  onStatusChange: (status: FulfillmentStatus) => void;
  onDelete: () => void;
  uploadingFile: File | undefined;
  caption: string;
  onFileSelect: (file: File) => void;
  onCaptionChange: (caption: string) => void;
  onSendToWhatsApp: () => void;
  sending: boolean;
}) {
  const { t, locale } = useLanguage();
  const pieces = order.items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <EntityCard testId="forship-card" className="space-y-3">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-extrabold text-[var(--brand)]">
            <bdi dir="ltr">{order.orderNumber}</bdi>
          </p>
          <ForShipStatusBadge order={order} />
        </div>
        <p className="mt-1 text-xs font-bold text-[#79837D]">
          {order.customerName}
          {order.customerPhone ? ` · ${order.customerPhone}` : ""}
        </p>
      </div>
      <div className="rounded-xl bg-[#FAF9F5] p-3">
        <p className="text-[10px] font-extrabold text-[#79837D]">
          {t("af.products")}
        </p>
        <p className="mt-1 flex items-start gap-2 text-xs font-extrabold text-[#1F2A25]">
          <Package className="mt-0.5 size-4 shrink-0 text-[var(--brand)]" />
          <span className="min-w-0 break-words">
            {order.items
              .map(item => item.title)
              .join(t("af.itemsSeparator"))}
          </span>
        </p>
        <p className="mt-1 text-[11px] font-bold text-[#8A938D]">
          {t("af.pieces", { count: formatNumber(locale, pieces) })}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl border border-[#EDEFE8] p-3">
          <dt className="text-[10px] font-extrabold text-[#79837D]">
            {t("af.carrier")}
          </dt>
          <dd className="mt-1 font-bold text-[#5C665F]">
            {carrierSourceLabel(order, t)}
          </dd>
          <dd className="mt-0.5 text-[11px] font-bold text-[#8A938D]" dir="ltr">
            {order.carrierTracking ?? "—"}
          </dd>
        </div>
        <div className="rounded-xl border border-[#EDEFE8] p-3">
          <dt className="text-[10px] font-extrabold text-[#79837D]">
            {t("af.lastUpdate")}
          </dt>
          <dd className="mt-1 text-[11px] font-bold text-[#79837D]">
            {order.carrierStatusUpdatedAt
              ? new Date(order.carrierStatusUpdatedAt).toLocaleString(
                  localeToTag(locale)
                )
              : "—"}
          </dd>
        </div>
      </dl>
      <div>
        <label className="mb-1 block text-[10px] font-extrabold text-[#79837D]">
          {t("cc.table.status")}
        </label>
        <select
          aria-label={t("forship.statusChangeAria", {
            number: order.orderNumber,
          })}
          value={order.fulfillmentStatus}
          onChange={event =>
            onStatusChange(event.target.value as FulfillmentStatus)
          }
          disabled={updatingPending}
          className="h-11 w-full rounded-xl border border-[#E3E1D8] bg-white px-2 text-xs font-extrabold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10 disabled:opacity-50"
        >
          {orderStatusOptions(t).map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <p className="mt-1 text-[11px] text-[#8A938D]">
          {t("forship.companyStatus")} {carrierLabel(t, order.carrierStatus)}
        </p>
      </div>
      <div className="border-t border-[#F0F1EA] pt-3">
        <ForShipActions
          order={order}
          tab={tab}
          deletePending={deletePending}
          syncing={syncing}
          onSync={onSync}
          onStatusChange={onStatusChange}
          onDelete={onDelete}
          uploadingFile={uploadingFile}
          caption={caption}
          onFileSelect={onFileSelect}
          onCaptionChange={onCaptionChange}
          onSendToWhatsApp={onSendToWhatsApp}
          sending={sending}
          card
        />
      </div>
    </EntityCard>
  );
}

function ForShipTable({
  rows,
  mode,
  tab,
  syncingOrderId,
  updatingOrderId,
  deletePending,
  onSync,
  onStatusChange,
  onDelete,
  uploadingFiles,
  captions,
  onFileSelect,
  onCaptionChange,
  onSendToWhatsApp,
  sendingOrderId,
  uploadPending,
}: {
  rows: ForShipOrder[];
  mode: "tablet" | "desktop";
  tab: "active" | "archive";
  syncingOrderId: number | undefined;
  updatingOrderId: number | undefined;
  deletePending: boolean;
  onSync: (order: ForShipOrder) => void;
  onStatusChange: (order: ForShipOrder, status: FulfillmentStatus) => void;
  onDelete: (order: ForShipOrder) => void;
  uploadingFiles: Record<number, File>;
  captions: Record<number, string>;
  onFileSelect: (orderId: number, file: File) => void;
  onCaptionChange: (orderId: number, caption: string) => void;
  onSendToWhatsApp: (orderId: number) => void;
  sendingOrderId: number | null;
  uploadPending: boolean;
}) {
  const { t, locale } = useLanguage();
  const compact = mode === "tablet";
  const cell = compact ? "px-2 py-3 align-top" : "px-5 py-4";
  const head = compact
    ? "border-b border-[#EEF0E9] bg-[#FAF9F5] text-[10px] font-extrabold text-[#8A938D]"
    : "border-b border-[#EEF0E9] bg-[#FAF9F5] text-xs font-extrabold text-[#8A938D]";
  return (
    <div
      className="animate-fade-up overflow-hidden rounded-[20px] border border-[#E7E9E2] bg-white shadow-soft"
      data-testid="forship-table"
    >
      <div>
        <table className="w-full table-fixed text-start">
          {compact && (
            <colgroup>
              <col className="w-[15%]" />
              <col className="w-[21%]" />
              <col className="w-[13%]" />
              <col className="w-[22%]" />
              <col className="w-[12%]" />
              <col className="w-[17%]" />
            </colgroup>
          )}
          <thead className={head}>
            <tr>
              <th className={cell}>{t("af.table.order")}</th>
              <th className={cell}>{t("af.table.products")}</th>
              <th className={cell}>{t("af.table.carrier")}</th>
              <th className={cell}>{t("af.table.status")}</th>
              <th className={cell}>{t("af.table.lastUpdate")}</th>
              <th className={cell}>{t("af.table.action")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(order => (
              <tr
                key={order.id}
                className="border-b border-[#F1F2EC] transition-colors duration-200 last:border-0 hover:bg-[#FAF9F5]"
              >
                <td className={cell}>
                  <p
                    className={`font-extrabold text-[var(--brand)] ${compact ? "text-xs" : ""}`}
                  >
                    <bdi dir="ltr">{order.orderNumber}</bdi>
                  </p>
                  <p
                    className={`mt-1 text-[#8A938D] ${compact ? "text-[10px]" : "text-xs"}`}
                  >
                    {order.customerName}
                  </p>
                </td>
                <td className={cell}>
                  <p
                    className={`flex items-start gap-2 font-extrabold text-[#1F2A25] ${compact ? "text-[10px] leading-5" : "text-sm"}`}
                  >
                    <Package className="size-4 shrink-0 text-[var(--brand)]" />
                    <span className="min-w-0 break-words">
                      {order.items
              .map(item => item.title)
              .join(t("af.itemsSeparator"))}
                    </span>
                  </p>
                  <p
                    className={`mt-1 text-[#8A938D] ${compact ? "text-[10px]" : "text-xs"}`}
                  >
                    {t("af.pieces", {
                      count: formatNumber(
                        locale,
                        order.items.reduce(
                          (sum, item) => sum + item.quantity,
                          0
                        )
                      ),
                    })}
                  </p>
                </td>
                <td
                  className={`${cell} font-bold text-[#5C665F] ${compact ? "text-[10px]" : "text-xs"}`}
                >
                  {carrierSourceLabel(order, t)}
                  <p
                    className={`mt-1 text-[#8A938D] ${compact ? "text-[9px]" : "text-[11px]"}`}
                    dir="ltr"
                  >
                    {order.carrierTracking ?? "—"}
                  </p>
                </td>
                <td className={cell}>
                  <ForShipStatusBadge order={order} />
                  <select
                    aria-label={t("forship.statusChangeAria", {
            number: order.orderNumber,
          })}
                    value={order.fulfillmentStatus}
                    onChange={event =>
                      onStatusChange(
                        order,
                        event.target.value as FulfillmentStatus
                      )
                    }
                    disabled={updatingOrderId === order.id}
                    className={`mt-2 w-full rounded-xl border border-[#E3E1D8] bg-white px-2 font-extrabold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10 disabled:opacity-50 ${compact ? "h-11 text-[10px]" : "h-9 text-xs"}`}
                  >
                    {orderStatusOptions(t).map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <p
                    className={`mt-1 text-[#8A938D] ${compact ? "text-[9px]" : "text-[11px]"}`}
                  >
                    {t("forship.companyStatus")}{" "}
                    {carrierLabel(t, order.carrierStatus)}
                  </p>
                </td>
                <td
                  className={`${cell} font-bold text-[#79837D] ${compact ? "text-[10px]" : "text-xs"}`}
                >
                  {order.carrierStatusUpdatedAt
                    ? new Date(order.carrierStatusUpdatedAt).toLocaleString(
                        localeToTag(locale)
                      )
                    : "—"}
                </td>
                <td className={cell}>
                  <ForShipActions
                    order={order}
                    tab={tab}
                    deletePending={deletePending}
                    syncing={syncingOrderId === order.id}
                    onSync={() => onSync(order)}
                    onStatusChange={status => onStatusChange(order, status)}
                    onDelete={() => onDelete(order)}
                    uploadingFile={uploadingFiles[order.id]}
                    caption={captions[order.id] || ""}
                    onFileSelect={file => onFileSelect(order.id, file)}
                    onCaptionChange={caption =>
                      onCaptionChange(order.id, caption)
                    }
                    onSendToWhatsApp={() => onSendToWhatsApp(order.id)}
                    sending={
                      uploadPending && sendingOrderId === order.id
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ForShip() {
  const { t, locale } = useLanguage();
  const [tab, setTab] = useState<"active" | "archive">("active");
  const [search, setSearch] = useState("");
  const [productId, setProductId] = useState("all");
  // State for managing file uploads and sending
  const [uploadingOrderId, setUploadingOrderId] = useState<number | null>(null);
  const [uploadingFiles, setUploadingFiles] = useState<Record<number, File>>({});
  const [captions, setCaptions] = useState<Record<number, string>>({});

  const ordersQuery = trpc.orders.list.useQuery();
  const productsQuery = trpc.products.list.useQuery();
  const utils = trpc.useUtils();

  // New mutation for sending media via WhatsApp
  const sendMediaToWhatsApp = trpc.delivery.sendMediaToWhatsApp.useMutation({
    onSuccess: () => {
      toast.success(t("af.toast.sent"));
      // Reset the upload state after successful send
      setUploadingOrderId(null);
      setUploadingFiles({});
      setCaptions({});
    },
    onError: (error) => {
      toast.error(t("forship.error.fileFailed", { message: error.message }));
    }
  });

  const sync = trpc.delivery.syncEcotrackStatus.useMutation({
    onSuccess: async result => {
      toast.success(
        t("af.toast.sync", {
          status:
            orderStatusLabel(t, result.fulfillmentStatus) ||
            result.carrierStatus ||
            t("af.toast.syncUpdated"),
        })
      );
      await utils.orders.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const syncAll = trpc.delivery.syncAllEcotrackStatuses.useMutation({
    onSuccess: async result => {
      toast.success(
        t("af.toast.syncAll", {
          synced: formatNumber(locale, result.synced),
          delivered: formatNumber(locale, result.delivered),
          returned: formatNumber(locale, result.returned),
          cancelled: formatNumber(locale, result.cancelled),
        })
      );
      await utils.orders.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  /** Manual status edit from ProShip (hybrid sync: wins until the next sync). */
  const updateStatus = trpc.orders.updateStatus.useMutation({
    onSuccess: async () => {
      toast.success(t("forship.toast.manualUpdated"));
      await utils.orders.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const deleteArchived = trpc.orders.deleteArchived.useMutation({
    onSuccess: async () => {
      toast.success(t("af.toast.deletedOne"));
      await utils.orders.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const deleteOne = trpc.orders.delete.useMutation({
    onSuccess: async () => {
      toast.success(t("forship.toast.deleted"));
      await utils.orders.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const deleteMany = trpc.orders.deleteMany.useMutation({
    onSuccess: async result => {
      toast.success(
        t("forship.toast.deletedManyFromTracking", {
          count: formatNumber(locale, result.deleted),
        })
      );
      await utils.orders.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const allOrders = ordersQuery.data ?? [];
  const rows = useMemo(
    () =>
      allOrders.filter(order => {
        const term = search.trim().toLocaleLowerCase(localeToTag(locale));
        const matchesText =
          !term ||
          order.orderNumber.toLocaleLowerCase(localeToTag(locale)).includes(term) ||
          order.customerName.toLocaleLowerCase(localeToTag(locale)).includes(term) ||
          order.customerPhone.includes(term);
        const matchesProduct =
          productId === "all" ||
          order.items.some(item => String(item.productId) === productId);
        const uploadedToCarrier = Boolean(order.carrierTracking);
        const matchesTab =
          uploadedToCarrier &&
          (tab === "archive"
            ? FINAL_STATUSES.has(order.fulfillmentStatus)
            : !FINAL_STATUSES.has(order.fulfillmentStatus));
        return uploadedToCarrier && matchesText && matchesProduct && matchesTab;
      }),
    [allOrders, productId, search, tab]
  );
  const activeCount = allOrders.filter(
    order =>
      Boolean(order.carrierTracking) &&
      !FINAL_STATUSES.has(order.fulfillmentStatus)
  ).length;
  const archiveCount = allOrders.filter(
    order =>
      Boolean(order.carrierTracking) &&
      FINAL_STATUSES.has(order.fulfillmentStatus)
  ).length;

  const handleDeleteOne = (orderId: number, orderNumber: string) => {
    if (
      !window.confirm(t("af.confirm.deleteOne", { number: orderNumber }))
    )
      return;
    deleteOne.mutate({ orderId });
  };
  const handleDeleteAll = () => {
    if (!rows.length) return;
    if (
      !window.confirm(
        t("af.confirm.deleteAll", {
          count: formatNumber(locale, rows.length),
          tab:
            tab === "active"
              ? t("af.confirm.tabActive")
              : t("af.confirm.tabArchive"),
        })
      )
    )
      return;
    deleteMany.mutate({ orderIds: rows.map(order => order.id) });
  };

  const handleFileSelect = (orderId: number, file: File) => {
    setUploadingFiles(prev => ({
      ...prev,
      [orderId]: file
    }));
  };

  const handleCaptionChange = (orderId: number, caption: string) => {
    setCaptions(prev => ({
      ...prev,
      [orderId]: caption
    }));
  };

  const handleSendToWhatsApp = async (orderId: number) => {
    const file = uploadingFiles[orderId];
    if (!file) {
      toast.error(t("af.error.noFile"));
      return;
    }
    if (
      !window.confirm(
        t("af.confirm.send", {
          number:
            allOrders.find(order => order.id === orderId)?.orderNumber ??
            String(orderId),
        })
      )
    )
      return;

    setUploadingOrderId(orderId);

    try {
      // Upload the file using the HttpOnly session cookie (same-origin fetch).
      const formData = new FormData();
      formData.append('file', file);
      formData.append('orderId', orderId.toString());
      
      const uploadResponse = await fetch('/api/upload-whatsapp-media', {
        method: 'POST',
        credentials: 'include',
        body: formData
      });
      
      if (!uploadResponse.ok) {
        const error = await uploadResponse.json();
        throw new Error(error.error || t("af.error.uploadFailed"));
      }
      
      const uploadResult = await uploadResponse.json();
      
      // Then call the backend to send to WhatsApp
      await sendMediaToWhatsApp.mutateAsync({
        orderId,
        mediaUrl: uploadResult.url,
        caption: captions[orderId] || undefined
      });
    } catch (error) {
      console.error("Error sending to WhatsApp:", error);
      toast.error(
        t("af.error.sendFailed", { message: (error as Error).message })
      );
    } finally {
      setUploadingOrderId(null);
    }
  };

  return (
    <div>
      <PageIntro
        eyebrow={t("forship.eyebrow")}
        title={t("forship.title")}
        description={t("forship.desc")}
        action={
          <div className="flex items-center gap-2 rounded-full bg-[var(--brand-soft)] px-4 py-2 text-xs font-extrabold text-[var(--brand)]">
            <span className="size-2 rounded-full bg-[var(--brand)]" />
            {t("forship.inProgressBadge", {
              count: formatNumber(locale, activeCount),
            })}
          </div>
        }
      />
      <div className="mb-5 grid gap-3 rounded-[20px] border border-[#E7E9E2] bg-white p-3 shadow-soft md:grid-cols-[1fr_220px_auto_auto]">
        <label className="flex h-11 items-center gap-2 rounded-xl bg-[#F5F6F2] px-3 text-[#8A938D] transition-colors focus-within:bg-[var(--brand-soft)]">
          <Search className="size-4" />
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            className="w-full bg-transparent text-sm text-[#1F2A25] outline-none placeholder:text-[#8A938D]"
            placeholder={t("cc.search.placeholder")}
          />
        </label>
        <select
          value={productId}
          onChange={event => setProductId(event.target.value)}
          className="h-11 rounded-xl border border-[#E3E1D8] bg-white px-3 text-xs font-extrabold text-[#1F2A25] outline-none transition-shadow focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
        >
          <option value="all">{t("af.allProducts")}</option>
          {(productsQuery.data ?? [])
            .filter((product): product is NonNullable<typeof product> =>
              Boolean(product)
            )
            .map(product => (
              <option key={product.id} value={product.id}>
                {product.title}
              </option>
            ))}
        </select>
        <div className="flex gap-2">
          <Button
            onClick={() => syncAll.mutate()}
            disabled={syncAll.isPending}
            className="btn-press h-11 rounded-xl bg-[var(--brand)] text-white shadow-cta hover:bg-[var(--brand-strong)]"
          >
            <RefreshCw
              className={`ms-2 size-4 ${syncAll.isPending ? "animate-spin" : ""}`}
            />
            {t("af.syncAll")}
          </Button>
          <Button
            variant="outline"
            onClick={() => setTab("active")}
            className={`btn-press h-11 rounded-xl transition-colors duration-200 ${
              tab === "active"
                ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
                : "border-[#E3E1D8] text-[#79837D] hover:text-[#1F2A25]"
            }`}
          >
            <Truck className="ms-2 size-4" />
            {t("af.tab.active", {
              count: formatNumber(locale, activeCount),
            })}
          </Button>
          <Button
            variant="outline"
            onClick={() => setTab("archive")}
            className={`btn-press h-11 rounded-xl transition-colors duration-200 ${
              tab === "archive"
                ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
                : "border-[#E3E1D8] text-[#79837D] hover:text-[#1F2A25]"
            }`}
          >
            <Archive className="ms-2 size-4" />
            {t("af.tab.archive", {
              count: formatNumber(locale, archiveCount),
            })}
          </Button>
        </div>
        <Button
          variant="outline"
          onClick={handleDeleteAll}
          disabled={deleteMany.isPending || !rows.length}
          className="btn-press h-11 rounded-xl border-[#F3D2CB] text-[#A63D28] hover:bg-[#FCE8E4] hover:text-[#A63D28]"
        >
          <Trash2
            className={`ms-2 size-4 ${deleteMany.isPending ? "animate-spin" : ""}`}
          />
          {t("af.deleteAll", {
            count: formatNumber(locale, rows.length),
          })}
        </Button>
      </div>
      {rows.length ? (
        <ResponsiveView
          cards={() => (
            <div className="space-y-3" data-testid="forship-cards">
              {rows.map(order => (
                <ForShipCard
                  key={order.id}
                  order={order}
                  tab={tab}
                  updatingPending={
                    updateStatus.isPending &&
                    updateStatus.variables?.orderId === order.id
                  }
                  deletePending={
                    deleteOne.isPending || deleteArchived.isPending
                  }
                  syncing={
                    sync.isPending && sync.variables?.orderId === order.id
                  }
                  onSync={() => sync.mutate({ orderId: order.id })}
                  onStatusChange={status =>
                    updateStatus.mutate({
                      orderId: order.id,
                      fulfillmentStatus: status,
                    })
                  }
                  onDelete={() =>
                    handleDeleteOne(order.id, order.orderNumber)
                  }
                  uploadingFile={uploadingFiles[order.id]}
                  caption={captions[order.id] || ""}
                  onFileSelect={file => handleFileSelect(order.id, file)}
                  onCaptionChange={caption =>
                    handleCaptionChange(order.id, caption)
                  }
                  onSendToWhatsApp={() => handleSendToWhatsApp(order.id)}
                  sending={
                    sendMediaToWhatsApp.isPending &&
                    uploadingOrderId === order.id
                  }
                />
              ))}
            </div>
          )}
          table={mode => (
            <ForShipTable
              rows={rows}
              mode={mode}
              tab={tab}
              syncingOrderId={
                sync.isPending ? sync.variables?.orderId : undefined
              }
              updatingOrderId={
                updateStatus.isPending
                  ? updateStatus.variables?.orderId
                  : undefined
              }
              deletePending={deleteOne.isPending || deleteArchived.isPending}
              onSync={order => sync.mutate({ orderId: order.id })}
              onStatusChange={(order, status) =>
                updateStatus.mutate({
                  orderId: order.id,
                  fulfillmentStatus: status,
                })
              }
              onDelete={order =>
                handleDeleteOne(order.id, order.orderNumber)
              }
              uploadingFiles={uploadingFiles}
              captions={captions}
              onFileSelect={handleFileSelect}
              onCaptionChange={handleCaptionChange}
              onSendToWhatsApp={handleSendToWhatsApp}
              sendingOrderId={uploadingOrderId}
              uploadPending={sendMediaToWhatsApp.isPending}
            />
          )}
        />
      ) : (
        <EmptyState
          icon={tab === "archive" ? Archive : Truck}
          title={
            tab === "archive" ? t("af.empty.archive") : t("af.empty.active")
          }
          description={t("af.empty.desc")}
          action={
            tab === "active" ? (
              <Button
                onClick={() => syncAll.mutate()}
                disabled={syncAll.isPending}
                className="btn-press rounded-xl bg-[var(--brand)] text-white shadow-cta hover:bg-[var(--brand-strong)]"
              >
                <RefreshCw
                  className={`ms-2 size-4 ${syncAll.isPending ? "animate-spin" : ""}`}
                />
                {t("af.syncAll")}
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}
