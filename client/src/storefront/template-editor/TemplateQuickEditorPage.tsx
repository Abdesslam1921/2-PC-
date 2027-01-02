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
import { AthleticEditorialStorefront } from "@/storefront/AthleticEditorialStorefront";
import { TechShowcaseStorefront } from "@/storefront/TechShowcaseStorefront";
import { useStoreDraft } from "@/storefront/editor/useStoreDraft";
import { trpc } from "@/lib/trpc";
import { prepareImageForUpload, uploadResultMessage } from "@/lib/imageUpload";
import { resolveStorefrontTokens } from "@shared/storefront/themeResolve";
import {
  isStorefrontPreviewDemoEnabled,
  type StorefrontSection,
} from "@shared/storefront/storefrontConfig";
import { HeroSlidesEditor, ImageUploadField } from "./HeroSlidesEditor";
import { SectionsOrderEditor } from "./SectionsOrderEditor";
import { CategoryImagesEditor } from "./CategoryImagesEditor";

const QUICK_EDITOR_TEMPLATES = new Set([
  "showcase",
  "luxury-minimal",
  "athletic-editorial",
  "tech-showcase",
]);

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
      <iframe ref={iframeRef} title="معاينة الهاتف" data-testid="preview-frame" onLoad={syncIframe} className="block h-[720px] max-h-[calc(100vh-148px)] w-full border-0 bg-white" />
      {mountNode ? createPortal(<div data-sf-root style={previewStyle}>{children}</div>, mountNode) : null}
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
      toast.error(error instanceof Error ? error.message : "تعذر رفع الصورة.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="promo-enabled" className="text-[13px] font-bold text-[#18181B]">إظهار قسم الصورة التحريري</Label>
        <Switch
          id="promo-enabled"
          checked={section.enabled}
          aria-label="إظهار قسم الصورة التحريري"
          onCheckedChange={enabled => onUpdateSection(cur => ({ ...cur, enabled }))}
        />
      </div>
      <ImageUploadField
        label="صورة القسم التحريري"
        urlAriaLabel="رابط صورة القسم التحريري"
        value={imageUrl}
        busy={busy}
        onUpload={file => void handleUpload(file)}
        onChangeUrl={next => onUpdateSection(cur => ({ ...cur, settings: { ...cur.settings, imageUrl: next } }))}
      />
      <div className="space-y-1">
        <Label htmlFor="promo-title" className="text-[12px] font-bold text-[#18181B]">عنوان القسم</Label>
        <Input
          id="promo-title"
          value={title}
          maxLength={160}
          placeholder="اختيارات منتقاة"
          onChange={e => onUpdateSection(cur => ({ ...cur, settings: { ...cur.settings, title: e.target.value } }))}
          className="min-h-10 rounded-lg border-[#E6E6E1] bg-white text-[13px]"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="promo-body" className="text-[12px] font-bold text-[#18181B]">وصف مختصر</Label>
        <Input
          id="promo-body"
          value={body}
          maxLength={320}
          placeholder="تصفح أبرز القطع المتوفرة في المتجر."
          onChange={e => onUpdateSection(cur => ({ ...cur, settings: { ...cur.settings, body: e.target.value } }))}
          className="min-h-10 rounded-lg border-[#E6E6E1] bg-white text-[13px]"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="promo-cta" className="text-[12px] font-bold text-[#18181B]">نص الزر</Label>
        <Input
          id="promo-cta"
          value={ctaLabel}
          maxLength={80}
          placeholder="استكشف المجموعة"
          onChange={e => onUpdateSection(cur => ({ ...cur, settings: { ...cur.settings, ctaLabel: e.target.value } }))}
          className="min-h-10 rounded-lg border-[#E6E6E1] bg-white text-[13px]"
        />
      </div>
    </div>
  );
}

export default function TemplateQuickEditorPage() {
  const [, setLocation] = useLocation();
  const [viewport, setViewport] = useState<"mobile" | "desktop">("mobile");
  const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit");
  const activeStore = trpc.stores.active.useQuery(undefined, { retry: false });
  const storeName = activeStore.data?.name || "المتجر";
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
    if (res.ok) toast.success("تم حفظ المسودة.");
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
      <div dir="rtl" className="grid min-h-screen place-items-center bg-[#F6F6F4] px-6 text-center">
        <div className="max-w-md space-y-4 rounded-2xl border border-[#E6E6E1] bg-white p-6">
          <h1 className="text-[16px] font-black text-[#18181B]">
            {!config ? "لا توجد مسودة قالب مهيّأة بعد." : "هذا المحرر السريع مخصص لقوالب Showcase وLuxury Minimal وAthletic Editorial وTech Showcase فقط."}
          </h1>
          <p className="text-[13px] leading-6 text-[#52525B]">
            {!config
              ? "اختر قالب Showcase أو Luxury Minimal أو Athletic Editorial أو Tech Showcase من صفحة القوالب ثم اضغط «تعديل» للبدء."
              : "لتحرير القالب الحالي، افتح المحرر الكامل أو انتقل إلى القوالب لاختيار أحد قوالب الجيل الثاني."}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => setLocation("/templates")} className="bg-[#0F5C54] text-white hover:bg-[#0B4640]">العودة إلى القوالب</Button>
            {config ? <Button variant="outline" onClick={() => setLocation("/store/editor")}>فتح المحرر الكامل</Button> : null}
          </div>
        </div>
      </div>
    );
  }

  const isLuxuryMinimal = config.templateKey === "luxury-minimal";
  const isAthleticEditorial = config.templateKey === "athletic-editorial";
  const isTechShowcase = config.templateKey === "tech-showcase";
  const supportsPreviewDemoToggle =
    isLuxuryMinimal || isAthleticEditorial || isTechShowcase;
  const announcement = config.sections.find(s => s.type === "announcement");
  const header = config.sections.find(s => s.type === "header");
  const hero = config.sections.find(s => s.type === "hero");
  const promo = config.sections.find(s => s.type === "promo");
  const categories = config.sections.find(s => s.type === "categories");
  const showCart = header?.settings?.showCart !== false;
  const showPreviewDemo = isStorefrontPreviewDemoEnabled(config);
  const statusLabel = saving ? "جاري الحفظ..." : dirty ? "تغييرات غير محفوظة" : "محفوظ كمسودة";
  const storefrontNode = isLuxuryMinimal ? (
    <LuxuryMinimalStorefront
      config={config}
      storeName={storeName}
      allowDemo
      showDemo={showPreviewDemo}
    />
  ) : isAthleticEditorial ? (
    <AthleticEditorialStorefront
      config={config}
      storeName={storeName}
      allowDemo
      showDemo={showPreviewDemo}
    />
  ) : isTechShowcase ? (
    <TechShowcaseStorefront
      config={config}
      storeName={storeName}
      allowDemo
      showDemo={showPreviewDemo}
    />
  ) : (
    <ShowcaseStorefront config={config} storeName={storeName} allowDemo />
  );

  return (
    <div dir="rtl" className="flex min-h-screen flex-col bg-[#F6F6F4] text-[#18181B]">
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E6E1] bg-white px-3 py-2.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setLocation("/templates")} className="min-h-10 rounded-xl border-[#E6E6E1] font-bold">
            <ArrowRight className="ml-1 size-4" /> القوالب
          </Button>
          <span className="rounded-full bg-[#F2F2EE] px-3 py-1 text-[11.5px] font-bold text-[#18181B]" data-testid="draft-status-pill">{statusLabel}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => setLocation("/store/editor")} className="min-h-10 rounded-xl border-[#E6E6E1] font-bold">
            <Palette className="ml-1.5 size-4" /> الثيم والألوان
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" variant="outline" size="icon" disabled={!canUndo} onClick={undo} aria-label="تراجع" className="size-10 rounded-xl border-[#E6E6E1]"><Undo2 className="size-4" /></Button>
          <Button type="button" variant="outline" size="icon" disabled={!canRedo} onClick={redo} aria-label="إعادة" className="size-10 rounded-xl border-[#E6E6E1]"><Redo2 className="size-4" /></Button>
          <Button type="button" variant="outline" size="sm" onClick={() => void handleSaveDraft()} className="min-h-10 rounded-xl border-[#E6E6E1] font-bold"><Save className="ml-1.5 size-4" /> حفظ المسودة</Button>
          <Button type="button" size="sm" onClick={() => void publish()} className="min-h-10 rounded-xl bg-[#0F5C54] font-bold text-white hover:bg-[#0B4640]"><Rocket className="ml-1.5 size-4" /> نشر</Button>
        </div>
      </header>

      {conflict !== null ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-[12.5px] font-bold text-amber-950">
          <span>تغيّرت المسودة من جلسة أخرى (الإصدار {conflict}). لم يتم الكتابة فوقها تلقائياً.</span>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => void reloadLatest()}>تحميل الأحدث</Button>
            <Button type="button" size="sm" onClick={() => void forceSave()} className="bg-amber-700 text-white hover:bg-amber-800">فرض حفظ تعديلاتي</Button>
          </div>
        </div>
      ) : null}

      <div className="flex border-b border-[#E6E6E1] bg-white lg:hidden" role="tablist">
        {(["edit", "preview"] as const).map(tab => (
          <button key={tab} type="button" role="tab" aria-selected={mobileTab === tab} onClick={() => setMobileTab(tab)} className={`min-h-11 flex-1 text-[13px] font-black ${mobileTab === tab ? "border-b-2 border-[#0F5C54] text-[#0F5C54]" : "text-[#52525B]"}`}>
            {tab === "edit" ? "التعديلات" : "المعاينة"}
          </button>
        ))}
      </div>

      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[420px_1fr]">
        <aside className={`${mobileTab === "edit" ? "block" : "hidden"} space-y-5 overflow-y-auto border-l border-[#E6E6E1] bg-[#F6F6F4] p-4 lg:block lg:max-h-[calc(100vh-61px)]`}>
          {supportsPreviewDemoToggle ? (
            <div className="space-y-2.5">
              <p className="px-1 text-[11px] font-extrabold tracking-wide text-[#52525B]">المعاينة</p>
              <PanelCard title="معاينة المحتوى التجريبي">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <Label
                      htmlFor={
                        isLuxuryMinimal
                          ? "luxury-demo-toggle"
                          : isTechShowcase
                            ? "tech-demo-toggle"
                            : "athletic-demo-toggle"
                      }
                      className="text-[13px] font-bold text-[#18181B]"
                    >
                      المنتجات والمحتوى التجريبي في المعاينة
                    </Label>
                    <p className="mt-0.5 text-[11.5px] leading-5 text-[#52525B]">
                      يظهر لك فقط في المعاينة مع منتجاتك الحقيقية — لا يظهر للعملاء في المتجر العام أبداً.
                    </p>
                  </div>
                  <Switch
                    id={
                      isLuxuryMinimal
                        ? "luxury-demo-toggle"
                        : isTechShowcase
                          ? "tech-demo-toggle"
                          : "athletic-demo-toggle"
                    }
                    data-testid={isLuxuryMinimal ? "luxury-demo-toggle" : "preview-demo-toggle"}
                    checked={showPreviewDemo}
                    aria-label="المنتجات والمحتوى التجريبي في المعاينة"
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
            </div>
          ) : null}
          <div className="space-y-2.5">
            <p className="px-1 text-[11px] font-extrabold tracking-wide text-[#52525B]">الشراء والسلة</p>
            <PanelCard title="السلة والشراء">
              {header ? (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <Label htmlFor="header-show-cart" className="text-[13px] font-bold text-[#18181B]">
                      إظهار السلة وأزرار الإضافة للسلة
                    </Label>
                    <p className="mt-0.5 text-[11.5px] leading-5 text-[#52525B]">
                      يتحكم في أيقونة السلة بالترويسة وزر «أضف إلى السلة» في البطاقات وصفحة المنتج.
                    </p>
                  </div>
                  <Switch
                    id="header-show-cart"
                    data-testid="header-show-cart"
                    checked={showCart}
                    aria-label="إظهار السلة وأزرار الإضافة للسلة"
                    onCheckedChange={checked =>
                      updateSection(header.id, cur => ({
                        ...cur,
                        settings: { ...cur.settings, showCart: checked },
                      }))
                    }
                  />
                </div>
              ) : <p className="text-[12.5px] text-[#52525B]">قسم الترويسة غير موجود في المسودة الحالية.</p>}
            </PanelCard>
          </div>
          <div className="space-y-2.5">
            <p className="px-1 text-[11px] font-extrabold tracking-wide text-[#52525B]">الهوية والترويسة</p>
            <PanelCard title="شريط الإعلان العلوي">
              {announcement ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="announcement-enabled" className="text-[13px] font-bold text-[#18181B]">إظهار شريط الإعلان</Label>
                    <Switch id="announcement-enabled" checked={announcement.enabled} aria-label="إظهار شريط الإعلان" onCheckedChange={enabled => updateSection(announcement.id, cur => ({ ...cur, enabled }))} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="announcement-text" className="text-[12px] font-bold text-[#18181B]">نص الإعلان</Label>
                    <Input id="announcement-text" value={typeof announcement.settings.text === "string" ? announcement.settings.text : ""} maxLength={600} placeholder="اكتب رسالة الشريط العلوي..." onChange={e => updateSection(announcement.id, cur => ({ ...cur, settings: { ...cur.settings, text: e.target.value } }))} className="min-h-10 rounded-lg border-[#E6E6E1] bg-white text-[13px]" />
                  </div>
                </div>
              ) : <p className="text-[12.5px] text-[#52525B]">قسم الإعلان غير موجود في المسودة الحالية.</p>}
            </PanelCard>
          </div>
          <div className="space-y-2.5">
            <p className="px-1 text-[11px] font-extrabold tracking-wide text-[#52525B]">الرئيسية والأقسام</p>
            <PanelCard title="سلايدر الهيرو">{hero ? <HeroSlidesEditor section={hero} onUpdateSection={fn => updateSection(hero.id, fn)} /> : <p className="text-[12.5px] text-[#52525B]">قسم الهيرو غير موجود.</p>}</PanelCard>
            <PanelCard title="قسم الصورة التحريري">{promo ? <PromoSectionEditor section={promo} onUpdateSection={fn => updateSection(promo.id, fn)} /> : <p className="text-[12.5px] text-[#52525B]">قسم الصورة التحريري غير موجود.</p>}</PanelCard>
            <PanelCard title="ترتيب الأقسام وإظهارها"><SectionsOrderEditor sections={config.sections} onChangeSections={sections => update({ ...config, sections })} /></PanelCard>
          </div>
          <div className="space-y-2.5">
            <p className="px-1 text-[11px] font-extrabold tracking-wide text-[#52525B]">المنتجات والفئات</p>
            <PanelCard title="صور الفئات">{categories ? <CategoryImagesEditor section={categories} onUpdateSection={fn => updateSection(categories.id, fn)} /> : <p className="text-[12.5px] text-[#52525B]">قسم الفئات غير موجود.</p>}</PanelCard>
          </div>
        </aside>

        <main className={`${mobileTab === "preview" ? "flex" : "hidden"} flex-1 flex-col bg-[#ECECE8] lg:flex lg:max-h-[calc(100vh-61px)]`}>
          <div className="flex flex-wrap items-center justify-center gap-2 border-b border-[#E6E6E1] bg-white/90 px-4 py-2">
            <Button type="button" size="sm" variant={viewport === "mobile" ? "default" : "outline"} onClick={() => setViewport("mobile")} className={viewport === "mobile" ? "bg-[#0F5C54] text-white hover:bg-[#0B4640]" : "border-[#E6E6E1]"}><Smartphone className="ml-1.5 size-4" /> هاتف (390px)</Button>
            <Button type="button" size="sm" variant={viewport === "desktop" ? "default" : "outline"} onClick={() => setViewport("desktop")} className={viewport === "desktop" ? "bg-[#0F5C54] text-white hover:bg-[#0B4640]" : "border-[#E6E6E1]"}><Monitor className="ml-1.5 size-4" /> حاسوب (100%)</Button>
          </div>
          <div className="flex-1 overflow-auto p-3 sm:p-5">
            {viewport === "mobile" ? (
              <MobilePreviewFrame previewStyle={previewStyle}>{storefrontNode}</MobilePreviewFrame>
            ) : (
              <div data-testid="preview-frame" data-sf-root style={previewStyle} className="mx-auto w-full overflow-hidden rounded-2xl border border-[#D8D8D2] bg-white shadow-sm">{storefrontNode}</div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
