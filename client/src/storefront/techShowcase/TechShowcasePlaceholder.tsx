import { Cpu, LayoutGrid, Package } from "lucide-react";

export type TechShowcasePlaceholderKind = "product" | "category" | "gallery";

export function TechShowcasePlaceholder({
  kind,
  title,
  eyebrow,
  caption,
  compact = false,
  className = "",
}: {
  kind: TechShowcasePlaceholderKind;
  title: string;
  eyebrow?: string;
  caption?: string;
  compact?: boolean;
  className?: string;
}) {
  const Icon =
    kind === "category" ? LayoutGrid : kind === "gallery" ? Package : Cpu;
  const dataAttr =
    kind === "product"
      ? { "data-product-image-placeholder": "true" }
      : kind === "category"
        ? { "data-category-placeholder": "true" }
        : { "data-gallery-empty-placeholder": "true" };

  return (
    <div
      {...dataAttr}
      aria-hidden={kind === "gallery" ? undefined : "true"}
      className={`relative flex size-full flex-col items-center justify-center overflow-hidden bg-[linear-gradient(145deg,var(--sf-color-surface-raised,#0B1220)_0%,#131E35_55%,#1A2947_100%)] text-center text-[var(--sf-color-text-inverted,#FFFFFF)] ${
        compact ? "px-4 py-5" : "px-4 py-6"
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(rgba(148,163,184,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.08) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,color-mix(in_oklab,var(--sf-color-accent,#1D4ED8)_30%,transparent),transparent_58%)]"
      />

      <div className="relative z-10 flex max-w-[92%] flex-col items-center">
        <span
          aria-hidden="true"
          className={`rounded-full bg-[var(--sf-color-accent,#1D4ED8)] ${
            compact ? "mb-2.5 h-0.5 w-8" : "mb-3 h-0.5 w-10"
          }`}
        />
        <span
          aria-hidden="true"
          className={`grid place-items-center rounded-2xl border border-white/15 bg-white/10 backdrop-blur-xs ${
            compact ? "size-11" : "size-12"
          }`}
        >
          <Icon
            className={compact ? "size-5 text-blue-200" : "size-6 text-blue-200"}
            strokeWidth={1.8}
          />
        </span>
        {eyebrow ? (
          <span className="mt-3 text-[10.5px] font-bold tracking-wide text-blue-300">
            {eyebrow}
          </span>
        ) : null}
        <span
          className={`mt-1 line-clamp-2 font-extrabold leading-snug text-white [text-wrap:balance] ${
            compact
              ? "text-[13.5px] sm:text-[14.5px]"
              : "text-[13.5px] sm:text-[15px]"
          }`}
        >
          {title}
        </span>
        {caption ? (
          <span className="mt-1.5 text-[11px] font-medium text-slate-300/80">
            {caption}
          </span>
        ) : null}
      </div>
    </div>
  );
}
