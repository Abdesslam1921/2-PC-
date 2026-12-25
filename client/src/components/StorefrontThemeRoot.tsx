import type { CSSProperties, ReactNode } from "react";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { resolveStorefrontTokens } from "@shared/storefront/themeResolve";

function readServerThemeHint() {
  if (typeof document === "undefined") return false;
  return Boolean(document.querySelector('meta[name="sf-theme-active"]'));
}

/**
 * Shared storefront theme root for inner storefront pages.
 *
 * Every storefront page renders inside `[data-sf-root][data-sf-skin="inner"]`.
 * A published storefront uses its resolved template + merchant tokens; an
 * anomalous store without a published version uses the Modern fallback tokens
 * (matching the server's read-only Modern fallback). When the server already
 * injected the theme in `<head>`, the publicConfig query is disabled entirely
 * (the scoped tokens are already live) and no inline style is set, so the
 * first paint keeps the server theme without a flash or an extra request.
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
      enabled: !serverThemed,
      retry: false,
      refetchOnWindowFocus: false,
    }) ?? { data: undefined, isLoading: false };
  const payload = query.data;

  const style = payload
    ? ({
        ...resolveStorefrontTokens(
          payload.templateKey,
          payload.config?.theme ?? {}
        ),
        fontFamily: "var(--sf-font-body, var(--font-sans))",
      } as CSSProperties)
    : serverThemed && payload === undefined
      ? undefined
      : ({
          ...resolveStorefrontTokens("modern", {}),
          fontFamily: "var(--sf-font-body, var(--font-sans))",
        } as CSSProperties);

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
