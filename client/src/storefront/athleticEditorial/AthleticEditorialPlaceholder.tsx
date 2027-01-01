import { LayoutGrid, Package } from "lucide-react";

export type AthleticEditorialPlaceholderKind =
  | "product"
  | "category"
  | "gallery";

export function AthleticEditorialPlaceholder({
  kind,
  title,
  eyebrow,
  caption,
  compact = false,
  className = "",
}: {
  kind: AthleticEditorialPlaceholderKind;
  title: string;
  eyebrow?: string;
  caption?: string;
  compact?: boolean;
  className?: string;
}) {
  const Icon = kind === "category" ? LayoutGrid : Package;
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
      className={`relative flex size-full flex-col items-center justify-center overflow-hidden bg-[linear-gradient(145deg,var(--sf-color-surface-raised,#111111)_0%,#1B1B20_58%,#26262E_100%)] text-center text-[var(--sf-color-text-inverted,#FFFFFF)] ${
        compact ? "px-4 py-5" : "px-4 py-6"
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "repeating-linear-gradient(-45deg, rgba(255,255,255,0.045) 0 1px, transparent 1px 14px)",
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,color-mix(in_oklab,var(--sf-color-accent,#C83214)_24%,transparent),transparent_58%)]"
      />

      <div className="relative z-10 flex max-w-[92%] flex-col items-center">
        <span
          aria-hidden="true"
          className={`rounded-full bg-[var(--sf-color-accent,#C83214)] ${
            compact ? "mb-2.5 h-0.5 w-8" : "mb-3 h-0.5 w-9"
          }`}
        />
        <span
          aria-hidden="true"
          className={`grid place-items-center rounded-xl border border-white/15 bg-white/10 ${
            compact ? "size-11" : "size-12"
          }`}
        >
          <Icon
            className={compact ? "size-5 text-white" : "size-6 text-white"}
            strokeWidth={1.8}
          />
        </span>
        {eyebrow ? (
          <span className="mt-3 text-[10.5px] font-extrabold tracking-wide text-[#FF8B73]">
            {eyebrow}
          </span>
        ) : null}
        <span
          className={`mt-1 line-clamp-2 font-black leading-snug text-white [text-wrap:balance] ${
            compact
              ? "text-[13.5px] sm:text-[14.5px]"
              : "text-[13.5px] sm:text-[15px]"
          }`}
        >
          {title}
        </span>
        {caption ? (
          <span className="mt-1.5 text-[11px] font-medium text-white/65">
            {caption}
          </span>
        ) : null}
      </div>
    </div>
  );
}
