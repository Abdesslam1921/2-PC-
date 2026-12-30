import type { CSSProperties } from "react";
import { Banknote, RotateCcw, ShieldCheck, Truck } from "lucide-react";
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
  const items = section.items ?? [];
  if (!section.enabled || items.length === 0) return null;

  const title = str(section.settings.title, "مزايا المتجر").trim();

  return (
    <section
      id="showcase-benefits"
      style={style}
      className="bg-[var(--sf-color-background,#F6F6F4)] py-6 sm:py-9"
    >
      <div className={SHOWCASE_WRAP}>
        {title ? (
          <h2 className="mb-4 text-[18px] font-bold tracking-tight text-[var(--sf-color-text,#18181B)] sm:mb-6 sm:text-[22px]">
            {title}
          </h2>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4">
          {items.map((item, idx) => {
            const Icon = sectionIcon(item.icon, DEFAULT_ICONS[idx % 4]);
            return (
              <div
                key={item.id}
                style={item.bg ? { backgroundColor: item.bg } : undefined}
                className="flex items-start gap-3 rounded-[14px] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] p-4"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-[var(--sf-color-accent-soft,#E6F2F0)] text-[var(--sf-color-primary,#0F5C54)]">
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[14px] font-bold text-[var(--sf-color-text,#18181B)]">
                    {item.name}
                  </h3>
                  {item.text ? (
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--sf-color-text-muted,#63636B)]">
                      {item.text}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
