import type { CSSProperties } from "react";
import { ArrowLeft, Cpu } from "lucide-react";
import { sectionIcon } from "@/storefront/sectionIcons";
import {
  isSafeCtaHref,
  type StorefrontSection,
} from "@shared/storefront/storefrontConfig";
import { scrollToTechTarget, str, TECH_WRAP } from "./types";

const BENTO_SLOTS = [
  {
    span: "md:col-span-7",
    surface:
      "relative overflow-hidden border border-[#1E293B] bg-[linear-gradient(145deg,#0B1220_0%,#111D35_60%,#162849_100%)] text-white",
    iconBox: "border-white/15 bg-white/10 text-blue-200",
    title: "text-white",
    text: "text-slate-300",
    cta: "bg-white text-[#0B1220] hover:bg-blue-50",
    dark: true,
  },
  {
    span: "md:col-span-5",
    surface:
      "border border-[#BFDBFE] bg-[var(--sf-color-accent-soft,#EFF6FF)] text-[var(--sf-color-text,#0B1220)]",
    iconBox:
      "border-[#BFDBFE] bg-white text-[var(--sf-color-accent,#1D4ED8)] shadow-xs",
    title: "text-[var(--sf-color-text,#0B1220)]",
    text: "text-[var(--sf-color-text-muted,#475569)]",
    cta: "bg-[var(--sf-color-accent,#1D4ED8)] text-white hover:opacity-90",
    dark: false,
  },
  {
    span: "md:col-span-5",
    surface:
      "border border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-surface,#FFFFFF)] text-[var(--sf-color-text,#0B1220)]",
    iconBox:
      "border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-surface-muted,#E8EDF5)] text-[var(--sf-color-text,#0B1220)]",
    title: "text-[var(--sf-color-text,#0B1220)]",
    text: "text-[var(--sf-color-text-muted,#475569)]",
    cta: "bg-[var(--sf-color-primary,#0B1220)] text-white hover:bg-[var(--sf-color-primary-hover,#1E293B)]",
    dark: false,
  },
  {
    span: "md:col-span-7",
    surface:
      "border border-[#CBD5E1] bg-[var(--sf-color-surface-muted,#E8EDF5)] text-[var(--sf-color-text,#0B1220)]",
    iconBox:
      "border-white bg-white text-[var(--sf-color-accent,#1D4ED8)] shadow-xs",
    title: "text-[var(--sf-color-text,#0B1220)]",
    text: "text-[var(--sf-color-text-muted,#475569)]",
    cta: "bg-[var(--sf-color-primary,#0B1220)] text-white hover:bg-[var(--sf-color-primary-hover,#1E293B)]",
    dark: false,
  },
] as const;

export function TechShowcaseBento({
  section,
  onNavigate,
  style,
}: {
  section: StorefrontSection;
  onNavigate: (href: string) => void;
  style?: CSSProperties;
}) {
  const items = section.items ?? [];
  if (items.length === 0) return null;

  const title = str(section.settings.title, "تجربة شراء تقنية واضحة").trim();
  const subtitle = str(section.settings.subtitle).trim();

  const handleCta = (href: string) => {
    const clean = href.trim();
    if (!clean || !isSafeCtaHref(clean)) return;
    if (clean.startsWith("#")) {
      scrollToTechTarget(clean.slice(1));
      return;
    }
    if (clean.startsWith("/")) {
      onNavigate(clean);
      return;
    }
    window.open(clean, "_blank", "noopener,noreferrer");
  };

  return (
    <section
      id="tech-bento"
      style={style}
      className="bg-[var(--sf-color-background,#F4F6FA)] py-7 sm:py-12 lg:py-16"
    >
      <div className={TECH_WRAP}>
        {title || subtitle ? (
          <div className="mb-4 sm:mb-7">
            {title ? (
              <h2 className="text-[22px] font-black tracking-tight text-[var(--sf-color-text,#0B1220)] sm:text-[32px]">
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className="mt-1 text-[13px] font-medium text-[var(--sf-color-text-muted,#475569)] sm:text-[13.5px]">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}

        <div
          data-tech-bento="true"
          className="grid grid-cols-1 gap-3 md:grid-cols-12 md:gap-5"
        >
          {items.map((item, idx) => {
            const slot =
              idx < BENTO_SLOTS.length
                ? BENTO_SLOTS[idx]
                : {
                    ...BENTO_SLOTS[2],
                    span: "md:col-span-6",
                  };
            const Icon = sectionIcon(item.icon, Cpu);
            const ctaLabel = str(item.ctaLabel).trim();
            const ctaHref = str(item.ctaHref).trim();

            return (
              <article
                key={item.id}
                data-bento-slot={idx}
                className={`flex min-h-0 flex-col justify-between rounded-2xl p-4 transition-transform duration-200 hover:-translate-y-0.5 sm:p-6 md:min-h-[188px] lg:p-7 ${slot.span} ${slot.surface}`}
              >
                {slot.dark ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        backgroundImage:
                          "linear-gradient(rgba(148,163,184,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.07) 1px, transparent 1px)",
                        backgroundSize: "24px 24px",
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(29,78,216,0.34),transparent_56%)]"
                    />
                  </>
                ) : null}

                <div className="relative z-10">
                  <span
                    className={`grid size-9 place-items-center rounded-xl border sm:size-11 ${slot.iconBox}`}
                  >
                    <Icon className="size-4 sm:size-5" strokeWidth={1.9} />
                  </span>
                  <h3
                    className={`mt-3 text-[16.5px] font-black leading-snug tracking-tight sm:mt-4 sm:text-[20px] ${slot.title}`}
                  >
                    {item.name}
                  </h3>
                  {item.text ? (
                    <p
                      className={`mt-1.5 max-w-xl text-[13px] leading-6 sm:text-[13.5px] sm:leading-7 ${slot.text}`}
                    >
                      {item.text}
                    </p>
                  ) : null}
                </div>

                {ctaLabel && ctaHref ? (
                  <div className="relative z-10 mt-3.5 sm:mt-5">
                    <button
                      type="button"
                      onClick={() => handleCta(ctaHref)}
                      className={`btn-press inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-[12px] font-bold transition active:scale-[0.98] sm:min-h-10 sm:px-5 sm:text-[12.5px] ${slot.cta}`}
                    >
                      <span>{ctaLabel}</span>
                      <ArrowLeft className="size-3.5" strokeWidth={2.2} />
                    </button>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
