import type { ReactNode } from "react";
import { Phone } from "lucide-react";

export function EntityCard({
  children,
  selected = false,
  className = "",
  testId,
}: {
  children: ReactNode;
  selected?: boolean;
  className?: string;
  testId?: string;
}) {
  return (
    <article
      data-testid={testId}
      className={`rounded-[20px] border bg-white p-4 shadow-soft transition-colors ${
        selected
          ? "border-[var(--brand)] bg-[#FBFDFC]"
          : "border-[#E7E9E2]"
      } ${className}`}
    >
      {children}
    </article>
  );
}

export function PhoneLink({
  phone,
  ariaLabel,
  className = "",
  compact = false,
}: {
  phone: string;
  ariaLabel?: string;
  className?: string;
  compact?: boolean;
}) {
  const href = `tel:${phone.replace(/[^\d+]/g, "")}`;
  return (
    <a
      href={href}
      dir="ltr"
      aria-label={ariaLabel ?? phone}
      className={`inline-flex min-h-11 items-center gap-1.5 font-bold text-[#3F5C52] underline-offset-2 hover:text-[var(--brand)] hover:underline ${
        compact ? "text-[11px]" : "text-xs"
      } ${className}`}
    >
      <Phone className="size-3.5 shrink-0 text-[var(--brand)]" />
      {phone}
    </a>
  );
}
