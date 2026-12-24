import { useMemo, useState } from "react";
import { Archive, Package, RefreshCw, Search, Trash2, Truck } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { FileUpload } from "@/components/FileUpload";
import { EntityCard } from "@/components/dashboard/EntityCard";
import { ResponsiveView } from "@/components/dashboard/ResponsiveView";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

const orderStatusLabels: Record<string, string> = {
  new: "جديد",
  review: "مراجعة",
  confirmed: "مؤكد",
  processing: "قيد التحضير",
  at_carrier: "عند شركة التوصيل",
  shipped: "تم الشحن",
  delivered: "كوموند ليفري · مكتملة",
  returned: "كوموند روتور · مرجعة",
  cancelled: "ملغاة",
  customer_unresponsive: "الزبون لا يرد",
  phone_cancelled: "الهاتف ملغى",
  fake: "مزيفة",
};
const finalStatuses = new Set([
  "delivered",
  "returned",
  "cancelled",
  "customer_unresponsive",
  "phone_cancelled",
  "fake",
]);
const carrierLabels: Record<string, string> = {
  order_information_received_by_carrier: "تم استلام معلومات الطلب",
  picked: "تم الاستلام",
  accepted_by_carrier: "مقبول لدى الشركة",
  dispatched_to_driver: "قيد التوصيل",
  attempt_delivery: "محاولة توصيل",
  return_asked: "طلب إرجاع",
  return_in_transit: "الإرجاع قيد النقل",
  return_received: "تم استلام المرتجع",
  livred: "تم التسليم",
  encassed: "تم التحصيل",
  payed: "تم الدفع",
  cancelled: "ملغى",
  failed: "تعذر التنفيذ",
  delivered: "تم التسليم",
  returned: "مرتجع",
  in_transit: "قيد التوصيل",
  processing: "قيد المعالجة لدى الشركة",
  pending: "في انتظار معالجة الشركة",
};
const carrierLabel = (status: string | null | undefined) =>
  status
    ? (carrierLabels[status.toLowerCase()] ?? status)
    : "في انتظار حالة شركة الشحن";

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
      {carrierLabel(order.carrierStatus)}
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
  const active = !finalStatuses.has(order.fulfillmentStatus);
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
            className={`ml-2 size-3.5 ${syncing ? "animate-spin" : ""}`}
          />
          مزامنة
        </Button>
      ) : tab === "archive" && fullAccess ? (
        <Button
          variant="outline"
          size="sm"
          onClick={onDelete}
          disabled={deleting}
          className={`btn-press rounded-xl border-[#F3D2CB] text-[#A63D28] hover:bg-[#FCE8E4] hover:text-[#A63D28] ${card ? "min-h-11 w-full" : ""}`}
        >
          <Trash2 className="ml-2 size-3.5" />
          حذف
        </Button>
      ) : null}
      {fullAccess && (
        <div className={card ? "w-full" : "w-full max-w-xs"}>
          <FileUpload
            onFileSelect={onFileSelect}
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
            label="ارفع صورة أو فيديو"
          />
          {file && (
            <div className="mt-2">
              <label className="mb-1 block text-xs font-extrabold text-[#46524C]">
                تعليق (اختياري)
              </label>
              <input
                type="text"
                value={caption}
                onChange={event => onCaptionChange(event.target.value)}
                placeholder="أضف تعليقًا على الوسائط..."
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
                    <RefreshCw className="ml-2 size-3.5 animate-spin" />
                    جاري الإرسال...
                  </>
                ) : (
                  "إرسال إلى واتساب"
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
  return (
    <EntityCard testId="agent-forship-card" className="space-y-3">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-extrabold text-[var(--brand)]">
            {order.orderNumber}
          </p>
          <AgentStatusBadge order={order} />
        </div>
        <p className="mt-1 text-xs font-bold text-[#79837D]">
          {order.customerName} · {order.customerPhone}
        </p>
      </div>
      <div className="rounded-xl bg-[#FAF9F5] p-3">
        <p className="text-[10px] font-extrabold text-[#79837D]">المنتجات</p>
        <p className="mt-1 flex items-start gap-2 text-xs font-extrabold text-[#1F2A25]">
          <Package className="mt-0.5 size-4 shrink-0 text-[var(--brand)]" />
          <span className="min-w-0 break-words">
            {order.items.map(item => item.title).join("، ")}
          </span>
        </p>
        <p className="mt-1 text-[11px] font-bold text-[#8A938D]">
          {order.items.reduce((sum, item) => sum + item.quantity, 0)} قطعة
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl border border-[#EDEFE8] p-3">
          <dt className="text-[10px] font-extrabold text-[#79837D]">
            شركة الشحن
          </dt>
          <dd className="mt-1 font-bold text-[#5C665F]">
            {order.carrierStatus ? "Ecotrack" : "مرتبطة"}
          </dd>
          <dd className="mt-0.5 text-[11px] font-bold text-[#8A938D]" dir="ltr">
            {order.carrierTracking ?? "—"}
          </dd>
        </div>
        <div className="rounded-xl border border-[#EDEFE8] p-3">
          <dt className="text-[10px] font-extrabold text-[#79837D]">
            آخر تحديث
          </dt>
          <dd className="mt-1 text-[11px] font-bold text-[#79837D]">
            {order.carrierStatusUpdatedAt
              ? new Date(order.carrierStatusUpdatedAt).toLocaleString("ar-DZ")
              : "—"}
          </dd>
        </div>
      </dl>
      <p className="text-[11px] font-bold text-[#8A938D]">
        حالة المتجر:{" "}
        {orderStatusLabels[order.fulfillmentStatus] ??
          order.fulfillmentStatus}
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
        <table className="w-full table-fixed text-right">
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
              <th className={cell}>الطلب</th>
              <th className={cell}>المنتجات</th>
              <th className={cell}>شركة الشحن</th>
              <th className={cell}>الحالة</th>
              {!compact && <th className={cell}>آخر تحديث</th>}
              <th className={cell}>إجراء</th>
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
                          ).toLocaleString("ar-DZ")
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
                      {order.items.map(item => item.title).join("، ")}
                    </span>
                  </p>
                  <p
                    className={`mt-1 text-[#8A938D] ${compact ? "text-[10px]" : "text-xs"}`}
                  >
                    {order.items.reduce(
                      (sum, item) => sum + item.quantity,
                      0
                    )}{" "}
                    قطعة
                  </p>
                </td>
                <td
                  className={`${cell} font-bold text-[#5C665F] ${compact ? "text-[10px]" : "text-xs"}`}
                >
                  {order.carrierStatus ? "Ecotrack" : "مرتبطة"}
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
                    حالة المتجر:{" "}
                    {orderStatusLabels[order.fulfillmentStatus] ??
                      order.fulfillmentStatus}
                  </p>
                </td>
                {!compact && (
                  <td className="px-5 py-4 text-xs font-bold text-[#79837D]">
                    {order.carrierStatusUpdatedAt
                      ? new Date(order.carrierStatusUpdatedAt).toLocaleString(
                          "ar-DZ"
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
        `تمت مزامنة الحالة: ${orderStatusLabels[result.fulfillmentStatus] ?? result.carrierStatus ?? "محدثة"}`
      );
      void invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const syncAll = trpc.callCenter.syncAllOrderStatuses.useMutation({
    onSuccess: result => {
      toast.success(
        `تمت المزامنة: ${result.synced} طلبًا · ${result.delivered} تم التسليم · ${result.returned} مرتجع · ${result.cancelled} ملغى.`
      );
      void invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const deleteOne = trpc.callCenter.deleteArchivedOrder.useMutation({
    onSuccess: async () => {
      toast.success("تم حذف الطلب من الأرشيف نهائيًا.");
      await invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const deleteMany = trpc.callCenter.deleteOrders.useMutation({
    onSuccess: async result => {
      toast.success(`تم حذف ${result.deleted} طلبًا من الأرشيف.`);
      await invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const sendMediaToWhatsApp = trpc.callCenter.sendMediaToWhatsApp.useMutation({
    onSuccess: () => {
      toast.success("تم إرسال الملف إلى واتساب بنجاح!");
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
      toast.error("يرجى اختيار ملف للإرسال");
      return;
    }
    if (
      !window.confirm(
        `سيُرسل الملف المحدد إلى واتساب الخاص بالزبون للطلب ${
          orders.find(order => order.id === orderId)?.orderNumber ??
          String(orderId)
        }. هل تريد المتابعة؟`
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
        throw new Error(error.error || "فشل رفع الملف");
      }
      const uploadResult = (await uploadResponse.json()) as { url?: string };
      if (!uploadResult.url) throw new Error("تعذر الحصول على رابط الملف.");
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
        `حدث خطأ أثناء إرسال الملف: ${error instanceof Error ? error.message : error}`
      );
    } finally {
      setUploadingOrderId(null);
    }
  };

  const rows = useMemo(
    () =>
      orders.filter(order => {
        const term = search.trim().toLocaleLowerCase("ar");
        const matchesText =
          !term ||
          order.orderNumber.toLocaleLowerCase("ar").includes(term) ||
          order.customerName.toLocaleLowerCase("ar").includes(term) ||
          order.customerPhone.includes(term);
        const matchesProduct =
          productId === "all" ||
          order.items.some(item => String(item.productId) === productId);
        const uploadedToCarrier = Boolean(order.carrierTracking);
        const matchesTab =
          uploadedToCarrier &&
          (tab === "archive"
            ? finalStatuses.has(order.fulfillmentStatus)
            : !finalStatuses.has(order.fulfillmentStatus));
        return uploadedToCarrier && matchesText && matchesProduct && matchesTab;
      }),
    [orders, productId, search, tab]
  );
  const activeCount = orders.filter(
    order =>
      Boolean(order.carrierTracking) &&
      !finalStatuses.has(order.fulfillmentStatus)
  ).length;
  const archiveCount = orders.filter(
    order =>
      Boolean(order.carrierTracking) &&
      finalStatuses.has(order.fulfillmentStatus)
  ).length;

  const handleDeleteOne = (orderId: number, orderNumber: string) => {
    if (
      !window.confirm(
        `سيُحذف الطلب ${orderNumber} وبنوده نهائيًا. هل تريد المتابعة؟`
      )
    )
      return;
    deleteOne.mutate({ token, orderId });
  };
  const handleDeleteAll = () => {
    if (!rows.length) return;
    if (
      !window.confirm(
        `سيُحذف ${rows.length} طلبًا من تبويب "${tab === "active" ? "قيد الشحن" : "الأرشيف"}" نهائيًا. هل تريد المتابعة؟`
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
            placeholder="ابحث برقم الطلب أو العميل"
          />
        </label>
        <select
          value={productId}
          onChange={event => setProductId(event.target.value)}
          className="h-11 rounded-xl border border-[#E3E1D8] bg-white px-3 text-xs font-extrabold text-[#1F2A25] outline-none transition-shadow focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
        >
          <option value="all">كل المنتجات</option>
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
              className={`ml-2 size-4 ${syncAll.isPending ? "animate-spin" : ""}`}
            />
            مزامنة الكل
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
            <Truck className="ml-2 size-4" />
            قيد الشحن ({activeCount})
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
            <Archive className="ml-2 size-4" />
            الأرشيف ({archiveCount})
          </Button>
          {tab === "archive" && fullAccess && (
            <Button
              variant="outline"
              onClick={handleDeleteAll}
              disabled={deleteMany.isPending || !rows.length}
              className="btn-press h-11 rounded-xl border-[#F3D2CB] text-[#A63D28] hover:bg-[#FCE8E4] hover:text-[#A63D28]"
            >
              <Trash2 className="ml-2 size-4" />
              حذف الكل ({rows.length})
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
          title={tab === "archive" ? "الأرشيف فارغ" : "لا توجد طلبات قيد الشحن"}
          description="ستظهر الطلبات هنا بعد رفعها إلى شركة الشحن أو بعد مزامنة حالتها."
          action={
            tab === "active" ? (
              <Button
                onClick={() => syncAll.mutate({ token })}
                disabled={syncAll.isPending}
                className="btn-press rounded-xl bg-[var(--brand)] text-white shadow-cta hover:bg-[var(--brand-strong)]"
              >
                <RefreshCw
                  className={`ml-2 size-4 ${syncAll.isPending ? "animate-spin" : ""}`}
                />
                مزامنة الكل
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}
