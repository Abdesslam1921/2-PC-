import type { CSSProperties, ReactNode } from "react";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { resolveStorefrontTokens } from "@shared/storefront/themeResolve";

function readServerThemeHint() {
  if (typeof document === "undefined") return false;
  return Boolean(document.querySelector('meta[name="sf-theme-active"]'));
}

/**
 * Shared storefront theme root for internal (inner) storefront pages.
 *
 * - Published storefront: renders `[data-sf-root][data-sf-skin="inner"]` with
 *   the resolved template + merchant tokens. The same tokens are also injected
 *   server-side in `<head>` so the first paint is already themed (no FOUC).
 * - Legacy store (no published storefront): renders children WITHOUT
 *   `data-sf-root`, keeping every legacy fallback value untouched.
 */
export function StorefrontThemeRoot({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const [serverThemed] = useState(readServerThemeHint);
  const query =
    trpc.storefront?.publicConfig?.useQuery?.(undefined, {
      retry: false,
      refetchOnWindowFocus: false,
    }) ?? { data: undefined, isLoading: false };
  const payload = query.data;
  const hasPublished = Boolean(payload);
  const themed = hasPublished || (serverThemed && payload !== null);

  if (!themed) {
    return className ? <div className={className}>{children}</div> : <>{children}</>;
  }

  const style = hasPublished
    ? ({
        ...resolveStorefrontTokens(
          payload!.templateKey,
          payload!.config?.theme ?? {}
        ),
        fontFamily: "var(--sf-font-body, var(--font-sans))",
      } as CSSProperties)
    : undefined;

  return (
    <div
      data-sf-root
      data-sf-skin="inner"
      style={style}
      className={className}
    >
      {children}
    </div>
  );
}
