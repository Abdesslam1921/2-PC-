import { useState, type CSSProperties } from "react";
import { Menu, Search, ShoppingCart, UserRound, X } from "lucide-react";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { SHOWCASE_WRAP, scrollToShowcaseTarget, str } from "./types";

export function ShowcaseAnnouncement({
  section,
  style,
}: {
  section: StorefrontSection;
  style?: CSSProperties;
}) {
  const mainText = str(section.settings.text);
  const subText = str(section.settings.subtitle);
  if (!mainText && !subText) return null;
  return (
    <div
      style={style}
      className="bg-[var(--sf-color-accent,#003049)] px-4 py-2.5 text-center text-[12px] font-bold text-[var(--sf-color-text-inverted,#FFFFFF)]"
    >
      {mainText ? <div>{mainText}</div> : null}
      {subText ? (
        <div className="mt-0.5 text-[11px] font-semibold text-[var(--sf-color-text-inverted,#FFFFFF)] opacity-85">
          {subText}
        </div>
      ) : null}
    </div>
  );
}

export function ShowcaseHeader({
  section,
  storeName,
  search,
  onSearchChange,
  itemCount,
  onOpenCart,
  style,
}: {
  section: StorefrontSection;
  storeName: string;
  search: string;
  onSearchChange: (value: string) => void;
  itemCount: number;
  onOpenCart: () => void;
  style?: CSSProperties;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navItems = [
    { label: "الرئيسية", target: "showcase-top" },
    { label: "الأكثر طلبًا", target: "showcase-featured" },
    { label: "المنتجات", target: "showcase-grid" },
    { label: "لماذا نحن", target: "showcase-benefits" },
  ];

  const navigate = (target: string) => {
    setMenuOpen(false);
    scrollToShowcaseTarget(target);
  };

  return (
    <header
      id="showcase-top"
      style={style}
      className="sticky top-0 z-30 border-b border-[var(--sf-color-border,#E2E8F0)] bg-[color-mix(in_srgb,var(--sf-color-surface,#FFFFFF)_94%,transparent)] backdrop-blur-md"
    >
      <div
        className={`${SHOWCASE_WRAP} grid min-h-[72px] grid-cols-[1fr_auto_1fr] items-center gap-3 py-2.5`}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMenuOpen(prev => !prev)}
            aria-label="القائمة"
            className="grid size-11 place-items-center rounded-full border border-[var(--sf-color-border,#E2E8F0)] text-[var(--sf-color-text,#0F172A)] lg:hidden"
          >
            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden items-center gap-5 text-[13.5px] font-bold text-[var(--sf-color-text-muted,#475569)] lg:flex"
          >
            {navItems.map((item, idx) => (
              <button
                key={item.target}
                type="button"
                onClick={() => navigate(item.target)}
                className={`inline-flex min-h-11 items-center transition hover:text-[var(--sf-color-primary,#D62828)] ${
                  idx === 0 ? "text-[var(--sf-color-primary,#D62828)]" : ""
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => navigate("showcase-top")}
          className="inline-flex min-h-11 items-center gap-2.5 text-[18px] font-black tracking-tight text-[var(--sf-color-text,#0F172A)]"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[image:var(--sf-brand-fill,linear-gradient(var(--sf-color-primary,#D62828),var(--sf-color-primary,#D62828)))] bg-[var(--sf-color-primary,#D62828)] text-[15px] font-black text-[var(--sf-color-primary-foreground,#FFFFFF)]">
            {storeName.slice(0, 1)}
          </span>
          <span className="max-w-[150px] truncate sm:max-w-[220px]">
            {storeName}
          </span>
        </button>

        <div className="flex items-center justify-end gap-2">
          {section.settings.showSearch !== false ? (
            <label className="hidden h-11 w-[210px] items-center gap-2 rounded-full border border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface-muted,#EDF2F4)] px-3.5 text-[12.5px] text-[var(--sf-color-text-muted,#475569)] focus-within:border-[var(--sf-color-primary,#D62828)] md:flex">
              <Search className="size-4 shrink-0" />
              <input
                value={search}
                onChange={e => onSearchChange(e.target.value)}
                placeholder="ابحث عن منتج…"
                className="w-full bg-transparent text-[var(--sf-color-text,#0F172A)] outline-none placeholder:text-[var(--sf-color-text-muted,#475569)]"
              />
            </label>
          ) : null}
          {section.settings.showCart !== false ? (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label="السلة"
              className="relative grid size-11 shrink-0 place-items-center rounded-full border border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface,#FFFFFF)] text-[var(--sf-color-text,#0F172A)] transition hover:border-[var(--sf-color-primary,#D62828)] hover:text-[var(--sf-color-primary,#D62828)]"
            >
              <ShoppingCart className="size-[18px]" />
              {itemCount > 0 ? (
                <span className="absolute -left-1 -top-1 grid min-w-[20px] place-items-center rounded-full bg-[var(--sf-color-primary,#D62828)] px-1 text-[10px] font-extrabold text-[var(--sf-color-primary-foreground,#FFFFFF)]">
                  {itemCount}
                </span>
              ) : null}
            </button>
          ) : null}
          {section.settings.showAccount === true ? (
            <button
              type="button"
              aria-label="الحساب"
              className="hidden size-11 shrink-0 place-items-center rounded-full border border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface,#FFFFFF)] text-[var(--sf-color-text,#0F172A)] sm:grid"
            >
              <UserRound className="size-[18px]" />
            </button>
          ) : null}
        </div>
      </div>

      {menuOpen ? (
        <div className="border-t border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface,#FFFFFF)] px-4 py-3 lg:hidden">
          {section.settings.showSearch !== false ? (
            <label className="mb-2.5 flex h-11 items-center gap-2 rounded-full border border-[var(--sf-color-border,#E2E8F0)] bg-[var(--sf-color-surface-muted,#EDF2F4)] px-3.5 text-[13px] text-[var(--sf-color-text-muted,#475569)]">
              <Search className="size-4 shrink-0" />
              <input
                value={search}
                onChange={e => onSearchChange(e.target.value)}
                placeholder="ابحث عن منتج…"
                className="w-full bg-transparent text-[var(--sf-color-text,#0F172A)] outline-none"
              />
            </label>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {navItems.map(item => (
              <button
                key={item.target}
                type="button"
                onClick={() => navigate(item.target)}
                className="inline-flex min-h-11 items-center rounded-full bg-[var(--sf-color-surface-muted,#EDF2F4)] px-4 text-[13px] font-bold text-[var(--sf-color-text,#0F172A)]"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </header>
  );
}
