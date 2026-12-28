import type { CSSProperties } from "react";
import { SignatureFlourish, signatureStyle } from "@/storefront/FooterExtras";
import { footerData, phoneHref, whatsappHref } from "@/storefront/sectionData";
import { StoreContactDetails, StoreLegalLinks } from "@/storefront/StoreLegalInfo";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { RunePhoneIcon } from "./runeIcons";
import { SHOWCASE_WRAP, scrollToShowcaseTarget, str, type ShowcaseNavLink } from "./types";

export function ShowcaseNewsletter({
  section,
  style,
}: {
  section: StorefrontSection;
  style?: CSSProperties;
}) {
  return (
    <section style={style} className="bg-[var(--sf-color-background,#F6F6F4)] py-6 sm:py-9">
      <div className={SHOWCASE_WRAP}>
        <div className="grid items-center gap-4 rounded-[var(--sf-radius-lg,16px)] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] p-5 sm:p-7 lg:grid-cols-[1fr_auto]">
          <div>
            <h2 className="text-[18px] font-bold text-[var(--sf-color-text,#18181B)] sm:text-[21px]">
              {str(section.settings.title, "اشترك ليصلك الجديد")}
            </h2>
            {str(section.settings.subtitle).trim() ? (
              <p className="mt-1 text-[13px] text-[var(--sf-color-text-muted,#63636B)]">
                {str(section.settings.subtitle)}
              </p>
            ) : null}
          </div>
          <form className="flex flex-wrap gap-2" onSubmit={e => e.preventDefault()}>
            <input
              type="email"
              placeholder="بريدك الإلكتروني"
              className="h-11 min-w-[200px] flex-1 rounded-full border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,#F2F2EE)] px-4 text-[13.5px] text-[var(--sf-color-text,#18181B)] outline-none focus:border-[var(--sf-color-primary,#0F5C54)] focus:bg-[var(--sf-color-surface,#FFFFFF)]"
            />
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--sf-color-primary,#0F5C54)] px-6 text-[13.5px] font-bold text-[var(--sf-color-primary-foreground,#FFFFFF)] transition hover:bg-[var(--sf-color-primary-hover,#0B4640)] active:scale-[0.98]"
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
    <section style={style} className="bg-[var(--sf-color-background,#F6F6F4)] py-8 text-center">
      <div className={SHOWCASE_WRAP}>
        {sig.showOrnament ? <SignatureFlourish className="mb-3" /> : null}
        <div style={sig.style} className="text-[24px] font-bold sm:text-[30px]">
          {sig.text || storeName}
        </div>
        {sig.subtitle ? (
          <div style={sig.style} className="mt-1.5 text-[13px] text-[var(--sf-color-text-muted,#63636B)]">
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
  navLinks,
  style,
}: {
  section: StorefrontSection;
  storeName: string;
  anchors: { products: string; categories: string; offers: string };
  navLinks: ShowcaseNavLink[];
  style?: CSSProperties;
}) {
  const footer = footerData(section, anchors);
  const whatsapp = whatsappHref(footer.whatsapp);
  const socialLinks = [
    footer.facebook ? { label: "فيسبوك", href: footer.facebook } : null,
    footer.instagram ? { label: "إنستغرام", href: footer.instagram } : null,
    whatsapp ? { label: "واتساب", href: whatsapp } : null,
  ].filter((item): item is { label: string; href: string } => item !== null);
  const linkClass =
    "inline-flex min-h-9 items-center text-[13px] font-medium text-[var(--sf-color-text-muted,#63636B)] transition hover:text-[var(--sf-color-primary,#0F5C54)]";

  return (
    <footer
      style={style}
      className="mt-6 border-t border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] text-[var(--sf-color-text,#18181B)]"
    >
      <div className={`${SHOWCASE_WRAP} grid gap-8 py-9 sm:grid-cols-2 lg:grid-cols-3`}>
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-[16px] font-bold">
            <span className="grid size-7 shrink-0 place-items-center rounded-[8px] bg-[var(--sf-color-primary,#0F5C54)] text-[13px] font-bold text-[var(--sf-color-primary-foreground,#FFFFFF)]">
              {storeName.slice(0, 1)}
            </span>
            <span>{storeName}</span>
          </div>
          {footer.about ? (
            <p className="max-w-[34ch] text-[13px] leading-relaxed text-[var(--sf-color-text-muted,#63636B)]">
              {footer.about}
            </p>
          ) : null}
          {footer.phone ? (
            <a
              href={phoneHref(footer.phone)}
              dir="ltr"
              className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold hover:text-[var(--sf-color-primary,#0F5C54)]"
            >
              <RunePhoneIcon className="size-4 text-[var(--sf-color-primary,#0F5C54)]" />
              {footer.phone}
            </a>
          ) : null}
        </div>

        {navLinks.length > 0 ? (
          <div>
            <h3 className="mb-2.5 text-[13.5px] font-bold">أقسام المتجر</h3>
            <ul className="space-y-0.5">
              {navLinks.map(item => (
                <li key={item.target}>
                  <a
                    href={`#${item.target}`}
                    onClick={e => {
                      e.preventDefault();
                      scrollToShowcaseTarget(item.target);
                    }}
                    className={linkClass}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="space-y-3">
          <StoreContactDetails
            labelClassName="text-[var(--sf-color-text,#18181B)]"
            valueClassName="text-[var(--sf-color-text-muted,#63636B)]"
          />
          <StoreLegalLinks className="flex-col items-start gap-0" linkClassName={linkClass} />
          {socialLinks.length > 0 ? (
            <div className="flex flex-wrap gap-3 pt-1">
              {socialLinks.map(link => (
                <a key={link.label} href={link.href} target="_blank" rel="noreferrer" className={linkClass}>
                  {link.label}
                </a>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="border-t border-[var(--sf-color-border,#E6E6E1)]">
        <div
          className={`${SHOWCASE_WRAP} flex flex-wrap items-center justify-between gap-2 py-3.5 text-[12px] text-[var(--sf-color-text-muted,#63636B)]`}
        >
          <span>© {new Date().getFullYear()} {storeName}</span>
          <span>جميع الحقوق محفوظة</span>
        </div>
      </div>
    </footer>
  );
}
