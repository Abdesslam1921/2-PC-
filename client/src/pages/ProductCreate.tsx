import { PageIntro } from "@/components/PageIntro";
import { Button } from "@/components/ui/button";
import { EntityCard } from "@/components/dashboard/EntityCard";
import { ResponsiveView } from "@/components/dashboard/ResponsiveView";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  addOptionValue as appendOptionValue,
  buildVariantDrafts,
  formatVariantLabel,
  removeOptionValue as discardOptionValue,
  type ProductVariantDraft,
} from "@/lib/productDraft";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/i18n/LanguageContext";
import { localeToTag } from "@/i18n/locales";
import { formatNumber } from "@/i18n/format";
import {
  prepareImageForUpload,
  uploadResultMessage,
} from "@/lib/imageUpload";
import {
  Archive,
  FileArchive,
  Box,
  CircleDollarSign,
  Copy,
  Layers3,
  PackageCheck,
  Plus,
  Save,
  Settings2,
  Trash2,
  Truck,
  Upload,
} from "lucide-react";
import React, { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";

type MediaDraft = { id: string; name: string; url: string; file: File };
type ProductStatus = "draft" | "active";
type CostBatchDraft = {
  id: string;
  quantity: string;
  productCostTotal: string;
  packagingCostTotal: string;
  procurementDeliveryCostTotal: string;
  receivedAt: string;
};

const initialColors = ["أسود", "أبيض"];
const initialSizes = ["S", "M", "L"];
const inputClass =
  "h-11 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm font-medium text-[#1F2A25] outline-none transition duration-200 placeholder:text-[#A8B0AA] focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10";

function FieldLabel({
  children,
  optional,
}: {
  children: React.ReactNode;
  optional?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <label className="mb-2 block text-xs font-extrabold text-[#3D4A43]">
      {children}
      {optional && (
        <span className="ms-1 font-medium text-[#A8B0AA]">
          {t("products.form.optional")}
        </span>
      )}
    </label>
  );
}

function FormCard({
  title,
  description,
  icon: Icon,
  children,
  compact,
  className = "",
}: {
  title: string;
  description: string;
  icon: typeof Box;
  children: React.ReactNode;
  compact?: boolean;
  className?: string;
}) {
  if (compact) {
    return (
      <section className={`dash-create-card min-w-0 ${className}`}>
        <h2>{title}</h2>
        <p className="mb-3 text-[11px] leading-5 text-[#79837D]">{description}</p>
        {children}
      </section>
    );
  }
  return (
    <section className={`rounded-[24px] border border-[#E7E9E2] bg-white p-5 shadow-soft sm:p-6 ${className}`}>
      <div className="flex items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
          <Icon className="size-5" />
        </div>
        <div>
          <h2 className="text-base font-extrabold text-[#1F2A25]">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-[#79837D]">{description}</p>
        </div>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function TextInput({
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`h-11 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm font-medium text-[#1F2A25] outline-none transition duration-200 placeholder:text-[#A8B0AA] focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10 ${className}`}
    />
  );
}

function SmallBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-[10px] font-extrabold text-[var(--brand)]">
      {children}
    </span>
  );
}

type VariantMediaOption = { id: string; name: string };

function VariantSwitch({
  available,
  onToggle,
  touch = false,
}: {
  available: boolean;
  onToggle: () => void;
  touch?: boolean;
}) {
  const visual = (
    <span
      className={`relative block h-6 w-10 rounded-full transition duration-200 ${available ? "bg-[var(--brand)]" : "bg-[#D4D8D0]"}`}
    >
      <span
        className={`absolute top-1 size-4 rounded-full bg-white transition duration-200 ${available ? "end-1" : "start-1"}`}
      />
    </span>
  );
  if (!touch) {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={available}
        onClick={onToggle}
        className={`relative h-6 w-10 rounded-full transition duration-200 ${available ? "bg-[var(--brand)]" : "bg-[#D4D8D0]"}`}
      >
        <span
          className={`absolute top-1 size-4 rounded-full bg-white transition duration-200 ${available ? "end-1" : "start-1"}`}
        />
      </button>
    );
  }
  return (
    <button
      type="button"
      role="switch"
      aria-checked={available}
      onClick={onToggle}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg"
    >
      {visual}
    </button>
  );
}

function VariantImageSelect({
  variant,
  media,
  updateVariant,
  touch,
}: {
  variant: ProductVariantDraft;
  media: VariantMediaOption[];
  updateVariant: (
    id: string,
    field: keyof ProductVariantDraft,
    value: string | boolean
  ) => void;
  touch?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <select
      aria-label={t("products.variant.imageAria", {
        label: formatVariantLabel(variant, t("products.variant.default")),
      })}
      value={variant.mediaId}
      onChange={event =>
        updateVariant(variant.id, "mediaId", event.target.value)
      }
      className={`${touch ? "h-11 w-full" : "h-9 max-w-35"} rounded-lg border border-[#E3E1D8] bg-white px-2 text-[11px] font-bold text-[#4A554F] outline-none transition duration-200 focus:border-[var(--brand)]`}
    >
      {[{ id: "", name: t("products.variant.noImage") }, ...media].map(item => (
        <option key={item.id} value={item.id}>
          {item.name}
        </option>
      ))}
    </select>
  );
}

function VariantTextInput({
  variant,
  field,
  placeholder,
  inputMode,
  label,
  touch,
  updateVariant,
}: {
  variant: ProductVariantDraft;
  field: "sku" | "price" | "compareAtPrice" | "stock" | "lowStockThreshold";
  placeholder?: string;
  inputMode?: "decimal" | "numeric";
  label: string;
  touch?: boolean;
  updateVariant: (
    id: string,
    field: keyof ProductVariantDraft,
    value: string | boolean
  ) => void;
}) {
  const { t } = useLanguage();
  return (
    <input
      aria-label={`${label} ${formatVariantLabel(variant, t("products.variant.default"))}`}
      value={variant[field]}
      onChange={event =>
        updateVariant(variant.id, field, event.target.value)
      }
      inputMode={inputMode}
      placeholder={placeholder}
      className={`${touch ? "h-11 w-full" : field === "sku" ? "h-9 w-25" : field === "price" || field === "compareAtPrice" ? "h-9 w-24" : "h-9 w-20"} rounded-lg border border-[#E3E1D8] px-2 text-xs outline-none transition duration-200 focus:border-[var(--brand)]`}
    />
  );
}

function VariantLowBadge() {
  const { t } = useLanguage();
  return (
    <span className="mt-1 inline-flex rounded-full bg-[var(--warm-soft)] px-2 py-0.5 text-[9px] font-extrabold text-[#B2611C]">
      {t("products.variant.lowBadge")}
    </span>
  );
}

function VariantTable({
  variants,
  media,
  trackInventory,
  updateVariant,
  mode,
}: {
  variants: ProductVariantDraft[];
  media: VariantMediaOption[];
  trackInventory: boolean;
  updateVariant: (
    id: string,
    field: keyof ProductVariantDraft,
    value: string | boolean
  ) => void;
  mode: "tablet" | "desktop";
}) {
  const { t } = useLanguage();
  const compact = mode === "tablet";
  if (compact) {
    return (
      <div data-testid="variants-table">
        <table className="w-full table-fixed text-start">
          <colgroup>
            <col className="w-[18%]" />
            <col className="w-[17%]" />
            <col className="w-[25%]" />
            <col className="w-[24%]" />
            <col className="w-[16%]" />
          </colgroup>
          <thead className="bg-[#F5F6F2] text-[10px] font-extrabold text-[#79837D]">
            <tr>
              <th className="px-2 py-3">{t("products.variant.col.variant")}</th>
              <th className="px-2 py-3">{t("products.variant.col.image")}</th>
              <th className="px-2 py-3">{t("products.variant.col.pricing")}</th>
              <th className="px-2 py-3">{t("products.variant.col.stock")}</th>
              <th className="px-2 py-3 text-center">{t("products.variant.col.available")}</th>
            </tr>
          </thead>
          <tbody>
            {variants.map(variant => {
              const isLow =
                trackInventory &&
                Number(variant.stock || 0) <=
                  Number(variant.lowStockThreshold || 0);
              return (
                <tr
                  key={variant.id}
                  className="border-t border-[#EEF0E9] bg-white align-top transition duration-200 hover:bg-[#FAF9F5]"
                >
                  <td className="px-2 py-3">
                    <p className="text-[11px] font-extrabold leading-5 text-[#1F2A25]">
                      {formatVariantLabel(variant, t("products.variant.default"))}
                    </p>
                    {isLow && <VariantLowBadge />}
                  </td>
                  <td className="px-2 py-3">
                    <VariantImageSelect
                      variant={variant}
                      media={media}
                      updateVariant={updateVariant}
                      touch
                    />
                  </td>
                  <td className="px-2 py-2">
                    <div className="grid gap-2">
                      <label className="grid gap-1 text-[9px] font-bold text-[#79837D]">
                        SKU
                        <VariantTextInput
                          variant={variant}
                          updateVariant={updateVariant}
                          field="sku"
                          placeholder="SKU"
                          label="SKU"
                          touch
                        />
                      </label>
                      <label className="grid gap-1 text-[9px] font-bold text-[#79837D]">
                        {t("products.variant.col.price")}
                        <VariantTextInput
                          variant={variant}
                          updateVariant={updateVariant}
                          field="price"
                          placeholder="0.00"
                          inputMode="decimal"
                          label={t("products.variant.col.price")}
                          touch
                        />
                      </label>
                      <label className="grid gap-1 text-[9px] font-bold text-[#79837D]">
                        {t("products.variant.col.compareAt")}
                        <VariantTextInput
                          variant={variant}
                          updateVariant={updateVariant}
                          field="compareAtPrice"
                          placeholder="0.00"
                          inputMode="decimal"
                          label={t("products.variant.col.compareAt")}
                          touch
                        />
                      </label>
                    </div>
                  </td>
                  <td className="px-2 py-2">
                    <div className="grid gap-2">
                      <label className="grid gap-1 text-[9px] font-bold text-[#79837D]">
                        {t("products.variant.col.stock")}
                        <VariantTextInput
                          variant={variant}
                          updateVariant={updateVariant}
                          field="stock"
                          inputMode="numeric"
                          label={t("products.variant.col.stock")}
                          touch
                        />
                      </label>
                      <label className="grid gap-1 text-[9px] font-bold text-[#79837D]">
                        {t("products.variant.col.lowStock")}
                        <VariantTextInput
                          variant={variant}
                          updateVariant={updateVariant}
                          field="lowStockThreshold"
                          inputMode="numeric"
                          label={t("products.variant.col.lowStock")}
                          touch
                        />
                      </label>
                    </div>
                  </td>
                  <td className="px-2 py-3 text-center">
                    <VariantSwitch
                      available={variant.available}
                      onToggle={() =>
                        updateVariant(variant.id, "available", !variant.available)
                      }
                      touch
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <div data-testid="variants-table">
      <table className="w-full table-fixed text-start">
        <thead className="bg-[#F5F6F2] text-[11px] font-extrabold text-[#79837D]">
          <tr>
            <th className="px-4 py-3">{t("products.variant.col.variant")}</th>
            <th className="px-4 py-3">{t("products.variant.col.image")}</th>
            <th className="px-4 py-3">SKU</th>
            <th className="px-4 py-3">{t("products.variant.col.price")}</th>
            <th className="px-4 py-3">{t("products.variant.col.compareAt")}</th>
            <th className="px-4 py-3">{t("products.variant.col.stock")}</th>
            <th className="px-4 py-3">{t("products.variant.col.lowStock")}</th>
            <th className="px-4 py-3 text-center">{t("products.variant.col.available")}</th>
          </tr>
        </thead>
        <tbody>
          {variants.map(variant => {
            const isLow =
              trackInventory &&
              Number(variant.stock || 0) <=
                Number(variant.lowStockThreshold || 0);
            return (
              <tr
                key={variant.id}
                className="border-t border-[#EEF0E9] bg-white transition duration-200 hover:bg-[#FAF9F5]"
              >
                <td className="px-4 py-3">
                  <p className="text-xs font-extrabold text-[#1F2A25]">
                    {formatVariantLabel(variant, t("products.variant.default"))}
                  </p>
                  {isLow && <VariantLowBadge />}
                </td>
                <td className="px-4 py-2">
                  <VariantImageSelect
                    variant={variant}
                    media={media}
                    updateVariant={updateVariant}
                  />
                </td>
                <td className="px-4 py-2">
                  <VariantTextInput
                    variant={variant}
                    updateVariant={updateVariant}
                    field="sku"
                    placeholder="SKU"
                    label="SKU"
                  />
                </td>
                <td className="px-4 py-2">
                  <VariantTextInput
                    variant={variant}
                    updateVariant={updateVariant}
                    field="price"
                    placeholder="0.00"
                    inputMode="decimal"
                    label={t("products.variant.col.price")}
                  />
                </td>
                <td className="px-4 py-2">
                  <VariantTextInput
                    variant={variant}
                    updateVariant={updateVariant}
                    field="compareAtPrice"
                    placeholder="0.00"
                    inputMode="decimal"
                    label={t("products.variant.col.compareAt")}
                  />
                </td>
                <td className="px-4 py-2">
                  <VariantTextInput
                    variant={variant}
                    updateVariant={updateVariant}
                    field="stock"
                    inputMode="numeric"
                    label={t("products.variant.col.stock")}
                  />
                </td>
                <td className="px-4 py-2">
                  <VariantTextInput
                    variant={variant}
                    updateVariant={updateVariant}
                    field="lowStockThreshold"
                    inputMode="numeric"
                    label={t("products.variant.col.lowStock")}
                  />
                </td>
                <td className="px-4 py-2 text-center">
                  <VariantSwitch
                    available={variant.available}
                    onToggle={() =>
                      updateVariant(variant.id, "available", !variant.available)
                    }
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function VariantCard({
  variant,
  media,
  trackInventory,
  updateVariant,
}: {
  variant: ProductVariantDraft;
  media: VariantMediaOption[];
  trackInventory: boolean;
  updateVariant: (
    id: string,
    field: keyof ProductVariantDraft,
    value: string | boolean
  ) => void;
}) {
  const { t } = useLanguage();
  const isLow =
    trackInventory &&
    Number(variant.stock || 0) <= Number(variant.lowStockThreshold || 0);
  const label = formatVariantLabel(variant, t("products.variant.default"));
  return (
    <EntityCard testId="variant-card" className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-extrabold text-[#1F2A25]">{label}</p>
          {isLow && <VariantLowBadge />}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-extrabold text-[#79837D]">{t("products.variant.col.available")}</span>
          <VariantSwitch
            available={variant.available}
            onToggle={() =>
              updateVariant(variant.id, "available", !variant.available)
            }
            touch
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="col-span-2 grid gap-1 text-[10px] font-extrabold text-[#79837D]">
          {t("products.variant.col.image")}
          <VariantImageSelect
            variant={variant}
            media={media}
            updateVariant={updateVariant}
            touch
          />
        </label>
        <label className="grid gap-1 text-[10px] font-extrabold text-[#79837D]">
          SKU
          <VariantTextInput
            variant={variant}
            updateVariant={updateVariant}
            field="sku"
            placeholder="SKU"
            label="SKU"
            touch
          />
        </label>
        <label className="grid gap-1 text-[10px] font-extrabold text-[#79837D]">
          {t("products.variant.col.price")}
          <VariantTextInput
            variant={variant}
            updateVariant={updateVariant}
            field="price"
            placeholder="0.00"
            inputMode="decimal"
            label={t("products.variant.col.price")}
            touch
          />
        </label>
        <label className="grid gap-1 text-[10px] font-extrabold text-[#79837D]">
          {t("products.variant.col.compareAt")}
          <VariantTextInput
            variant={variant}
            updateVariant={updateVariant}
            field="compareAtPrice"
            placeholder="0.00"
            inputMode="decimal"
            label={t("products.variant.col.compareAt")}
            touch
          />
        </label>
        <label className="grid gap-1 text-[10px] font-extrabold text-[#79837D]">
          {t("products.variant.col.stock")}
          <VariantTextInput
            variant={variant}
            updateVariant={updateVariant}
            field="stock"
            inputMode="numeric"
            label={t("products.variant.col.stock")}
            touch
          />
        </label>
        <label className="col-span-2 grid gap-1 text-[10px] font-extrabold text-[#79837D]">
          {t("products.variant.col.lowStock")}
          <VariantTextInput
            variant={variant}
            updateVariant={updateVariant}
            field="lowStockThreshold"
            inputMode="numeric"
            label={t("products.variant.col.lowStock")}
            touch
          />
        </label>
      </div>
    </EntityCard>
  );
}

export default function ProductCreate() {
  const [, setLocation] = useLocation();
  const { t, locale } = useLanguage();
  const numberLocale = localeToTag(locale);
  const { isAuthenticated } = useAuth();
  const createProduct = trpc.products.create.useMutation({
    onSuccess: product => {
      toast.success(t("products.toast.savedProduct", { title: product.title }));
      setLocation("/products");
    },
    onError: error =>
      toast.error(error.message || t("products.toast.saveError")),
  });
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const digitalFileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<ProductStatus>("draft");
  const [productKind, setProductKind] = useState<"physical" | "digital">(
    "physical"
  );
  const [currency, setCurrency] = useState("DZD");
  const currencySymbol =
    currency === "EUR" ? "€" : currency === "USD" ? "$" : t("orders.currency");
  const [digitalFile, setDigitalFile] = useState<{
    name: string;
    file: File;
  }>();
  const [digitalMaxDownloads, setDigitalMaxDownloads] = useState("5");
  const [digitalLinkValidityHours, setDigitalLinkValidityHours] =
    useState("72");
  const [offers, setOffers] = useState<
    Array<{
      id: string;
      description: string;
      quantity: string;
      price: string;
      maxUses: string;
      freeDelivery: boolean;
    }>
  >([]);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("categoryId") ?? "";
  });
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("kind") === "digital") {
      setProductKind("digital");
    }
  }, []);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  /** Existing store categories (one category per product). */
  const categories = trpc.categories.list.useQuery(undefined, { retry: false });
  const createCategory = trpc.categories.create.useMutation();
  /** Create a category without leaving the product form, then select it. */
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
          setCategoryId(String(data.id));
          setNewCategoryName("");
          setCreatingCategory(false);
          toast.success(t("products.form.category.created"));
        },
        onError: error => toast.error(error.message),
      }
    );
  };
  const [description, setDescription] = useState("");
  const [basePrice, setBasePrice] = useState("");
  const [compareAtPrice, setCompareAtPrice] = useState("");
  const [costPerItem, setCostPerItem] = useState("");
  const [costAccountingMode, setCostAccountingMode] = useState<
    "per_item" | "stock_total"
  >("per_item");
  const [costQuantity, setCostQuantity] = useState("1");
  const [productCostTotal, setProductCostTotal] = useState("");
  const [packagingCostPerItem, setPackagingCostPerItem] = useState("");
  const [packagingCostTotal, setPackagingCostTotal] = useState("");
  const [procurementDeliveryCostPerItem, setProcurementDeliveryCostPerItem] =
    useState("");
  const [procurementDeliveryCostTotal, setProcurementDeliveryCostTotal] =
    useState("");
  const [returnCostPerOrder, setReturnCostPerOrder] = useState("");
  const [returnDeliveryFree, setReturnDeliveryFree] = useState(false);
  const [costBatches, setCostBatches] = useState<CostBatchDraft[]>([]);
  const [sku, setSku] = useState("");
  const [inventory, setInventory] = useState("0");
  const [lowStockThreshold, setLowStockThreshold] = useState("5");
  const [showStockThreshold, setShowStockThreshold] = useState("50");
  const [trackInventory, setTrackInventory] = useState(true);
  const [continueSelling, setContinueSelling] = useState(false);
  const [deliveryPricingMode, setDeliveryPricingMode] = useState<
    "fixed" | "carrier" | "manual"
  >("manual");
  const [deliveryCarrierConnectionId, setDeliveryCarrierConnectionId] =
    useState<number | undefined>();
  const [freeDelivery, setFreeDelivery] = useState(false);
  const carrierConnections = trpc.delivery?.carriers?.useQuery?.() ?? {
    data: [],
  };
  const ecotrackConnections = (carrierConnections.data ?? []).filter(
    item => item.provider === "ecotrack" && item.status === "connected"
  );
  const [hasVariants, setHasVariants] = useState(false);
  const [colors, setColors] = useState(initialColors);
  const [sizes, setSizes] = useState(initialSizes);
  const [colorInput, setColorInput] = useState("");
  const [sizeInput, setSizeInput] = useState("");
  const [variants, setVariants] = useState<ProductVariantDraft[]>(() =>
    buildVariantDrafts(initialColors, initialSizes)
  );
  const [media, setMedia] = useState<MediaDraft[]>([]);
  const storeProducts = trpc.products.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const upsellCandidates = (storeProducts.data ?? []).filter(
    (p): p is NonNullable<typeof p> => Boolean(p)
  );
  const landingPagesQuery = trpc.landings.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const [upsellEnabled, setUpsellEnabled] = useState(false);
  const [upsellProductId, setUpsellProductId] = useState<number | "">("");
  const [upsellPrice, setUpsellPrice] = useState("");
  const [upsellDiscountAmount, setUpsellDiscountAmount] = useState("");
  const [upsellDiscountPercent, setUpsellDiscountPercent] = useState("");
  const [upsellViewType, setUpsellViewType] = useState<"product" | "landing">(
    "product"
  );
  const [upsellLandingPageId, setUpsellLandingPageId] = useState<number | "">(
    ""
  );
  const [upsellDiscountMode, setUpsellDiscountMode] = useState<
    "fixed_price" | "discount_amount" | "discount_percent"
  >("fixed_price");
  const upsellLandingOptions =
    landingPagesQuery.data?.filter(
      lp => lp.productId === Number(upsellProductId)
    ) ?? [];

  const generatedCount = useMemo(
    () => Math.max(colors.length, 1) * Math.max(sizes.length, 1),
    [colors.length, sizes.length]
  );

  const rebuildVariants = (nextColors: string[], nextSizes: string[]) => {
    const next = buildVariantDrafts(nextColors, nextSizes, basePrice);
    setVariants(current =>
      next.map(
        fresh =>
          current.find(
            variant =>
              variant.color === fresh.color && variant.size === fresh.size
          ) ?? fresh
      )
    );
  };

  const applyVariants = () => {
    rebuildVariants(colors, sizes);
    toast.success(
      t("products.form.variantsToast", {
        count: formatNumber(
          locale,
          buildVariantDrafts(colors, sizes, basePrice).length
        ),
      })
    );
  };

  const updateVariant = (
    id: string,
    field: keyof ProductVariantDraft,
    value: string | boolean
  ) => {
    setVariants(current =>
      current.map(variant =>
        variant.id === id ? { ...variant, [field]: value } : variant
      )
    );
  };

  const removeOptionValue = (kind: "color" | "size", value: string) => {
    if (kind === "color") {
      const next = discardOptionValue(colors, value);
      setColors(next);
      rebuildVariants(next, sizes);
    } else {
      const next = discardOptionValue(sizes, value);
      setSizes(next);
      rebuildVariants(colors, next);
    }
  };

  const addOptionValue = (kind: "color" | "size") => {
    const input = kind === "color" ? colorInput.trim() : sizeInput.trim();
    if (!input) return;
    if (kind === "color") {
      const next = appendOptionValue(colors, input);
      setColors(next);
      rebuildVariants(next, sizes);
      setColorInput("");
    } else {
      const next = appendOptionValue(sizes, input);
      setSizes(next);
      rebuildVariants(colors, next);
      setSizeInput("");
    }
  };

  const handleDigitalFileUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      toast.error(t("products.digital.maxFileError"));
      return;
    }
    setDigitalFile({ name: file.name, file });
    event.target.value = "";
  };

  const addOffer = () =>
    setOffers(current => [
      ...current,
      {
        id: crypto.randomUUID(),
        description: "",
        quantity: "2",
        price: basePrice,
        maxUses: "0",
        freeDelivery: false,
      },
    ]);
  const updateOffer = (
    id: string,
    field: "description" | "quantity" | "price" | "maxUses" | "freeDelivery",
    value: string | boolean
  ) =>
    setOffers(current =>
      current.map(offer =>
        offer.id === id ? { ...offer, [field]: value } : offer
      )
    );

  const handleMediaUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;
    const additions = files.map((file, index) => ({
      id: `${file.name}-${file.lastModified}-${index}`,
      name: file.name,
      url: URL.createObjectURL(file),
      file,
    }));
    setMedia(current => [...current, ...additions]);
    event.target.value = "";
  };

  const saveProduct = async () => {
    if (!isAuthenticated) {
      toast.error(t("products.toast.loginFirst"));
      return;
    }
    if (!title.trim()) {
      toast.error(t("products.toast.titleRequired"));
      return;
    }
    const readFileDataUrl = (file: File) =>
      new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === "string"
            ? resolve(reader.result)
            : reject(new Error(t("products.toast.imageReadError")));
        reader.onerror = () => reject(new Error(t("products.toast.imageReadError")));
        reader.readAsDataURL(file);
      });
    try {
      const preparedMedia = await Promise.all(
        media.map(async item => {
          const prepared = await prepareImageForUpload(item.file);
          return {
            id: item.id,
            fileName: prepared.fileName,
            dataUrl: prepared.dataUrl,
            originalBytes: prepared.originalBytes,
          };
        })
      );
      const originalImageBytes = preparedMedia.reduce(
        (sum, item) => sum + item.originalBytes,
        0
      );
      const uploadedMedia = preparedMedia.map(
        ({ originalBytes: _originalBytes, ...item }) => item
      );
      const uploadedDigitalFile =
        productKind === "digital" && digitalFile
          ? {
              fileName: digitalFile.name,
              dataUrl: await readFileDataUrl(digitalFile.file),
              mimeType: digitalFile.file.type,
              size: digitalFile.file.size,
            }
          : undefined;
      const saved = await createProduct.mutateAsync({
        title: title.trim(),
        description: description.trim(),
        productType: productKind === "digital" ? "منتج رقمي" : "",
        productKind,
        currency,
        collectionName: "",
        categoryId: categoryId ? Number(categoryId) : null,
        status,
        price: basePrice,
        compareAtPrice,
        costPerItem,
        costAccountingMode,
        costQuantity: Number(costQuantity || 1),
        productCostTotal,
        packagingCostPerItem,
        packagingCostTotal,
        procurementDeliveryCostPerItem,
        procurementDeliveryCostTotal,
        returnCostPerOrder,
        returnDeliveryFree,
        costBatches: costBatches.map(batch => ({
          quantity: Number(batch.quantity || 1),
          productCostTotal: batch.productCostTotal || "0.00",
          packagingCostTotal: batch.packagingCostTotal || "0.00",
          procurementDeliveryCostTotal:
            batch.procurementDeliveryCostTotal || "0.00",
          receivedAt: batch.receivedAt || undefined,
        })),
        sku,
        inventory: Number(inventory || 0),
        lowStockThreshold: Number(lowStockThreshold || 0),
        showStockThreshold: Number(showStockThreshold || 0),
        trackInventory,
        continueSelling,
        deliveryPricingMode,
        deliveryCarrierConnectionId:
          deliveryPricingMode === "carrier"
            ? deliveryCarrierConnectionId
            : undefined,
        freeDelivery,
        media: uploadedMedia,
        // Quantity offers moved to the packs system (/offers), so the form no
        // longer sends `offers` at all — omitting it keeps any legacy data.
        digitalFile: uploadedDigitalFile,
        digitalMaxDownloads:
          productKind === "digital"
            ? Number(digitalMaxDownloads || 5)
            : undefined,
        digitalLinkValidityHours:
          productKind === "digital"
            ? Number(digitalLinkValidityHours || 72)
            : undefined,
        variants:
          productKind === "digital"
            ? []
            : hasVariants
              ? variants.map(variant => ({
                  color:
                    variant.color === "الخيار الافتراضي" ? "" : variant.color,
                  size: variant.size === "الخيار الافتراضي" ? "" : variant.size,
                  sku: variant.sku,
                  price: variant.price,
                  compareAtPrice: variant.compareAtPrice,
                  stock: Number(variant.stock || 0),
                  lowStockThreshold: Number(variant.lowStockThreshold || 0),
                  showStockThreshold: Number(variant.showStockThreshold || 0),
                  mediaId: variant.mediaId,
                  available: variant.available,
                }))
              : [],
        upsellProductId:
          upsellEnabled && upsellProductId ? Number(upsellProductId) : null,
        upsellViewType:
          upsellEnabled && upsellProductId ? upsellViewType : "product",
        upsellLandingPageId:
          upsellEnabled &&
          upsellProductId &&
          upsellViewType === "landing" &&
          upsellLandingPageId
            ? Number(upsellLandingPageId)
            : null,
        upsellPrice:
          upsellEnabled && upsellDiscountMode === "fixed_price" && upsellPrice
            ? upsellPrice
            : "",
        upsellDiscountAmount:
          upsellEnabled &&
          upsellDiscountMode === "discount_amount" &&
          upsellDiscountAmount
            ? upsellDiscountAmount
            : "",
        upsellDiscountPercent:
          upsellEnabled &&
          upsellDiscountMode === "discount_percent" &&
          upsellDiscountPercent
            ? Number(upsellDiscountPercent)
            : null,
      });
      const upload = (
        saved as { imageUpload?: { images: number; optimizedBytes: number } }
      ).imageUpload;
      if (preparedMedia.length > 0 && upload) {
        toast.success(
          uploadResultMessage(originalImageBytes, upload.optimizedBytes)
        );
      }
    } catch (error) {
      if (error instanceof Error && !error.message.includes("TRPCClientError"))
        toast.error(error.message);
    }
  };

  return (
    <div>
      <PageIntro
        eyebrow={t("products.create.eyebrow")}
        title={
          productKind === "digital"
            ? t("products.create.titleDigital")
            : t("products.create.titlePhysical")
        }
        description={t("products.create.desc")}
        action={
          <Button
            disabled={createProduct.isPending}
            onClick={saveProduct}
            variant="outline"
            className="btn-press h-9 rounded-full border-[#E3E1D8] bg-white px-4 text-[12.5px] font-bold text-[#4A554F]"
          >
            <Save className="ms-2 size-3.5" />
            {createProduct.isPending
              ? t("products.create.saving")
              : t("products.create.save")}
          </Button>
        }
      />

      <p className="dash-hint">
        {t("products.create.hint")}
      </p>

      <div className="dash-kind mb-4">
        {(
          [
            { value: "physical", label: t("products.create.kindPhysical") },
            { value: "digital", label: t("products.create.kindDigital") },
          ] as const
        ).map(option => (
          <button
            type="button"
            key={option.value}
            onClick={() => setProductKind(option.value)}
            className={productKind === option.value ? "is-active" : ""}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div
        className={`dash-create-stack mt-4${productKind === "digital" ? " is-digital" : ""}`}
      >
          <FormCard
            compact
            className="dash-area-info"
            title={t("products.create.infoTitle")}
            description={t("products.create.infoDesc")}
            icon={Box}
          >
            <div className="grid gap-5">
              <div>
                <FieldLabel>{t("products.form.title.label")}</FieldLabel>
                <TextInput
                  value={title}
                  onChange={event => setTitle(event.target.value)}
                  placeholder={t("products.form.title.placeholder")}
                />
              </div>
              <div>
                <FieldLabel>{t("products.form.description.label")}</FieldLabel>
                <textarea
                  value={description}
                  onChange={event => setDescription(event.target.value)}
                  placeholder={t("products.form.description.placeholder")}
                  className="min-h-20 w-full resize-y rounded-xl border border-[#E3E1D8] bg-[#F7F8F6] px-3 py-2 text-[12.5px] leading-6 text-[#1F2A25] outline-none transition duration-200 placeholder:text-[#A8B0AA] focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel optional>{t("products.form.type.label")}</FieldLabel>
                  <TextInput placeholder={t("products.form.type.placeholder")} />
                </div>
                <div>
                  <FieldLabel optional>{t("products.form.category.label")}</FieldLabel>
                  {creatingCategory ? (
                    <div className="flex items-center gap-2">
                      <TextInput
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
                      value={categoryId}
                      onChange={event => {
                        if (event.target.value === "__new__") {
                          setCreatingCategory(true);
                          return;
                        }
                        setCategoryId(event.target.value);
                      }}
                      className="h-11 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm text-[#1F2A25] outline-none transition duration-200 focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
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
                </div>
              </div>
            </div>

          {productKind === "digital" && (
            <div className="mt-5">
              <h3 className="mb-1 text-[12.5px] font-extrabold text-[#1F2A25]">
                {t("products.digital.title")}
              </h3>
              <p className="mb-3 text-[11px] leading-5 text-[#79837D]">
                {t("products.digital.desc")}
              </p>
              <input
                ref={digitalFileInputRef}
                type="file"
                accept=".pdf,.zip,.epub,.csv,.json,.txt,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.psd,.ai,.sketch,.fig,.ase,.abr,.tpl,.preset,.exe,.dmg,.msi"
                className="hidden"
                onChange={handleDigitalFileUpload}
              />
              <button
                type="button"
                onClick={() => digitalFileInputRef.current?.click()}
                className="flex min-h-36 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D8DCD0] bg-[#FAF9F5] px-6 text-center transition duration-200 hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]"
              >
                <span className="grid size-12 place-items-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)]">
                  <FileArchive className="size-5" />
                </span>
                <span className="mt-3 text-sm font-extrabold text-[#1F2A25]">
                  {t("products.digital.choose")}
                </span>
                <span className="mt-1 text-xs leading-5 text-[#8A938D]">
                  {t("products.digital.formats")}
                </span>
              </button>
              {digitalFile && (
                <div className="mt-4 flex items-center justify-between rounded-xl bg-[var(--brand-soft)] px-4 py-3">
                  <div>
                    <p className="text-sm font-extrabold text-[#1F2A25]">
                      {digitalFile.name}
                    </p>
                    <p className="mt-1 text-xs text-[#5F7A6D]">
                      {t("products.digital.ready")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDigitalFile(undefined)}
                    className="btn-press text-xs font-extrabold text-[#A63D28]"
                  >
                    {t("products.digital.remove")}
                  </button>
                </div>
              )}
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <div>
                  <FieldLabel>{t("products.form.currencyLabel")}</FieldLabel>
                  <select
                    value={currency}
                    onChange={event => setCurrency(event.target.value)}
                    className="h-11 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm font-bold text-[#1F2A25] outline-none transition duration-200 focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                  >
                    <option value="DZD">{t("products.form.currencyDzd")}</option>
                    <option value="EUR">EUR · €</option>
                    <option value="USD">USD · $</option>
                  </select>
                </div>
                <div>
                  <FieldLabel optional>{t("products.digital.maxDownloads")}</FieldLabel>
                  <TextInput
                    value={digitalMaxDownloads}
                    onChange={event =>
                      setDigitalMaxDownloads(event.target.value)
                    }
                    inputMode="numeric"
                    placeholder="5"
                  />
                </div>
                <div>
                  <FieldLabel optional>{t("products.digital.linkValidity")}</FieldLabel>
                  <TextInput
                    value={digitalLinkValidityHours}
                    onChange={event =>
                      setDigitalLinkValidityHours(event.target.value)
                    }
                    inputMode="numeric"
                    placeholder="72"
                  />
                </div>
              </div>
            </div>
          )}

            <div className="mt-5">
              <h3 className="mb-1 text-[12.5px] font-extrabold text-[#1F2A25]">
                {t("products.form.imagesTitle")}
              </h3>
              <p className="mb-3 text-[11px] leading-5 text-[#79837D]">
                {t("products.form.imagesDesc")}
              </p>
            <input
              ref={mediaInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleMediaUpload}
            />
            <button
              onClick={() => mediaInputRef.current?.click()}
              className="flex min-h-40 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D8DCD0] bg-[#FAF9F5] px-6 text-center transition duration-200 hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]"
            >
              <span className="grid size-12 place-items-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)]">
                <Upload className="size-5" />
              </span>
              <span className="mt-3 text-sm font-extrabold text-[#1F2A25]">
                {t("products.form.imagesDrop")}
              </span>
              <span className="mt-1 text-xs leading-5 text-[#8A938D]">
                {t("products.form.imagesHint")}
              </span>
            </button>
            {media.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {media.map(item => (
                  <div
                    key={item.id}
                    className="group relative overflow-hidden rounded-xl border border-[#E7E9E2] bg-[#FAF9F5]"
                  >
                    <img
                      src={item.url}
                      alt={item.name}
                      className="aspect-square w-full object-cover"
                    />
                    <button
                      onClick={() =>
                        setMedia(current =>
                          current.filter(mediaItem => mediaItem.id !== item.id)
                        )
                      }
                      className="absolute start-2 top-2 grid size-7 place-items-center rounded-lg bg-white/95 text-[#A63D28] shadow-sm opacity-0 transition duration-200 group-hover:opacity-100"
                      aria-label={t("products.form.imageDeleteAria", { name: item.name })}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                    <p className="truncate px-2 py-1.5 text-[10px] font-bold text-[#79837D]">
                      {item.name}
                    </p>
                  </div>
                ))}
              </div>
            )}
            </div>

            <div className="mt-5">
              <h3 className="mb-1 text-[12.5px] font-extrabold text-[#1F2A25]">
                {t("products.form.pricingTitle")}
              </h3>
              <p className="mb-3 text-[11px] leading-5 text-[#79837D]">
                {t("products.form.pricingDesc")}
              </p>
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <FieldLabel>{t("products.form.priceAfter")}</FieldLabel>
                <div className="relative">
                  <TextInput
                    value={basePrice}
                    onChange={event => setBasePrice(event.target.value)}
                    inputMode="decimal"
                    placeholder="0.00"
                    className="ps-12"
                  />
                  <span className="absolute start-3 top-3 text-xs font-extrabold text-[#8A938D]">
                    {currencySymbol}
                  </span>
                </div>
              </div>
              <div>
                <FieldLabel optional>{t("products.form.priceBefore")}</FieldLabel>
                <div className="relative">
                  <TextInput
                    value={compareAtPrice}
                    onChange={event => setCompareAtPrice(event.target.value)}
                    inputMode="decimal"
                    placeholder="0.00"
                    className="ps-12"
                  />
                  <span className="absolute start-3 top-3 text-xs font-extrabold text-[#8A938D]">
                    {currencySymbol}
                  </span>
                </div>
              </div>
              <div>
                <FieldLabel optional>{t("products.form.unitCost")}</FieldLabel>
                <div className="relative">
                  <TextInput
                    value={costPerItem}
                    onChange={event => setCostPerItem(event.target.value)}
                    inputMode="decimal"
                    placeholder="0.00"
                    className="ps-12"
                  />
                  <span className="absolute start-3 top-3 text-xs font-extrabold text-[#8A938D]">
                    {currencySymbol}
                  </span>
                </div>
              </div>
            </div>
            {compareAtPrice && basePrice && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-[var(--brand-soft)] px-3 py-2.5 text-xs font-medium text-[var(--brand)]">
                <CircleDollarSign className="size-4" />
                {t("products.form.pricePreview", {
                  compare: `${new Intl.NumberFormat(numberLocale, { maximumFractionDigits: 2 }).format(Number(compareAtPrice))} ${t("orders.currency")}`,
                  base: `${new Intl.NumberFormat(numberLocale, { maximumFractionDigits: 2 }).format(Number(basePrice))} ${t("orders.currency")}`,
                })}
              </div>
            )}
            </div>

            {productKind === "physical" && (
            <div className="mt-5">
              <h3 className="mb-1 text-[12.5px] font-extrabold text-[#1F2A25]">
                {t("products.variant.col.stock")}
              </h3>
              <p className="mb-3 text-[11px] leading-5 text-[#79837D]">
                {t("products.form.stockDesc")}
              </p>
              <div className="grid gap-5 md:grid-cols-3">
                <div>
                  <FieldLabel optional>{t("products.form.skuLabel")}</FieldLabel>
                  <TextInput
                    value={sku}
                    onChange={event => setSku(event.target.value)}
                    placeholder={t("products.form.skuPlaceholder")}
                  />
                </div>
                <div>
                  <FieldLabel>{t("products.form.availableQty")}</FieldLabel>
                  <TextInput
                    value={inventory}
                    onChange={event => setInventory(event.target.value)}
                    inputMode="numeric"
                    placeholder="0"
                  />
                </div>
                <div>
                  <FieldLabel>{t("products.form.lowStockAlert")}</FieldLabel>
                  <TextInput
                    value={lowStockThreshold}
                    onChange={event => setLowStockThreshold(event.target.value)}
                    inputMode="numeric"
                    placeholder="5"
                  />
                </div>
                <div>
                  <FieldLabel>
                    {t("products.form.showStockAt")}
                  </FieldLabel>
                  <TextInput
                    value={showStockThreshold}
                    onChange={event => setShowStockThreshold(event.target.value)}
                    inputMode="numeric"
                    placeholder="0"
                  />
                </div>
              </div>
              <div className="mt-3 rounded-xl bg-[var(--warm-soft)] px-3 py-2.5 text-xs leading-5 text-[#96601F]">
                {t("products.form.stockNotice", {
                  low: lowStockThreshold || formatNumber(locale, 0),
                  show: showStockThreshold || formatNumber(locale, 0),
                })}
              </div>
              <div className="mt-5 space-y-3">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E7E9E2] px-4 py-3 transition duration-200 hover:bg-[#FAF9F5]">
                  <span>
                    <span className="block text-sm font-extrabold text-[#1F2A25]">
                      {t("products.form.trackInventory")}
                    </span>
                    <span className="mt-1 block text-xs text-[#8A938D]">
                      {t("products.form.trackInventoryHint")}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={trackInventory}
                    onChange={event => setTrackInventory(event.target.checked)}
                    className="size-4 accent-[var(--brand)]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E7E9E2] px-4 py-3 transition duration-200 hover:bg-[#FAF9F5]">
                  <span>
                    <span className="block text-sm font-extrabold text-[#1F2A25]">
                      {t("products.form.continueSelling")}
                    </span>
                    <span className="mt-1 block text-xs text-[#8A938D]">
                      {t("products.form.continueSellingHint")}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={continueSelling}
                    onChange={event => setContinueSelling(event.target.checked)}
                    className="size-4 accent-[var(--brand)]"
                  />
                </label>
              </div>
            </div>
            )}
          </FormCard>

          {productKind === "physical" && (
            <FormCard
              compact
              className="dash-area-costs"
              title={t("products.costs.title")}
              description={t("products.costs.desc")}
              icon={CircleDollarSign}
            >
              <div className="rounded-2xl border border-[#E7E9E2] bg-[#FAF9F5] p-4">
                <p className="text-sm font-extrabold text-[#1F2A25]">
                  {t("products.costs.methodTitle")}
                </p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setCostAccountingMode("per_item")}
                    className={`btn-press rounded-xl border p-3 text-start text-xs font-extrabold transition duration-200 ${costAccountingMode === "per_item" ? "border-[var(--brand)] bg-white text-[var(--brand-strong)] shadow-soft" : "border-[#E7E9E2] text-[#79837D] hover:border-[#C8D6CD]"}`}
                  >
                    {t("products.costs.perItem")}
                    <span className="mt-1 block text-[11px] font-medium text-[#8A938D]">
                      {t("products.costs.perItemHint")}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCostAccountingMode("stock_total")}
                    className={`btn-press rounded-xl border p-3 text-start text-xs font-extrabold transition duration-200 ${costAccountingMode === "stock_total" ? "border-[var(--brand)] bg-white text-[var(--brand-strong)] shadow-soft" : "border-[#E7E9E2] text-[#79837D] hover:border-[#C8D6CD]"}`}
                  >
                    {t("products.costs.stockTotal")}
                    <span className="mt-1 block text-[11px] font-medium text-[#8A938D]">
                      {t("products.costs.stockTotalHint")}
                    </span>
                  </button>
                </div>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <div>
                  <FieldLabel>
                    {costAccountingMode === "per_item"
                      ? t("products.costs.purchaseCostPerItem")
                      : t("products.costs.purchaseTotal")}
                  </FieldLabel>
                  <div className="relative">
                    <TextInput
                      value={
                        costAccountingMode === "per_item"
                          ? costPerItem
                          : productCostTotal
                      }
                      onChange={event =>
                        costAccountingMode === "per_item"
                          ? setCostPerItem(event.target.value)
                          : setProductCostTotal(event.target.value)
                      }
                      inputMode="decimal"
                      placeholder="0.00"
                      className="ps-12"
                    />
                    <span className="absolute start-3 top-3 text-xs font-extrabold text-[#8A938D]">
                      {currencySymbol}
                    </span>
                  </div>
                </div>
                <div>
                  <FieldLabel>{t("products.costs.qtyBought")}</FieldLabel>
                  <TextInput
                    value={costQuantity}
                    onChange={event => setCostQuantity(event.target.value)}
                    inputMode="numeric"
                    placeholder="1"
                  />
                </div>
                <div>
                  <FieldLabel optional>{t("products.costs.laterStock")}</FieldLabel>
                  <p className="rounded-xl bg-[#F5F6F2] px-3 py-3 text-[11px] leading-5 text-[#79837D]">
                    {t("products.costs.laterStockNote")}
                  </p>
                </div>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <FieldLabel optional>{t("products.costs.packagingPerItem")}</FieldLabel>
                  <TextInput
                    value={packagingCostPerItem}
                    onChange={event =>
                      setPackagingCostPerItem(event.target.value)
                    }
                    inputMode="decimal"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <FieldLabel optional>{t("products.costs.packagingTotal")}</FieldLabel>
                  <TextInput
                    value={packagingCostTotal}
                    onChange={event =>
                      setPackagingCostTotal(event.target.value)
                    }
                    inputMode="decimal"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <FieldLabel optional>{t("products.costs.supplyDeliveryPerItem")}</FieldLabel>
                  <TextInput
                    value={procurementDeliveryCostPerItem}
                    onChange={event =>
                      setProcurementDeliveryCostPerItem(event.target.value)
                    }
                    inputMode="decimal"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <FieldLabel optional>{t("products.costs.supplyDeliveryTotal")}</FieldLabel>
                  <TextInput
                    value={procurementDeliveryCostTotal}
                    onChange={event =>
                      setProcurementDeliveryCostTotal(event.target.value)
                    }
                    inputMode="decimal"
                    placeholder="0.00"
                  />
                </div>
              </div>
              <div className="mt-4 rounded-2xl border border-[#E7E9E2] bg-[#FAF9F5] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-extrabold text-[#1F2A25]">
                      {t("products.costs.batchesTitle")}
                    </p>
                    <p className="mt-1 text-[11px] leading-5 text-[#79837D]">
                      {t("products.costs.batchesDesc")}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setCostBatches(items => [
                        ...items,
                        {
                          id: crypto.randomUUID(),
                          quantity: "1",
                          productCostTotal: "",
                          packagingCostTotal: "",
                          procurementDeliveryCostTotal: "",
                          receivedAt: new Date().toISOString().slice(0, 10),
                        },
                      ])
                    }
                    className="btn-press shrink-0 rounded-xl border-[#E3E1D8] text-xs font-bold"
                  >
                    <Plus className="ms-1 size-3.5" />
                    {t("products.costs.addBatch")}
                  </Button>
                </div>
                {costBatches.map((batch, index) => (
                  <div
                    key={batch.id}
                    className="mt-3 rounded-xl border border-[#E7E9E2] bg-white p-3"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <SmallBadge>
                        {t("products.costs.batchN", {
                          n: formatNumber(locale, index + 1),
                        })}
                      </SmallBadge>
                      <button
                        type="button"
                        onClick={() =>
                          setCostBatches(items =>
                            items.filter(item => item.id !== batch.id)
                          )
                        }
                        className="btn-press text-xs font-bold text-[#A63D28]"
                      >
                        {t("products.costs.delete")}
                      </button>
                    </div>
                    <div className="grid gap-2 md:grid-cols-4">
                      <TextInput
                        aria-label={t("products.costs.batchQtyAria", {
                          n: formatNumber(locale, index + 1),
                        })}
                        value={batch.quantity}
                        onChange={event =>
                          setCostBatches(items =>
                            items.map(item =>
                              item.id === batch.id
                                ? { ...item, quantity: event.target.value }
                                : item
                            )
                          )
                        }
                        placeholder={t("products.costs.placeholderQty")}
                        inputMode="numeric"
                      />
                      <TextInput
                        aria-label={t("products.costs.batchPurchaseAria", {
                          n: formatNumber(locale, index + 1),
                        })}
                        value={batch.productCostTotal}
                        onChange={event =>
                          setCostBatches(items =>
                            items.map(item =>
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
                        inputMode="decimal"
                      />
                      <TextInput
                        aria-label={t("products.costs.batchPackagingAria", {
                          n: formatNumber(locale, index + 1),
                        })}
                        value={batch.packagingCostTotal}
                        onChange={event =>
                          setCostBatches(items =>
                            items.map(item =>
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
                        inputMode="decimal"
                      />
                      <TextInput
                        aria-label={t("products.costs.batchSupplyAria", {
                          n: formatNumber(locale, index + 1),
                        })}
                        value={batch.procurementDeliveryCostTotal}
                        onChange={event =>
                          setCostBatches(items =>
                            items.map(item =>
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
                        inputMode="decimal"
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-2xl border border-[#F1DFC6] bg-[var(--warm-soft)] p-4">
                <p className="text-sm font-extrabold text-[#7A4A1B]">
                  {t("products.costs.returnTitle")}
                </p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div>
                    <FieldLabel optional>{t("products.costs.returnPerOrder")}</FieldLabel>
                    <TextInput
                      value={returnCostPerOrder}
                      onChange={event =>
                        setReturnCostPerOrder(event.target.value)
                      }
                      inputMode="decimal"
                      placeholder="0.00"
                    />
                  </div>
                  <label className="flex items-center gap-2 self-end pb-3 text-xs font-bold text-[#8A5A22]">
                    <input
                      type="checkbox"
                      checked={returnDeliveryFree}
                      onChange={event =>
                        setReturnDeliveryFree(event.target.checked)
                      }
                      className="size-4 accent-[#DE7C2A]"
                    />
                    {t("products.costs.returnFree")}
                  </label>
                </div>
                <p className="mt-2 text-[11px] leading-5 text-[#A87B4A]">
                  {t("products.costs.returnNote")}
                </p>
              </div>
            </FormCard>
          )}

          {productKind === "physical" && (
          <FormCard
            compact
            className="dash-area-variants"
            title={t("products.form.variantsSectionTitle")}
            description={t("products.form.variantsSectionDesc")}
            icon={Layers3}
          >
              <div className="flex flex-col gap-4 rounded-2xl bg-[#F5F6F2] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-extrabold text-[#1F2A25]">
                    {t("products.form.variantsQuestion")}
                  </p>
                  <p className="mt-1 text-xs text-[#79837D]">
                    {t("products.form.variantsQuestionHint")}
                  </p>
                </div>
                <button
                  role="switch"
                  aria-label={t("products.form.variantsToggle")}
                  aria-checked={hasVariants}
                  onClick={() => setHasVariants(value => !value)}
                  className={`relative h-7 w-12 rounded-full transition duration-200 ${hasVariants ? "bg-[var(--brand)]" : "bg-[#D4D8D0]"}`}
                >
                  <span
                    className={`absolute top-1 size-5 rounded-full bg-white shadow-sm transition duration-200 ${hasVariants ? "end-1" : "start-1"}`}
                  />
                </button>
              </div>
              {hasVariants ? (
                <div className="mt-5">
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="rounded-2xl border border-[#E7E9E2] p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-extrabold text-[#1F2A25]">
                          {t("products.form.colors.label")}
                        </p>
                        <SmallBadge>
                          {t("products.form.optionsCount", {
                            count: formatNumber(locale, colors.length),
                          })}
                        </SmallBadge>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {colors.map(color => (
                          <button
                            key={color}
                            onClick={() => removeOptionValue("color", color)}
                            className="btn-press inline-flex items-center gap-1 rounded-lg bg-[var(--brand-soft)] px-2.5 py-1.5 text-xs font-bold text-[var(--brand-strong)] transition duration-200 hover:bg-[#DDEBE2]"
                          >
                            {color}
                            <span className="ms-1 text-[#7FA292]">×</span>
                          </button>
                        ))}
                      </div>
                      <div className="mt-3 flex gap-2">
                        <TextInput
                          value={colorInput}
                          onChange={event => setColorInput(event.target.value)}
                          onKeyDown={event => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              addOptionValue("color");
                            }
                          }}
                          placeholder={t("products.form.addColor")}
                          className="h-10"
                        />
                        <Button
                          type="button"
                          aria-label={t("products.form.addColorAria")}
                          onClick={() => addOptionValue("color")}
                          variant="outline"
                          className="btn-press h-10 shrink-0 rounded-xl border-[#E3E1D8] px-3 font-bold"
                        >
                          <Plus className="size-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="rounded-2xl border border-[#E7E9E2] p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-extrabold text-[#1F2A25]">
                          {t("products.form.sizes.label")}
                        </p>
                        <SmallBadge>
                          {t("products.form.optionsCount", {
                            count: formatNumber(locale, sizes.length),
                          })}
                        </SmallBadge>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {sizes.map(size => (
                          <button
                            key={size}
                            onClick={() => removeOptionValue("size", size)}
                            className="btn-press inline-flex items-center gap-1 rounded-lg bg-[var(--brand-soft)] px-2.5 py-1.5 text-xs font-bold text-[var(--brand-strong)] transition duration-200 hover:bg-[#DDEBE2]"
                          >
                            {size}
                            <span className="ms-1 text-[#7FA292]">×</span>
                          </button>
                        ))}
                      </div>
                      <div className="mt-3 flex gap-2">
                        <TextInput
                          value={sizeInput}
                          onChange={event => setSizeInput(event.target.value)}
                          onKeyDown={event => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              addOptionValue("size");
                            }
                          }}
                          placeholder={t("products.form.addSize")}
                          className="h-10"
                        />
                        <Button
                          type="button"
                          aria-label={t("products.form.addSizeAria")}
                          onClick={() => addOptionValue("size")}
                          variant="outline"
                          className="btn-press h-10 shrink-0 rounded-xl border-[#E3E1D8] px-3 font-bold"
                        >
                          <Plus className="size-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-[#DCE8E0] bg-[var(--brand-soft)] p-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs leading-6 text-[#3E6B58]">
                      {t("products.form.variantsGeneratedPrefix")}{" "}
                      <strong>{formatNumber(locale, generatedCount)}</strong>{" "}
                      {t("products.form.variantsGeneratedSuffix")}
                    </p>
                    <Button
                      type="button"
                      onClick={applyVariants}
                      className="btn-press rounded-xl bg-[var(--brand)] px-4 font-bold shadow-cta transition duration-200 hover:bg-[var(--brand-strong)]"
                    >
                      <Settings2 className="ms-2 size-4" />
                      {t("products.form.applyVariants")}
                    </Button>
                  </div>
                  <div className="mt-5 overflow-hidden rounded-2xl border border-[#E7E9E2]">
                    <ResponsiveView
                      cards={() => (
                        <div
                          className="space-y-3 p-3"
                          data-testid="variants-cards"
                        >
                          {variants.map(variant => (
                            <VariantCard
                              key={variant.id}
                              variant={variant}
                              media={media}
                              trackInventory={trackInventory}
                              updateVariant={updateVariant}
                            />
                          ))}
                        </div>
                      )}
                      table={mode => (
                        <VariantTable
                          variants={variants}
                          media={media}
                          trackInventory={trackInventory}
                          updateVariant={updateVariant}
                          mode={mode}
                        />
                      )}
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-[#D8DCD0] bg-[#FAF9F5] p-5 text-center text-sm text-[#79837D]">
                  {t("products.form.defaultVariantNote")}
                </div>
              )}
            </FormCard>
          )}


          {productKind === "physical" && (
            <FormCard
              compact
              className="dash-area-delivery"
              title={t("products.delivery.title")}
              description={t("products.delivery.desc")}
              icon={Truck}
            >
              <div className="grid gap-3 md:grid-cols-3">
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
                    onClick={() => setDeliveryPricingMode(option.value)}
                    className={`btn-press rounded-xl border p-3 text-start text-sm font-extrabold transition duration-200 ${deliveryPricingMode === option.value ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-strong)] shadow-soft" : "border-[#E7E9E2] text-[#4A554F] hover:border-[#C8D6CD]"}`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {deliveryPricingMode === "carrier" && (
                <label className="mt-4 block text-xs font-extrabold text-[#3D4A43]">
                  {t("products.delivery.carrierLabel")}
                  <select
                    required
                    value={deliveryCarrierConnectionId ?? ""}
                    onChange={event =>
                      setDeliveryCarrierConnectionId(Number(event.target.value))
                    }
                    className="mt-2 h-11 w-full rounded-xl border border-[#E3E1D8] bg-white px-3 text-sm font-bold text-[#1F2A25] outline-none transition duration-200 focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                  >
                    <option value="" disabled>
                      {ecotrackConnections.length
                        ? t("products.delivery.chooseCarrier")
                        : t("products.delivery.noCarrier")}
                    </option>
                    {ecotrackConnections.map(item => (
                      <option key={item.id} value={item.id}>
                        {item.accountName}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="mt-4 flex flex-col gap-4 rounded-2xl bg-[#F5F6F2] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-extrabold text-[#1F2A25]">
                    {t("products.delivery.freeDelivery")}
                  </p>
                  <p className="mt-1 text-xs text-[#79837D]">
                    {t("products.delivery.freeDeliveryHint")}
                  </p>
                </div>
                <button
                  role="switch"
                  aria-label={t("products.delivery.freeDeliveryToggle")}
                  aria-checked={freeDelivery}
                  onClick={() => setFreeDelivery(value => !value)}
                  className={`relative h-7 w-12 rounded-full transition duration-200 ${freeDelivery ? "bg-[var(--brand)]" : "bg-[#D4D8D0]"}`}
                >
                  <span
                    className={`absolute top-1 size-5 rounded-full bg-white shadow-sm transition duration-200 ${freeDelivery ? "end-1" : "start-1"}`}
                  />
                </button>
              </div>
            </FormCard>
          )}

        <aside className="space-y-5 dash-area-status">
          <section className="rounded-[24px] border border-[#E7E9E2] bg-white p-5 shadow-soft">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
                <PackageCheck className="size-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#1F2A25]">
                  {t("products.status.sectionTitle")}
                </h2>
                <p className="mt-1 text-xs text-[#79837D]">
                  {t("products.status.sectionHint")}
                </p>
              </div>
            </div>
            <div className="mt-5 space-y-2">
              {(
                [
                  {
                    value: "draft",
                    label: t("products.status.draft"),
                    description: t("products.status.draftDesc"),
                  },
                  {
                    value: "active",
                    label: t("products.status.ready"),
                    description: t("products.status.readyDesc"),
                  },
                ] as const
              ).map(option => (
                <button
                  key={option.value}
                  onClick={() => setStatus(option.value)}
                  className={`btn-press flex w-full items-center gap-3 rounded-xl border p-3 text-start transition duration-200 ${status === option.value ? "border-[var(--brand)] bg-[var(--brand-soft)]" : "border-[#E7E9E2] hover:bg-[#FAF9F5]"}`}
                >
                  <span
                    className={`grid size-4 place-items-center rounded-full border ${status === option.value ? "border-[var(--brand)]" : "border-[#C6CCC2]"}`}
                  >
                    {status === option.value && (
                      <span className="size-2 rounded-full bg-[var(--brand)]" />
                    )}
                  </span>
                  <span>
                    <span className="block text-xs font-extrabold text-[#1F2A25]">
                      {option.label}
                    </span>
                    <span className="mt-1 block text-[11px] text-[#8A938D]">
                      {option.description}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
          <section className="rounded-[24px] border border-[#DCE8E0] bg-[var(--brand-soft)] p-5">
            <div className="flex items-center gap-2">
              <Archive className="size-4 text-[var(--brand)]" />
              <p className="text-sm font-extrabold text-[#1F2A25]">{t("products.summary.title")}</p>
            </div>
            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between border-b border-[#DCE8E0] pb-3">
                <dt className="text-[#5F7A6D]">{t("products.summary.images")}</dt>
                <dd className="font-extrabold text-[#1F2A25]">
                  {media.length}
                </dd>
              </div>
              <div className="flex justify-between border-b border-[#DCE8E0] pb-3">
                <dt className="text-[#5F7A6D]">{t("products.summary.variants")}</dt>
                <dd className="font-extrabold text-[#1F2A25]">
                  {hasVariants ? variants.length : 1}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5F7A6D]">{t("products.summary.trackInventory")}</dt>
                <dd className="font-extrabold text-[#1F2A25]">
                  {trackInventory ? t("products.summary.enabled") : t("products.summary.disabled")}
                </dd>
              </div>
            </dl>
          </section>
          <Button
            disabled={createProduct.isPending}
            onClick={saveProduct}
            className="btn-press h-11 w-full rounded-xl bg-[var(--brand)] font-bold shadow-cta transition duration-200 hover:bg-[var(--brand-strong)]"
          >
            <Save className="ms-2 size-4" />
            {createProduct.isPending
              ? t("products.create.saving")
              : t("products.create.save")}
          </Button>
          <button
            onClick={() =>
              toast.info(
                t("products.create.copyInfo")
              )
            }
            className="btn-press flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold text-[#79837D] transition duration-200 hover:bg-white"
          >
            <Copy className="size-4" />
            {t("products.create.copy")}
          </button>
        </aside>
      </div>
    </div>
  );
}
