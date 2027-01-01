import { useAuth } from "@/_core/hooks/useAuth";
import { EmptyState } from "@/components/EmptyState";
import { PageIntro } from "@/components/PageIntro";
import { EntityCard } from "@/components/dashboard/EntityCard";
import { ResponsiveView } from "@/components/dashboard/ResponsiveView";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/i18n/LanguageContext";
import { localeToTag } from "@/i18n/locales";
import { formatNumber } from "@/i18n/format";
import { trpc } from "@/lib/trpc";
import {
  Boxes,
  Copy,
  ExternalLink,
  FileArchive,
  Image as ImageIcon,
  Loader2,
  PackagePlus,
  Pencil,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLocation, useSearch } from "wouter";

function formatCreatedAt(value: Date | string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

type ProductRow = {
  id: number;
  title: string;
  createdAt: Date | string;
  status: string;
  price?: string | null;
  images: Array<{ url?: string | null }>;
  variants: Array<{ price?: string | null }>;
};

function productPrice(product: ProductRow) {
  return product.price ?? product.variants[0]?.price ?? "0.00";
}

function ProductEmpty({ kind }: { kind: "all" | "physical" | "digital" }) {
  const { t } = useLanguage();
  const [, setLocation] = useLocation();
  return (
    <div className="mx-auto max-w-sm">
      <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)]">
        <Boxes className="size-5" />
      </div>
      <p className="mt-4 text-sm font-extrabold text-[#1F2A25]">
        {kind === "digital"
          ? t("products.empty.title.digital")
          : kind === "physical"
            ? t("products.empty.title.physical")
            : t("products.empty.title.all")}
      </p>
      <p className="mt-1 text-xs leading-5 text-[#8A938D]">
        {t("products.empty.text")}
      </p>
      <Button
        onClick={() =>
          setLocation(
            kind === "digital"
              ? "/products/create?kind=digital"
              : "/products/create"
          )
        }
        className="btn-press mt-4 rounded-xl bg-[var(--brand)] text-xs shadow-cta transition-colors duration-200 hover:bg-[var(--brand-strong)]"
      >
        <PackagePlus className="ms-2 size-4" />
        {t("products.action.add")}
      </Button>
    </div>
  );
}

function ProductActions({
  product,
  onOpen,
  onEdit,
  onDuplicate,
  onDelete,
  duplicatePending,
  card = false,
}: {
  product: ProductRow;
  onOpen: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  duplicatePending: boolean;
  card?: boolean;
}) {
  const { t } = useLanguage();
  const sizeClass = card
    ? "min-h-11 min-w-11"
    : "size-8";
  return (
    <div className={`flex items-center gap-2 ${card ? "flex-wrap" : ""}`}>
      <button
        onClick={onOpen}
        aria-label={t("products.action.openLanding", { title: product.title })}
        title={t("products.action.openLandingTitle")}
        className={`btn-press grid ${sizeClass} place-items-center rounded-lg border border-[#E3E1D8] bg-white text-[var(--brand)] transition-colors duration-200 hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]`}
      >
        <ExternalLink className="size-4" />
      </button>
      <button
        onClick={onEdit}
        aria-label={t("products.action.edit", { title: product.title })}
        title={t("products.action.editTitle")}
        className={`btn-press grid ${sizeClass} place-items-center rounded-lg border border-[#E3E1D8] bg-white text-[#4A554F] transition-colors duration-200 hover:border-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]`}
      >
        <Pencil className="size-4" />
      </button>
      <button
        disabled={duplicatePending}
        onClick={onDuplicate}
        aria-label={t("products.action.duplicate", { title: product.title })}
        title={t("products.action.duplicateTitle")}
        className={`btn-press grid ${sizeClass} place-items-center rounded-lg border border-[#E3E1D8] bg-white text-[#4A554F] transition-colors duration-200 hover:border-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand)] disabled:opacity-50`}
      >
        <Copy className="size-4" />
      </button>
      <button
        onClick={onDelete}
        aria-label={t("products.action.delete", { title: product.title })}
        title={t("products.action.deleteTitle")}
        className={`btn-press grid ${sizeClass} place-items-center rounded-lg border border-[#E3E1D8] bg-white text-[#4A554F] transition-colors duration-200 hover:border-[#F3D2CB] hover:bg-[#FCE8E4] hover:text-[#A63D28]`}
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}

function ProductCard({
  product,
  duplicatePending,
  onOpen,
  onEdit,
  onDuplicate,
  onDelete,
}: {
  product: ProductRow;
  duplicatePending: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const { t, locale } = useLanguage();
  const numberLocale = localeToTag(locale);
  const price = `${new Intl.NumberFormat(numberLocale, { maximumFractionDigits: 2 }).format(Number(productPrice(product)))} ${t("orders.currency")}`;
  const image = product.images[0]?.url;
  return (
    <EntityCard testId="product-card" className="space-y-3">
      <div className="flex items-start gap-3">
        <label className="grid size-11 shrink-0 place-items-center">
          <input
            aria-label={t("products.selectOne", { title: product.title })}
            type="checkbox"
            className="size-4 rounded accent-[var(--brand)]"
          />
        </label>
        <div className="grid size-13 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#F1F2EC]">
          {image ? (
            <img
              src={image}
              alt={product.title}
              className="size-full object-cover"
            />
          ) : (
            <ImageIcon className="size-5 text-[#9FB3A8]" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <button
            onClick={onEdit}
            className="block w-full truncate text-start text-sm font-extrabold text-[var(--brand)] transition-colors duration-200 hover:text-[var(--brand-strong)]"
          >
            {product.title}
          </button>
          <span
            className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${product.status === "active" ? "bg-[var(--brand-soft)] text-[var(--brand)]" : "bg-[#F0F1EC] text-[#79837D]"}`}
          >
            {product.status === "active"
              ? t("products.status.active")
              : t("products.status.draft")}
          </span>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2 rounded-xl bg-[#FAFAF7] p-3 text-xs">
        <div>
          <dt className="text-[10px] font-extrabold text-[#79837D]">
            {t("products.createdAt")}
          </dt>
          <dd className="mt-0.5 font-semibold text-[#5F6B64]">
            {formatCreatedAt(product.createdAt, numberLocale)}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] font-extrabold text-[#79837D]">
            {t("products.orders")}
          </dt>
          <dd className="mt-0.5 font-bold text-[#5F6B64]">
            {formatNumber(locale, 0)}
          </dd>
        </div>
        <div className="col-span-2 flex items-center justify-between border-t border-[#EEEFE8] pt-2">
          <dt className="text-[10px] font-extrabold text-[#79837D]">
            {t("products.price")}
          </dt>
          <dd className="font-extrabold text-[#1F2A25]">
            <bdi dir="ltr">{price}</bdi>
          </dd>
        </div>
      </dl>
      <div className="border-t border-[#F0F1EA] pt-3">
        <ProductActions
          product={product}
          onOpen={onOpen}
          onEdit={onEdit}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          duplicatePending={duplicatePending}
          card
        />
      </div>
    </EntityCard>
  );
}

function ProductsTable({
  products,
  mode,
  kind,
  duplicatePending,
  onOpen,
  onEdit,
  onDuplicate,
  onDelete,
}: {
  products: ProductRow[];
  mode: "tablet" | "desktop";
  kind: "all" | "physical" | "digital";
  duplicatePending: boolean;
  onOpen: (product: ProductRow) => void;
  onEdit: (product: ProductRow) => void;
  onDuplicate: (product: ProductRow) => void;
  onDelete: (product: ProductRow) => void;
}) {
  const { t, locale } = useLanguage();
  const numberLocale = localeToTag(locale);
  const compact = mode === "tablet";
  const cell = compact ? "px-2 py-3 align-top" : "px-5";
  const head = compact
    ? "bg-[#F5F6F2] text-[10px] font-extrabold text-[#1F2A25]"
    : "bg-[#F5F6F2] text-xs font-extrabold text-[#1F2A25]";
  const priceOf = (product: ProductRow) =>
    `${new Intl.NumberFormat(numberLocale, { maximumFractionDigits: 2 }).format(Number(productPrice(product)))} ${t("orders.currency")}`;
  return (
    <section className="overflow-hidden rounded-[20px] border border-[#E7E9E2] bg-white shadow-soft animate-fade-up">
      <div data-testid="products-table">
        <table className="w-full table-fixed border-collapse text-start">
          <thead className={head}>
            <tr
              className={`${compact ? "h-12" : "h-15"} border-b border-[#E7E9E2]`}
            >
              <th className={compact ? "w-9 px-2" : "w-14 px-4"}>
                <label className="grid min-h-11 place-items-center">
                  <input
                    aria-label={t("products.selectAll")}
                    type="checkbox"
                    className="size-4 rounded accent-[var(--brand)]"
                  />
                </label>
              </th>
              <th className={compact ? "px-2" : "px-2"}>
                {t("products.column.product")}
              </th>
              {!compact && (
                <th className="w-[18%] px-2">{t("products.createdAt")}</th>
              )}
              {!compact && (
                <th className="w-[10%] px-2">{t("products.orders")}</th>
              )}
              <th className={compact ? "w-[18%] px-2" : "w-[12%] px-2"}>
                {t("products.price")}
              </th>
              <th className={compact ? "w-[30%] px-2" : "w-[22%] px-2"}>
                {t("products.column.actions")}
              </th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr>
                <td colSpan={compact ? 4 : 6} className="px-5 py-14 text-center">
                  <ProductEmpty kind={kind} />
                </td>
              </tr>
            ) : (
              products.map(product => {
                const image = product.images[0]?.url;
                return (
                  <tr
                    key={product.id}
                    className={`${compact ? "h-16" : "h-19"} border-b border-[#EDEFE8] last:border-b-0 transition-colors duration-200 hover:bg-[#FAFBF7]`}
                  >
                    <td className={compact ? "px-2" : "px-4"}>
                      <label className="grid min-h-11 place-items-center">
                        <input
                          aria-label={t("products.selectOne", {
                            title: product.title,
                          })}
                          type="checkbox"
                          className="size-4 rounded accent-[var(--brand)]"
                        />
                      </label>
                    </td>
                    <td className={cell}>
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`${compact ? "size-10" : "size-13"} grid shrink-0 place-items-center overflow-hidden rounded-xl bg-[#F1F2EC]`}
                        >
                          {image ? (
                            <img
                              src={image}
                              alt={product.title}
                              className="size-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="size-5 text-[#9FB3A8]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <button
                            onClick={() => onEdit(product)}
                            className={`block truncate text-start font-extrabold text-[var(--brand)] transition-colors duration-200 hover:text-[var(--brand-strong)] ${compact ? "max-w-full text-xs" : "max-w-65 text-sm"}`}
                          >
                            {product.title}
                          </button>
                          <span
                            className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${product.status === "active" ? "bg-[var(--brand-soft)] text-[var(--brand)]" : "bg-[#F0F1EC] text-[#79837D]"}`}
                          >
                            {product.status === "active"
                              ? t("products.status.active")
                              : t("products.status.draft")}
                          </span>
                          {compact && (
                            <p className="mt-1 text-[10px] font-semibold leading-4 text-[#79837D]">
                              {formatCreatedAt(product.createdAt, numberLocale)}{" "}
                              ·{" "}
                              {t("products.ordersCount", {
                                count: formatNumber(locale, 0),
                              })}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    {!compact && (
                      <td className="px-5 text-sm font-semibold text-[#8A938D]">
                        {formatCreatedAt(product.createdAt, numberLocale)}
                      </td>
                    )}
                    {!compact && (
                      <td className="px-5 text-sm font-bold text-[#8A938D]">
                        {formatNumber(locale, 0)}
                      </td>
                    )}
                    <td
                      className={`${cell} ${compact ? "text-xs" : "text-sm"} font-extrabold text-[#1F2A25]`}
                    >
                      <bdi dir="ltr">{priceOf(product)}</bdi>
                    </td>
                    <td className={cell}>
                      <ProductActions
                        product={product}
                        onOpen={() => onOpen(product)}
                        onEdit={() => onEdit(product)}
                        onDuplicate={() => onDuplicate(product)}
                        onDelete={() => onDelete(product)}
                        duplicatePending={duplicatePending}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t border-[#EDEFE8] px-5 py-4 text-xs text-[#79837D]">
        <span>
          {t("products.pagination.range", {
            count: formatNumber(locale, products.length),
          })}
        </span>
        <div className="flex gap-2">
          <button
            disabled
            className="grid size-8 place-items-center rounded-lg border border-[#E3E1D8] text-[#B6BCB2]"
          >
            ‹
          </button>
          <button
            disabled
            className="grid size-8 place-items-center rounded-lg border border-[#E3E1D8] text-[#B6BCB2]"
          >
            ›
          </button>
        </div>
      </div>
    </section>
  );
}

export default function Products() {
  const { t } = useLanguage();
  const [, setLocation] = useLocation();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const utils = trpc.useUtils();
  const productsQuery = trpc.products.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  /**
   * Sidebar sub-navigation filter: all products / physical only / digital only.
   * The storefront and the product data are untouched — this is a view filter.
   */
  const kindParam = new URLSearchParams(useSearch()).get("kind");
  const kind: "all" | "physical" | "digital" =
    kindParam === "physical"
      ? "physical"
      : kindParam === "digital"
        ? "digital"
        : "all";
  const products = (productsQuery.data ?? []).filter(
    (product): product is NonNullable<typeof product> =>
      product != null && (kind === "all" || product.productKind === kind)
  );
  const [deleting, setDeleting] = useState<{
    id: number;
    title: string;
  } | null>(null);
  const duplicateProduct = trpc.products.duplicate.useMutation({
    onSuccess: product => {
      utils.products.list.invalidate();
      toast.success(t("products.toast.duplicated", { title: product.title }));
    },
    onError: error =>
      toast.error(error.message || t("products.toast.duplicateError")),
  });
  const deleteProduct = trpc.products.delete.useMutation({
    onSuccess: () => {
      utils.products.list.invalidate();
      toast.success(t("products.toast.deleted"));
      setDeleting(null);
    },
    onError: error =>
      toast.error(error.message || t("products.toast.deleteError")),
  });

  return (
    <div className="w-full min-w-0 max-w-full overflow-x-hidden">
      <PageIntro
        eyebrow={t("products.eyebrow")}
        title={
          kind === "digital"
            ? t("products.title.digital")
            : kind === "physical"
              ? t("products.title.physical")
              : t("products.title.all")
        }
        description={t("products.description")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {kind === "digital" ? (
              <Button
                variant="outline"
                onClick={() => setLocation("/digital-products")}
                className="btn-press h-11 rounded-xl border-[#D8E4DC] bg-white px-5 font-bold text-[var(--brand-strong)]"
              >
                <FileArchive className="ms-2 size-4" />
                {t("products.action.digitalDelivery")}
              </Button>
            ) : null}
            <Button
              onClick={() =>
                setLocation(
                  kind === "digital"
                    ? "/products/create?kind=digital"
                    : "/products/create"
                )
              }
              className="btn-press h-11 rounded-xl bg-[var(--brand)] px-5 font-bold shadow-cta transition-colors duration-200 hover:bg-[var(--brand-strong)]"
            >
              <PackagePlus className="ms-2 size-4" />
              {kind === "digital"
                ? t("products.action.addDigital")
                : t("products.action.add")}
            </Button>
          </div>
        }
      />

      <nav aria-label={t("products.tabs.aria")} className="dash-tabs">
        {(
          [
            { id: "all", label: t("products.tabs.all"), to: "/products" },
            {
              id: "physical",
              label: t("products.tabs.physical"),
              to: "/products?kind=physical",
            },
            {
              id: "digital",
              label: t("products.tabs.digital"),
              to: "/products?kind=digital",
            },
          ] as const
        ).map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => setLocation(item.to)}
            className={`dash-tab ${kind === item.id ? "is-active" : ""}`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {authLoading || productsQuery.isLoading ? (
        <div className="grid min-h-72 place-items-center rounded-[24px] border border-[#E7E9E2] bg-white shadow-soft">
          <Loader2 className="size-7 animate-spin text-[var(--brand)]" />
        </div>
      ) : !isAuthenticated ? (
        <EmptyState
          icon={Boxes}
          title={t("products.auth.title")}
          description={t("products.auth.description")}
        />
      ) : (
        <ResponsiveView
          cards={() =>
            products.length === 0 ? (
              <EntityCard className="p-6 text-center">
                <ProductEmpty kind={kind} />
              </EntityCard>
            ) : (
              <div className="space-y-3" data-testid="products-cards">
                <label className="flex min-h-11 items-center gap-2 rounded-xl border border-[#E7E9E2] bg-white px-3 text-xs font-extrabold text-[#4A5A52]">
                  <input
                    aria-label={t("products.selectAll")}
                    type="checkbox"
                    className="size-4 rounded accent-[var(--brand)]"
                  />
                  {t("products.selectAllLabel")}
                </label>
                {products.map(product => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    duplicatePending={duplicateProduct.isPending}
                    onOpen={() =>
                      window.open(
                        `/p/${product.id}`,
                        "_blank",
                        "noopener,noreferrer"
                      )
                    }
                    onEdit={() => setLocation(`/products/${product.id}/edit`)}
                    onDuplicate={() =>
                      duplicateProduct.mutate({ id: product.id })
                    }
                    onDelete={() =>
                      setDeleting({ id: product.id, title: product.title })
                    }
                  />
                ))}
              </div>
            )
          }
          table={mode => (
            <ProductsTable
              products={products}
              mode={mode}
              kind={kind}
              duplicatePending={duplicateProduct.isPending}
              onOpen={product =>
                window.open(
                  `/p/${product.id}`,
                  "_blank",
                  "noopener,noreferrer"
                )
              }
              onEdit={product =>
                setLocation(`/products/${product.id}/edit`)
              }
              onDuplicate={product =>
                duplicateProduct.mutate({ id: product.id })
              }
              onDelete={product =>
                setDeleting({ id: product.id, title: product.title })
              }
            />
          )}
        />
      )}

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={open => !open && setDeleting(null)}
      >
        <AlertDialogContent className="rounded-[24px] border-[#E7E9E2]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-start text-[#1F2A25]">
              {t("products.delete.title")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-start leading-6">
              {t("products.delete.description", {
                title: deleting?.title ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:justify-end">
            <AlertDialogCancel className="btn-press m-0 rounded-xl">
              {t("products.delete.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                deleting && deleteProduct.mutate({ id: deleting.id })
              }
              className="btn-press m-0 rounded-xl bg-[#A63D28] hover:bg-[#8E3320]"
            >
              {t("products.delete.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
