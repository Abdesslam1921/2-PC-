import { useEffect } from "react";
import { RuneXIcon } from "./runeIcons";
import {
  scrollToShowcaseTarget,
  type ShowcaseChipItem,
  type ShowcaseNavLink,
} from "./types";

export function ShowcaseMobileDrawer({
  open,
  storeName,
  navLinks,
  categoryChips,
  onClose,
  onSelectCategory,
  onOpenCategory,
}: {
  open: boolean;
  storeName: string;
  navLinks: ShowcaseNavLink[];
  categoryChips: ShowcaseChipItem[];
  onClose: () => void;
  onSelectCategory: (name: string) => void;
  onOpenCategory: (slug: string) => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="قائمة التنقل"
    >
      <button
        type="button"
        aria-label="إغلاق القائمة"
        onClick={onClose}
        className="fixed inset-0 bg-black/40"
      />
      <aside className="fixed inset-y-0 right-0 z-10 flex w-[280px] max-w-[85vw] flex-col bg-[var(--sf-color-surface,#FFFFFF)] shadow-xl">
        <div className="flex h-[56px] items-center justify-between border-b border-[var(--sf-color-border,#E6E6E1)] px-4">
          <span className="truncate text-[15px] font-bold text-[var(--sf-color-text,#18181B)]">
            {storeName}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق القائمة"
            className="grid size-10 place-items-center rounded-[10px] text-[var(--sf-color-text-muted,#63636B)] hover:bg-[var(--sf-color-surface-muted,#F2F2EE)]"
          >
            <RuneXIcon className="size-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {navLinks.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2 pb-1 text-[11px] font-semibold text-[var(--sf-color-text-muted,#63636B)]">
                أقسام المتجر
              </p>
              {navLinks.map(item => (
                <button
                  key={item.target}
                  type="button"
                  onClick={() => {
                    onClose();
                    scrollToShowcaseTarget(item.target);
                  }}
                  className="flex min-h-11 w-full items-center rounded-[10px] px-3 text-[14px] font-semibold text-[var(--sf-color-text,#18181B)] hover:bg-[var(--sf-color-surface-muted,#F2F2EE)]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}

          {categoryChips.length > 0 ? (
            <div className="mt-5 space-y-1 border-t border-[var(--sf-color-border,#E6E6E1)] pt-4">
              <p className="px-2 pb-1 text-[11px] font-semibold text-[var(--sf-color-text-muted,#63636B)]">
                الفئات
              </p>
              {categoryChips.map(chip => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    if (chip.slug) onOpenCategory(chip.slug);
                    else {
                      onSelectCategory(chip.name);
                      scrollToShowcaseTarget("showcase-grid");
                    }
                  }}
                  className="flex min-h-11 w-full items-center rounded-[10px] px-3 text-[14px] font-medium text-[var(--sf-color-text,#18181B)] hover:bg-[var(--sf-color-surface-muted,#F2F2EE)]"
                >
                  {chip.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
