import { PageIntro } from "@/components/PageIntro";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { EntityCard } from "@/components/dashboard/EntityCard";
import { ResponsiveView } from "@/components/dashboard/ResponsiveView";
import { isAiUiEnabled } from "@/lib/runtimeFlags";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/i18n/LanguageContext";
import { localeToTag } from "@/i18n/locales";
import { formatNumber } from "@/i18n/format";
import { Check, Eye, EyeOff, Link2, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type AccountDraft = {
  id?: number;
  externalAccountId: string;
  name: string;
  currency: string;
  accessToken: string;
};
const inputClass =
  "h-11 rounded-xl border border-[#E3E1D8] bg-white px-3 text-start text-sm outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10";

type ByProductRow = {
  productId: number;
  title: string;
  quantity: number;
  revenue: string;
  adSpend?: string | null;
  totalCost: string;
  trueProfit: string;
};

type ByCampaignRow = {
  campaignId: string;
  campaignName: string;
  source: string;
  orders: number;
  adSpend: string;
  purchases: number;
  trueProfit: string;
  roas: string;
};

type ByOrderRow = {
  orderId: number;
  orderNumber: string;
  status: string;
  campaign?: string | null;
  revenue: string;
  totalCost: string;
  trueProfit: string;
};

const profitTone = (value: string) =>
  Number(value) >= 0 ? "text-[var(--brand)]" : "text-[#A63D28]";

const sourceLabel = (source: string, t: (key: string) => string) =>
  source === "meta"
    ? t("profit.source.meta")
    : source === "order+meta"
      ? t("profit.source.metaOrders")
      : t("profit.source.order");

function ProfitByProduct({ rows }: { rows: ByProductRow[] }) {
  const { t, locale } = useLanguage();
  if (!rows.length) {
    return (
      <p className="py-8 text-center text-xs text-[#8A938D]">
        {t("profit.empty.byProduct")}
      </p>
    );
  }
  return (
    <ResponsiveView
      cards={() => (
        <div className="space-y-3" data-testid="profit-by-product-cards">
          {rows.map(row => (
            <EntityCard key={row.productId} testId="profit-by-product-card">
              <div className="flex items-start justify-between gap-2">
                <p className="font-extrabold text-[#2E3B35]">{row.title}</p>
                <span
                  className={`whitespace-nowrap text-sm font-extrabold ${profitTone(row.trueProfit)}`}
                >
                  <bdi dir="ltr">{row.trueProfit} {t("orders.currency")}</bdi>
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt className="text-[10px] font-bold text-[#79837D]">
                    {t("profit.col.quantity")}
                  </dt>
                  <dd className="mt-0.5 font-bold text-[#1F2A25]">
                    {row.quantity}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold text-[#79837D]">
                    {t("profit.col.revenue")}
                  </dt>
                  <dd className="mt-0.5 font-bold text-[#1F2A25]">
                    <bdi dir="ltr">{row.revenue} {t("orders.currency")}</bdi>
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold text-[#79837D]">
                    Ad Spend
                  </dt>
                  <dd className="mt-0.5 font-bold text-[#1F2A25]">
                    <bdi dir="ltr">{row.adSpend ?? "0.00"} {t("orders.currency")}</bdi>
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold text-[#79837D]">
                    {t("profit.col.cost")}
                  </dt>
                  <dd className="mt-0.5 font-bold text-[#1F2A25]">
                    <bdi dir="ltr">{row.totalCost} {t("orders.currency")}</bdi>
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold text-[#79837D]">
                    {t("profit.col.profit")}
                  </dt>
                  <dd
                    className={`mt-0.5 font-extrabold ${profitTone(row.trueProfit)}`}
                  >
                    <bdi dir="ltr">{row.trueProfit} {t("orders.currency")}</bdi>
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
          <div data-testid="profit-by-product-table">
            <table className="w-full table-fixed text-start text-xs">
              <thead className="border-b border-[#ECEEE6] text-[#8A938D]">
                <tr>
                  <th className="pb-3 font-bold">{t("profit.col.product")}</th>
                  {!compact && (
                    <th className="pb-3 font-bold">{t("profit.col.quantity")}</th>
                  )}
                  <th className="pb-3 font-bold">{t("profit.col.revenue")}</th>
                  <th className="pb-3 font-bold">{t("profit.col.adSpend")}</th>
                  <th className="pb-3 font-bold">{t("profit.col.cost")}</th>
                  <th className="pb-3 font-bold">{t("profit.col.profit")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr
                    key={row.productId}
                    className="border-b border-[#F1F2EC] transition-colors duration-200 hover:bg-[#FAF9F5]"
                  >
                    <td
                      className={`${compact ? "py-3 ps-2" : "py-3"} font-bold text-[#2E3B35]`}
                    >
                      <span className="block break-words">{row.title}</span>
                      {compact && (
                        <span className="mt-0.5 block text-[10px] font-medium text-[#79837D]">
                          {t("profit.mobile.qty", {
                            count: formatNumber(locale, row.quantity),
                          })}
                        </span>
                      )}
                    </td>
                    {!compact && (
                      <td className="py-3 text-[#79837D]">{row.quantity}</td>
                    )}
                    <td className="py-3 text-[#79837D]"><bdi dir="ltr">{row.revenue} {t("orders.currency")}</bdi></td>
                    <td className="py-3 text-[#79837D]">
                      <bdi dir="ltr">{row.adSpend ?? "0.00"} {t("orders.currency")}</bdi>
                    </td>
                    <td className="py-3 text-[#79837D]"><bdi dir="ltr">{row.totalCost} {t("orders.currency")}</bdi></td>
                    <td
                      className={`py-3 font-extrabold ${profitTone(row.trueProfit)}`}
                    >
                      <bdi dir="ltr">{row.trueProfit} {t("orders.currency")}</bdi>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }}
    />
  );
}

function ProfitByCampaign({ rows }: { rows: ByCampaignRow[] }) {
  const { t, locale } = useLanguage();
  if (!rows.length) {
    return (
      <p className="py-8 text-center text-xs text-[#8A938D]">
        {t("profit.empty.byCampaign")}
      </p>
    );
  }
  return (
    <ResponsiveView
      cards={() => (
        <div className="space-y-3" data-testid="profit-by-campaign-cards">
          {rows.map(row => (
            <EntityCard key={row.campaignId} testId="profit-by-campaign-card">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words font-extrabold text-[#2E3B35]">
                    {row.campaignName}
                  </p>
                  <p className="mt-1 break-all text-[10px] text-[#8A938D]">
                    {row.campaignId} · {sourceLabel(row.source, t)}
                  </p>
                </div>
                <span className="whitespace-nowrap text-sm font-extrabold text-[var(--brand)]">
                  {row.roas}
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt className="text-[10px] font-bold text-[#79837D]">
                    {t("profit.col.orders")}
                  </dt>
                  <dd className="mt-0.5 font-bold text-[#1F2A25]">
                    {row.orders}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold text-[#79837D]">
                    {t("profit.col.spend")}
                  </dt>
                  <dd className="mt-0.5 font-bold text-[#1F2A25]">
                    <bdi dir="ltr">{row.adSpend} {t("orders.currency")}</bdi>
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold text-[#79837D]">
                    {t("profit.col.results")}
                  </dt>
                  <dd className="mt-0.5 font-bold text-[#1F2A25]">
                    {row.purchases || row.orders}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold text-[#79837D]">ROAS</dt>
                  <dd className="mt-0.5 font-extrabold text-[var(--brand)]">
                    {row.roas}
                  </dd>
                </div>
                <div className="col-span-2 flex items-center justify-between border-t border-[#EEEFE8] pt-2">
                  <dt className="text-[10px] font-bold text-[#79837D]">
                    {t("profit.col.profit")}
                  </dt>
                  <dd
                    className={`font-extrabold ${profitTone(row.trueProfit)}`}
                  >
                    <bdi dir="ltr">{row.trueProfit} {t("orders.currency")}</bdi>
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
          <div data-testid="profit-by-campaign-table">
            <table className="w-full table-fixed text-start text-xs">
              <thead className="border-b border-[#ECEEE6] text-[#8A938D]">
                <tr>
                  <th className="pb-3 font-bold">{t("profit.col.campaignSource")}</th>
                  <th className="pb-3 font-bold">{t("profit.col.orders")}</th>
                  <th className="pb-3 font-bold">{t("profit.col.spend")}</th>
                  {!compact && (
                    <th className="pb-3 font-bold">{t("profit.col.results")}</th>
                  )}
                  <th className="pb-3 font-bold">{t("profit.col.profit")}</th>
                  <th className="pb-3 font-bold">ROAS</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr
                    key={row.campaignId}
                    className="border-b border-[#F1F2EC] transition-colors duration-200 hover:bg-[#FAF9F5]"
                  >
                    <td
                      className={`${compact ? "py-3 ps-2" : "py-3"} font-bold text-[#2E3B35]`}
                    >
                      <span className="block break-words">
                        {row.campaignName}
                      </span>
                      <span className="block break-all text-[10px] font-medium text-[#8A938D]">
                        {row.campaignId} · {sourceLabel(row.source, t)}
                      </span>
                      {compact && (
                        <span className="mt-0.5 block text-[10px] font-bold text-[#79837D]">
                          {t("profit.mobile.results", {
                            count: formatNumber(locale, row.purchases || row.orders),
                          })}
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-[#79837D]">{row.orders}</td>
                    <td className="py-3 text-[#79837D]"><bdi dir="ltr">{row.adSpend} {t("orders.currency")}</bdi></td>
                    {!compact && (
                      <td className="py-3 text-[#79837D]">
                        {row.purchases || row.orders}
                      </td>
                    )}
                    <td
                      className={`py-3 font-extrabold ${profitTone(row.trueProfit)}`}
                    >
                      <bdi dir="ltr">{row.trueProfit} {t("orders.currency")}</bdi>
                    </td>
                    <td className="py-3 font-extrabold text-[var(--brand)]">
                      {row.roas}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }}
    />
  );
}

function ProfitByOrder({ rows }: { rows: ByOrderRow[] }) {
  const { t } = useLanguage();
  if (!rows.length) {
    return (
      <p className="py-8 text-center text-xs text-[#8A938D]">
        {t("profit.empty.byOrder")}
      </p>
    );
  }
  const visibleRows = rows.slice(0, 50);
  return (
    <ResponsiveView
      cards={() => (
        <div className="space-y-3" data-testid="profit-by-order-cards">
          {visibleRows.map(row => (
            <EntityCard key={row.orderId} testId="profit-by-order-card">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-extrabold text-[#2E3B35]">
                    {row.orderNumber}
                  </p>
                  <p className="mt-1 text-[10px] font-bold text-[#79837D]">
                    {row.status} · {row.campaign || t("profit.direct")}
                  </p>
                </div>
                <span
                  className={`whitespace-nowrap text-sm font-extrabold ${profitTone(row.trueProfit)}`}
                >
                  <bdi dir="ltr">{row.trueProfit} {t("orders.currency")}</bdi>
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-[#EEEFE8] pt-2 text-xs">
                <div>
                  <dt className="text-[10px] font-bold text-[#79837D]">
                    {t("profit.col.revenue")}
                  </dt>
                  <dd className="mt-0.5 font-bold text-[#1F2A25]">
                    <bdi dir="ltr">{row.revenue} {t("orders.currency")}</bdi>
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold text-[#79837D]">
                    {t("profit.col.cost")}
                  </dt>
                  <dd className="mt-0.5 font-bold text-[#1F2A25]">
                    <bdi dir="ltr">{row.totalCost} {t("orders.currency")}</bdi>
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold text-[#79837D]">
                    {t("profit.col.trueProfit")}
                  </dt>
                  <dd
                    className={`mt-0.5 font-extrabold ${profitTone(row.trueProfit)}`}
                  >
                    <bdi dir="ltr">{row.trueProfit} {t("orders.currency")}</bdi>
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
          <div data-testid="profit-by-order-table">
            <table className="w-full table-fixed text-start text-xs">
              <thead className="border-b border-[#ECEEE6] text-[#8A938D]">
                <tr>
                  <th className="pb-3 font-bold">{t("profit.col.orderNumber")}</th>
                  {!compact && (
                    <th className="pb-3 font-bold">{t("profit.col.status")}</th>
                  )}
                  {!compact && (
                    <th className="pb-3 font-bold">{t("profit.col.campaign")}</th>
                  )}
                  <th className="pb-3 font-bold">{t("profit.col.revenue")}</th>
                  <th className="pb-3 font-bold">{t("profit.col.cost")}</th>
                  <th className="pb-3 font-bold">{t("profit.col.trueProfit")}</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map(row => (
                  <tr
                    key={row.orderId}
                    className="border-b border-[#F1F2EC] transition-colors duration-200 hover:bg-[#FAF9F5]"
                  >
                    <td
                      className={`${compact ? "py-3 ps-2" : "py-3"} font-bold text-[#2E3B35]`}
                    >
                      <span className="block break-words">
                        {row.orderNumber}
                      </span>
                      {compact && (
                        <span className="mt-0.5 block text-[10px] font-medium text-[#79837D]">
                          {row.status} · {row.campaign || t("profit.direct")}
                        </span>
                      )}
                    </td>
                    {!compact && (
                      <td className="py-3 text-[#79837D]">{row.status}</td>
                    )}
                    {!compact && (
                      <td className="py-3 text-[#79837D]">
                        {row.campaign || t("profit.direct")}
                      </td>
                    )}
                    <td className="py-3 text-[#79837D]"><bdi dir="ltr">{row.revenue} {t("orders.currency")}</bdi></td>
                    <td className="py-3 text-[#79837D]"><bdi dir="ltr">{row.totalCost} {t("orders.currency")}</bdi></td>
                    <td
                      className={`py-3 font-extrabold ${profitTone(row.trueProfit)}`}
                    >
                      <bdi dir="ltr">{row.trueProfit} {t("orders.currency")}</bdi>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }}
    />
  );
}

export default function Profitability() {
  const { t, locale } = useLanguage();
  const aiEnabled = isAiUiEnabled();
  const reportQuery = trpc.profitability.report.useQuery();
  const settingsQuery = trpc.profitability.settings.useQuery();
  const accountsQuery = trpc.profitability.metaAccounts.useQuery();
  const campaignLinksQuery = trpc.profitability.campaignLinks.useQuery();
  const productsQuery = trpc.products.list.useQuery(undefined, {
    enabled: (campaignLinksQuery.data?.length ?? 0) > 0,
  });
  const saveSettings = trpc.profitability.saveSettings.useMutation({
    onSuccess: () => {
      toast.success(t("profit.toast.settingsSaved"));
      settingsQuery.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const saveCampaignLinks = trpc.profitability.saveCampaignLinks.useMutation({
    onSuccess: () => {
      toast.success(t("profit.toast.linksSaved"));
      campaignLinksQuery.refetch();
      reportQuery.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const saveAccount = trpc.profitability.saveMetaAccount.useMutation({
    onSuccess: () => {
      toast.success(t("profit.toast.accountSaved"));
      accountsQuery.refetch();
      setEditing(null);
    },
    onError: error => toast.error(error.message),
  });
  const removeAccount = trpc.profitability.removeMetaAccount.useMutation({
    onSuccess: () => {
      toast.success(t("profit.toast.accountDeleted"));
      accountsQuery.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const syncAccount = trpc.profitability.syncMetaAccount.useMutation({
    onSuccess: result => {
      toast.success(
        t("profit.toast.synced", {
          campaigns: formatNumber(locale, result.campaigns),
          insights: formatNumber(locale, result.insights),
        })
      );
      accountsQuery.refetch();
      reportQuery.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const startMetaOAuth = trpc.mediaBuying.startOAuth.useMutation({
    onSuccess: result => {
      window.location.href = result.url;
    },
    onError: error => toast.error(error.message),
  });
  const analyzeCampaigns = trpc.profitability.analyzeCampaigns.useMutation({
    onSuccess: result => {
      setAiResult(result);
      toast.success(
        result.available ? t("profit.ai.ready") : result.reason
      );
    },
    onError: error => toast.error(error.message),
  });
  const [rate, setRate] = useState("0.00");
  const [includePendingOrders, setIncludePendingOrders] = useState(false);
  const [editing, setEditing] = useState<AccountDraft | null>(null);
  const [aiResult, setAiResult] = useState<{
    available: boolean;
    reason?: string;
    dataFreshness?: string;
    insights?: {
      summary: string;
      winners: Array<{ campaign: string; reason: string }>;
      losers: Array<{ campaign: string; reason: string }>;
      actions: string[];
    } | null;
  } | null>(null);
  const [showToken, setShowToken] = useState(false);
  const [campaignDrafts, setCampaignDrafts] = useState<Record<string, string>>(
    {}
  );
  useEffect(() => {
    if (!settingsQuery.data) return;
    setRate(settingsQuery.data.usdToDzdRate);
    setIncludePendingOrders(settingsQuery.data.includePendingOrders);
  }, [settingsQuery.data]);
  useEffect(() => {
    if (!campaignLinksQuery.data) return;
    setCampaignDrafts(
      Object.fromEntries(
        campaignLinksQuery.data.map(row => [
          row.campaignId,
          row.productId ? String(row.productId) : "",
        ])
      )
    );
  }, [campaignLinksQuery.data]);
  const startNew = () => {
    setShowToken(false);
    setEditing({
      externalAccountId: "",
      name: "",
      currency: "USD",
      accessToken: "",
    });
  };
  const submitAccount = () => {
    if (!editing) return;
    saveAccount.mutate({
      ...editing,
      accessToken: editing.accessToken || undefined,
    });
  };
  const submitCampaignLinks = () => {
    const links = (campaignLinksQuery.data ?? []).map(row => ({
      campaignId: row.campaignId,
      productId: campaignDrafts[row.campaignId]
        ? Number(campaignDrafts[row.campaignId])
        : null,
    }));
    saveCampaignLinks.mutate({ links });
  };

  return (
    <div className="max-w-6xl">
      <PageIntro
        eyebrow={t("profit.eyebrow")}
        title={t("profit.title")}
        description={t("profit.desc")}
        action={
          <Button
            type="button"
            onClick={() => startMetaOAuth.mutate()}
            disabled={startMetaOAuth.isPending}
            className="btn-press rounded-xl bg-[var(--brand)] text-white shadow-cta hover:bg-[var(--brand-strong)]"
          >
            {startMetaOAuth.isPending
              ? t("profit.connectMetaPending")
              : t("profit.connectMeta")}
          </Button>
        }
      />

      <section className="relative mb-5 overflow-hidden rounded-[24px] bg-gradient-to-bl from-[var(--brand-strong)] to-[var(--brand)] p-5 text-white shadow-soft sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-[#BFE3D2]">
              {t("profit.actualResult")}
            </p>
            <p className="mt-1 text-xs text-white/60">
              {t("profit.actualDesc")}
            </p>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold">
            {reportQuery.isLoading
              ? t("profit.calculating")
              : t("profit.deliveredOrders", {
                  count: formatNumber(
                    locale,
                    reportQuery.data?.counts.deliveredOrders ?? 0
                  ),
                })}
          </span>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            [
              "profit.kpi.trueProfit",
              reportQuery.data?.totals.trueProfit ?? "0.00",
              "text-[#A8F0C3]",
            ],
            [
              "profit.kpi.revenue",
              reportQuery.data?.totals.revenue ?? "0.00",
              "text-white",
            ],
            [
              "profit.kpi.totalCost",
              reportQuery.data?.totals.totalCost ?? "0.00",
              "text-[#FFD1D1]",
            ],
            [
              "profit.kpi.margin",
              reportQuery.data?.totals.profitMargin ?? "0.00%",
              "text-[#BFE3D2]",
            ],
          ].map(([labelKey, value, color]) => (
            <div key={labelKey} className="rounded-2xl bg-white/10 p-4">
              <p className="text-xs font-bold text-white/60">
                {t(labelKey)}
              </p>
              <p className={`mt-2 text-xl font-black ${color}`}>
                <bdi dir="ltr">
                  {value}{" "}
                  {labelKey !== "profit.kpi.margin"
                    ? t("orders.currency")
                    : ""}
                </bdi>
              </p>
            </div>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-white/5 px-4 py-3 text-xs font-bold text-white/75">
            Ad Spend:{" "}
            <span className="text-white">
              <bdi dir="ltr">
                {reportQuery.data?.totals.adSpend ?? "0.00"}{" "}
                {t("orders.currency")}
              </bdi>
            </span>
          </div>
          <div className="rounded-2xl bg-white/5 px-4 py-3 text-xs font-bold text-white/75">
            CPA:{" "}
            <span className="text-white">
              <bdi dir="ltr">
                {reportQuery.data?.totals.cpa ?? "0.00"}{" "}
                {t("orders.currency")}
              </bdi>
            </span>
          </div>
          <div className="rounded-2xl bg-white/5 px-4 py-3 text-xs font-bold text-white/75">
            ROAS:{" "}
            <span className="text-white">
              {reportQuery.data?.totals.roas ?? "0.00"}
            </span>
          </div>
        </div>
      </section>

      <div className="dash-profit-stack">
      <div className="dash-profit-settings grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="space-y-5">
          <div className="rounded-[24px] border border-[#E7E9E2] bg-white p-5 shadow-soft sm:p-7">
            <p className="text-base font-extrabold text-[#1F2A25]">
              {t("profit.settings.title")}
            </p>
            <p className="mt-1 text-xs leading-6 text-[#79837D]">
              {t("profit.settings.desc")}
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-extrabold text-[#2E3B35]">
                {t("profit.rate.label")}
                <input
                  className={inputClass}
                  inputMode="decimal"
                  value={rate}
                  onChange={event => setRate(event.target.value)}
                  placeholder={t("profit.rate.placeholder")}
                />
                <span className="text-[11px] font-medium text-[#8A938D]">
                  {t("profit.rate.hint")}
                </span>
              </label>
            </div>
            <div className="mt-5 rounded-2xl border border-[#D8E6DD] bg-[var(--brand-soft)] p-4 text-xs leading-6 text-[#4A5F53]">
              <p className="font-extrabold text-[var(--brand-strong)]">
                {t("profit.notice.title")}
              </p>
              <p className="mt-1">
                {t("profit.notice.text")}
              </p>
            </div>
            <div className="mt-5 rounded-2xl border border-[#E7E9E2] bg-[#FAF9F5] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-extrabold text-[#1F2A25]">
                    {t("profit.links.title")}
                  </p>
                  <p className="mt-1 text-[11px] leading-5 text-[#79837D]">
                    {t("profit.links.desc")}
                  </p>
                </div>
                <Button
                  onClick={submitCampaignLinks}
                  disabled={
                    saveCampaignLinks.isPending ||
                    !campaignLinksQuery.data?.length
                  }
                  className="btn-press rounded-lg bg-[var(--brand)] px-4 py-2 text-xs text-white hover:bg-[var(--brand-strong)]"
                >
                  <Save className="ms-1 size-3.5" />
                  {saveCampaignLinks.isPending
                    ? t("settings.profile.saving")
                    : t("profit.links.save")}
                </Button>
              </div>
              {campaignLinksQuery.isLoading ? (
                <p className="mt-4 text-xs text-[#8A938D]">
                  {t("profit.links.loading")}
                </p>
              ) : campaignLinksQuery.data?.length ? (
                <div className="mt-4 max-h-72 space-y-2 overflow-y-auto pe-1">
                  {campaignLinksQuery.data.map(row => (
                    <div
                      key={row.campaignId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7E9E2] bg-white px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-[#2E3B35]">
                          {row.campaignName}
                        </p>
                        <p
                          className="mt-0.5 text-[10px] text-[#8A938D]"
                          dir="ltr"
                        >
                          {row.campaignId}
                        </p>
                      </div>
                      <select
                        aria-label={t("profit.links.selectAria", {
                          name: row.campaignName,
                        })}
                        className="h-9 w-full max-w-[240px] rounded-lg border border-[#E3E1D8] bg-white px-2 text-xs outline-none transition focus:border-[var(--brand)] sm:w-auto"
                        value={campaignDrafts[row.campaignId] ?? ""}
                        onChange={event =>
                          setCampaignDrafts(previous => ({
                            ...previous,
                            [row.campaignId]: event.target.value,
                          }))
                        }
                      >
                        <option value="">{t("profit.links.none")}</option>
                        {(productsQuery.data ?? [])
                          .filter(
                            (product): product is NonNullable<typeof product> =>
                              Boolean(product)
                          )
                          .map(product => (
                            <option key={product.id} value={String(product.id)}>
                              {product.title}
                            </option>
                          ))}
                      </select>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-[#CFD8CF] bg-white p-4 text-center text-[11px] text-[#8A938D]">
                  {t("profit.links.empty")}
                </p>
              )}
            </div>
            <label className="mt-5 flex items-start gap-3 rounded-2xl border border-[#E7E9E2] bg-[#FAF9F5] p-4 text-sm font-bold text-[#2E3B35]">
              <input
                type="checkbox"
                checked={includePendingOrders}
                onChange={event =>
                  setIncludePendingOrders(event.target.checked)
                }
                className="mt-1 accent-[var(--brand)]"
              />
              <span>
                {t("profit.pending.title")}
                <span className="mt-1 block text-[11px] font-medium text-[#8A938D]">
                  {t("profit.pending.desc")}
                </span>
              </span>
            </label>
            <Button
              onClick={() =>
                saveSettings.mutate({
                  usdToDzdRate: rate || "0.00",
                  includePendingOrders,
                })
              }
              disabled={saveSettings.isPending}
              className="btn-press mt-5 rounded-xl bg-[var(--brand)] text-white hover:bg-[var(--brand-strong)]"
            >
              <Save className="ms-2 size-4" />
              {t("profit.saveSettings")}
            </Button>
          </div>

          <div className="rounded-[24px] border border-[#E7E9E2] bg-white p-5 shadow-soft sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-base font-extrabold text-[#1F2A25]">
                  {t("profit.accounts.title")}
                </p>
                <p className="mt-1 text-xs leading-6 text-[#79837D]">
                  {t("profit.accounts.desc")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => startMetaOAuth.mutate()}
                  disabled={startMetaOAuth.isPending}
                  className="btn-press rounded-xl"
                >
                  {startMetaOAuth.isPending
                    ? t("profit.connectMetaPending")
                    : t("profit.accounts.connect")}
                </Button>
                <Button
                  variant="outline"
                  onClick={startNew}
                  className="btn-press rounded-xl"
                >
                  <Plus className="ms-1 size-4" />
                  {t("profit.accounts.addManual")}
                </Button>
              </div>
            </div>
            {accountsQuery.isLoading ? (
              <p className="mt-5 text-sm text-[#79837D]">
                {t("profit.accounts.loading")}
              </p>
            ) : accountsQuery.data?.length ? (
              <div className="mt-5 space-y-3">
                {accountsQuery.data.map(account => (
                  <div
                    key={account.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7E9E2] p-4 transition duration-200 hover:border-[#D8E6DD] hover:shadow-soft"
                  >
                    <div>
                      <p className="font-extrabold text-[#1F2A25]">
                        {account.name}
                      </p>
                      <p className="mt-1 text-xs text-[#79837D]">
                        {account.externalAccountId} · {account.currency} ·{" "}
                        {account.hasToken
                          ? t("profit.accounts.tokenSaved")
                          : t("profit.accounts.noToken")}
                      </p>
                      <p className="mt-1 text-[11px] text-[#8A938D]">
                        {account.lastSyncedAt
                          ? t("profit.accounts.lastSync", {
                              date: new Date(account.lastSyncedAt).toLocaleString(
                                localeToTag(locale)
                              ),
                            })
                          : t("profit.accounts.neverSynced")}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          syncAccount.mutate({
                            id: account.id,
                            dateStart: new Date(Date.now() - 30 * 86400000)
                              .toISOString()
                              .slice(0, 10),
                            dateStop: new Date().toISOString().slice(0, 10),
                          })
                        }
                        disabled={syncAccount.isPending}
                        className="btn-press rounded-lg"
                      >
                        {t("af.sync")}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setShowToken(false);
                          setEditing({
                            id: account.id,
                            externalAccountId: account.externalAccountId,
                            name: account.name,
                            currency: account.currency,
                            accessToken: "",
                          });
                        }}
                        className="btn-press rounded-lg"
                      >
                        {t("delivery.edit")}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => removeAccount.mutate({ id: account.id })}
                        className="btn-press rounded-lg text-[#A63D28]"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-5">
                <EmptyState
                  icon={Link2}
                  title={t("profit.accounts.emptyTitle")}
                  description={t("profit.accounts.emptyDesc")}
                  action={
                    <Button
                      onClick={() => startMetaOAuth.mutate()}
                      disabled={startMetaOAuth.isPending}
                      className="btn-press rounded-xl bg-[var(--brand)] text-white hover:bg-[var(--brand-strong)]"
                    >
                      {startMetaOAuth.isPending
                        ? t("profit.connectMetaPending")
                        : t("profit.accounts.connect")}
                    </Button>
                  }
                />
              </div>
            )}
          </div>
        </section>

        <aside className="space-y-5">
          <div className="rounded-[24px] border border-[#D8E6DD] bg-[var(--brand-soft)] p-5 shadow-soft">
            <p className="text-sm font-extrabold text-[var(--brand-strong)]">
              {t("profit.comps.title")}
            </p>
            <div className="mt-4 space-y-3 text-xs leading-6 text-[#4A5F53]">
              <p>
                <strong>Revenue:</strong> {t("profit.comps.revenue")}
              </p>
              <p>
                <strong>{t("profit.comps.costsLabel")}</strong>{" "}
                {t("profit.comps.costs")}
              </p>
              <p>
                <strong>True Profit:</strong> {t("profit.comps.profit")}
              </p>
            </div>
          </div>
          <div className="rounded-[24px] border border-[#E7E9E2] bg-white p-5 shadow-soft">
            <p className="text-sm font-extrabold text-[#1F2A25]">
              {t("profit.status.title")}
            </p>
            <p className="mt-4 text-xs font-bold text-[#79837D]">
              {accountsQuery.data?.length
                ? t("profit.status.linked", {
                    count: formatNumber(locale, accountsQuery.data.length),
                  })
                : t("profit.status.waiting")}
            </p>
            <p className="mt-3 text-[11px] leading-5 text-[#8A938D]">
              {t("profit.status.note")}
            </p>
            <p className="mt-3 text-[11px] font-bold text-[var(--brand)]">
              {t("profit.status.metaStats", {
                campaigns: formatNumber(
                  locale,
                  reportQuery.data?.meta?.syncedCampaigns ?? 0
                ),
                insights: formatNumber(
                  locale,
                  reportQuery.data?.meta?.syncedInsights ?? 0
                ),
              })}
            </p>
          </div>
        </aside>
      </div>

      <section className="dash-profit-products mt-5 grid gap-5 xl:grid-cols-2">
        <div className="rounded-[24px] border border-[#E7E9E2] bg-white p-5 shadow-soft sm:p-7">
          <p className="text-base font-extrabold text-[#1F2A25]">
            {t("profit.byProduct.title")}
          </p>
          <div className="mt-4">
            {(reportQuery.data?.unassignedAdSpend ?? "0") !== "0.00" && (
              <div className="mb-4 rounded-2xl border border-[#E7E1CF] bg-[#FAF7EF] p-4 text-xs leading-6 text-[#6B5A3E]">
                <p className="font-extrabold text-[#6B5A3E]">
                  {t("profit.unassigned.title", {
                    amount: reportQuery.data?.unassignedAdSpend ?? "0",
                  })}
                </p>
                <p className="mt-1">
                  {t("profit.unassigned.desc")}
                </p>
              </div>
            )}
            <ProfitByProduct rows={reportQuery.data?.byProduct ?? []} />
          </div>
        </div>
        <div className="rounded-[24px] border border-[#E7E9E2] bg-white p-5 shadow-soft sm:p-7">
          <p className="text-base font-extrabold text-[#1F2A25]">
            {t("profit.byCampaign.title")}
          </p>
          <div className="mt-4">
            <ProfitByCampaign rows={reportQuery.data?.byCampaign ?? []} />
          </div>
        </div>
      </section>

      {aiEnabled && (
      <section className="dash-profit-ai mt-5 rounded-[24px] border border-[#D8E6DD] bg-[var(--brand-soft)] p-5 shadow-soft sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-base font-extrabold text-[var(--brand-strong)]">
              {t("profit.ai.title")}
            </p>
            <p className="mt-1 text-xs text-[#4A5F53]">
              {t("profit.ai.desc")}
            </p>
          </div>
          <Button
            onClick={() => analyzeCampaigns.mutate()}
            disabled={analyzeCampaigns.isPending}
            className="btn-press rounded-xl bg-[var(--brand)] text-white shadow-cta hover:bg-[var(--brand-strong)]"
          >
            {analyzeCampaigns.isPending
              ? t("profit.ai.analyzing")
              : t("profit.ai.analyze")}
          </Button>
        </div>
        {aiResult?.available && aiResult.insights ? (
          <div className="mt-5 grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-[#E7E9E2] bg-white p-4 lg:col-span-3">
              <p className="text-sm font-extrabold text-[#1F2A25]">
                {t("profit.ai.summary")}
              </p>
              <p className="mt-2 text-sm leading-7 text-[#4A5F53]">
                {aiResult.insights.summary}
              </p>
              <p className="mt-2 text-[11px] text-[#8A938D]">
                {aiResult.dataFreshness}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E7E9E2] bg-white p-4">
              <p className="text-sm font-extrabold text-[var(--brand)]">
                {t("profit.ai.winners")}
              </p>
              {aiResult.insights.winners.map(item => (
                <p
                  key={item.campaign}
                  className="mt-3 text-xs leading-6 text-[#4A5F53]"
                >
                  <b>{item.campaign}:</b> {item.reason}
                </p>
              ))}
            </div>
            <div className="rounded-2xl border border-[#E7E9E2] bg-white p-4">
              <p className="text-sm font-extrabold text-[#A63D28]">
                {t("profit.ai.losers")}
              </p>
              {aiResult.insights.losers.map(item => (
                <p
                  key={item.campaign}
                  className="mt-3 text-xs leading-6 text-[#4A5F53]"
                >
                  <b>{item.campaign}:</b> {item.reason}
                </p>
              ))}
            </div>
            <div className="rounded-2xl border border-[#E7E9E2] bg-white p-4">
              <p className="text-sm font-extrabold text-[#1F2A25]">
                {t("profit.ai.actions")}
              </p>
              {aiResult.insights.actions.map(action => (
                <p
                  key={action}
                  className="mt-3 text-xs leading-6 text-[#4A5F53]"
                >
                  {action}
                </p>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-5 rounded-2xl border border-dashed border-[#CFD8CF] bg-white p-5 text-center text-xs text-[#8A938D]">
            {aiResult?.reason || t("profit.ai.placeholder")}
          </p>
        )}
      </section>
      )}

      <section className="dash-profit-orders mt-5 rounded-[24px] border border-[#E7E9E2] bg-white p-5 shadow-soft sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-base font-extrabold text-[#1F2A25]">
              {t("profit.orders.title")}
            </p>
            <p className="mt-1 text-xs text-[#8A938D]">
              {t("profit.orders.desc")}
            </p>
          </div>
          <div className="flex gap-2 text-[11px] font-bold text-[#79837D]">
            <span className="rounded-full bg-[#F5F6F2] px-3 py-1">
              {t("profit.orders.returned", {
                count: formatNumber(
                  locale,
                  reportQuery.data?.counts.returnedOrders ?? 0
                ),
              })}
            </span>
            <span className="rounded-full bg-[#F5F6F2] px-3 py-1">
              {t("profit.orders.pending", {
                count: formatNumber(
                  locale,
                  reportQuery.data?.counts.pendingOrders ?? 0
                ),
              })}
            </span>
          </div>
        </div>
        <div className="mt-4">
          <ProfitByOrder rows={reportQuery.data?.byOrder ?? []} />
        </div>
      </section>
      </div>
    </div>
  );
}
