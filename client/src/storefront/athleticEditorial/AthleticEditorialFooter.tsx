import type { CSSProperties } from "react";
import { Phone } from "lucide-react";
import { SignatureFlourish, signatureStyle } from "@/storefront/FooterExtras";
import { footerData, phoneHref, whatsappHref } from "@/storefront/sectionData";
import { StoreContactDetails, StoreLegalLinks } from "@/storefront/StoreLegalInfo";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import {
  ATHLETIC_WRAP,
  scrollToAthleticTarget,
  type AthleticNavLink,
} from "./types";

export function AthleticEditorialSignature({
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
      <div className={ATHLETIC_WRAP}>
        {sig.showOrnament ? <SignatureFlourish className="mb-3" /> : null}
        <div
          style={sig.style}
          className="text-[24px] font-black tracking-tight sm:text-[30px]"
        >
          {sig.text || storeName}
        </div>
        {sig.subtitle ? (
          <div
            style={sig.style}
            className="mt-1.5 text-[13px] text-[var(--sf-color-text-muted,#59595E)]"
          >
            {sig.subtitle}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function AthleticEditorialFooter({
  section,
  storeName,
  anchors,
  navLinks,
  style,
}: {
  section: StorefrontSection;
  storeName: string;
  anchors: { products: string; categories: string; offers: string };
  navLinks: AthleticNavLink[];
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
    "inline-flex min-h-9 items-center text-[13px] text-white/75 transition hover:text-white";

  return (
    <footer
      style={style}
      className="bg-[var(--sf-color-surface-raised,#111111)] text-[var(--sf-color-text-inverted,#FFFFFF)]"
    >
      <div
        className={`${ATHLETIC_WRAP} grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-3 lg:py-16`}
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 text-[17px] font-black tracking-tight">
            <span className="grid size-8 shrink-0 place-items-center rounded-[6px] bg-white text-[14px] font-black text-[#111111]">
              {storeName.slice(0, 1)}
            </span>
            <span>{storeName}</span>
          </div>
          {footer.about ? (
            <p className="max-w-[34ch] text-[13px] leading-relaxed text-white/72">
              {footer.about}
            </p>
          ) : null}
          {footer.phone ? (
            <a
              href={phoneHref(footer.phone)}
              dir="ltr"
              className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-bold text-white/90 hover:text-white"
            >
              <Phone className="size-3.5" strokeWidth={2} />
              {footer.phone}
            </a>
          ) : null}
        </div>

        {navLinks.length > 0 ? (
          <div>
            <h3 className="mb-3 text-[13px] font-extrabold text-white">
              أقسام المتجر
            </h3>
            <ul className="space-y-0.5">
              {navLinks.map(item => (
                <li key={item.target}>
                  <a
                    href={`#${item.target}`}
                    onClick={event => {
                      event.preventDefault();
                      scrollToAthleticTarget(item.target);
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
            labelClassName="text-white"
            valueClassName="text-white/75"
          />
          <StoreLegalLinks
            className="flex-col items-start gap-0"
            linkClassName={linkClass}
          />
          {socialLinks.length > 0 ? (
            <div className="flex flex-wrap gap-4 pt-1">
              {socialLinks.map(link => (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                  className={linkClass}
                >
                  {link.label}
                </a>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="border-t border-white/14">
        <div
          className={`${ATHLETIC_WRAP} flex flex-wrap items-center justify-between gap-2 py-4 text-[12px] text-white/65`}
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
