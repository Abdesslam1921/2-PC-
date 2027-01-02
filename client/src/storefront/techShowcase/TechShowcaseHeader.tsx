import { useEffect, useState, type CSSProperties } from "react";
import { Menu, Search, ShoppingBag, X } from "lucide-react";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import {
  scrollToTechTarget,
  str,
  TECH_WRAP,
  type TechChipItem,
  type TechNavLink,
} from "./types";

export function TechShowcaseAnnouncement({
  section,
  style,
}: {
  section: StorefrontSection;
  style?: CSSProperties;
}) {
  const text = str(section.settings.text).trim();
  if (!text) return null;

  return (
    <div
      style={style}
      className="bg-[var(--sf-color-surface-raised,#0B1220)] text-[var(--sf-color-text-inverted,#FFFFFF)]"
    >
      <div
        className={`${TECH_WRAP} flex min-h-9 items-center justify-center py-1.5 text-center text-[11.5px] font-semibold tracking-tight sm:text-[12px]`}
      >
        <p className="truncate">{text}</p>
      </div>
    </div>
  );
}

export function TechShowcaseHeader({
  section,
  storeName,
  search,
  onSearchChange,
  activeCategory,
  onCategoryChange,
  categoryChips,
  navLinks,
  itemCount,
  isPreview,
  onOpenCart,
  onOpenCategory,
  style,
}: {
  section: StorefrontSection;
  storeName: string;
  search: string;
  onSearchChange: (value: string) => void;
  activeCategory: string;
  onCategoryChange: (value: string) => void;
  categoryChips: TechChipItem[];
  navLinks: TechNavLink[];
  itemCount: number;
  isPreview?: boolean;
  onOpenCart: () => void;
  onOpenCategory: (slug: string) => void;
  style?: CSSProperties;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const displayName = storeName.trim() || "المتجر";
  const rawLogo = str(section.settings.logoUrl).trim();
  const showSearch = section.settings.showSearch !== false;
  const showCart = section.settings.showCart !== false;

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const handleChipClick = (chip: TechChipItem) => {
    if (chip.slug && !isPreview) {
      onOpenCategory(chip.slug);
      return;
    }
    onCategoryChange(activeCategory === chip.name ? "" : chip.name);
    scrollToTechTarget("tech-grid");
  };

  return (
    <header
      style={style}
      className="sticky top-0 z-30 border-b border-[var(--sf-color-border,#DCE3EE)] bg-[color-mix(in_oklab,var(--sf-color-surface,#FFFFFF)_94%,transparent)] backdrop-blur-md"
    >
      <div
        className={`${TECH_WRAP} flex min-h-[60px] items-center justify-between gap-3 py-2 lg:min-h-[68px]`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="فتح القائمة"
            className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--sf-color-border,#DCE3EE)] text-[var(--sf-color-text,#0B1220)] transition hover:bg-[var(--sf-color-surface-muted,#E8EDF5)] lg:hidden"
          >
            <Menu className="size-5" strokeWidth={2} />
          </button>

          <button
            type="button"
            onClick={() => scrollToTechTarget("tech-top")}
            className="inline-flex min-w-0 items-center gap-2.5 text-right"
          >
            {rawLogo ? (
              <img
                src={rawLogo}
                alt={displayName}
                className="size-8 shrink-0 rounded-lg object-contain"
              />
            ) : (
              <span
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--sf-color-primary,#0B1220)] text-[14px] font-black text-white"
              >
                {displayName.slice(0, 1)}
              </span>
            )}
            <span className="truncate text-[15.5px] font-black tracking-tight text-[var(--sf-color-text,#0B1220)] sm:text-[17px]">
              {displayName}
            </span>
          </button>
        </div>

        <nav className="hidden items-center gap-5 lg:flex" aria-label="أقسام المتجر">
          {navLinks.map(link => (
            <button
              key={`${link.target}-${link.label}`}
              type="button"
              onClick={() => scrollToTechTarget(link.target)}
              className="whitespace-nowrap text-[13px] font-bold text-[var(--sf-color-text-muted,#475569)] transition hover:text-[var(--sf-color-accent,#1D4ED8)]"
            >
              {link.label}
            </button>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {showSearch ? (
            <>
              <div className="relative hidden md:block">
                <Search
                  className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[var(--sf-color-text-muted,#475569)]"
                  strokeWidth={2}
                />
                <input
                  type="search"
                  value={search}
                  onChange={e => onSearchChange(e.target.value)}
                  placeholder="ابحث عن جهاز أو إكسسوار..."
                  aria-label="البحث في المتجر"
                  className="h-10 w-[220px] rounded-full border border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-background,#F4F6FA)] pr-9 pl-3 text-[12.5px] text-[var(--sf-color-text,#0B1220)] placeholder:text-[var(--sf-color-text-muted,#475569)] focus:border-[var(--sf-color-accent,#1D4ED8)] focus:outline-none lg:w-[250px]"
                />
              </div>
              <button
                type="button"
                onClick={() => setMobileSearchOpen(v => !v)}
                aria-label="بحث"
                className="grid size-10 place-items-center rounded-full border border-[var(--sf-color-border,#DCE3EE)] text-[var(--sf-color-text,#0B1220)] transition hover:bg-[var(--sf-color-surface-muted,#E8EDF5)] md:hidden"
              >
                <Search className="size-4.5" strokeWidth={2} />
              </button>
            </>
          ) : null}

          {showCart ? (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`السلة (${itemCount})`}
              className="relative grid size-10 place-items-center rounded-full border border-[var(--sf-color-border,#DCE3EE)] text-[var(--sf-color-text,#0B1220)] transition hover:border-[var(--sf-color-accent,#1D4ED8)]"
            >
              <ShoppingBag className="size-4.5" strokeWidth={2} />
              {itemCount > 0 ? (
                <span className="absolute -left-1 -top-1 grid min-w-[18px] place-items-center rounded-full bg-[var(--sf-color-accent,#1D4ED8)] px-1 text-[10px] font-extrabold leading-[18px] text-white">
                  {itemCount}
                </span>
              ) : null}
            </button>
          ) : null}
        </div>
      </div>

      {showSearch && mobileSearchOpen ? (
        <div className="border-t border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-surface,#FFFFFF)] px-4 py-2.5 md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[var(--sf-color-text-muted,#475569)]" />
            <input
              type="search"
              value={search}
              onChange={e => onSearchChange(e.target.value)}
              placeholder="ابحث عن جهاز أو إكسسوار..."
              aria-label="البحث في المتجر"
              className="h-10 w-full rounded-full border border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-background,#F4F6FA)] pr-9 pl-3 text-[13px] focus:border-[var(--sf-color-accent,#1D4ED8)] focus:outline-none"
            />
          </div>
        </div>
      ) : null}

      {categoryChips.length > 0 ? (
        <div className="border-t border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-surface,#FFFFFF)]">
          <div
            className={`${TECH_WRAP} flex items-center gap-2 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
          >
            <button
              type="button"
              onClick={() => onCategoryChange("")}
              className={`inline-flex min-h-[34px] shrink-0 items-center rounded-full border px-4 text-[12px] font-bold transition ${
                !activeCategory
                  ? "border-[var(--sf-color-primary,#0B1220)] bg-[var(--sf-color-primary,#0B1220)] text-white"
                  : "border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-background,#F4F6FA)] text-[var(--sf-color-text,#0B1220)] hover:border-[var(--sf-color-accent,#1D4ED8)]"
              }`}
            >
              الكل
            </button>
            {categoryChips.map(chip => {
              const active =
                activeCategory.trim().toLowerCase() ===
                chip.name.trim().toLowerCase();
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handleChipClick(chip)}
                  className={`inline-flex min-h-[34px] shrink-0 items-center rounded-full border px-4 text-[12px] font-bold transition ${
                    active
                      ? "border-[var(--sf-color-accent,#1D4ED8)] bg-[var(--sf-color-accent,#1D4ED8)] text-white"
                      : "border-[var(--sf-color-border,#DCE3EE)] bg-[var(--sf-color-background,#F4F6FA)] text-[var(--sf-color-text,#0B1220)] hover:border-[var(--sf-color-accent,#1D4ED8)]"
                  }`}
                >
                  {chip.name}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {drawerOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="قائمة المتجر"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col bg-[var(--sf-color-surface,#FFFFFF)] p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--sf-color-border,#DCE3EE)] pb-3">
              <span className="text-[15px] font-black text-[var(--sf-color-text,#0B1220)]">
                {displayName}
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="إغلاق القائمة"
                className="grid size-9 place-items-center rounded-lg border border-[var(--sf-color-border,#DCE3EE)]"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="mt-4 flex flex-col gap-1">
              {navLinks.map(link => (
                <button
                  key={`${link.target}-${link.label}`}
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    scrollToTechTarget(link.target);
                  }}
                  className="flex min-h-11 items-center rounded-xl px-3 text-right text-[14px] font-bold text-[var(--sf-color-text,#0B1220)] hover:bg-[var(--sf-color-surface-muted,#E8EDF5)]"
                >
                  {link.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
