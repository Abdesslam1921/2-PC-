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
import { toast } from "sonner";
import { FileUpload } from "@/components/FileUpload";

const labels: Record<string, string> = {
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

function carrierSourceLabel(order: ForShipOrder) {
  return order.carrierStatus
    ? "Ecotrack"
    : order.carrierTracking
      ? "مرتبطة"
      : "لم تُرفع بعد";
}

function ForShipStatusBadge({ order }: { order: ForShipOrder }) {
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
  return (
    <div
      className={`flex flex-col items-start gap-2 ${card ? "w-full" : ""}`}
    >
      {order.carrierTracking &&
        !finalStatuses.has(order.fulfillmentStatus) && (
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
        )}
      {tab === "archive" && (
        <Button
          variant="outline"
          size="sm"
          onClick={onDelete}
          disabled={deletePending}
          className={`btn-press rounded-xl border-[#F3D2CB] text-[#A63D28] hover:bg-[#FCE8E4] hover:text-[#A63D28] ${card ? "min-h-11 w-full" : ""}`}
        >
          <Trash2 className="ml-2 size-3.5" />
          حذف
        </Button>
      )}
      <div className={card ? "w-full" : "w-full max-w-xs"}>
        <FileUpload
          onFileSelect={onFileSelect}
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
          label="ارفع صورة أو فيديو"
        />
        {uploadingFile && (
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
              onClick={onSendToWhatsApp}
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
  const pieces = order.items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <EntityCard testId="forship-card" className="space-y-3">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-extrabold text-[var(--brand)]">
            {order.orderNumber}
          </p>
          <ForShipStatusBadge order={order} />
        </div>
        <p className="mt-1 text-xs font-bold text-[#79837D]">
          {order.customerName}
          {order.customerPhone ? ` · ${order.customerPhone}` : ""}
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
          {pieces} قطعة
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl border border-[#EDEFE8] p-3">
          <dt className="text-[10px] font-extrabold text-[#79837D]">
            شركة الشحن
          </dt>
          <dd className="mt-1 font-bold text-[#5C665F]">
            {carrierSourceLabel(order)}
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
      <div>
        <label className="mb-1 block text-[10px] font-extrabold text-[#79837D]">
          الحالة
        </label>
        <select
          aria-label={`تعديل حالة الطلب ${order.orderNumber}`}
          value={order.fulfillmentStatus}
          onChange={event =>
            onStatusChange(event.target.value as FulfillmentStatus)
          }
          disabled={updatingPending}
          className="h-11 w-full rounded-xl border border-[#E3E1D8] bg-white px-2 text-xs font-extrabold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10 disabled:opacity-50"
        >
          {Object.entries(labels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <p className="mt-1 text-[11px] text-[#8A938D]">
          حالة الشركة: {carrierLabel(order.carrierStatus)}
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
        <table className="w-full table-fixed text-right">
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
              <th className={cell}>الطلب</th>
              <th className={cell}>المنتجات</th>
              <th className={cell}>شركة الشحن</th>
              <th className={cell}>الحالة</th>
              <th className={cell}>آخر تحديث</th>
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
                  {carrierSourceLabel(order)}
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
                    aria-label={`تعديل حالة الطلب ${order.orderNumber}`}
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
                    {Object.entries(labels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <p
                    className={`mt-1 text-[#8A938D] ${compact ? "text-[9px]" : "text-[11px]"}`}
                  >
                    حالة الشركة: {carrierLabel(order.carrierStatus)}
                  </p>
                </td>
                <td
                  className={`${cell} font-bold text-[#79837D] ${compact ? "text-[10px]" : "text-xs"}`}
                >
                  {order.carrierStatusUpdatedAt
                    ? new Date(order.carrierStatusUpdatedAt).toLocaleString(
                        "ar-DZ"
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
      toast.success("تم إرسال الملف إلى واتساب بنجاح!");
      // Reset the upload state after successful send
      setUploadingOrderId(null);
      setUploadingFiles({});
      setCaptions({});
    },
    onError: (error) => {
      toast.error(`فشل إرسال الملف: ${error.message}`);
    }
  });

  const sync = trpc.delivery.syncEcotrackStatus.useMutation({
    onSuccess: async result => {
      toast.success(
        `تمت مزامنة الحالة: ${labels[result.fulfillmentStatus] ?? result.carrierStatus ?? "محدثة"}`
      );
      await utils.orders.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const syncAll = trpc.delivery.syncAllEcotrackStatuses.useMutation({
    onSuccess: async result => {
      toast.success(
        `تمت المزامنة: ${result.synced} طلبًا · ${result.delivered} تم التسليم · ${result.returned} مرتجع · ${result.cancelled} ملغى.`
      );
      await utils.orders.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  /** Manual status edit from ProShip (hybrid sync: wins until the next sync). */
  const updateStatus = trpc.orders.updateStatus.useMutation({
    onSuccess: async () => {
      toast.success("تم تحديث حالة الطلب يدويًا.");
      await utils.orders.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const deleteArchived = trpc.orders.deleteArchived.useMutation({
    onSuccess: async () => {
      toast.success("تم حذف الطلب من الأرشيف نهائيًا.");
      await utils.orders.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const deleteOne = trpc.orders.delete.useMutation({
    onSuccess: async () => {
      toast.success("تم حذف الطلب.");
      await utils.orders.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const deleteMany = trpc.orders.deleteMany.useMutation({
    onSuccess: async result => {
      toast.success(`تم حذف ${result.deleted} طلبًا من المتابعة.`);
      await utils.orders.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const allOrders = ordersQuery.data ?? [];
  const rows = useMemo(
    () =>
      allOrders.filter(order => {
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
    [allOrders, productId, search, tab]
  );
  const activeCount = allOrders.filter(
    order =>
      Boolean(order.carrierTracking) &&
      !finalStatuses.has(order.fulfillmentStatus)
  ).length;
  const archiveCount = allOrders.filter(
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
    deleteOne.mutate({ orderId });
  };
  const handleDeleteAll = () => {
    if (!rows.length) return;
    if (
      !window.confirm(
        `سيُحذف ${rows.length} طلبًا من تبويب "${tab === "active" ? "قيد الشحن" : "الأرشيف"}" نهائيًا. هل تريد المتابعة؟`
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
      toast.error("يرجى اختيار ملف للإرسال");
      return;
    }
    if (
      !window.confirm(
        `سيُرسل الملف المحدد إلى واتساب الخاص بالزبون للطلب ${
          allOrders.find(order => order.id === orderId)?.orderNumber ??
          String(orderId)
        }. هل تريد المتابعة؟`
      )
    )
      return;

    setUploadingOrderId(orderId);

    try {
      // Get the session token from cookies
      const cookies = document.cookie
        .split('; ')
        .reduce((acc, cookie) => {
          const [name, value] = cookie.split('=');
          acc[name] = value;
          return acc;
        }, {} as Record<string, string>);
      
      const token = cookies['app_session_id'];
      
      if (!token) {
        throw new Error("لم يتم العثور على جلسة مستخدم");
      }

      // Upload the file to the server
      const formData = new FormData();
      formData.append('file', file);
      formData.append('orderId', orderId.toString());
      
      const uploadResponse = await fetch('/api/upload-whatsapp-media', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      
      if (!uploadResponse.ok) {
        const error = await uploadResponse.json();
        throw new Error(error.error || "فشل رفع الملف");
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
      toast.error(`حدث خطأ أثناء إرسال الملف: ${(error as Error).message}`);
    } finally {
      setUploadingOrderId(null);
    }
  };

  return (
    <div dir="rtl">
      <PageIntro
        eyebrow="التشغيل والشحن"
        title="ProShip"
        description="تتبع الطلبات لدى شركة الشحن بكل حالاتها، مع إبقاء كوموند ليفري وكوموند روتور منفصلتين لحساب الربح الحقيقي."
        action={
          <div className="flex items-center gap-2 rounded-full bg-[var(--brand-soft)] px-4 py-2 text-xs font-extrabold text-[var(--brand)]">
            <span className="size-2 rounded-full bg-[var(--brand)]" />
            {activeCount} قيد المتابعة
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
            placeholder="ابحث برقم الطلب أو العميل"
          />
        </label>
        <select
          value={productId}
          onChange={event => setProductId(event.target.value)}
          className="h-11 rounded-xl border border-[#E3E1D8] bg-white px-3 text-xs font-extrabold text-[#1F2A25] outline-none transition-shadow focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
        >
          <option value="all">كل المنتجات</option>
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
              className={`ml-2 size-4 ${syncAll.isPending ? "animate-spin" : ""}`}
            />
            مزامنة الكل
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
            <Truck className="ml-2 size-4" />
            قيد الشحن ({activeCount})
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
            <Archive className="ml-2 size-4" />
            الأرشيف ({archiveCount})
          </Button>
        </div>
        <Button
          variant="outline"
          onClick={handleDeleteAll}
          disabled={deleteMany.isPending || !rows.length}
          className="btn-press h-11 rounded-xl border-[#F3D2CB] text-[#A63D28] hover:bg-[#FCE8E4] hover:text-[#A63D28]"
        >
          <Trash2
            className={`ml-2 size-4 ${deleteMany.isPending ? "animate-spin" : ""}`}
          />
          حذف الكل ({rows.length})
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
          title={tab === "archive" ? "الأرشيف فارغ" : "لا توجد طلبات قيد الشحن"}
          description="ستظهر الطلبات هنا بعد رفعها إلى شركة الشحن أو بعد مزامنة حالتها."
          action={
            tab === "active" ? (
              <Button
                onClick={() => syncAll.mutate()}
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
