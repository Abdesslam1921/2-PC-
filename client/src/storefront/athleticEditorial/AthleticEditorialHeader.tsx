import { useEffect, useState, type CSSProperties } from "react";
import { Menu, Search, ShoppingBag, X } from "lucide-react";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import {
  ATHLETIC_WRAP,
  scrollToAthleticTarget,
  str,
  type AthleticChipItem,
  type AthleticNavLink,
} from "./types";

export function AthleticEditorialAnnouncement({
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
      className="border-b border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface-muted,#F5F5F5)] text-[var(--sf-color-text,#111111)]"
    >
      <div
        className={`${ATHLETIC_WRAP} flex min-h-9 flex-wrap items-center justify-center gap-x-3 gap-y-1 py-1.5 text-center text-[11.5px] font-semibold`}
      >
        <span>{text}</span>
        {subtitle ? (
          <span className="text-[var(--sf-color-text-muted,#59595E)]">
            · {subtitle}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function AthleticEditorialHeader({
  section,
  storeName,
  search,
  onSearchChange,
  activeCategory,
  onCategoryChange,
  categoryChips,
  navLinks,
  itemCount,
  isPreview = false,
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
  categoryChips: AthleticChipItem[];
  navLinks: AthleticNavLink[];
  itemCount: number;
  isPreview?: boolean;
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

  const handleChipClick = (chip: AthleticChipItem) => {
    if (!isPreview && chip.slug) {
      onOpenCategory(chip.slug);
      return;
    }
    onCategoryChange(activeCategory === chip.name ? "" : chip.name);
    scrollToAthleticTarget("athletic-grid");
  };

  return (
    <header
      style={style}
      className="sticky top-0 z-30 border-b border-[var(--sf-color-border,#E5E5E5)] bg-[color-mix(in_oklab,var(--sf-color-surface,#FFFFFF)_95%,transparent)] backdrop-blur-md"
    >
      <div
        className={`${ATHLETIC_WRAP} flex min-h-[60px] items-center justify-between gap-3 py-2 lg:min-h-[68px]`}
      >
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="القائمة"
            className="grid size-11 shrink-0 place-items-center rounded-full text-[var(--sf-color-text,#111111)] transition hover:bg-[var(--sf-color-surface-muted,#F5F5F5)] lg:hidden"
          >
            <Menu className="size-5" strokeWidth={2} />
          </button>

          <a
            href="#athletic-top"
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
                className="grid size-8 shrink-0 place-items-center rounded-[6px] bg-[var(--sf-color-primary,#111111)] text-[14px] font-black text-[var(--sf-color-primary-foreground,#FFFFFF)]"
              >
                {displayName.slice(0, 1)}
              </span>
            )}
            <span className="truncate text-[16px] font-black tracking-tight text-[var(--sf-color-text,#111111)] sm:text-[18px]">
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
                  scrollToAthleticTarget(link.target);
                }}
                className="inline-flex min-h-11 items-center border-b-2 border-transparent text-[13.5px] font-bold text-[var(--sf-color-text,#111111)] transition hover:border-[var(--sf-color-primary,#111111)]"
              >
                {link.label}
              </a>
            ))}
          </nav>
        ) : null}

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {showSearch ? (
            <>
              <div className="hidden items-center gap-2 rounded-full bg-[var(--sf-color-surface-muted,#F5F5F5)] px-3.5 py-2 lg:flex lg:w-[210px]">
                <Search
                  className="size-4 shrink-0 text-[var(--sf-color-text-muted,#59595E)]"
                  strokeWidth={2}
                />
                <input
                  type="search"
                  value={search}
                  onChange={event => onSearchChange(event.target.value)}
                  placeholder="ابحث عن منتج..."
                  aria-label="ابحث عن منتج"
                  className="min-w-0 flex-1 bg-transparent text-[13px] font-medium text-[var(--sf-color-text,#111111)] outline-none placeholder:text-[var(--sf-color-text-muted,#59595E)]"
                />
                {search ? (
                  <button
                    type="button"
                    onClick={() => onSearchChange("")}
                    aria-label="مسح البحث"
                    className="text-[var(--sf-color-text-muted,#59595E)] hover:text-[var(--sf-color-text,#111111)]"
                  >
                    <X className="size-3.5" strokeWidth={2} />
                  </button>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => setSearchOpen(open => !open)}
                aria-label="بحث"
                aria-expanded={searchOpen}
                className="grid size-11 place-items-center rounded-full text-[var(--sf-color-text,#111111)] transition hover:bg-[var(--sf-color-surface-muted,#F5F5F5)] lg:hidden"
              >
                {searchOpen ? (
                  <X className="size-5" strokeWidth={2} />
                ) : (
                  <Search className="size-5" strokeWidth={2} />
                )}
              </button>
            </>
          ) : null}

          {showCart ? (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`السلة (${itemCount})`}
              className="relative grid size-11 place-items-center rounded-full text-[var(--sf-color-text,#111111)] transition hover:bg-[var(--sf-color-surface-muted,#F5F5F5)]"
            >
              <ShoppingBag className="size-5" strokeWidth={2} />
              {itemCount > 0 ? (
                <span className="absolute left-1 top-1 grid min-w-[18px] place-items-center rounded-full bg-[var(--sf-color-primary,#111111)] px-1 text-[10px] font-extrabold leading-[18px] text-[var(--sf-color-primary-foreground,#FFFFFF)]">
                  {itemCount}
                </span>
              ) : null}
            </button>
          ) : null}
        </div>
      </div>

      {showSearch && searchOpen ? (
        <div className="border-t border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface,#FFFFFF)] py-2.5 lg:hidden">
          <div className={`${ATHLETIC_WRAP} flex items-center gap-2`}>
            <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-[var(--sf-color-surface-muted,#F5F5F5)] px-3.5">
              <Search
                className="size-4 shrink-0 text-[var(--sf-color-text-muted,#59595E)]"
                strokeWidth={2}
              />
              <input
                type="search"
                autoFocus
                value={search}
                onChange={event => onSearchChange(event.target.value)}
                placeholder="ابحث عن منتج..."
                className="min-w-0 flex-1 bg-transparent text-[13.5px] text-[var(--sf-color-text,#111111)] outline-none placeholder:text-[var(--sf-color-text-muted,#59595E)]"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="مسح البحث"
                  className="grid size-8 place-items-center text-[var(--sf-color-text-muted,#59595E)] hover:text-[var(--sf-color-text,#111111)]"
                >
                  <X className="size-4" strokeWidth={2} />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {categoryChips.length > 0 ? (
        <div className="border-t border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface,#FFFFFF)]">
          <div
            className={`${ATHLETIC_WRAP} sections-scrollbar flex items-center gap-2 overflow-x-auto py-2.5`}
          >
            <button
              type="button"
              onClick={() => {
                onCategoryChange("");
                scrollToAthleticTarget("athletic-grid");
              }}
              className={`inline-flex min-h-[34px] shrink-0 items-center rounded-full border px-4 text-[12.5px] font-bold transition ${
                !activeCategory
                  ? "border-[var(--sf-color-primary,#111111)] bg-[var(--sf-color-primary,#111111)] text-[var(--sf-color-primary-foreground,#FFFFFF)]"
                  : "border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface,#FFFFFF)] text-[var(--sf-color-text,#111111)] hover:border-[var(--sf-color-primary,#111111)]"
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
                  className={`inline-flex min-h-[34px] shrink-0 items-center rounded-full border px-4 text-[12.5px] font-bold transition ${
                    active
                      ? "border-[var(--sf-color-primary,#111111)] bg-[var(--sf-color-primary,#111111)] text-[var(--sf-color-primary-foreground,#FFFFFF)]"
                      : "border-[var(--sf-color-border,#E5E5E5)] bg-[var(--sf-color-surface,#FFFFFF)] text-[var(--sf-color-text,#111111)] hover:border-[var(--sf-color-primary,#111111)]"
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
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
          />
          <div className="relative z-10 flex h-full w-[min(82vw,320px)] flex-col bg-[var(--sf-color-surface,#FFFFFF)] p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--sf-color-border,#E5E5E5)] pb-4">
              <span className="text-[16px] font-black text-[var(--sf-color-text,#111111)]">
                {displayName}
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="إغلاق القائمة"
                className="grid size-11 place-items-center rounded-full text-[var(--sf-color-text,#111111)] hover:bg-[var(--sf-color-surface-muted,#F5F5F5)]"
              >
                <X className="size-5" strokeWidth={2} />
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
                    scrollToAthleticTarget(link.target);
                  }}
                  className="flex min-h-11 items-center border-b border-[var(--sf-color-border,#E5E5E5)]/70 text-[14.5px] font-bold text-[var(--sf-color-text,#111111)]"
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
                  className="flex min-h-11 items-center text-right text-[13.5px] font-semibold text-[var(--sf-color-text-muted,#59595E)] hover:text-[var(--sf-color-text,#111111)]"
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
