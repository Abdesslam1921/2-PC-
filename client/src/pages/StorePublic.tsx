import { trpc } from "@/lib/trpc";
import { StorePublicSettingsProvider } from "@/storefront/StorePublicSettingsContext";
import { resolveStorefrontTokens } from "@shared/storefront/themeResolve";
import { DEFAULT_MODERN_CONFIG } from "@shared/storefront/storefrontConfig";
import { lazy, Suspense } from "react";
import { Loader2 } from "lucide-react";
import type { CSSProperties } from "react";

/**
 * Public storefront entry.
 *
 * Every store renders an approved template (Modern is the safe fallback for an
 * anomalous store with no published version — the server resolves that as a
 * read-only Modern payload). Each template is lazy-loaded so a visit ships only
 * the active template's chunk, never all four.
 */
const ModernStorefront = lazy(() =>
  import("@/storefront/ModernStorefront").then(module => ({
    default: module.ModernStorefront,
  }))
);
const MinimalStorefront = lazy(() =>
  import("@/storefront/MinimalStorefront").then(module => ({
    default: module.MinimalStorefront,
  }))
);
const BoldStorefront = lazy(() =>
  import("@/storefront/BoldStorefront").then(module => ({
    default: module.BoldStorefront,
  }))
);
const BoutiqueStorefront = lazy(() =>
  import("@/storefront/BoutiqueStorefront").then(module => ({
    default: module.BoutiqueStorefront,
  }))
);
const ShowcaseStorefront = lazy(() =>
  import("@/storefront/ShowcaseStorefront").then(module => ({
    default: module.ShowcaseStorefront,
  }))
);
const LuxuryMinimalStorefront = lazy(() =>
  import("@/storefront/LuxuryMinimalStorefront").then(module => ({
    default: module.LuxuryMinimalStorefront,
  }))
);
const AthleticEditorialStorefront = lazy(() =>
  import("@/storefront/AthleticEditorialStorefront").then(module => ({
    default: module.AthleticEditorialStorefront,
  }))
);
const TechShowcaseStorefront = lazy(() =>
  import("@/storefront/TechShowcaseStorefront").then(module => ({
    default: module.TechShowcaseStorefront,
  }))
);

function StorefrontFallback() {
  return (
    <div className="grid min-h-screen place-items-center bg-[#FFFCF6]">
      <Loader2 className="size-8 animate-spin text-[#0F766E]" />
    </div>
  );
}

export default function StorePublic() {
  const query = trpc.storefront.publicConfig.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });

  if (query.isLoading) return <StorefrontFallback />;

  const payload = query.data;
  const config = payload?.config ?? DEFAULT_MODERN_CONFIG;
  const templateKey = payload?.templateKey ?? "modern";
  const name = payload?.storeName || "المتجر";
  const themeStyle = {
    ...resolveStorefrontTokens(templateKey, config.theme ?? {}),
    fontFamily: "var(--sf-font-heading, revert-layer)",
  } as CSSProperties;

  let template = null;
  if (templateKey === "minimal") {
    template = <MinimalStorefront config={config} storeName={name} />;
  } else if (templateKey === "bold") {
    template = <BoldStorefront config={config} storeName={name} />;
  } else if (templateKey === "boutique") {
    template = <BoutiqueStorefront config={config} storeName={name} />;
  } else if (templateKey === "showcase") {
    template = <ShowcaseStorefront config={config} storeName={name} />;
  } else if (templateKey === "luxury-minimal") {
    template = <LuxuryMinimalStorefront config={config} storeName={name} />;
  } else if (templateKey === "athletic-editorial") {
    template = <AthleticEditorialStorefront config={config} storeName={name} />;
  } else if (templateKey === "tech-showcase") {
    template = <TechShowcaseStorefront config={config} storeName={name} />;
  } else {
    template = <ModernStorefront config={config} storeName={name} />;
  }

  return (
    <Suspense fallback={<StorefrontFallback />}>
      <StorePublicSettingsProvider>
        <div data-sf-root style={themeStyle}>
          {template}
        </div>
      </StorePublicSettingsProvider>
    </Suspense>
  );
}
