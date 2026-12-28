import type { CSSProperties } from "react";
import { Banknote, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { benefitRows } from "@/storefront/sectionData";
import { sectionIcon } from "@/storefront/sectionIcons";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { SHOWCASE_WRAP, str } from "./types";

const DEFAULT_ICONS = [Truck, Banknote, RotateCcw, ShieldCheck];

export function ShowcaseBenefits({
  section,
  style,
}: {
  section: StorefrontSection;
  style?: CSSProperties;
}) {
  const title = str(section.settings.title, "لماذا تختارنا");
  const rows = benefitRows(section, [
    ["01", "توصيل سريع", "شحن موثوق إلى جميع الولايات."],
    ["02", "أسعار مناسبة", "قيمة حقيقية وعروض واضحة."],
    ["03", "إرجاع مريح", "استبدال أو إرجاع سهل خلال 7 أيام."],
    ["04", "جودة مضمونة", "منتجات مفحوصة بعناية قبل الشحن."],
  ]);

  return (
    <section
      id="showcase-benefits"
      style={style}
      className="bg-[var(--sf-color-background,#FFFFFF)] py-12 sm:py-16"
    >
      <div className={SHOWCASE_WRAP}>
        <div className="mb-10 flex flex-col items-center text-center">
          <span
            aria-hidden="true"
            className="h-14 w-3 rounded-full bg-[var(--sf-color-primary,#D62828)]"
          />
          {title ? (
            <h2 className="mt-4 text-[18px] font-black tracking-tight text-[var(--sf-color-text,#0F172A)] sm:text-[22px]">
              {title}
            </h2>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {rows.map((row, idx) => {
            const Icon = sectionIcon(row.icon, DEFAULT_ICONS[idx % 4]);
            return (
              <div
                key={row.id}
                style={row.bg ? { backgroundColor: row.bg } : undefined}
                className="flex flex-col items-center rounded-[var(--sf-radius-lg,20px)] px-4 py-6 text-center transition hover:bg-[var(--sf-color-surface-muted,#EDF2F4)]"
              >
                <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-[var(--sf-color-surface-muted,#EDF2F4)] text-[var(--sf-color-primary,#D62828)]">
                  <Icon className="size-7" />
                </span>
                <h3 className="text-[17px] font-black text-[var(--sf-color-text,#0F172A)]">
                  {row.title}
                </h3>
                <p className="mt-2 max-w-[26ch] text-[13px] leading-7 text-[var(--sf-color-text-muted,#475569)]">
                  {row.text}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
