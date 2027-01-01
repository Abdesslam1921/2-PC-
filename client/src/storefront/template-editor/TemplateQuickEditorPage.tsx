import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "wouter";
import { ArrowRight, Loader2, Monitor, Palette, Redo2, Rocket, Save, Smartphone, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ShowcaseStorefront } from "@/storefront/ShowcaseStorefront";
import { LuxuryMinimalStorefront } from "@/storefront/LuxuryMinimalStorefront";
import { useStoreDraft } from "@/storefront/editor/useStoreDraft";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/i18n/LanguageContext";
import { prepareImageForUpload, uploadResultMessage } from "@/lib/imageUpload";
import { resolveStorefrontTokens } from "@shared/storefront/themeResolve";
import {
  isStorefrontPreviewDemoEnabled,
  type StorefrontSection,
} from "@shared/storefront/storefrontConfig";
import { HeroSlidesEditor, ImageUploadField } from "./HeroSlidesEditor";
import { SectionsOrderEditor } from "./SectionsOrderEditor";
import { CategoryImagesEditor } from "./CategoryImagesEditor";

const QUICK_EDITOR_TEMPLATES = new Set(["showcase", "luxury-minimal"]);

function PanelCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-[#E6E6E1] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <h2 className="text-[14px] font-black text-[#18181B]">{title}</h2>
      {children}
    </section>
  );
}

/** True 390px-wide viewport so CSS media queries and <picture> sources match real mobile. */
function MobilePreviewFrame({ previewStyle, children }: { previewStyle: CSSProperties; children: ReactNode }) {
  const { t } = useLanguage();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);

  const syncIframe = () => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc) return;
    Object.assign(doc.documentElement, { dir: "rtl", lang: "ar", className: document.documentElement.className });
    Object.assign(doc.body.style, { margin: "0", background: "#fff" });
    if (!doc.head.querySelector("base")) {
      const base = doc.createElement("base");
      base.href = document.baseURI;
      doc.head.appendChild(base);
    }
    doc.head.querySelectorAll("[data-sf-mirrored]").forEach(el => el.remove());
    document.head.querySelectorAll('link[rel="stylesheet"], style').forEach(node => {
      const clone = node.cloneNode(true) as HTMLElement;
      if (clone instanceof HTMLLinkElement && node instanceof HTMLLinkElement) clone.href = node.href;
      clone.setAttribute("data-sf-mirrored", "1");
      doc.head.appendChild(clone);
    });
    let root = doc.getElementById("sf-mobile-root");
    if (!root) doc.body.appendChild(Object.assign(doc.createElement("div"), { id: "sf-mobile-root" }));
    setMountNode(doc.getElementById("sf-mobile-root"));
  };
  useEffect(() => { syncIframe(); }, []);
  return (
    <div className="mx-auto w-full max-w-[390px] overflow-hidden rounded-2xl border border-[#D8D8D2] bg-white shadow-sm">
      <iframe ref={iframeRef} title={t("te.previewPhoneTitle")} data-testid="preview-frame" onLoad={syncIframe} className="block h-[720px] max-h-[calc(100vh-148px)] w-full border-0 bg-white" />
      {mountNode ? (
        createPortal(
          <div data-sf-root dir="rtl" style={previewStyle}>
            {children}
          </div>,
          mountNode
        )
      ) : null}
    </div>
  );
}

function PromoSectionEditor({
  section,
  onUpdateSection,
}: {
  section: StorefrontSection;
  onUpdateSection: (updater: (current: StorefrontSection) => StorefrontSection) => void;
}) {
  const { t } = useLanguage();
  const uploadAsset = trpc.storefront.uploadAsset.useMutation();
  const [busy, setBusy] = useState(false);
  const title = typeof section.settings.title === "string" ? section.settings.title : "";
  const body = typeof section.settings.body === "string" ? section.settings.body : "";
  const ctaLabel = typeof section.settings.ctaLabel === "string" ? section.settings.ctaLabel : "";
  const imageUrl = typeof section.settings.imageUrl === "string" ? section.settings.imageUrl : "";

  const handleUpload = async (file: File) => {
    setBusy(true);
    try {
      const prepared = await prepareImageForUpload(file);
      const uploaded = await uploadAsset.mutateAsync({ fileName: prepared.fileName, dataUrl: prepared.dataUrl });
      onUpdateSection(cur => ({ ...cur, settings: { ...cur.settings, imageUrl: uploaded.url } }));
      toast.success(uploadResultMessage(uploaded.originalBytes, uploaded.optimizedBytes));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("te.uploadError")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="promo-enabled" className="text-[13px] font-bold text-[#18181B]">
          {t("te.showPromo")}
        </Label>
        <Switch
          id="promo-enabled"
          checked={section.enabled}
          aria-label={t("te.showPromo")}
          onCheckedChange={enabled => onUpdateSection(cur => ({ ...cur, enabled }))}
        />
      </div>
      <ImageUploadField
        label={t("te.promoImage")}
        urlAriaLabel={t("te.promoImageAria")}
        value={imageUrl}
        busy={busy}
        onUpload={file => void handleUpload(file)}
        onChangeUrl={next => onUpdateSection(cur => ({ ...cur, settings: { ...cur.settings, imageUrl: next } }))}
      />
      <div className="space-y-1">
        <Label htmlFor="promo-title" className="text-[12px] font-bold text-[#18181B]">
          {t("te.promoTitle")}
        </Label>
        <Input
          id="promo-title"
          value={title}
          maxLength={160}
          placeholder={t("te.promoTitlePlaceholder")}
          onChange={e => onUpdateSection(cur => ({ ...cur, settings: { ...cur.settings, title: e.target.value } }))}
          className="min-h-10 rounded-lg border-[#E6E6E1] bg-white text-[13px]"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="promo-body" className="text-[12px] font-bold text-[#18181B]">
          {t("te.promoBody")}
        </Label>
        <Input
          id="promo-body"
          value={body}
          maxLength={320}
          placeholder={t("te.promoBodyPlaceholder")}
          onChange={e => onUpdateSection(cur => ({ ...cur, settings: { ...cur.settings, body: e.target.value } }))}
          className="min-h-10 rounded-lg border-[#E6E6E1] bg-white text-[13px]"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="promo-cta" className="text-[12px] font-bold text-[#18181B]">
          {t("ed.lbl.buttonText")}
        </Label>
        <Input
          id="promo-cta"
          value={ctaLabel}
          maxLength={80}
          placeholder={t("te.promoCtaPlaceholder")}
          onChange={e => onUpdateSection(cur => ({ ...cur, settings: { ...cur.settings, ctaLabel: e.target.value } }))}
          className="min-h-10 rounded-lg border-[#E6E6E1] bg-white text-[13px]"
        />
      </div>
    </div>
  );
}

export default function TemplateQuickEditorPage() {
  const { t, locale } = useLanguage();
  const [, setLocation] = useLocation();
  const [viewport, setViewport] = useState<"mobile" | "desktop">("mobile");
  const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit");
  const activeStore = trpc.stores.active.useQuery(undefined, { retry: false });
  const storeName =
    activeStore.data?.name || t("ed.page.storeFallback");
  const {
    managed, config, update, undo, redo, canUndo, canRedo,
    dirty, saving, conflict, flushSave, forceSave, publish, reloadLatest,
  } = useStoreDraft();

  const previewStyle = useMemo<CSSProperties>(
    () => (config ? ({ ...resolveStorefrontTokens(config.templateKey, config.theme ?? {}), fontFamily: "var(--sf-font-heading, revert-layer)" } as CSSProperties) : {}),
    [config]
  );

  const updateSection = (id: string, fn: (cur: StorefrontSection) => StorefrontSection) => {
    if (!config) return;
    update({ ...config, sections: config.sections.map(s => (s.id === id ? fn(s) : s)) });
  };

  const handleSaveDraft = async () => {
    if (conflict !== null) return void forceSave();
    const res = await flushSave();
    if (res.ok) toast.success(t("te.toast.draftSaved"));
  };

  if (managed.isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#F6F6F4]">
        <Loader2 className="size-8 animate-spin text-[#0F5C54]" />
      </div>
    );
  }

  if (!config || !QUICK_EDITOR_TEMPLATES.has(config.templateKey)) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#F6F6F4] px-6 text-center">
        <div className="max-w-md space-y-4 rounded-2xl border border-[#E6E6E1] bg-white p-6">
          <h1 className="text-[16px] font-black text-[#18181B]">
            {!config ? t("te.noDraftTitle") : t("te.wrongTemplateTitle")}
          </h1>
          <p className="text-[13px] leading-6 text-[#52525B]">
{!config ? t("te.noDraftDesc") : t("te.wrongTemplateDesc")}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => setLocation("/templates")} className="bg-[#0F5C54] text-white hover:bg-[#0B4640]">
              {t("te.backTemplates")}
            </Button>
            {config ? <Button variant="outline" onClick={() => setLocation("/store/editor")}>
                {t("te.openFullEditor")}
              </Button> : null}
          </div>
        </div>
      </div>
    );
  }

  const isLuxuryMinimal = config.templateKey === "luxury-minimal";
  const announcement = config.sections.find(s => s.type === "announcement");
  const header = config.sections.find(s => s.type === "header");
  const hero = config.sections.find(s => s.type === "hero");
  const promo = config.sections.find(s => s.type === "promo");
  const categories = config.sections.find(s => s.type === "categories");
  const showCart = header?.settings?.showCart !== false;
  const showPreviewDemo = isStorefrontPreviewDemoEnabled(config);
  const statusLabel = saving
    ? t("te.status.saving")
    : dirty
      ? t("te.status.unsaved")
      : t("te.status.saved");
  const storefrontNode = isLuxuryMinimal ? (
    <LuxuryMinimalStorefront
      config={config}
      storeName={storeName}
      allowDemo
      showDemo={showPreviewDemo}
    />
  ) : (
    <ShowcaseStorefront config={config} storeName={storeName} allowDemo />
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F6F4] text-[#18181B]">
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E6E1] bg-white px-3 py-2.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setLocation("/templates")} className="min-h-10 rounded-xl border-[#E6E6E1] font-bold">
            <ArrowRight
              className={`ms-1 size-4 ${locale === "ar" ? "" : "rotate-180"}`}
            />{" "}
            {t("te.backTemplatesShort")}
          </Button>
          <span className="rounded-full bg-[#F2F2EE] px-3 py-1 text-[11.5px] font-bold text-[#18181B]" data-testid="draft-status-pill">{statusLabel}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => setLocation("/store/editor")} className="min-h-10 rounded-xl border-[#E6E6E1] font-bold">
            <Palette className="ms-1.5 size-4" /> {t("te.themeAndColors")}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" variant="outline" size="icon" disabled={!canUndo} onClick={undo} aria-label={t("ed.page.undo")} className="size-10 rounded-xl border-[#E6E6E1]"><Undo2 className="size-4" /></Button>
          <Button type="button" variant="outline" size="icon" disabled={!canRedo} onClick={redo} aria-label={t("ed.page.redo")} className="size-10 rounded-xl border-[#E6E6E1]"><Redo2 className="size-4" /></Button>
          <Button type="button" variant="outline" size="sm" onClick={() => void handleSaveDraft()} className="min-h-10 rounded-xl border-[#E6E6E1] font-bold"><Save className="ms-1.5 size-4" /> {t("te.saveDraft")}</Button>
          <Button type="button" size="sm" onClick={() => void publish()} className="min-h-10 rounded-xl bg-[#0F5C54] font-bold text-white hover:bg-[#0B4640]"><Rocket className="ms-1.5 size-4" /> {t("ed.page.publish")}</Button>
        </div>
      </header>

      {conflict !== null ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-[12.5px] font-bold text-amber-950">
          <span>{t("te.conflict", { version: conflict })}</span>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => void reloadLatest()}>
              {t("ed.page.reloadLatest")}
            </Button>
            <Button type="button" size="sm" onClick={() => void forceSave()} className="bg-amber-700 text-white hover:bg-amber-800">
              {t("ed.page.forceSave")}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="flex border-b border-[#E6E6E1] bg-white lg:hidden" role="tablist">
        {(["edit", "preview"] as const).map(tab => (
          <button key={tab} type="button" role="tab" aria-selected={mobileTab === tab} onClick={() => setMobileTab(tab)} className={`min-h-11 flex-1 text-[13px] font-black ${mobileTab === tab ? "border-b-2 border-[#0F5C54] text-[#0F5C54]" : "text-[#52525B]"}`}>
            {tab === "edit" ? t("te.tab.edit") : t("te.tab.preview")}
          </button>
        ))}
      </div>

      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[420px_1fr]">
        <aside className={`${mobileTab === "edit" ? "block" : "hidden"} space-y-4 overflow-y-auto border-s border-[#E6E6E1] bg-[#F6F6F4] p-4 lg:block lg:max-h-[calc(100vh-61px)]`}>
          {isLuxuryMinimal ? (
            <PanelCard title={t("te.panel.demoPreview")}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label htmlFor="luxury-demo-toggle" className="text-[13px] font-bold text-[#18181B]">
                    {t("te.demoProducts")}
                  </Label>
                  <p className="mt-0.5 text-[11.5px] leading-5 text-[#52525B]">
                    {t("te.demoDesc")}
                  </p>
                </div>
                <Switch
                  id="luxury-demo-toggle"
                  data-testid="luxury-demo-toggle"
                  checked={showPreviewDemo}
                  aria-label={t("te.demoProducts")}
                  onCheckedChange={checked => {
                    if (!header) return;
                    updateSection(header.id, cur => ({
                      ...cur,
                      settings: { ...cur.settings, previewDemo: checked },
                    }));
                  }}
                />
              </div>
            </PanelCard>
          ) : null}
          <PanelCard title={t("te.panel.cart")}>
            {header ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label htmlFor="header-show-cart" className="text-[13px] font-bold text-[#18181B]">
                    {t("te.showCart")}
                  </Label>
                  <p className="mt-0.5 text-[11.5px] leading-5 text-[#52525B]">
                    {t("te.showCartDesc")}
                  </p>
                </div>
                <Switch
                  id="header-show-cart"
                  data-testid="header-show-cart"
                  checked={showCart}
                  aria-label={t("te.showCart")}
                  onCheckedChange={checked =>
                    updateSection(header.id, cur => ({
                      ...cur,
                      settings: { ...cur.settings, showCart: checked },
                    }))
                  }
                />
              </div>
            ) : <p className="text-[12.5px] text-[#52525B]">
                {t("te.headerMissing")}
              </p>}
          </PanelCard>
          <PanelCard title={t("te.panel.announcement")}>
            {announcement ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="announcement-enabled" className="text-[13px] font-bold text-[#18181B]">{t("te.showAnnouncement")}</Label>
                  <Switch id="announcement-enabled" checked={announcement.enabled} aria-label={t("te.showAnnouncement")} onCheckedChange={enabled => updateSection(announcement.id, cur => ({ ...cur, enabled }))} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="announcement-text" className="text-[12px] font-bold text-[#18181B]">
                    {t("ed.lbl.announcementText")}
                  </Label>
                  <Input id="announcement-text" value={typeof announcement.settings.text === "string" ? announcement.settings.text : ""} maxLength={600} placeholder={t("te.announcementPlaceholder")} onChange={e => updateSection(announcement.id, cur => ({ ...cur, settings: { ...cur.settings, text: e.target.value } }))} className="min-h-10 rounded-lg border-[#E6E6E1] bg-white text-[13px]" />
                </div>
              </div>
            ) : <p className="text-[12.5px] text-[#52525B]">
                  {t("te.announcementMissing")}
                </p>}
          </PanelCard>
          <PanelCard title={t("te.panel.hero")}>{hero ? <HeroSlidesEditor section={hero} onUpdateSection={fn => updateSection(hero.id, fn)} /> : <p className="text-[12.5px] text-[#52525B]">
              {t("te.heroMissing")}
            </p>}</PanelCard>
          <PanelCard title={t("te.panel.promo")}>{promo ? <PromoSectionEditor section={promo} onUpdateSection={fn => updateSection(promo.id, fn)} /> : <p className="text-[12.5px] text-[#52525B]">
              {t("te.promoMissing")}
            </p>}</PanelCard>
          <PanelCard title={t("te.panel.order")}><SectionsOrderEditor sections={config.sections} onChangeSections={sections => update({ ...config, sections })} /></PanelCard>
          <PanelCard title={t("te.panel.categories")}>{categories ? <CategoryImagesEditor section={categories} onUpdateSection={fn => updateSection(categories.id, fn)} /> : <p className="text-[12.5px] text-[#52525B]">
              {t("te.categoriesMissing")}
            </p>}</PanelCard>
        </aside>

        <main className={`${mobileTab === "preview" ? "flex" : "hidden"} flex-1 flex-col bg-[#ECECE8] lg:flex lg:max-h-[calc(100vh-61px)]`}>
          <div className="flex flex-wrap items-center justify-center gap-2 border-b border-[#E6E6E1] bg-white/90 px-4 py-2">
            <Button type="button" size="sm" variant={viewport === "mobile" ? "default" : "outline"} onClick={() => setViewport("mobile")} className={viewport === "mobile" ? "bg-[#0F5C54] text-white hover:bg-[#0B4640]" : "border-[#E6E6E1]"}><Smartphone className="ms-1.5 size-4" /> {t("te.viewport.mobile")}</Button>
            <Button type="button" size="sm" variant={viewport === "desktop" ? "default" : "outline"} onClick={() => setViewport("desktop")} className={viewport === "desktop" ? "bg-[#0F5C54] text-white hover:bg-[#0B4640]" : "border-[#E6E6E1]"}><Monitor className="ms-1.5 size-4" /> {t("te.viewport.desktop")}</Button>
          </div>
          <div className="flex-1 overflow-auto p-3 sm:p-5">
            {viewport === "mobile" ? (
              <MobilePreviewFrame previewStyle={previewStyle}>{storefrontNode}</MobilePreviewFrame>
            ) : (
              <div data-testid="preview-frame" data-sf-root dir="rtl" style={previewStyle} className="mx-auto w-full overflow-hidden rounded-2xl border border-[#D8D8D2] bg-white shadow-sm">{storefrontNode}</div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
