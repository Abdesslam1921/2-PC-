export function StoreFooter() {
  return (
    <footer className="border-t border-[var(--sf-color-border,#EAE8E0)] bg-[var(--sf-color-surface,#FFFFFF)] px-4 py-10 text-center text-xs text-[var(--sf-color-text-muted,#576B66)] sm:px-6">
      © {new Date().getFullYear()} متجرك — الدفع عند الاستلام · توصيل 58 ولاية
    </footer>
  );
}
