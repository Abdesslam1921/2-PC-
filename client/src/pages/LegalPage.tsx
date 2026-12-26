import { useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { StorefrontThemeRoot } from "@/components/StorefrontThemeRoot";
import { StorePublicSettingsProvider, useStorePublicSettings } from "@/storefront/StorePublicSettingsContext";
import {
  StoreContactDetails,
  StoreLegalLinks,
} from "@/storefront/StoreLegalInfo";
import {
  LEGAL_PAGE_KEYS,
  LEGAL_PAGE_META,
  hasAnyContactInfo,
  hasAnyRegistrationInfo,
  resolveLegalText,
  type LegalPageKey,
} from "@shared/storefront/storePublicSettings";

function LegalPageContent({ page }: { page: LegalPageKey }) {
  const payload = useStorePublicSettings();
  const storeName = payload.storeName || "المتجر";
  const meta = LEGAL_PAGE_META[page];
  const content = resolveLegalText(payload, page, storeName);

  useEffect(() => {
    document.title = `${meta.label} | ${storeName}`;
  }, [meta.label, storeName]);

  return (
    <StorefrontThemeRoot>
      <div
        dir="rtl"
        className="min-h-screen bg-[var(--sf-color-background,var(--paper,#FFFCF6))] text-[var(--sf-color-text,var(--ink))]"
      >
        <header className="border-b border-[var(--sf-color-border,#E7E5DC)] bg-[var(--sf-color-surface,#FFFFFF)]">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <a
              href="/store"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-extrabold text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]"
            >
              <ArrowRight className="size-4" />
              {storeName}
            </a>
            <nav aria-label="الصفحات القانونية">
              <StoreLegalLinks
                linkClassName="text-xs font-bold text-[var(--sf-color-text-muted,#576B66)] hover:text-[var(--sf-color-text,var(--ink))]"
              />
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <h1 className="text-2xl font-extrabold sm:text-3xl">{meta.label}</h1>
          <article className="mt-6 whitespace-pre-line rounded-[24px] border border-[var(--sf-color-border,#E7E5DC)] bg-[var(--sf-color-surface,#FFFFFF)] p-5 text-sm leading-8 text-[var(--sf-color-text,#2E3833)] shadow-soft sm:p-7">
            {content}
          </article>
          {hasAnyContactInfo(payload.contact) ||
          hasAnyRegistrationInfo(payload.contact) ? (
            <section
              aria-label="معلومات الاتصال"
              className="mt-6 rounded-[24px] border border-[var(--sf-color-border,#E7E5DC)] bg-[var(--sf-color-surface,#FFFFFF)] p-5 sm:p-7"
            >
              <StoreContactDetails heading />
            </section>
          ) : null}
          <nav
            aria-label="تصفح الصفحات القانونية"
            className="mt-6 border-t border-[var(--sf-color-border,#E7E5DC)] pt-4"
          >
            <StoreLegalLinks linkClassName="text-xs font-bold text-[var(--sf-color-primary-ink,var(--sf-color-primary,var(--brand)))]" />
            <div className="mt-2">
              <a
                href="/store"
                className="inline-flex min-h-11 items-center text-xs font-bold text-[var(--sf-color-text-muted,#576B66)]"
              >
                العودة إلى المتجر
              </a>
            </div>
          </nav>
        </main>
        <footer className="border-t border-[var(--sf-color-border,#E7E5DC)] px-4 py-6 text-center text-[11px] text-[var(--sf-color-text-muted,#576B66)]">
          © {new Date().getFullYear()} {storeName} — جميع الحقوق محفوظة
        </footer>
      </div>
    </StorefrontThemeRoot>
  );
}

export default function LegalPage({ page }: { page: LegalPageKey }) {
  const resolvedPage: LegalPageKey = LEGAL_PAGE_KEYS.includes(page)
    ? page
    : "privacy";
  return (
    <StorePublicSettingsProvider>
      <LegalPageContent page={resolvedPage} />
    </StorePublicSettingsProvider>
  );
}
