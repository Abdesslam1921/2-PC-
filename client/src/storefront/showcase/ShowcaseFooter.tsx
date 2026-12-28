import type { CSSProperties } from "react";
import {
  FooterHelp,
  FooterSocial,
  FooterStoreLinks,
  SignatureFlourish,
  signatureStyle,
} from "@/storefront/FooterExtras";
import { footerData } from "@/storefront/sectionData";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { SHOWCASE_WRAP, str } from "./types";

export function ShowcaseNewsletter({
  section,
  style,
}: {
  section: StorefrontSection;
  style?: CSSProperties;
}) {
  return (
    <section
      style={style}
      className="bg-[var(--sf-color-background,#FFFFFF)] py-10 sm:py-14"
    >
      <div className={SHOWCASE_WRAP}>
        <div className="grid items-center gap-6 rounded-[var(--sf-radius-lg,20px)] border border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface-muted,#EDF2F4)] p-7 sm:p-10 lg:grid-cols-[1fr_auto]">
          <div>
            <h2 className="text-[22px] font-black text-[var(--sf-color-text,#0F172A)] sm:text-[26px]">
              {str(section.settings.title, "اشترك ليصلك الجديد")}
            </h2>
            {str(section.settings.subtitle) ? (
              <p className="mt-1.5 text-[13.5px] text-[var(--sf-color-text-muted,#475569)]">
                {str(section.settings.subtitle)}
              </p>
            ) : null}
          </div>
          <form
            className="flex flex-wrap gap-2.5"
            onSubmit={e => e.preventDefault()}
          >
            <input
              type="email"
              placeholder="بريدك الإلكتروني"
              className="h-12 min-w-[210px] flex-1 rounded-full border border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface,#FFFFFF)] px-4 text-[14px] text-[var(--sf-color-text,#0F172A)] outline-none focus:border-[var(--sf-color-primary,#D62828)]"
            />
            <button
              type="submit"
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-[image:var(--sf-brand-fill,linear-gradient(var(--sf-color-primary,#D62828),var(--sf-color-primary,#D62828)))] bg-[var(--sf-color-primary,#D62828)] px-7 text-[14px] font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)] transition hover:bg-none hover:bg-[var(--sf-color-primary-hover,#B31F1F)]"
            >
              {str(section.settings.ctaLabel, "اشترك")}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

export function ShowcaseSignature({
  section,
  storeName,
  style,
}: {
  section: StorefrontSection;
  storeName: string;
  style?: CSSProperties;
}) {
  const sig = signatureStyle(section);
  return (
    <section
      style={style}
      className="bg-[var(--sf-color-background,#FFFFFF)] py-10 text-center"
    >
      <div className={SHOWCASE_WRAP}>
        {sig.showOrnament ? <SignatureFlourish className="mb-3" /> : null}
        <div
          style={sig.style}
          className="text-[26px] font-black sm:text-[34px]"
        >
          {sig.text || storeName}
        </div>
        {sig.subtitle ? (
          <div
            style={sig.style}
            className="mt-2 text-[13.5px] text-[var(--sf-color-text-muted,#475569)]"
          >
            {sig.subtitle}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function ShowcaseFooter({
  section,
  storeName,
  anchors,
  style,
}: {
  section: StorefrontSection;
  storeName: string;
  anchors: { products: string; categories: string; offers: string };
  style?: CSSProperties;
}) {
  const footer = footerData(section, anchors);
  const linkTone =
    "mb-1 text-[13px] font-medium text-[var(--sf-color-text-muted,#475569)] transition hover:text-[var(--sf-color-primary,#D62828)]";

  return (
    <footer
      style={style}
      className="mt-10 border-t border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface-muted,#EDF2F4)] text-[var(--sf-color-text,#0F172A)]"
    >
      <div
        className={`${SHOWCASE_WRAP} grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4`}
      >
        <div>
          <div className="flex items-center gap-2.5 text-[18px] font-black text-[var(--sf-color-text,#0F172A)]">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--sf-color-primary,#D62828)] text-[15px] font-black text-[var(--sf-color-primary-foreground,#FFFFFF)]">
              {storeName.slice(0, 1)}
            </span>
            {storeName}
          </div>
          <p className="mt-3 max-w-[32ch] text-[13px] leading-7 text-[var(--sf-color-text-muted,#475569)]">
            {footer.about ||
              "منتجات مختارة بعناية وتوصيل سريع لكل الولايات مع الدفع عند الاستلام."}
          </p>
        </div>

        <div className="flex flex-col items-start">
          <h3 className="mb-3 text-[15px] font-black text-[var(--sf-color-text,#0F172A)]">
            تواصل معنا
          </h3>
          <FooterHelp footer={footer} itemClass={linkTone} />
        </div>

        <div className="flex flex-col items-start">
          <h3 className="mb-3 text-[15px] font-black text-[var(--sf-color-text,#0F172A)]">
            روابط مفيدة
          </h3>
          <FooterStoreLinks footer={footer} itemClass={linkTone} />
        </div>

        <div className="flex flex-col items-start">
          <h3 className="mb-3 text-[15px] font-black text-[var(--sf-color-text,#0F172A)]">
            تابعنا
          </h3>
          <FooterSocial footer={footer} itemClass={linkTone} />
        </div>
      </div>

      <div className="border-t border-[var(--sf-color-border,#E2E8F0)]">
        <div
          className={`${SHOWCASE_WRAP} flex flex-wrap items-center justify-between gap-2 py-4 text-[12px] text-[var(--sf-color-text-muted,#475569)]`}
        >
          <span>
            © {new Date().getFullYear()} {storeName}
          </span>
          <span>جميع الحقوق محفوظة</span>
        </div>
      </div>
    </footer>
  );
}
