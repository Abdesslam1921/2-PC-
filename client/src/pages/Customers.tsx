import { EmptyState } from "@/components/EmptyState";
import { PageIntro, PresentationNotice } from "@/components/PageIntro";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/i18n/LanguageContext";
import { Download, Search, UserRoundPlus, UsersRound } from "lucide-react";
import { toast } from "sonner";

export default function Customers() {
  const { t } = useLanguage();
  return (
    <div>
      <PageIntro
        eyebrow={t("customers.eyebrow")}
        title={t("customers.title")}
        description={t("customers.description")}
        action={
          <Button
            variant="outline"
            onClick={() => toast.info(t("customers.toast.exportEmpty"))}
            className="btn-press h-11 rounded-xl border-[#E3E1D8] bg-white px-5 font-bold text-[#41564B] hover:border-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
          >
            <Download className="ms-2 size-4" />
            {t("customers.export")}
          </Button>
        }
      />
      <PresentationNotice />
      <div className="mb-5 rounded-[20px] border border-[#E7E9E2] bg-white p-3 shadow-soft">
        <label className="flex h-11 w-full items-center gap-2 rounded-xl border border-transparent bg-[#F5F6F2] px-3 text-[#8A938D] transition duration-200 focus-within:border-[var(--brand)] focus-within:bg-white focus-within:ring-4 focus-within:ring-[var(--brand)]/10 sm:max-w-sm">
          <Search className="size-4 shrink-0" />
          <input
            className="w-full bg-transparent text-sm text-[#1F2A25] outline-none placeholder:text-[#9AA39C]"
            placeholder={t("customers.searchPlaceholder")}
            aria-label={t("customers.searchPlaceholder")}
          />
        </label>
      </div>
      <EmptyState
        icon={UsersRound}
        title={t("customers.empty.title")}
        description={t("customers.empty.description")}
        action={
          <Button
            onClick={() => toast.info(t("customers.toast.profilesInfo"))}
            className="btn-press h-11 rounded-xl bg-[var(--brand)] px-5 font-bold text-white shadow-cta hover:bg-[var(--brand-strong)]"
          >
            <UserRoundPlus className="ms-2 size-4" />
            {t("customers.importProfiles")}
          </Button>
        }
      />
    </div>
  );
}
