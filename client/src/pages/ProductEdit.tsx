import { useAuth } from "@/_core/hooks/useAuth";
import { EmptyState } from "@/components/EmptyState";
import { PageIntro } from "@/components/PageIntro";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/i18n/LanguageContext";
import { localeToTag } from "@/i18n/locales";
import { formatNumber } from "@/i18n/format";
import {
  ArrowRight,
  Banknote,
  FileArchive,
  Loader2,
  PackageSearch,
  Plus,
  BadgePercent,
  Save,
  Trash2,
  Truck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useLocation, useRoute } from "wouter";

type OfferDraft = {
  id: string;
  description: string;
  quantity: string;
  price: string;
  maxUses: string;
  freeDelivery: boolean;
  enabled: boolean;
};
type CostBatchDraft = {
  id: string;
  quantity: string;
  productCostTotal: string;
  packagingCostTotal: string;
  procurementDeliveryCostTotal: string;
  receivedAt: string;
};

export default function ProductEdit() {
  const { t, locale } = useLanguage();
  const numberLocale = localeToTag(locale);
  const [, params] = useRoute("/products/:id/edit");
  const [, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const id = Number(params?.id);
  const productQuery = trpc.products.get.useQuery(
    { id },
    { enabled: isAuthenticated && Number.isFinite(id) }
  );
  const updateProduct = trpc.products.update.useMutation({
    onSuccess: product => {
      toast.success(t("products.edit.toastSaved", { title: product.title }));
      setLocation("/products");
    },
    onError: error => toast.error(error.message || t("products.edit.toastError")),
  });
  const [form, setForm] = useState({
    title: "",
    categoryId: "" as string,
    description: "",
    price: "",
    compareAtPrice: "",
    costPerItem: "",
    costAccountingMode: "per_item" as "per_item" | "stock_total",
    costQuantity: "1",
    productCostTotal: "",
    packagingCostPerItem: "",
    packagingCostTotal: "",
    procurementDeliveryCostPerItem: "",
    procurementDeliveryCostTotal: "",
    returnCostPerOrder: "",
    returnDeliveryFree: false,
    sku: "",
    inventory: "0",
    lowStockThreshold: "5",
    showStockThreshold: "50",
    status: "draft" as "draft" | "active",
    trackInventory: true,
    continueSelling: false,
    productKind: "physical" as "physical" | "digital",
    currency: "DZD",
    digitalMaxDownloads: "5",
    digitalLinkValidityHours: "72",
    deliveryPricingMode: "manual" as "fixed" | "carrier" | "manual",
    deliveryCarrierConnectionId: undefined as number | undefined,
    freeDelivery: false,
    upsellEnabled: false,
    upsellProductId: undefined as number | undefined,
    upsellPrice: "",
    upsellDiscountAmount: "",
    upsellDiscountPercent: "",
    upsellViewType: "product" as "product" | "landing",
    upsellLandingPageId: undefined as number | undefined,
    upsellDiscountMode: "fixed_price" as
      "fixed_price" | "discount_amount" | "discount_percent",
  });
  const [offers, setOffers] = useState<OfferDraft[]>([]);
  const [costBatches, setCostBatches] = useState<CostBatchDraft[]>([]);
  /** Store categories for the (single) product category picker. */
  const categories = trpc.categories.list.useQuery(undefined, { retry: false });
  /** Packs that already contain this product (read-only here). */
  const offersQuery = trpc.offers.list.useQuery(undefined, { retry: false });
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const createCategory = trpc.categories.create.useMutation();
  /** Create a category without leaving the form, then select it. */
  const createCategoryInline = () => {
    const name = newCategoryName.trim();
    if (!name) {
      toast.error(t("products.form.category.emptyName"));
      return;
    }
    createCategory.mutate(
      { name },
      {
        onSuccess: async data => {
          await categories.refetch();
          field("categoryId", String(data.id));
          setNewCategoryName("");
          setCreatingCategory(false);
          toast.success(t("products.form.category.created"));
        },
        onError: error => toast.error(error.message),
      }
    );
  };
  const storeProducts = trpc.products.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const upsellCandidates = (storeProducts.data ?? []).filter(
    (p): p is NonNullable<typeof p> => p != null && p.id !== id
  );
  const landingPagesQuery = trpc.landings.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const upsellLandingOptions = (landingPagesQuery.data ?? []).filter(
    lp => lp.productId === form.upsellProductId
  );
  const carrierConnections = trpc.delivery?.carriers?.useQuery?.() ?? {
    data: [],
  };

  useEffect(() => {
    const product = productQuery.data;
    if (!product) return;
    setForm({
      title: product.title,
      categoryId: product.categoryId ? String(product.categoryId) : "",
      description: product.description,
      price: product.price ?? "",
      compareAtPrice: product.compareAtPrice ?? "",
      costPerItem: product.costPerItem ?? "",
      costAccountingMode: product.costAccountingMode ?? "per_item",
      costQuantity: String(product.costQuantity ?? 1),
      productCostTotal: product.productCostTotal ?? "",
      packagingCostPerItem: product.packagingCostPerItem ?? "",
      packagingCostTotal: product.packagingCostTotal ?? "",
      procurementDeliveryCostPerItem:
        product.procurementDeliveryCostPerItem ?? "",
      procurementDeliveryCostTotal: product.procurementDeliveryCostTotal ?? "",
      returnCostPerOrder: product.returnCostPerOrder ?? "",
      returnDeliveryFree: product.returnDeliveryFree ?? false,
      sku: product.sku ?? "",
      inventory: String(product.inventory),
      lowStockThreshold: String(product.lowStockThreshold),
      showStockThreshold: String(product.showStockThreshold ?? 0),
      status: product.status,
      trackInventory: product.trackInventory,
      continueSelling: product.continueSelling,
      productKind: product.productKind,
      currency: product.currency,
      digitalMaxDownloads: String(product.digitalMaxDownloads ?? 5),
      digitalLinkValidityHours: String(product.digitalLinkValidityHours ?? 72),
      deliveryPricingMode: product.deliveryPricingMode,
      deliveryCarrierConnectionId:
        product.deliveryCarrierConnectionId ?? undefined,
      freeDelivery: Boolean(product.freeDelivery),
      upsellEnabled: Boolean(product.upsellProductId),
      upsellProductId: product.upsellProductId ?? undefined,
      upsellPrice: product.upsellPrice ?? "",
      upsellDiscountAmount: product.upsellDiscountAmount ?? "",
      upsellDiscountPercent: product.upsellDiscountPercent?.toString() ?? "",
      upsellViewType: product.upsellViewType ?? "product",
      upsellLandingPageId: product.upsellLandingPageId ?? undefined,
      upsellDiscountMode: product.upsellPrice
        ? "fixed_price"
        : product.upsellDiscountAmount
          ? "discount_amount"
          : product.upsellDiscountPercent
            ? "discount_percent"
            : "fixed_price",
    });
    setOffers(
      (product.offers ?? []).map(offer => ({
        id: String(offer.id),
        description: offer.description,
        quantity: String(offer.quantity),
        price: offer.price,
        maxUses: String(offer.maxUses),
        freeDelivery: offer.freeDelivery,
        enabled: offer.enabled,
      }))
    );
    try {
      const batches = JSON.parse(product.costBatches ?? "[]");
      setCostBatches(
        Array.isArray(batches)
          ? batches.map((batch, index) => ({
              id: `batch-${index}-${Date.now()}`,
              quantity: String(batch.quantity ?? 1),
              productCostTotal: String(batch.productCostTotal ?? "0.00"),
              packagingCostTotal: String(batch.packagingCostTotal ?? "0.00"),
              procurementDeliveryCostTotal: String(
                batch.procurementDeliveryCostTotal ?? "0.00"
              ),
              receivedAt: String(batch.receivedAt ?? ""),
            }))
          : []
      );
    } catch {
      setCostBatches([]);
    }
  }, [productQuery.data]);

  if (productQuery.isLoading)
    return (
      <div className="grid min-h-80 place-items-center">
        <Loader2 className="size-7 animate-spin text-[var(--brand)]" />
      </div>
    );
  if (!productQuery.data)
    return (
      <EmptyState
        icon={PackageSearch}
        title={t("products.edit.notFoundTitle")}
        description={t("products.edit.notFoundDesc")}
        action={
          <Button
            variant="outline"
            onClick={() => setLocation("/products")}
            className="btn-press rounded-xl border-[#E3E1D8]"
          >
            <ArrowRight
              className={`ms-2 size-4 ${locale === "ar" ? "" : "rotate-180"}`}
            />
            {t("products.edit.backToProducts")}
          </Button>
        }
      />
    );
  const inputClass =
    "h-11 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm font-medium text-[#1F2A25] outline-none transition placeholder:text-[#9AA39D] focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10";
  const field = (
    key: keyof typeof form,
    value: string | boolean | number | undefined
  ) => setForm(current => ({ ...current, [key]: value }));
  const addOffer = () =>
    setOffers(current => [
      ...current,
      {
        id: crypto.randomUUID(),
        description: "",
        quantity: "2",
        price: form.price,
        maxUses: "0",
        freeDelivery: false,
        enabled: true,
      },
    ]);
  const addCostBatch = () =>
    setCostBatches(current => [
      ...current,
      {
        id: crypto.randomUUID(),
        quantity: "1",
        productCostTotal: "",
        packagingCostTotal: "",
        procurementDeliveryCostTotal: "",
        receivedAt: new Date().toISOString().slice(0, 10),
      },
    ]);
  const productOffers = (offersQuery.data ?? []).filter(offer =>
    offer.items.some(item => item.productId === id)
  );

  const save = () =>
    updateProduct.mutate({
      id,
      title: form.title,
      description: form.description,
      productType: productQuery.data.productType ?? "",
      collectionName: productQuery.data.collectionName ?? "",
      categoryId: form.categoryId ? Number(form.categoryId) : null,
      productKind: form.productKind,
      currency: form.currency,
      status: form.status,
      price: form.price,
      compareAtPrice: form.compareAtPrice,
      costPerItem: form.costPerItem,
      costAccountingMode: form.costAccountingMode,
      costQuantity: Number(form.costQuantity || 1),
      productCostTotal: form.productCostTotal,
      packagingCostPerItem: form.packagingCostPerItem,
      packagingCostTotal: form.packagingCostTotal,
      procurementDeliveryCostPerItem: form.procurementDeliveryCostPerItem,
      procurementDeliveryCostTotal: form.procurementDeliveryCostTotal,
      returnCostPerOrder: form.returnCostPerOrder,
      returnDeliveryFree: form.returnDeliveryFree,
      costBatches: costBatches.map(batch => ({
        quantity: Number(batch.quantity || 1),
        productCostTotal: batch.productCostTotal || "0.00",
        packagingCostTotal: batch.packagingCostTotal || "0.00",
        procurementDeliveryCostTotal:
          batch.procurementDeliveryCostTotal || "0.00",
        receivedAt: batch.receivedAt || undefined,
      })),
      sku: form.sku,
      inventory: Number(form.inventory || 0),
      lowStockThreshold: Number(form.lowStockThreshold || 0),
      showStockThreshold: Number(form.showStockThreshold || 0),
      trackInventory: form.trackInventory,
      continueSelling: form.continueSelling,
      deliveryPricingMode:
        form.productKind === "digital" ? "fixed" : form.deliveryPricingMode,
      deliveryCarrierConnectionId:
        form.deliveryPricingMode === "carrier"
          ? form.deliveryCarrierConnectionId
          : undefined,
      freeDelivery: form.productKind === "digital" ? false : form.freeDelivery,
      digitalMaxDownloads:
        form.productKind === "digital"
          ? Number(form.digitalMaxDownloads || 5)
          : undefined,
      digitalLinkValidityHours:
        form.productKind === "digital"
          ? Number(form.digitalLinkValidityHours || 72)
          : undefined,
      upsellProductId:
        form.productKind === "digital"
          ? null
          : form.upsellEnabled && form.upsellProductId
            ? Number(form.upsellProductId)
            : null,
      upsellViewType:
        form.upsellEnabled && form.upsellProductId
          ? (form.upsellViewType ?? "product")
          : "product",
      upsellLandingPageId:
        form.upsellEnabled &&
        form.upsellProductId &&
        form.upsellViewType === "landing" &&
        form.upsellLandingPageId
          ? Number(form.upsellLandingPageId)
          : null,
      upsellPrice:
        form.upsellEnabled &&
        form.upsellDiscountMode === "fixed_price" &&
        form.upsellPrice
          ? form.upsellPrice
          : "",
      upsellDiscountAmount:
        form.upsellEnabled &&
        form.upsellDiscountMode === "discount_amount" &&
        form.upsellDiscountAmount
          ? form.upsellDiscountAmount
          : "",
      upsellDiscountPercent:
        form.upsellEnabled &&
        form.upsellDiscountMode === "discount_percent" &&
        form.upsellDiscountPercent
          ? Number(form.upsellDiscountPercent)
          : null,
    });

  return (
    <div className="max-w-5xl">
      <PageIntro
        eyebrow={t("products.edit.eyebrow")}
        title={t("products.edit.title", { title: productQuery.data.title })}
        description={t("products.edit.desc")}
        action={
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setLocation("/products")}
              className="btn-press rounded-xl border-[#E3E1D8]"
            >
              <ArrowRight
                className={`ms-2 size-4 ${locale === "ar" ? "" : "rotate-180"}`}
              />
              {t("products.edit.back")}
            </Button>
            <Button
              disabled={updateProduct.isPending}
              onClick={save}
              className="btn-press rounded-xl bg-[var(--brand)] shadow-cta hover:bg-[var(--brand-strong)]"
            >
              <Save className="ms-2 size-4" />
              {t("products.edit.save")}
            </Button>
          </div>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="space-y-5 rounded-[24px] border border-[#E7E9E2] bg-white p-5 shadow-soft sm:p-7">
          <div className="grid gap-5">
            <label className="grid gap-2 text-sm font-extrabold text-[#3D4A43]">
              {t("products.form.title.label")}
              <input
                className={inputClass}
                value={form.title}
                onChange={event => field("title", event.target.value)}
              />
            </label>
            <label className="grid gap-2 text-sm font-extrabold text-[#3D4A43]">
              {t("products.edit.description")}
              <textarea
                className="min-h-36 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 py-3 text-sm text-[#1F2A25] outline-none transition placeholder:text-[#9AA39D] focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                value={form.description}
                onChange={event => field("description", event.target.value)}
              />
            </label>
            <label className="grid gap-2 text-sm font-extrabold text-[#3D4A43]">
              {t("products.form.category.label")}
              {creatingCategory ? (
                <div className="flex items-center gap-2">
                  <input
                    className={inputClass}
                    value={newCategoryName}
                    onChange={event => setNewCategoryName(event.target.value)}
                    placeholder={t("products.form.category.newPlaceholder")}
                  />
                  <button
                    type="button"
                    onClick={createCategoryInline}
                    disabled={createCategory.isPending}
                    className="h-11 shrink-0 rounded-xl bg-[var(--brand)] px-3 text-xs font-extrabold text-white disabled:opacity-50"
                  >
                    {createCategory.isPending ? "…" : t("products.form.category.create")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreatingCategory(false)}
                    className="h-11 shrink-0 rounded-xl border border-[#E3E1D8] px-3 text-xs font-bold"
                  >
                    {t("products.form.category.cancel")}
                  </button>
                </div>
              ) : (
                <select
                  className={inputClass}
                  value={form.categoryId}
                  onChange={event => {
                    if (event.target.value === "__new__") {
                      setCreatingCategory(true);
                      return;
                    }
                    field("categoryId", event.target.value);
                  }}
                >
                  <option value="">{t("products.form.category.none")}</option>
                  {categories.data?.map(category => (
                    <option key={category.id} value={String(category.id)}>
                      {category.name}
                    </option>
                  ))}
                  <option value="__new__">{t("products.form.category.newOption")}</option>
                </select>
              )}
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="grid gap-2 text-sm font-extrabold text-[#3D4A43]">
                {t("products.form.priceAfter")}
                <input
                  className={inputClass}
                  inputMode="decimal"
                  value={form.price}
                  onChange={event => field("price", event.target.value)}
                />
              </label>
              <label className="grid gap-2 text-sm font-extrabold text-[#3D4A43]">
                {t("products.form.priceBefore")}
                <input
                  className={inputClass}
                  inputMode="decimal"
                  value={form.compareAtPrice}
                  onChange={event =>
                    field("compareAtPrice", event.target.value)
                  }
                />
              </label>
              <label className="grid gap-2 text-sm font-extrabold text-[#3D4A43]">
                {t("products.form.unitCost")}
                <input
                  className={inputClass}
                  inputMode="decimal"
                  value={form.costPerItem}
                  onChange={event => field("costPerItem", event.target.value)}
                />
              </label>
            </div>
            {form.productKind === "physical" && (
              <div className="mt-5 rounded-2xl border border-[#DCE7DF] bg-[var(--brand-soft)] p-4">
                <p className="text-sm font-extrabold text-[#1F2A25]">
                  {t("products.costs.title")}{" "}
                  <span className="text-[10px] font-medium text-[#6E7B73]">
                    {t("products.costs.ownerOnly")}
                  </span>
                </p>
                <p className="mt-1 text-xs leading-5 text-[#5A6660]">
                  {t("products.costs.note")}
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => field("costAccountingMode", "per_item")}
                    className={`btn-press rounded-xl border p-3 text-start text-xs font-bold transition ${form.costAccountingMode === "per_item" ? "border-[var(--brand)] bg-white text-[var(--brand)] shadow-soft" : "border-[#DDE3DA] bg-white/60 text-[#79837D] hover:border-[#C9CFC2]"}`}
                  >
                    {t("products.costs.perItem")}
                  </button>
                  <button
                    type="button"
                    onClick={() => field("costAccountingMode", "stock_total")}
                    className={`btn-press rounded-xl border p-3 text-start text-xs font-bold transition ${form.costAccountingMode === "stock_total" ? "border-[var(--brand)] bg-white text-[var(--brand)] shadow-soft" : "border-[#DDE3DA] bg-white/60 text-[#79837D] hover:border-[#C9CFC2]"}`}
                  >
                    {t("products.costs.stockTotal")}
                  </button>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <label className="grid gap-2 text-xs font-bold text-[#5A6660]">
                    {form.costAccountingMode === "per_item"
                      ? t("products.costs.purchasePerItem")
                      : t("products.costs.totalPurchase")}
                    <input
                      className={inputClass}
                      inputMode="decimal"
                      value={
                        form.costAccountingMode === "per_item"
                          ? form.costPerItem
                          : form.productCostTotal
                      }
                      onChange={event =>
                        field(
                          form.costAccountingMode === "per_item"
                            ? "costPerItem"
                            : "productCostTotal",
                          event.target.value
                        )
                      }
                    />
                  </label>
                  <label className="grid gap-2 text-xs font-bold text-[#5A6660]">
                    {t("products.costs.itemsCount")}
                    <input
                      className={inputClass}
                      inputMode="numeric"
                      value={form.costQuantity}
                      onChange={event =>
                        field("costQuantity", event.target.value)
                      }
                    />
                  </label>
                  <label className="grid gap-2 text-xs font-bold text-[#5A6660]">
                    {t("products.costs.returnPerOrderShort")}
                    <input
                      className={inputClass}
                      inputMode="decimal"
                      value={form.returnCostPerOrder}
                      onChange={event =>
                        field("returnCostPerOrder", event.target.value)
                      }
                    />
                  </label>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-2 text-xs font-bold text-[#5A6660]">
                    {t("products.costs.packagingPerItemShort")}
                    <input
                      className={inputClass}
                      inputMode="decimal"
                      value={form.packagingCostPerItem}
                      onChange={event =>
                        field("packagingCostPerItem", event.target.value)
                      }
                    />
                  </label>
                  <label className="grid gap-2 text-xs font-bold text-[#5A6660]">
                    {t("products.costs.supplyPerItemShort")}
                    <input
                      className={inputClass}
                      inputMode="decimal"
                      value={form.procurementDeliveryCostPerItem}
                      onChange={event =>
                        field(
                          "procurementDeliveryCostPerItem",
                          event.target.value
                        )
                      }
                    />
                  </label>
                </div>
                <label className="mt-3 flex items-center gap-2 text-xs font-bold text-[#5A6660]">
                  <input
                    type="checkbox"
                    checked={form.returnDeliveryFree}
                    onChange={event =>
                      field("returnDeliveryFree", event.target.checked)
                    }
                    className="accent-[var(--brand)]"
                  />
                  {t("products.costs.returnFree")}
                </label>
                <div className="mt-4 rounded-xl border border-[#E3E1D8] bg-white p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-[#1F2A25]">
                        {t("products.costs.batchesTitle")}
                      </p>
                      <p className="mt-1 text-[11px] text-[#79837D]">
                        {t("products.costs.batchesDesc")}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={addCostBatch}
                      className="btn-press h-9 rounded-lg px-3 text-xs font-bold"
                    >
                      <Plus className="ms-1 size-3.5" />
                      {t("products.costs.addBatch")}
                    </Button>
                  </div>
                  {costBatches.map((batch, index) => (
                    <div
                      key={batch.id}
                      className="mt-3 rounded-xl border border-[#ECEEE6] bg-[#FAFAF7] p-3"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[11px] font-extrabold text-[var(--brand)]">
                          {t("products.costs.batchN", {
                            n: formatNumber(locale, index + 1),
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCostBatches(current =>
                              current.filter(item => item.id !== batch.id)
                            )
                          }
                          className="btn-press text-[11px] font-bold text-[#A63D28] transition hover:text-[#8C3221]"
                        >
                          {t("products.costs.delete")}
                        </button>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-4">
                        <input
                          className={inputClass}
                          aria-label={t("products.costs.batchQtyAria", {
                            n: formatNumber(locale, index + 1),
                          })}
                          inputMode="numeric"
                          value={batch.quantity}
                          onChange={event =>
                            setCostBatches(current =>
                              current.map(item =>
                                item.id === batch.id
                                  ? { ...item, quantity: event.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder={t("products.costs.placeholderQty")}
                        />
                        <input
                          className={inputClass}
                          aria-label={t("products.costs.batchPurchaseAria", {
                            n: formatNumber(locale, index + 1),
                          })}
                          inputMode="decimal"
                          value={batch.productCostTotal}
                          onChange={event =>
                            setCostBatches(current =>
                              current.map(item =>
                                item.id === batch.id
                                  ? {
                                      ...item,
                                      productCostTotal: event.target.value,
                                    }
                                  : item
                              )
                            )
                          }
                          placeholder={t("products.costs.placeholderPurchase")}
                        />
                        <input
                          className={inputClass}
                          aria-label={t("products.costs.batchPackagingAria", {
                            n: formatNumber(locale, index + 1),
                          })}
                          inputMode="decimal"
                          value={batch.packagingCostTotal}
                          onChange={event =>
                            setCostBatches(current =>
                              current.map(item =>
                                item.id === batch.id
                                  ? {
                                      ...item,
                                      packagingCostTotal: event.target.value,
                                    }
                                  : item
                              )
                            )
                          }
                          placeholder={t("products.costs.placeholderPackaging")}
                        />
                        <input
                          className={inputClass}
                          aria-label={t("products.costs.batchSupplyAria", {
                            n: formatNumber(locale, index + 1),
                          })}
                          inputMode="decimal"
                          value={batch.procurementDeliveryCostTotal}
                          onChange={event =>
                            setCostBatches(current =>
                              current.map(item =>
                                item.id === batch.id
                                  ? {
                                      ...item,
                                      procurementDeliveryCostTotal:
                                        event.target.value,
                                    }
                                  : item
                              )
                            )
                          }
                          placeholder={t("products.costs.placeholderSupply")}
                        />
                      </div>
                      <input
                        className={`${inputClass} mt-2`}
                        aria-label={t("products.costs.batchDateAria", {
                            n: formatNumber(locale, index + 1),
                          })}
                        type="date"
                        value={batch.receivedAt}
                        onChange={event =>
                          setCostBatches(current =>
                            current.map(item =>
                              item.id === batch.id
                                ? { ...item, receivedAt: event.target.value }
                                : item
                            )
                          )
                        }
                      />
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-[#79837D]">
                  {t("products.costs.internalNote")}
                </p>
              </div>
            )}
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <label className="grid gap-2 text-sm font-extrabold text-[#3D4A43]">
                SKU
                <input
                  className={inputClass}
                  value={form.sku}
                  onChange={event => field("sku", event.target.value)}
                />
              </label>
              <label className="grid gap-2 text-sm font-extrabold text-[#3D4A43]">
                {t("products.form.stockTitle")}
                <input
                  className={inputClass}
                  inputMode="numeric"
                  value={form.inventory}
                  onChange={event => field("inventory", event.target.value)}
                />
              </label>
              <label className="grid gap-2 text-sm font-extrabold text-[#3D4A43]">
                {t("products.variant.col.lowStock")}
                <input
                  className={inputClass}
                  inputMode="numeric"
                  value={form.lowStockThreshold}
                  onChange={event =>
                    field("lowStockThreshold", event.target.value)
                  }
                />
              </label>
              <label className="grid gap-2 text-sm font-extrabold text-[#3D4A43]">
                {t("products.edit.showStockThreshold")}
                <input
                  className={inputClass}
                  inputMode="numeric"
                  value={form.showStockThreshold}
                  onChange={event =>
                    field("showStockThreshold", event.target.value)
                  }
                />
              </label>
            </div>
          </div>
          <div className="rounded-2xl border border-[#E7E9E2] bg-[#FAF9F5] p-4">
            <p className="text-sm font-extrabold text-[#1F2A25]">{t("products.edit.deliveryKind")}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => field("productKind", "physical")}
                className={`btn-press rounded-xl border p-3 text-start text-xs font-extrabold transition ${form.productKind === "physical" ? "border-[var(--brand)] bg-white text-[var(--brand)] shadow-soft" : "border-transparent text-[#79837D] hover:bg-white"}`}
              >
                {t("products.create.kindPhysical")}
                <p className="mt-1 text-[10px] font-medium">
                  {t("products.edit.physicalHint")}
                </p>
              </button>
              <button
                type="button"
                onClick={() => field("productKind", "digital")}
                className={`btn-press rounded-xl border p-3 text-start text-xs font-extrabold transition ${form.productKind === "digital" ? "border-[var(--brand)] bg-white text-[var(--brand)] shadow-soft" : "border-transparent text-[#79837D] hover:bg-white"}`}
              >
                {t("products.create.kindDigital")}
                <p className="mt-1 text-[10px] font-medium">
                  {t("products.edit.digitalHint")}
                </p>
              </button>
            </div>
          </div>
          {form.productKind === "digital" && (
            <div className="rounded-2xl border border-[#E7E9E2] bg-[#FAF9F5] p-4">
              <div className="flex items-center gap-2">
                <FileArchive className="size-4 text-[var(--brand)]" />
                <p className="text-sm font-extrabold text-[#1F2A25]">
                  {t("products.digital.settingsTitle")}
                </p>
              </div>
              <p className="mt-2 text-xs leading-6 text-[#79837D]">
                {t("products.digital.currentFile", {
                  name:
                    productQuery.data.digitalFileName ??
                    t("products.digital.defaultFile"),
                })}
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <label className="grid gap-2 text-xs font-extrabold text-[#3D4A43]">
                  {t("products.form.currencyLabel")}
                  <select
                    className={inputClass}
                    value={form.currency}
                    onChange={event => field("currency", event.target.value)}
                  >
                    <option value="DZD">{t("products.form.currencyDzd")}</option>
                    <option value="EUR">EUR · €</option>
                    <option value="USD">USD · $</option>
                  </select>
                </label>
                <label className="grid gap-2 text-xs font-extrabold text-[#3D4A43]">
                  {t("products.digital.downloadsOptional")}
                  <input
                    className={inputClass}
                    inputMode="numeric"
                    value={form.digitalMaxDownloads}
                    onChange={event =>
                      field("digitalMaxDownloads", event.target.value)
                    }
                  />
                </label>
                <label className="grid gap-2 text-xs font-extrabold text-[#3D4A43]">
                  {t("products.digital.linkValidityOptional")}
                  <input
                    className={inputClass}
                    inputMode="numeric"
                    value={form.digitalLinkValidityHours}
                    onChange={event =>
                      field("digitalLinkValidityHours", event.target.value)
                    }
                  />
                </label>
              </div>
            </div>
          )}
        </section>
        <aside className="space-y-4">
          <section className="rounded-[24px] border border-[#E7E9E2] bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2">
              <Truck className="size-4 text-[var(--brand)]" />
              <p className="text-sm font-extrabold text-[#1F2A25]">
                {t("products.delivery.sourceTitle")}
              </p>
            </div>
            {form.productKind === "digital" ? (
              <p className="mt-3 rounded-xl bg-[var(--brand-soft)] p-3 text-xs leading-6 text-[#5A6660]">
                {t("products.delivery.notApplicableDigital")}
              </p>
            ) : (
              <>
                <div className="mt-3 grid gap-2">
                  {(
                    [
                      { value: "fixed", label: t("products.delivery.fixed") },
                      { value: "carrier", label: t("products.delivery.carrier") },
                      { value: "manual", label: t("products.delivery.manual") },
                    ] as const
                  ).map(option => (
                    <button
                      type="button"
                      key={option.value}
                      onClick={() => field("deliveryPricingMode", option.value)}
                      className={`btn-press rounded-xl border p-2.5 text-start text-xs font-extrabold transition ${form.deliveryPricingMode === option.value ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]" : "border-[#E3E1D8] text-[#79837D] hover:border-[#C9CFC2] hover:text-[#3D4A43]"}`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                {form.deliveryPricingMode === "carrier" && (
                  <select
                    aria-label={t("products.delivery.carrierForProduct")}
                    value={form.deliveryCarrierConnectionId ?? ""}
                    onChange={event =>
                      setForm(current => ({
                        ...current,
                        deliveryCarrierConnectionId: Number(event.target.value),
                      }))
                    }
                    className="mt-3 h-10 w-full rounded-xl border border-[#E3E1D8] bg-white px-2 text-xs font-bold text-[#1F2A25] outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                  >
                    <option value="" disabled>
                      {carrierConnections.data?.length
                        ? t("products.delivery.chooseCarrier")
                        : t("products.delivery.noCarrier")}
                    </option>
                    {carrierConnections.data
                      ?.filter(item => item.status === "connected")
                      .map(item => (
                        <option key={item.id} value={item.id}>
                          {item.accountName}
                        </option>
                      ))}
                  </select>
                )}
                <label className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#E3E1D8] p-3 text-xs font-extrabold text-[#1F2A25]">
                  <span>
                    {t("products.delivery.freeDelivery")}
                    <span className="mt-0.5 block text-[10px] font-medium text-[#79837D]">
                      {t("products.delivery.freeDeliveryHint")}
                    </span>
                  </span>
                  <Switch
                    checked={form.freeDelivery}
                    onCheckedChange={checked => field("freeDelivery", checked)}
                  />
                </label>
              </>
            )}
          </section>
          <section className="rounded-[24px] border border-[#E7E9E2] bg-white p-5 shadow-soft">
            <p className="text-sm font-extrabold text-[#1F2A25]">{t("products.status.sectionTitle")}</p>
            <div className="mt-4 space-y-2">
              {(["draft", "active"] as const).map(status => (
                <button
                  key={status}
                  onClick={() => field("status", status)}
                  className={`btn-press w-full rounded-xl border p-3 text-start text-sm font-bold transition ${form.status === status ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]" : "border-[#E3E1D8] text-[#79837D] hover:border-[#C9CFC2] hover:text-[#3D4A43]"}`}
                >
                  {status === "active" ? t("products.status.active") : t("products.status.draft")}
                </button>
              ))}
            </div>
          </section>
          <section className="rounded-[24px] border border-[#E7E9E2] bg-white p-5 shadow-soft">
            <p className="text-sm font-extrabold text-[#1F2A25]">
              {t("products.edit.imagesVariantsTitle")}
            </p>
            <p className="mt-2 text-xs leading-6 text-[#79837D]">
              {t("products.edit.imagesVariantsText", {
                images: formatNumber(locale, productQuery.data.images.length),
                variants: formatNumber(locale, productQuery.data.variants.length),
              })}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
