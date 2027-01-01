import { AIChatBox, type Message } from "@/components/AIChatBox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  ShieldCheck,
  LockKeyhole,
  RefreshCw,
  WandSparkles,
  Eye,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLanguage } from "@/i18n/LanguageContext";
import { localeToTag } from "@/i18n/locales";
import { formatNumber } from "@/i18n/format";

export default function MediaBuying() {
  const { t, locale } = useLanguage();
  const auth = useAuth();
  const [messages, setMessages] = useState<Message[]>(() => [
    { role: "system", content: "AI Media Buying" },
    { role: "assistant", content: t("media.starter") },
  ]);
  const [executionApproved, setExecutionApproved] = useState(false);
  const [draft, setDraft] = useState<any>(null);
  const accountsQuery = trpc.profitability.metaAccounts.useQuery(undefined, {
    enabled: auth.isAuthenticated,
    retry: false,
  });
  const preview = trpc.mediaBuying.preview.useMutation({
    onSuccess: setDraft,
    onError: error => toast.error(error.message),
  });
  const startOAuth = trpc.mediaBuying.startOAuth.useMutation({
    onSuccess: ({ url }) => {
      window.location.href = url;
    },
    onError: error => {
      toast.error(
        auth.isAuthenticated
          ? error.message
          : t("media.error.sessionExpired")
      );
      if (!auth.isAuthenticated) window.location.href = "/login";
    },
  });
  const handleMetaConnect = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (auth.loading) return;
    if (!auth.isAuthenticated) {
      toast.error(
        t("media.error.loginFirst")
      );
      window.location.href = "/login";
      return;
    }
    if (hasConnectedMetaAccount)
      toast.info(t("media.info.reauth"));
    startOAuth.mutate();
  };
  const [executionDetails, setExecutionDetails] = useState({
    pageId: "",
    imageHash: "",
    destinationUrl: "",
    targetingJson: '{"geo_locations":{"countries":["DZ"]}}',
    optimizationGoal: "LINK_CLICKS",
    billingEvent: "IMPRESSIONS",
    confirmationPhrase: "",
  });
  const execute = trpc.mediaBuying.execute.useMutation({
    onSuccess: result =>
      toast.success(
        t("media.toast.campaignCreated", { status: result.deliveryStatus })
      ),
    onError: error => toast.error(error.message),
  });
  const ask = trpc.mediaBuying.ask.useMutation({
    onSuccess: content =>
      setMessages(current => [...current, { role: "assistant", content }]),
    onError: error => toast.error(error.message),
  });
  const handleSend = (content: string) => {
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next);
    ask.mutate({
      messages: next
        .filter(message => message.role !== "system")
        .map(message => ({
          role: message.role as "user" | "assistant",
          content: message.content,
        })),
    });
  };
  const handlePreview = () =>
    preview.mutate({
      messages: messages
        .filter(message => message.role !== "system")
        .map(message => ({
          role: message.role as "user" | "assistant",
          content: message.content,
        })),
    });
  const selectedAccountId = accountsQuery.data?.[0]?.id;
  const hasConnectedMetaAccount = Boolean(accountsQuery.data?.length);
  const canExecute = Boolean(
    executionApproved &&
    draft &&
    selectedAccountId &&
    executionDetails.pageId &&
    executionDetails.imageHash &&
    executionDetails.destinationUrl &&
    executionDetails.confirmationPhrase === t("media.preview.confirmPhrase")
  );
  const handleExecute = () => {
    if (!draft || !selectedAccountId) return;
    execute.mutate({
      accountId: selectedAccountId,
      draft,
      ...executionDetails,
    });
  };
  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold tracking-wide text-[var(--brand)]">
            {t("media.eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-[#1F2A25]">
            {t("media.title")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-[#79837D]">
            {t("media.desc")}
          </p>
        </div>
        <Badge className="rounded-full border border-[#D8E6DD] bg-[var(--brand-soft)] px-4 py-2 text-[var(--brand)] hover:bg-[var(--brand-soft)]">
          <WandSparkles className="ms-2 size-4" />
          {t("media.badge")}
        </Badge>
      </div>

      <div className="mb-5 grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[#D8E6DD] bg-[var(--brand-soft)] p-4 shadow-soft">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--brand-strong)]">
            <ShieldCheck className="size-4 text-[var(--brand)]" />
            {t("media.consent.title")}
          </div>
          <p className="mt-2 text-xs leading-6 text-[#4A5F53]">
            {t("media.consent.desc")}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E9E2] bg-white p-4 shadow-soft transition-shadow duration-200 hover:shadow-lift">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#1F2A25]">
            <LockKeyhole className="size-4 text-[var(--brand)]" />
            {t("media.mcp.title")}
          </div>
          <p className="mt-2 text-xs leading-6 text-[#79837D]">
            {t("media.mcp.desc")}
          </p>
          <Button
            type="button"
            variant="link"
            className="btn-press mt-1 h-auto p-0 text-xs font-bold text-[var(--brand)]"
            onClick={handleMetaConnect}
            disabled={startOAuth.isPending || auth.loading}
          >
            {auth.loading
              ? t("media.mcp.checking")
              : startOAuth.isPending
                ? t("media.mcp.opening")
                : hasConnectedMetaAccount
                  ? t("media.mcp.reconnect")
                  : auth.isAuthenticated
                    ? t("media.mcp.connect")
                    : t("media.mcp.loginToConnect")}
          </Button>
        </div>
        <div className="rounded-2xl border border-[#E7E9E2] bg-white p-4 shadow-soft transition-shadow duration-200 hover:shadow-lift">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#1F2A25]">
            <RefreshCw className="size-4 text-[var(--brand)]" />
            {t("media.accounts.title")}
          </div>
          <p className="mt-2 text-xs leading-6 text-[#79837D]">
            {accountsQuery.data?.length
              ? t("media.accounts.saved", {
                  count: formatNumber(locale, accountsQuery.data.length),
                  names: accountsQuery.data
                    .map(account => account.name)
                    .join(t("af.itemsSeparator")),
                })
              : t("media.accounts.none")}
          </p>
          <Button
            variant="link"
            className="btn-press mt-1 h-auto p-0 text-xs font-bold text-[var(--brand)]"
            onClick={() => (window.location.href = "/profitability")}
          >
            {t("media.accounts.manage")}
          </Button>
        </div>
      </div>

      <div className="mb-5 rounded-2xl border border-[#F3DFC4] bg-[var(--warm-soft)] p-4 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-[#8A5A1E]">
              {t("media.gate.title")}
            </p>
            <p className="mt-1 text-xs leading-6 text-[#9A7440]">
              {t("media.gate.desc")}
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs font-bold text-[#8A5A1E]">
            <input
              type="checkbox"
              checked={executionApproved}
              onChange={event => setExecutionApproved(event.target.checked)}
              className="accent-[var(--warm)]"
            />
            {t("media.gate.approve")}
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            disabled={
              !executionApproved || preview.isPending || messages.length < 2
            }
            variant="outline"
            className="btn-press rounded-xl"
            onClick={handlePreview}
          >
            <Eye className="ms-2 size-4" />
            {preview.isPending
              ? t("media.gate.previewPending")
              : t("media.gate.preview")}
          </Button>
          <Button
            disabled
            className="rounded-xl bg-[var(--warm)] text-white shadow-warm"
          >
            {t("media.gate.createDisabled")}
          </Button>
        </div>
      </div>

      {draft && (
        <div
          className="mb-5 animate-fade-up rounded-[24px] border border-[#D8E6DD] bg-white p-5 shadow-soft"
          data-testid="campaign-preview"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--brand-strong)]">
                <CheckCircle2 className="size-4 text-[var(--brand)]" />
                {t("media.preview.title")}
              </div>
              <h2 className="mt-2 text-xl font-extrabold text-[#1F2A25]">
                {draft.name || t("media.preview.unnamed")}
              </h2>
            </div>
            <Badge className="rounded-full bg-[var(--brand-soft)] text-[var(--brand)] hover:bg-[var(--brand-soft)]">
              {draft.objective || "N/A"}
            </Badge>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-[#F5F6F2] p-3">
              <p className="text-[11px] text-[#8A938D]">
                {t("media.preview.buyingType")}
              </p>
              <p className="mt-1 font-bold text-[#1F2A25]">
                {draft.buyingType || "N/A"}
              </p>
            </div>
            <div className="rounded-xl bg-[#F5F6F2] p-3">
              <p className="text-[11px] text-[#8A938D]">
                {t("media.preview.dailyBudget")}
              </p>
              <p className="mt-1 font-bold text-[#1F2A25]">
                {draft.dailyBudgetDzd == null ? (
                  "N/A"
                ) : (
                  <bdi dir="ltr">
                    {draft.dailyBudgetDzd.toLocaleString(localeToTag(locale))}{" "}
                    {t("orders.currency")}
                  </bdi>
                )}
              </p>
            </div>
            <div className="rounded-xl bg-[#F5F6F2] p-3">
              <p className="text-[11px] text-[#8A938D]">
                {t("media.preview.budgetMode")}
              </p>
              <p className="mt-1 font-bold text-[#1F2A25]">
                {draft.budgetMode || "N/A"}
              </p>
            </div>
            <div className="rounded-xl bg-[#F5F6F2] p-3">
              <p className="text-[11px] text-[#8A938D]">
                {t("media.preview.adSets")}
              </p>
              <p className="mt-1 font-bold text-[#1F2A25]">
                {formatNumber(locale, draft.adSets?.length ?? 0)}
              </p>
            </div>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div>
              <p className="text-xs font-extrabold text-[#2E3B35]">
                {t("media.preview.audience")}
              </p>
              <p className="mt-1 text-sm leading-6 text-[#79837D]">
                {draft.audience || "N/A"}
              </p>
            </div>
            <div>
              <p className="text-xs font-extrabold text-[#2E3B35]">
                {t("media.preview.missing")}
              </p>
              {draft.missingInputs?.length ? (
                <ul className="mt-1 space-y-1 text-sm text-[#9A7440]">
                  {draft.missingInputs.map((item: string) => (
                    <li key={item} className="flex gap-2">
                      <AlertTriangle className="mt-1 size-3 shrink-0 text-[var(--warm)]" />
                      {item}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-[var(--brand)]">
                  {t("media.preview.noMissing")}
                </p>
              )}
            </div>
            <div className="mt-5 border-t border-[#ECEEE6] pt-5 lg:col-span-2">
              <p className="text-sm font-extrabold text-[#1F2A25]">
                {t("media.preview.metaDataTitle")}
              </p>
              <p className="mt-1 text-xs leading-6 text-[#79837D]">
                {t("media.preview.metaDataDesc")}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Input
                  aria-label={t("media.preview.pageId")}
                  placeholder={t("media.preview.pageId")}
                  value={executionDetails.pageId}
                  onChange={event =>
                    setExecutionDetails(current => ({
                      ...current,
                      pageId: event.target.value,
                    }))
                  }
                />
                <Input
                  aria-label={t("media.preview.imageHash")}
                  placeholder={t("media.preview.imageHash")}
                  value={executionDetails.imageHash}
                  onChange={event =>
                    setExecutionDetails(current => ({
                      ...current,
                      imageHash: event.target.value,
                    }))
                  }
                />
                <Input
                  aria-label={t("media.preview.destination")}
                  placeholder="https://example.com/product"
                  value={executionDetails.destinationUrl}
                  onChange={event =>
                    setExecutionDetails(current => ({
                      ...current,
                      destinationUrl: event.target.value,
                    }))
                  }
                />
                <Input
                  aria-label={t("media.preview.optimizationGoal")}
                  placeholder={t("media.preview.optimizationGoal")}
                  value={executionDetails.optimizationGoal}
                  onChange={event =>
                    setExecutionDetails(current => ({
                      ...current,
                      optimizationGoal: event.target.value,
                    }))
                  }
                />
              </div>
              <textarea
                aria-label={t("media.preview.targetingJson")}
                className="mt-3 min-h-24 w-full rounded-xl border border-[#E3E1D8] bg-white p-3 text-start text-xs outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[var(--brand)]/10"
                value={executionDetails.targetingJson}
                onChange={event =>
                  setExecutionDetails(current => ({
                    ...current,
                    targetingJson: event.target.value,
                  }))
                }
              />
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Input
                  aria-label={t("media.preview.confirmAria")}
                  placeholder={t("media.preview.confirmPlaceholder")}
                  value={executionDetails.confirmationPhrase}
                  onChange={event =>
                    setExecutionDetails(current => ({
                      ...current,
                      confirmationPhrase: event.target.value,
                    }))
                  }
                />
                <Button
                  disabled={!canExecute || execute.isPending}
                  onClick={handleExecute}
                  className="btn-press shrink-0 rounded-xl bg-[var(--warm)] text-white shadow-warm"
                >
                  {execute.isPending
                    ? t("media.preview.creating")
                    : t("media.preview.execute")}
                </Button>
              </div>
              {!selectedAccountId && (
                <p className="mt-2 text-xs font-bold text-[#8A5A1E]">
                  {t("media.preview.connectFirst")}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="rounded-[24px] border border-[#E7E9E2] bg-white p-3 shadow-soft sm:p-5">
        <AIChatBox
          messages={messages}
          onSendMessage={handleSend}
          isLoading={ask.isPending}
          height="min(68vh, 720px)"
          placeholder={t("media.chat.placeholder")}
          emptyStateMessage={t("media.chat.empty")}
          suggestedPrompts={[
            t("media.chat.prompt1"),
            t("media.chat.prompt2"),
            t("media.chat.prompt3"),
          ]}
        />
      </div>
    </div>
  );
}
