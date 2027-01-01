import { isAiUiEnabled } from "@/lib/runtimeFlags";
import { useLanguage } from "@/i18n/LanguageContext";

export function AiFeatureGate({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  if (isAiUiEnabled()) return <>{children}</>;
  return (
    <section
      data-testid="ai-features-disabled"
      className="mx-auto max-w-xl rounded-[24px] border border-[#E7E9E2] bg-white p-8 text-center shadow-soft"
    >
      <h1 className="text-lg font-extrabold text-[#1F2A25]">
        {t("common.aiGate.title")}
      </h1>
      <p className="mt-2 text-sm leading-7 text-[#79837D]">
        {t("common.aiGate.desc")}
      </p>
    </section>
  );
}
