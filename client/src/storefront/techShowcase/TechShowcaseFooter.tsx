import type { CSSProperties } from "react";
import {
  StoreContactDetails,
  StoreLegalLinks,
} from "@/storefront/StoreLegalInfo";
import type { storefrontAnchors } from "@/storefront/sectionIcons";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { scrollToTechTarget, str, TECH_WRAP, type TechNavLink } from "./types";

export function TechShowcaseFooter({
  section,
  storeName,
  anchors,
  navLinks,
  style,
}: {
  section: StorefrontSection;
  storeName: string;
  anchors: ReturnType<typeof storefrontAnchors>;
  navLinks: TechNavLink[];
  style?: CSSProperties;
}) {
  const displayName = storeName.trim() || "المتجر";
  const about = str(section.settings.text).trim();
  const fallbackLinks: TechNavLink[] = [
    { label: "المنتجات", target: anchors.products },
    ...(anchors.hasCategories
      ? [{ label: "الفئات", target: anchors.categories }]
      : []),
    ...(anchors.hasOffers
      ? [{ label: "الباقات", target: anchors.offers }]
      : []),
  ];
  const links = navLinks.length > 0 ? navLinks : fallbackLinks;

  return (
    <footer
      style={style}
      className="bg-[var(--sf-color-surface-raised,#0B1220)] text-[var(--sf-color-text-inverted,#FFFFFF)]"
    >
      <div
        className={`${TECH_WRAP} grid gap-10 py-12 sm:py-16 md:grid-cols-3`}
      >
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-white text-[14px] font-black text-[#0B1220]">
              {displayName.slice(0, 1)}
            </span>
            <span className="text-[17px] font-black tracking-tight">
              {displayName}
            </span>
          </div>
          {about ? (
            <p className="max-w-sm text-[13px] leading-7 text-slate-300">
              {about}
            </p>
          ) : null}
          <StoreContactDetails
            labelClassName="text-white"
            valueClassName="text-slate-300"
          />
        </div>

        <div>
          <h3 className="text-[13px] font-extrabold text-white">أقسام المتجر</h3>
          <ul className="mt-3 space-y-2">
            {links.map(link => (
              <li key={`${link.target}-${link.label}`}>
                <button
                  type="button"
                  onClick={() => scrollToTechTarget(link.target)}
                  className="text-[13px] text-slate-300 transition hover:text-white"
                >
                  {link.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-[13px] font-extrabold text-white">
            السياسات والمعلومات
          </h3>
          <StoreLegalLinks
            className="mt-3 flex-col items-start gap-2"
            linkClassName="text-[13px] text-slate-300 hover:text-white"
          />
        </div>
      </div>
      <div className="border-t border-white/10">
        <div
          className={`${TECH_WRAP} flex flex-wrap items-center justify-between gap-2 py-4 text-[12px] text-slate-400`}
        >
          <span>© {new Date().getFullYear()} {displayName}</span>
          <span>جميع الحقوق محفوظة</span>
        </div>
      </div>
    </footer>
  );
}
