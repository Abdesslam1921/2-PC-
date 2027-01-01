import { useMemo, useState } from "react";
import { Archive, Package, RefreshCw, Search, Trash2, Truck } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { FileUpload } from "@/components/FileUpload";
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
} from "@/i18n/callCenterLabels";
import { toast } from "sonner";

type OrderLike = {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  total: string;
  fulfillmentStatus: string;
  carrierTracking: string | null;
  carrierStatus: string | null;
  carrierStatusUpdatedAt: Date | null;
  items: Array<{ productId: number; title: string; quantity: number }>;
};

type Props = {
  token: string;
  orders: OrderLike[];
  products: Array<{ id: number; title: string }>;
  fullAccess?: boolean;
};

type AgentTab = "active" | "archive";

function AgentStatusBadge({ order }: { order: OrderLike }) {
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

function AgentOrderActions({
  order,
  tab,
  fullAccess,
  syncing,
  deleting,
  sending,
  file,
  caption,
  onSync,
  onDelete,
  onFileSelect,
  onCaptionChange,
  onSend,
  card = false,
}: {
  order: OrderLike;
  tab: AgentTab;
  fullAccess: boolean;
  syncing: boolean;
  deleting: boolean;
  sending: boolean;
  file: File | undefined;
  caption: string;
  onSync: () => void;
  onDelete: () => void;
  onFileSelect: (file: File) => void;
  onCaptionChange: (caption: string) => void;
  onSend: () => void;
  card?: boolean;
}) {
  const { t } = useLanguage();
  const active = !FINAL_STATUSES.has(order.fulfillmentStatus);
  return (
    <div className={`flex flex-col items-start gap-2 ${card ? "w-full" : ""}`}>
      {order.carrierTracking && active ? (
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
      ) : tab === "archive" && fullAccess ? (
        <Button
          variant="outline"
          size="sm"
          onClick={onDelete}
          disabled={deleting}
          className={`btn-press rounded-xl border-[#F3D2CB] text-[#A63D28] hover:bg-[#FCE8E4] hover:text-[#A63D28] ${card ? "min-h-11 w-full" : ""}`}
        >
          <Trash2 className="ms-2 size-3.5" />
          {t("af.delete")}
        </Button>
      ) : null}
      {fullAccess && (
        <div className={card ? "w-full" : "w-full max-w-xs"}>
          <FileUpload
            onFileSelect={onFileSelect}
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
            label={t("af.uploadLabel")}
          />
          {file && (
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
                onClick={onSend}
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
      )}
    </div>
  );
}

function AgentOrderCard({
  order,
  tab,
  fullAccess,
  syncing,
  deleting,
  sending,
  file,
  caption,
  onSync,
  onDelete,
  onFileSelect,
  onCaptionChange,
  onSend,
}: {
  order: OrderLike;
  tab: AgentTab;
  fullAccess: boolean;
  syncing: boolean;
  deleting: boolean;
  sending: boolean;
  file: File | undefined;
  caption: string;
  onSync: () => void;
  onDelete: () => void;
  onFileSelect: (file: File) => void;
  onCaptionChange: (caption: string) => void;
  onSend: () => void;
}) {
  const { t, locale } = useLanguage();
  return (
    <EntityCard testId="agent-forship-card" className="space-y-3">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-extrabold text-[var(--brand)]">
            <bdi dir="ltr">{order.orderNumber}</bdi>
          </p>
          <AgentStatusBadge order={order} />
        </div>
        <p className="mt-1 text-xs font-bold text-[#79837D]">
          {order.customerName} · {order.customerPhone}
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
          {t("af.pieces", {
            count: formatNumber(
              locale,
              order.items.reduce((sum, item) => sum + item.quantity, 0)
            ),
          })}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl border border-[#EDEFE8] p-3">
          <dt className="text-[10px] font-extrabold text-[#79837D]">
            {t("af.carrier")}
          </dt>
          <dd className="mt-1 font-bold text-[#5C665F]">
            {order.carrierStatus ? "Ecotrack" : t("af.carrierLinked")}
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
      <p className="text-[11px] font-bold text-[#8A938D]">
        {t("af.storeStatus")}{" "}
        {orderStatusLabel(t, order.fulfillmentStatus)}
      </p>
      <div className="border-t border-[#F0F1EA] pt-3">
        <AgentOrderActions
          order={order}
          tab={tab}
          fullAccess={fullAccess}
          syncing={syncing}
          deleting={deleting}
          sending={sending}
          file={file}
          caption={caption}
          onSync={onSync}
          onDelete={onDelete}
          onFileSelect={onFileSelect}
          onCaptionChange={onCaptionChange}
          onSend={onSend}
          card
        />
      </div>
    </EntityCard>
  );
}

function AgentOrderTable({
  rows,
  mode,
  tab,
  fullAccess,
  syncingOrderId,
  deleting,
  sendingOrderId,
  uploadPending,
  uploadingFiles,
  captions,
  onSync,
  onDelete,
  onFileSelect,
  onCaptionChange,
  onSend,
}: {
  rows: OrderLike[];
  mode: "tablet" | "desktop";
  tab: AgentTab;
  fullAccess: boolean;
  syncingOrderId: number | undefined;
  deleting: boolean;
  sendingOrderId: number | null;
  uploadPending: boolean;
  uploadingFiles: Record<number, File>;
  captions: Record<number, string>;
  onSync: (order: OrderLike) => void;
  onDelete: (order: OrderLike) => void;
  onFileSelect: (orderId: number, file: File) => void;
  onCaptionChange: (orderId: number, caption: string) => void;
  onSend: (orderId: number) => void;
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
      data-testid="agent-forship-table"
    >
      <div>
        <table className="w-full table-fixed text-start">
          {compact && (
            <colgroup>
              <col className="w-[19%]" />
              <col className="w-[22%]" />
              <col className="w-[14%]" />
              <col className="w-[22%]" />
              <col className="w-[23%]" />
            </colgroup>
          )}
          <thead className={head}>
            <tr>
              <th className={cell}>{t("af.table.order")}</th>
              <th className={cell}>{t("af.table.products")}</th>
              <th className={cell}>{t("af.table.carrier")}</th>
              <th className={cell}>{t("af.table.status")}</th>
              {!compact && <th className={cell}>{t("af.table.lastUpdate")}</th>}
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
                    {order.orderNumber}
                  </p>
                  <p
                    className={`mt-1 text-[#8A938D] ${compact ? "text-[10px]" : "text-xs"}`}
                  >
                    {order.customerName}
                  </p>
                  {compact && (
                    <p className="mt-1 text-[9px] font-bold text-[#79837D]">
                      {order.carrierStatusUpdatedAt
                        ? new Date(
                            order.carrierStatusUpdatedAt
                          ).toLocaleString(localeToTag(locale))
                        : "—"}
                    </p>
                  )}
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
                  {order.carrierStatus ? "Ecotrack" : t("af.carrierLinked")}
                  <p
                    className={`mt-1 text-[#8A938D] ${compact ? "text-[9px]" : "text-[11px]"}`}
                    dir="ltr"
                  >
                    {order.carrierTracking ?? "—"}
                  </p>
                </td>
                <td className={cell}>
                  <AgentStatusBadge order={order} />
                  <p
                    className={`mt-1 text-[#8A938D] ${compact ? "text-[9px]" : "text-[11px]"}`}
                  >
                    {t("af.storeStatus")}{" "}
                    {orderStatusLabel(t, order.fulfillmentStatus)}
                  </p>
                </td>
                {!compact && (
                  <td className="px-5 py-4 text-xs font-bold text-[#79837D]">
                    {order.carrierStatusUpdatedAt
                      ? new Date(order.carrierStatusUpdatedAt).toLocaleString(
                          localeToTag(locale)
                        )
                      : "—"}
                  </td>
                )}
                <td className={cell}>
                  <AgentOrderActions
                    order={order}
                    tab={tab}
                    fullAccess={fullAccess}
                    syncing={syncingOrderId === order.id}
                    deleting={deleting}
                    sending={
                      uploadPending && sendingOrderId === order.id
                    }
                    file={uploadingFiles[order.id]}
                    caption={captions[order.id] || ""}
                    onSync={() => onSync(order)}
                    onDelete={() => onDelete(order)}
                    onFileSelect={file => onFileSelect(order.id, file)}
                    onCaptionChange={caption =>
                      onCaptionChange(order.id, caption)
                    }
                    onSend={() => onSend(order.id)}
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

export default function AgentForShip({
  token,
  orders,
  products,
  fullAccess = false,
}: Props) {
  const { t, locale } = useLanguage();
  const [tab, setTab] = useState<"active" | "archive">("active");
  const [search, setSearch] = useState("");
  const [productId, setProductId] = useState("all");
  const [uploadingOrderId, setUploadingOrderId] = useState<number | null>(null);
  const [uploadingFiles, setUploadingFiles] = useState<Record<number, File>>({});
  const [captions, setCaptions] = useState<Record<number, string>>({});
  const utils = trpc.useUtils();
  const invalidate = () => utils.callCenter.dashboard.invalidate({ token });

  const sync = trpc.callCenter.syncOrderStatus.useMutation({
    onSuccess: result => {
      toast.success(
        t("af.toast.sync", {
          status:
            orderStatusLabel(t, result.fulfillmentStatus) ||
            result.carrierStatus ||
            t("af.toast.syncUpdated"),
        })
      );
      void invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const syncAll = trpc.callCenter.syncAllOrderStatuses.useMutation({
    onSuccess: result => {
      toast.success(
        t("af.toast.syncAll", {
          synced: formatNumber(locale, result.synced),
          delivered: formatNumber(locale, result.delivered),
          returned: formatNumber(locale, result.returned),
          cancelled: formatNumber(locale, result.cancelled),
        })
      );
      void invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const deleteOne = trpc.callCenter.deleteArchivedOrder.useMutation({
    onSuccess: async () => {
      toast.success(t("af.toast.deletedOne"));
      await invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const deleteMany = trpc.callCenter.deleteOrders.useMutation({
    onSuccess: async result => {
      toast.success(
        t("af.toast.deletedMany", {
          count: formatNumber(locale, result.deleted),
        })
      );
      await invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const sendMediaToWhatsApp = trpc.callCenter.sendMediaToWhatsApp.useMutation({
    onSuccess: () => {
      toast.success(t("af.toast.sent"));
    },
    onError: error => toast.error(error.message),
  });

  const handleFileSelect = (orderId: number, file: File) =>
    setUploadingFiles(current => ({ ...current, [orderId]: file }));

  const handleCaptionChange = (orderId: number, caption: string) =>
    setCaptions(current => ({ ...current, [orderId]: caption }));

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
            orders.find(order => order.id === orderId)?.orderNumber ??
            String(orderId),
        })
      )
    )
      return;
    setUploadingOrderId(orderId);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("orderId", orderId.toString());
      const uploadResponse = await fetch("/api/upload-whatsapp-media-agent", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      if (!uploadResponse.ok) {
        const error = (await uploadResponse.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(error.error || t("af.error.uploadFailed"));
      }
      const uploadResult = (await uploadResponse.json()) as { url?: string };
      if (!uploadResult.url) throw new Error(t("af.error.noUrl"));
      await sendMediaToWhatsApp.mutateAsync({
        token,
        orderId,
        mediaUrl: uploadResult.url,
        caption: captions[orderId] || undefined,
      });
      setUploadingFiles(current => {
        const next = { ...current };
        delete next[orderId];
        return next;
      });
      setCaptions(current => {
        const next = { ...current };
        delete next[orderId];
        return next;
      });
    } catch (error) {
      toast.error(
        t("af.error.sendFailed", {
          message: error instanceof Error ? error.message : String(error),
        })
      );
    } finally {
      setUploadingOrderId(null);
    }
  };

  const rows = useMemo(
    () =>
      orders.filter(order => {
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
    [orders, productId, search, tab]
  );
  const activeCount = orders.filter(
    order =>
      Boolean(order.carrierTracking) &&
      !FINAL_STATUSES.has(order.fulfillmentStatus)
  ).length;
  const archiveCount = orders.filter(
    order =>
      Boolean(order.carrierTracking) &&
      FINAL_STATUSES.has(order.fulfillmentStatus)
  ).length;

  const handleDeleteOne = (orderId: number, orderNumber: string) => {
    if (
      !window.confirm(t("af.confirm.deleteOne", { number: orderNumber }))
    )
      return;
    deleteOne.mutate({ token, orderId });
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
    deleteMany.mutate({ token, orderIds: rows.map(order => order.id) });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-[20px] border border-[#E7E9E2] bg-white p-3 shadow-soft md:grid-cols-[1fr_220px_auto]">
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
          {products.map(product => (
            <option key={product.id} value={product.id}>
              {product.title}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => syncAll.mutate({ token })}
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
                ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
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
                ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                : "border-[#E3E1D8] text-[#79837D] hover:text-[#1F2A25]"
            }`}
          >
            <Archive className="ms-2 size-4" />
            {t("af.tab.archive", {
              count: formatNumber(locale, archiveCount),
            })}
          </Button>
          {tab === "archive" && fullAccess && (
            <Button
              variant="outline"
              onClick={handleDeleteAll}
              disabled={deleteMany.isPending || !rows.length}
              className="btn-press h-11 rounded-xl border-[#F3D2CB] text-[#A63D28] hover:bg-[#FCE8E4] hover:text-[#A63D28]"
            >
              <Trash2 className="ms-2 size-4" />
              {t("af.deleteAll", {
                count: formatNumber(locale, rows.length),
              })}
            </Button>
          )}
        </div>
      </div>
      {rows.length ? (
        <ResponsiveView
          cards={() => (
            <div className="space-y-3" data-testid="agent-forship-cards">
              {rows.map(order => (
                <AgentOrderCard
                  key={order.id}
                  order={order}
                  tab={tab}
                  fullAccess={fullAccess}
                  syncing={
                    sync.isPending && sync.variables?.orderId === order.id
                  }
                  deleting={deleteOne.isPending}
                  sending={
                    sendMediaToWhatsApp.isPending &&
                    uploadingOrderId === order.id
                  }
                  file={uploadingFiles[order.id]}
                  caption={captions[order.id] || ""}
                  onSync={() => sync.mutate({ token, orderId: order.id })}
                  onDelete={() =>
                    handleDeleteOne(order.id, order.orderNumber)
                  }
                  onFileSelect={file => handleFileSelect(order.id, file)}
                  onCaptionChange={caption =>
                    handleCaptionChange(order.id, caption)
                  }
                  onSend={() => handleSendToWhatsApp(order.id)}
                />
              ))}
            </div>
          )}
          table={mode => (
            <AgentOrderTable
              rows={rows}
              mode={mode}
              tab={tab}
              fullAccess={fullAccess}
              syncingOrderId={
                sync.isPending ? sync.variables?.orderId : undefined
              }
              deleting={deleteOne.isPending}
              sendingOrderId={uploadingOrderId}
              uploadPending={sendMediaToWhatsApp.isPending}
              uploadingFiles={uploadingFiles}
              captions={captions}
              onSync={order =>
                sync.mutate({ token, orderId: order.id })
              }
              onDelete={order =>
                handleDeleteOne(order.id, order.orderNumber)
              }
              onFileSelect={handleFileSelect}
              onCaptionChange={handleCaptionChange}
              onSend={handleSendToWhatsApp}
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
                onClick={() => syncAll.mutate({ token })}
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
