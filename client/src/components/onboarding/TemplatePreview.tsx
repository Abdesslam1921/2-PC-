import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ModernStorefront } from "@/storefront/ModernStorefront";
import { MinimalStorefront } from "@/storefront/MinimalStorefront";
import { BoldStorefront } from "@/storefront/BoldStorefront";
import { BoutiqueStorefront } from "@/storefront/BoutiqueStorefront";
import { ShowcaseStorefront } from "@/storefront/ShowcaseStorefront";
import { LuxuryMinimalStorefront } from "@/storefront/LuxuryMinimalStorefront";
import { resolveStorefrontTokens } from "@shared/storefront/themeResolve";
import {
  TEMPLATE_DEFAULT_CONFIGS,
  type StorefrontConfig,
  type StorefrontTemplateKey,
} from "@shared/storefront/storefrontConfig";

const PREVIEW_WIDTH = 1280;
const PREVIEW_HEIGHT = 170;

function TemplateSurface({
  templateKey,
  config,
  storeName,
}: {
  templateKey: StorefrontTemplateKey;
  config: StorefrontConfig;
  storeName: string;
}) {
  if (templateKey === "minimal") {
    return <MinimalStorefront config={config} storeName={storeName} />;
  }
  if (templateKey === "bold") {
    return <BoldStorefront config={config} storeName={storeName} />;
  }
  if (templateKey === "boutique") {
    return <BoutiqueStorefront config={config} storeName={storeName} />;
  }
  if (templateKey === "showcase") {
    return <ShowcaseStorefront config={config} storeName={storeName} allowDemo />;
  }
  if (templateKey === "luxury-minimal") {
    return (
      <LuxuryMinimalStorefront
        config={config}
        storeName={storeName}
        allowDemo
      />
    );
  }
  return <ModernStorefront config={config} storeName={storeName} />;
}

export default function TemplatePreview({
  templateKey,
  storeName,
}: {
  templateKey: StorefrontTemplateKey;
  storeName?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.25);
  const config = TEMPLATE_DEFAULT_CONFIGS[templateKey] as StorefrontConfig;

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      if (width > 0) setScale(width / PREVIEW_WIDTH);
    };
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const themeStyle = useMemo(
    () =>
      ({
        ...resolveStorefrontTokens(templateKey, config.theme ?? {}),
        fontFamily: "var(--sf-font-heading, revert-layer)",
      }) as CSSProperties,
    [templateKey, config]
  );

  return (
    <div ref={boxRef} dir="rtl" className="onb-template-preview" aria-hidden="true">
      <div
        data-sf-root
        style={{
          ...themeStyle,
          width: PREVIEW_WIDTH,
          height: PREVIEW_HEIGHT / Math.max(scale, 0.05),
          transform: `scale(${scale})`,
          transformOrigin: "top right",
        }}
        className="onb-template-preview__inner"
      >
        <TemplateSurface
          templateKey={templateKey}
          config={config}
          storeName={storeName ?? "Store"}
        />
      </div>
      <div className="onb-template-preview__fade" />
    </div>
  );
}
