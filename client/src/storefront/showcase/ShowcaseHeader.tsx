import { useState, type CSSProperties } from "react";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { ShowcaseMobileDrawer } from "./ShowcaseMobileDrawer";
import { RuneBagIcon, RuneMenuIcon, RuneSearchIcon, RuneXIcon } from "./runeIcons";
import { SHOWCASE_WRAP, scrollToShowcaseTarget, str, type ShowcaseChipItem, type ShowcaseNavLink } from "./types";

const chipCls = (active: boolean) =>
  `shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold transition active:scale-[0.97] ${
    active
      ? "bg-[var(--sf-color-primary,#0F5C54)] text-[var(--sf-color-primary-foreground,#FFFFFF)]"
      : "bg-[var(--sf-color-surface-muted,#F2F2EE)] text-[var(--sf-color-text-muted,#63636B)]"
  }`;

export function ShowcaseAnnouncement({ section, style }: { section: StorefrontSection; style?: CSSProperties }) {
  const mainText = str(section.settings.text).trim();
  if (!section.enabled || !mainText) return null;
  const subText = str(section.settings.subtitle).trim();
  return (
    <div style={style} className="bg-[var(--sf-color-surface-raised,#18181B)] px-4 py-2 text-center text-[12px] font-semibold text-[var(--sf-color-text-inverted,#FFFFFF)]">
      <span>{mainText}</span>
      {subText ? <span className="mr-2 opacity-80">· {subText}</span> : null}
    </div>
  );
}

export function ShowcaseHeader({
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
  onCategoryChange: (name: string) => void;
  categoryChips: ShowcaseChipItem[];
  navLinks: ShowcaseNavLink[];
  itemCount: number;
  onOpenCart: () => void;
  onOpenCategory: (slug: string) => void;
  style?: CSSProperties;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const showSearch = section.settings.showSearch !== false;
  const showCart = section.settings.showCart !== false;

  return (
    <>
      <header
        id="showcase-top"
        style={style}
        className="sticky top-0 z-30 border-b border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)]/95 backdrop-blur-md"
      >
        <div
          className={`${SHOWCASE_WRAP} flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pb-2.5 pt-1 lg:h-[64px] lg:flex-nowrap lg:gap-6 lg:py-0`}
        >
          <div className="flex h-[50px] items-center gap-2 lg:h-auto lg:shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="القائمة"
              aria-expanded={menuOpen}
              className="grid size-10 place-items-center rounded-[10px] text-[var(--sf-color-text,#18181B)] transition hover:bg-[var(--sf-color-surface-muted,#F2F2EE)] active:scale-[0.96] lg:hidden"
            >
              <RuneMenuIcon className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollToShowcaseTarget("showcase-top")}
              className="inline-flex min-h-10 items-center gap-2 text-[16px] font-bold tracking-tight text-[var(--sf-color-text,#18181B)] sm:text-[17px]"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-[8px] bg-[var(--sf-color-primary,#0F5C54)] text-[13px] font-bold text-[var(--sf-color-primary-foreground,#FFFFFF)]">
                {storeName.slice(0, 1)}
              </span>
              <span className="max-w-[175px] truncate sm:max-w-[220px]">{storeName}</span>
            </button>
          </div>

          {navLinks.length > 0 ? (
            <nav
              aria-label="التنقل الرئيسي"
              className="hidden items-center gap-5 text-[13.5px] font-medium text-[var(--sf-color-text-muted,#63636B)] lg:flex"
            >
              {navLinks.map(item => (
                <button
                  key={item.target}
                  type="button"
                  onClick={() => scrollToShowcaseTarget(item.target)}
                  className="inline-flex min-h-11 items-center transition hover:text-[var(--sf-color-primary,#0F5C54)]"
                >
                  {item.label}
                </button>
              ))}
            </nav>
          ) : null}

          <div className="order-2 flex h-[50px] items-center lg:order-4 lg:h-auto lg:shrink-0">
            {showCart ? (
              <button
                type="button"
                onClick={onOpenCart}
                aria-label="السلة"
                className="relative grid size-10 shrink-0 place-items-center rounded-[10px] border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface,#FFFFFF)] text-[var(--sf-color-text,#18181B)] transition hover:border-[var(--sf-color-primary,#0F5C54)] hover:text-[var(--sf-color-primary,#0F5C54)] active:scale-[0.96]"
              >
                <RuneBagIcon className="size-[18px]" />
                {itemCount > 0 ? (
                  <span
                    dir="ltr"
                    className="absolute -left-1.5 -top-1.5 grid min-w-[19px] place-items-center rounded-full bg-[var(--sf-color-primary,#0F5C54)] px-1 text-[10px] font-bold leading-[19px] text-[var(--sf-color-primary-foreground,#FFFFFF)]"
                  >
                    {itemCount}
                  </span>
                ) : null}
              </button>
            ) : null}
          </div>

          {showSearch ? (
            <label className="order-3 flex h-[40px] w-full items-center gap-2 rounded-full border border-[var(--sf-color-border,#E6E6E1)] bg-[var(--sf-color-surface-muted,#F2F2EE)] px-3.5 text-[13px] text-[var(--sf-color-text-muted,#63636B)] transition focus-within:border-[var(--sf-color-primary,#0F5C54)] focus-within:bg-[var(--sf-color-surface,#FFFFFF)] lg:w-[250px] xl:w-[290px]">
              <RuneSearchIcon className="size-4 shrink-0" />
              <input
                value={search}
                onChange={e => onSearchChange(e.target.value)}
                placeholder="ابحث عن منتج..."
                className="w-full bg-transparent text-[13px] text-[var(--sf-color-text,#18181B)] outline-none placeholder:text-[var(--sf-color-text-muted,#63636B)]"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="مسح البحث"
                  className="grid size-6 shrink-0 place-items-center rounded-full text-[var(--sf-color-text-muted,#63636B)] hover:text-[var(--sf-color-text,#18181B)]"
                >
                  <RuneXIcon className="size-3.5" />
                </button>
              ) : null}
            </label>
          ) : null}
        </div>

        {categoryChips.length > 0 ? (
          <div className="border-t border-[var(--sf-color-border,#E6E6E1)]/70 lg:hidden">
            <div
              className={`${SHOWCASE_WRAP} flex items-center gap-1.5 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
            >
              <button
                type="button"
                onClick={() => onCategoryChange("")}
                className={chipCls(activeCategory === "")}
              >
                الكل
              </button>
              {categoryChips.map(chip => {
                const active = activeCategory === chip.name;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => onCategoryChange(active ? "" : chip.name)}
                    className={chipCls(active)}
                  >
                    {chip.name}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </header>

      <ShowcaseMobileDrawer
        open={menuOpen}
        storeName={storeName}
        navLinks={navLinks}
        categoryChips={categoryChips}
        onClose={() => setMenuOpen(false)}
        onSelectCategory={onCategoryChange}
        onOpenCategory={onOpenCategory}
      />
    </>
  );
}
