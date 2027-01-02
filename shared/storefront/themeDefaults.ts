/**
 * Per-template default storefront token values.
 *
 * Shared source of truth for the public storefront, the editor previews and
 * server-side `<head>` theme injection (phase 7.2). Injected on the storefront
 * root BEFORE merchant theme overrides, so a store with no theme customization
 * keeps EXACTLY its current template look.
 *
 * Fonts: the four approved templates all render with the global Rubik stack
 * (their identity is expressed through weights/sizes via Tailwind classes, not
 * fixed font families). The Modern fallback uses the same stack for anomalous
 * stores without a published version.
 */
export const STOREFRONT_RUBIK_STACK =
  '"Rubik Storefront", "Rubik Fallback", "Tajawal", ui-sans-serif, system-ui, sans-serif';

export const TEMPLATE_DEFAULT_TOKENS: Record<string, Record<string, string>> = {
  modern: {
    "--sf-color-accent-soft": "#FDF1DC",
    "--sf-color-surface-raised": "#0C2A26",
    "--sf-color-text-inverted": "#FFFFFF",
    "--sf-brand-fill":
      "linear-gradient(135deg,var(--sf-color-primary,#0F766E),var(--sf-color-primary-hover,#0B5D57))",
    "--sf-accent-fill":
      "linear-gradient(135deg,var(--sf-color-accent,#B45309),color-mix(in srgb,var(--sf-color-accent,#B45309) 62%,black))",
    "--sf-color-primary": "#0F766E",
    "--sf-color-primary-hover": "#0B5D57",
    "--sf-color-primary-foreground": "#FFFFFF",
    "--sf-color-background": "#FFFCF6",
    "--sf-color-surface": "#FFFFFF",
    "--sf-color-text": "#0C2A26",
    "--sf-color-text-muted": "#576B66",
    "--sf-color-accent": "#B45309",
    "--sf-color-border": "#E6EEEB",
    "--sf-color-surface-muted": "#F3F7F6",
    "--sf-radius-lg": "22px",
    "--sf-font-heading": STOREFRONT_RUBIK_STACK,
    "--sf-font-body": STOREFRONT_RUBIK_STACK,
    "--sf-font-price": STOREFRONT_RUBIK_STACK,
  },
  minimal: {
    "--sf-color-accent-soft": "#F4F5F4",
    "--sf-color-surface-raised": "#0C2A26",
    "--sf-color-text-inverted": "#FFFFFF",
    "--sf-brand-fill":
      "linear-gradient(var(--sf-color-primary,#0F766E),var(--sf-color-primary,#0F766E))",
    "--sf-accent-fill": "none",
    "--sf-color-primary": "#0F766E",
    "--sf-color-primary-hover": "#0B5D57",
    "--sf-color-primary-foreground": "#FFFFFF",
    "--sf-color-background": "#FFFFFF",
    "--sf-color-surface": "#FFFFFF",
    "--sf-color-text": "#0C2A26",
    "--sf-color-text-muted": "#576B66",
    "--sf-color-accent": "#0F766E",
    "--sf-color-border": "#E7E9E8",
    "--sf-color-surface-muted": "#F4F5F4",
    "--sf-radius-lg": "3px",
    "--sf-font-heading": STOREFRONT_RUBIK_STACK,
    "--sf-font-body": STOREFRONT_RUBIK_STACK,
    "--sf-font-price": STOREFRONT_RUBIK_STACK,
  },
  bold: {
    "--sf-color-accent-soft": "#F5B13D",
    "--sf-color-surface-raised": "#0C2A26",
    "--sf-color-text-inverted": "#FFFFFF",
    "--sf-brand-fill":
      "linear-gradient(var(--sf-color-primary,#F5B13D),var(--sf-color-primary,#F5B13D))",
    "--sf-accent-fill": "none",
    "--sf-color-primary": "#F5B13D",
    "--sf-color-primary-ink": "#8A6100",
    "--sf-color-primary-hover": "#E0A22F",
    "--sf-color-primary-foreground": "#0C2A26",
    "--sf-color-background": "#FFFFFF",
    "--sf-color-surface": "#FFFFFF",
    "--sf-color-text": "#0C2A26",
    "--sf-color-text-muted": "#576B66",
    "--sf-color-accent": "#F5B13D",
    "--sf-color-border": "#0C2A26",
    "--sf-color-surface-muted": "#DFF2EE",
    "--sf-radius-lg": "28px",
    "--sf-font-heading": STOREFRONT_RUBIK_STACK,
    "--sf-font-body": STOREFRONT_RUBIK_STACK,
    "--sf-font-price": STOREFRONT_RUBIK_STACK,
  },
  boutique: {
    "--sf-color-accent-soft": "#E9C77B",
    "--sf-color-surface-raised": "#2B211A",
    "--sf-color-text-inverted": "#FFFFFF",
    "--sf-brand-fill":
      "linear-gradient(var(--sf-color-primary,#2B211A),var(--sf-color-primary,#2B211A))",
    "--sf-accent-fill": "none",
    "--sf-color-primary": "#2B211A",
    "--sf-color-primary-hover": "#1F1813",
    "--sf-color-primary-foreground": "#FFFFFF",
    "--sf-color-background": "#FBF6EE",
    "--sf-color-surface": "#FFFFFF",
    "--sf-color-text": "#2B211A",
    "--sf-color-text-muted": "#6B5F52",
    "--sf-color-accent": "#B45309",
    "--sf-color-border": "#EADFCE",
    "--sf-color-surface-muted": "#F6EFE2",
    "--sf-radius-lg": "26px",
    "--sf-font-heading": STOREFRONT_RUBIK_STACK,
    "--sf-font-body": STOREFRONT_RUBIK_STACK,
    "--sf-font-price": STOREFRONT_RUBIK_STACK,
  },
  showcase: {
    "--sf-color-accent-soft": "#E6F2F0",
    "--sf-color-surface-raised": "#18181B",
    "--sf-color-text-inverted": "#FFFFFF",
    "--sf-brand-fill":
      "linear-gradient(var(--sf-color-primary,#0F5C54),var(--sf-color-primary,#0F5C54))",
    "--sf-accent-fill": "none",
    "--sf-color-primary": "#0F5C54",
    "--sf-color-primary-hover": "#0B4640",
    "--sf-color-primary-foreground": "#FFFFFF",
    "--sf-color-background": "#F6F6F4",
    "--sf-color-surface": "#FFFFFF",
    "--sf-color-text": "#18181B",
    "--sf-color-text-muted": "#63636B",
    "--sf-color-accent": "#0F5C54",
    "--sf-color-border": "#E6E6E1",
    "--sf-color-surface-muted": "#F2F2EE",
    "--sf-radius-lg": "16px",
    "--sf-font-heading": STOREFRONT_RUBIK_STACK,
    "--sf-font-body": STOREFRONT_RUBIK_STACK,
    "--sf-font-price": STOREFRONT_RUBIK_STACK,
  },
  "luxury-minimal": {
    "--sf-color-accent-soft": "#F3ECE2",
    "--sf-color-surface-raised": "#111111",
    "--sf-color-text-inverted": "#FFFFFF",
    "--sf-brand-fill":
      "linear-gradient(var(--sf-color-primary,#111111),var(--sf-color-primary,#111111))",
    "--sf-accent-fill": "none",
    "--sf-color-primary": "#111111",
    "--sf-color-primary-hover": "#2A2A2A",
    "--sf-color-primary-foreground": "#FFFFFF",
    "--sf-color-background": "#FAF9F6",
    "--sf-color-surface": "#FFFFFF",
    "--sf-color-text": "#111111",
    "--sf-color-text-muted": "#5C5852",
    "--sf-color-accent": "#7A5C38",
    "--sf-color-border": "#E5E1D8",
    "--sf-color-surface-muted": "#F2F0EB",
    "--sf-radius-lg": "2px",
    "--sf-font-heading": STOREFRONT_RUBIK_STACK,
    "--sf-font-body": STOREFRONT_RUBIK_STACK,
    "--sf-font-price": STOREFRONT_RUBIK_STACK,
  },
  "athletic-editorial": {
    "--sf-color-accent-soft": "#FDF0ED",
    "--sf-color-surface-raised": "#111111",
    "--sf-color-text-inverted": "#FFFFFF",
    "--sf-brand-fill":
      "linear-gradient(var(--sf-color-primary,#111111),var(--sf-color-primary,#111111))",
    "--sf-accent-fill": "none",
    "--sf-color-primary": "#111111",
    "--sf-color-primary-hover": "#2B2B30",
    "--sf-color-primary-foreground": "#FFFFFF",
    "--sf-color-background": "#FFFFFF",
    "--sf-color-surface": "#FFFFFF",
    "--sf-color-text": "#111111",
    "--sf-color-text-muted": "#59595E",
    "--sf-color-accent": "#C83214",
    "--sf-color-border": "#E5E5E5",
    "--sf-color-surface-muted": "#F5F5F5",
    "--sf-radius-lg": "12px",
    "--sf-font-heading": STOREFRONT_RUBIK_STACK,
    "--sf-font-body": STOREFRONT_RUBIK_STACK,
    "--sf-font-price": STOREFRONT_RUBIK_STACK,
  },
  "tech-showcase": {
    "--sf-color-accent-soft": "#EFF6FF",
    "--sf-color-surface-raised": "#0B1220",
    "--sf-color-text-inverted": "#FFFFFF",
    "--sf-brand-fill":
      "linear-gradient(var(--sf-color-primary,#0B1220),var(--sf-color-primary,#0B1220))",
    "--sf-accent-fill": "none",
    "--sf-color-primary": "#0B1220",
    "--sf-color-primary-hover": "#1E293B",
    "--sf-color-primary-foreground": "#FFFFFF",
    "--sf-color-background": "#F4F6FA",
    "--sf-color-surface": "#FFFFFF",
    "--sf-color-text": "#0B1220",
    "--sf-color-text-muted": "#475569",
    "--sf-color-accent": "#1D4ED8",
    "--sf-color-border": "#DCE3EE",
    "--sf-color-surface-muted": "#E8EDF5",
    "--sf-radius-lg": "16px",
    "--sf-font-heading": STOREFRONT_RUBIK_STACK,
    "--sf-font-body": STOREFRONT_RUBIK_STACK,
    "--sf-font-price": STOREFRONT_RUBIK_STACK,
  },
};

export function templateDefaultTokens(
  templateKey: string
): Record<string, string> {
  return TEMPLATE_DEFAULT_TOKENS[templateKey] ?? {};
}