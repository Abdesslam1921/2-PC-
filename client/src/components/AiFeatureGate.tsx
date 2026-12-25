import { isAiUiEnabled } from "@/lib/runtimeFlags";

export function AiFeatureGate({ children }: { children: React.ReactNode }) {
  if (isAiUiEnabled()) return <>{children}</>;
  return (
    <section
      dir="rtl"
      data-testid="ai-features-disabled"
      className="mx-auto max-w-xl rounded-[24px] border border-[#E7E9E2] bg-white p-8 text-center shadow-soft"
    >
      <h1 className="text-lg font-extrabold text-[#1F2A25]">
        ميزات الذكاء الاصطناعي معطلة حاليًا
      </h1>
      <p className="mt-2 text-sm leading-7 text-[#79837D]">
        هذه الميزة غير مفعّلة في هذه النسخة. يمكنك متابعة العمل من بقية أقسام
        لوحة التحكم.
      </p>
    </section>
  );
}
