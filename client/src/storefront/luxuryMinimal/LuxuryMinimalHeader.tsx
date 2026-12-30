import { useEffect, useState, type CSSProperties } from "react";
import { Menu, Search, ShoppingBag, X } from "lucide-react";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import {
  LUXURY_WRAP,
  scrollToLuxuryTarget,
  str,
  type LuxuryChipItem,
  type LuxuryNavLink,
} from "./types";

export function LuxuryMinimalAnnouncement({
  section,
  style,
}: {
  section: StorefrontSection;
  style?: CSSProperties;
}) {
  const text = str(section.settings.text).trim();
  const subtitle = str(section.settings.subtitle).trim();
  if (!text) return null;

  return (
    <div
      style={style}
      className="border-b border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface-raised,#111111)] text-[var(--sf-color-text-inverted,#FFFFFF)]"
    >
      <div
        className={`${LUXURY_WRAP} flex min-h-9 flex-wrap items-center justify-center gap-x-3 gap-y-1 py-2 text-center text-[11.5px] font-medium tracking-wide`}
      >
        <span>{text}</span>
        {subtitle ? <span className="opacity-75">· {subtitle}</span> : null}
      </div>
    </div>
  );
}

export function LuxuryMinimalHeader({
  section,
  storeName,
  search,
  onSearchChange,
  activeCategory,
  onCategoryChange,
  categoryChips,
  navLinks,
  itemCount,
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
  categoryChips: LuxuryChipItem[];
  navLinks: LuxuryNavLink[];
  itemCount: number;
  onOpenCart: () => void;
  onOpenCategory: (slug: string) => void;
  style?: CSSProperties;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const showSearch = section.settings.showSearch !== false;
  const showCart = section.settings.showCart !== false;
  const displayName = storeName.trim() || "المتجر";
  const rawLogoUrl = str(section.settings.logoUrl).trim();

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const handleChipClick = (chip: LuxuryChipItem) => {
    if (chip.slug) {
      onOpenCategory(chip.slug);
      return;
    }
    onCategoryChange(activeCategory === chip.name ? "" : chip.name);
    scrollToLuxuryTarget("luxury-grid");
  };

  return (
    <header
      style={style}
      className="sticky top-0 z-30 border-b border-[var(--sf-color-border,#E5E1D8)] bg-[color-mix(in_oklab,var(--sf-color-surface,#FFFFFF)_94%,transparent)] backdrop-blur-md"
    >
      <div
        className={`${LUXURY_WRAP} flex min-h-[60px] items-center justify-between gap-3 py-2 sm:min-h-[72px]`}
      >
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="القائمة"
            className="grid size-11 shrink-0 place-items-center text-[var(--sf-color-text,#111111)] transition hover:text-[var(--sf-color-accent,#7A5C38)] lg:hidden"
          >
            <Menu className="size-5" strokeWidth={1.6} />
          </button>

          <a
            href="#luxury-top"
            onClick={event => {
              event.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex min-w-0 items-center gap-2.5"
          >
            {rawLogoUrl ? (
              <img
                src={rawLogoUrl}
                alt={displayName}
                className="size-8 shrink-0 object-contain sm:size-9"
              />
            ) : (
              <span
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-[var(--sf-radius-lg,2px)] border border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface-muted,#F2F0EB)] text-[13px] font-semibold text-[var(--sf-color-text,#111111)] sm:size-9"
              >
                {displayName.slice(0, 1)}
              </span>
            )}
            <span className="truncate text-[15px] font-semibold tracking-tight text-[var(--sf-color-text,#111111)] sm:text-[17px]">
              {displayName}
            </span>
          </a>
        </div>

        {navLinks.length > 0 ? (
          <nav
            aria-label="أقسام المتجر"
            className="hidden items-center gap-7 lg:flex"
          >
            {navLinks.map(link => (
              <a
                key={link.target}
                href={`#${link.target}`}
                onClick={event => {
                  event.preventDefault();
                  scrollToLuxuryTarget(link.target);
                }}
                className="inline-flex min-h-11 items-center border-b border-transparent text-[13px] font-medium text-[var(--sf-color-text-muted,#5C5852)] transition hover:border-[var(--sf-color-primary,#111111)] hover:text-[var(--sf-color-text,#111111)]"
              >
                {link.label}
              </a>
            ))}
          </nav>
        ) : null}

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {showSearch ? (
            <button
              type="button"
              onClick={() => setSearchOpen(open => !open)}
              aria-label="بحث"
              aria-expanded={searchOpen}
              className="grid size-11 place-items-center text-[var(--sf-color-text,#111111)] transition hover:text-[var(--sf-color-accent,#7A5C38)]"
            >
              {searchOpen ? (
                <X className="size-4" strokeWidth={1.6} />
              ) : (
                <Search className="size-4" strokeWidth={1.6} />
              )}
            </button>
          ) : null}

          {showCart ? (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`السلة (${itemCount})`}
              className="relative grid size-11 place-items-center text-[var(--sf-color-text,#111111)] transition hover:text-[var(--sf-color-accent,#7A5C38)]"
            >
              <ShoppingBag className="size-4" strokeWidth={1.6} />
              {itemCount > 0 ? (
                <span className="absolute left-1.5 top-1.5 grid min-w-[18px] place-items-center rounded-full bg-[var(--sf-color-primary,#111111)] px-1 text-[10px] font-semibold leading-[18px] text-[var(--sf-color-primary-foreground,#FFFFFF)]">
                  {itemCount}
                </span>
              ) : null}
            </button>
          ) : null}
        </div>
      </div>

      {showSearch && searchOpen ? (
        <div className="border-t border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface,#FFFFFF)] py-3">
          <div className={`${LUXURY_WRAP} flex items-center gap-2`}>
            <Search
              className="size-4 shrink-0 text-[var(--sf-color-text-muted,#5C5852)]"
              strokeWidth={1.6}
            />
            <input
              type="search"
              autoFocus
              value={search}
              onChange={event => onSearchChange(event.target.value)}
              placeholder="ابحث عن منتج..."
              className="h-10 min-w-0 flex-1 bg-transparent text-[13.5px] text-[var(--sf-color-text,#111111)] outline-none placeholder:text-[var(--sf-color-text-muted,#5C5852)]"
            />
            {search ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="مسح البحث"
                className="grid size-9 place-items-center text-[var(--sf-color-text-muted,#5C5852)] hover:text-[var(--sf-color-text,#111111)]"
              >
                <X className="size-4" strokeWidth={1.6} />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {categoryChips.length > 0 ? (
        <div className="border-t border-[var(--sf-color-border,#E5E1D8)] bg-[var(--sf-color-surface,#FFFFFF)]">
          <div
            className={`${LUXURY_WRAP} sections-scrollbar flex items-center gap-4 overflow-x-auto py-2.5 sm:gap-6`}
          >
            <button
              type="button"
              onClick={() => {
                onCategoryChange("");
                scrollToLuxuryTarget("luxury-grid");
              }}
              className={`shrink-0 border-b pb-0.5 text-[12px] font-medium transition ${
                !activeCategory
                  ? "border-[var(--sf-color-primary,#111111)] text-[var(--sf-color-text,#111111)]"
                  : "border-transparent text-[var(--sf-color-text-muted,#5C5852)] hover:text-[var(--sf-color-text,#111111)]"
              }`}
            >
              الكل
            </button>
            {categoryChips.map(chip => {
              const active = activeCategory === chip.name;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handleChipClick(chip)}
                  className={`shrink-0 border-b pb-0.5 text-[12px] font-medium transition ${
                    active
                      ? "border-[var(--sf-color-primary,#111111)] text-[var(--sf-color-text,#111111)]"
                      : "border-transparent text-[var(--sf-color-text-muted,#5C5852)] hover:text-[var(--sf-color-text,#111111)]"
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
          aria-label="قائمة التنقل"
          dir="rtl"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
          />
          <div className="relative z-10 flex h-full w-[min(82vw,320px)] flex-col bg-[var(--sf-color-surface,#FFFFFF)] p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--sf-color-border,#E5E1D8)] pb-4">
              <span className="text-[15px] font-semibold text-[var(--sf-color-text,#111111)]">
                {displayName}
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="إغلاق القائمة"
                className="grid size-11 place-items-center text-[var(--sf-color-text,#111111)]"
              >
                <X className="size-5" strokeWidth={1.6} />
              </button>
            </div>

            <nav className="mt-4 flex flex-col gap-1">
              {navLinks.map(link => (
                <a
                  key={link.target}
                  href={`#${link.target}`}
                  onClick={event => {
                    event.preventDefault();
                    setDrawerOpen(false);
                    scrollToLuxuryTarget(link.target);
                  }}
                  className="flex min-h-11 items-center border-b border-[var(--sf-color-border,#E5E1D8)]/60 text-[14px] font-medium text-[var(--sf-color-text,#111111)]"
                >
                  {link.label}
                </a>
              ))}
              {categoryChips.map(chip => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    handleChipClick(chip);
                  }}
                  className="flex min-h-11 items-center text-right text-[13.5px] text-[var(--sf-color-text-muted,#5C5852)] hover:text-[var(--sf-color-text,#111111)]"
                >
                  {chip.name}
                </button>
              ))}
            </nav>
          </div>
        </div>
      ) : null}
    </header>
  );
}
