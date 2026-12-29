import type { CSSProperties, ReactNode } from "react";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import type { StorefrontConfig } from "@shared/storefront/storefrontConfig";
import { resolveStorefrontTokens } from "@shared/storefront/themeResolve";

export interface StorefrontTemplateInfo {
  templateKey: string;
  storeName: string;
  config: StorefrontConfig | null;
}

function readServerThemeMeta(): { active: boolean; templateKey: string | null } {
  if (typeof document === "undefined") {
    return { active: false, templateKey: null };
  }
  const meta = document.querySelector('meta[name="sf-theme-active"]');
  if (!meta) return { active: false, templateKey: null };
  const templateKey = meta.getAttribute("data-sf-template")?.trim() || null;
  return { active: true, templateKey };
}

/**
 * Resolve the active storefront template, store name, and published config.
 * Reads `data-sf-template` synchronously from `<meta name="sf-theme-active">`
 * when server-themed (zero extra request/flash), and from
 * `trpc.storefront.publicConfig` otherwise (defaulting to `"modern"`).
 */
export function useStorefrontTemplate(): StorefrontTemplateInfo {
  const [serverMeta] = useState(readServerThemeMeta);
  const query =
    trpc.storefront?.publicConfig?.useQuery?.(undefined, {
      enabled: !serverMeta.active,
      retry: false,
      refetchOnWindowFocus: false,
    }) ?? { data: undefined, isLoading: false };
  const payload = query.data as
    | {
        templateKey?: string;
        storeName?: string;
        config?: StorefrontConfig | null;
      }
    | null
    | undefined;

  if (serverMeta.active) {
    return {
      templateKey: serverMeta.templateKey || payload?.templateKey || "modern",
      storeName: payload?.storeName ?? "",
      config: payload?.config ?? null,
    };
  }

  return {
    templateKey: payload?.templateKey || "modern",
    storeName: payload?.storeName ?? "",
    config: payload?.config ?? null,
  };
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
  const [serverMeta] = useState(readServerThemeMeta);
  const serverThemed = serverMeta.active;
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
