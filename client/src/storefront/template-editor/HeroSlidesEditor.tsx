import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/i18n/LanguageContext";
import { formatNumber } from "@/i18n/format";
import { prepareImageForUpload, uploadResultMessage } from "@/lib/imageUpload";
import type { StorefrontSection, StorefrontSectionItem } from "@shared/storefront/storefrontConfig";

const MAX_SLIDES = 24;
type ImageField = "imageUrl" | "mobileImageUrl";

export function ImageUploadField({
  label,
  urlAriaLabel,
  value,
  busy,
  onUpload,
  onChangeUrl,
}: {
  label: string;
  urlAriaLabel?: string;
  value: string;
  busy: boolean;
  onUpload: (file: File) => void;
  onChangeUrl: (next: string) => void;
}) {
  const { t } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-[12px] font-bold text-[#18181B]">{label}</Label>
        {value ? (
          <button
            type="button"
            onClick={() => onChangeUrl("")}
            aria-label={t("te.removeAria", { label })}
            className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-bold text-[#b91c1c] hover:bg-red-50"
          >
            <X className="size-3" /> {t("ed.settings.remove")}
          </button>
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-[#E6E6E1] bg-[#F2F2EE]">
          {value ? (
            <img src={value} alt="" className="size-full object-cover" />
          ) : (
            <ImagePlus className="size-4 text-[#52525B]" />
          )}
        </div>
        <Input
          type="text"
          dir="ltr"
          value={value}
          maxLength={600}
          aria-label={urlAriaLabel ?? label}
          placeholder={t("te.urlPlaceholder")}
          onChange={e => onChangeUrl(e.target.value)}
          className="min-h-10 flex-1 rounded-lg border-[#E6E6E1] bg-white text-[12px]"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="min-h-10 shrink-0 rounded-lg border-[#E6E6E1] px-2.5 text-[12px] font-bold text-[#18181B]"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : t("te.upload")}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          className="hidden"
          onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) onUpload(file);
          }}
        />
      </div>
    </div>
  );
}

export function HeroSlidesEditor({
  section,
  onUpdateSection,
}: {
  section: StorefrontSection;
  onUpdateSection: (updater: (current: StorefrontSection) => StorefrontSection) => void;
}) {
  const { t, locale } = useLanguage();
  const uploadAsset = trpc.storefront.uploadAsset.useMutation();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const slides = section.items ?? [];

  const setSlides = (next: StorefrontSectionItem[]) =>
    onUpdateSection(cur => ({ ...cur, items: next.length ? next : undefined }));

  const updateSlide = (id: string, patch: Partial<StorefrontSectionItem>) =>
    setSlides(slides.map(s => (s.id === id ? { ...s, ...patch } : s)));

  const addSlide = () => {
    if (slides.length >= MAX_SLIDES)
      return toast.error(
        t("te.maxSlides", { count: formatNumber(locale, MAX_SLIDES) })
      );
    const id = `hero-slide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    setSlides([
      ...slides,
      { id, badge: "", name: "شريحة جديدة", text: "", imageUrl: "", mobileImageUrl: "", ctaLabel: "تسوّق الآن", ctaHref: "#showcase-featured" },
    ]);
  };

  const moveSlide = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= slides.length) return;
    const copy = [...slides];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setSlides(copy);
  };

  const handleUpload = async (id: string, field: ImageField, file: File) => {
    setBusyKey(`${id}:${field}`);
    try {
      const prepared = await prepareImageForUpload(file);
      const uploaded = await uploadAsset.mutateAsync({ fileName: prepared.fileName, dataUrl: prepared.dataUrl });
      updateSlide(id, { [field]: uploaded.url });
      toast.success(uploadResultMessage(uploaded.originalBytes, uploaded.optimizedBytes));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("te.uploadError")
      );
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-3">
      {!slides.length ? (
        <div className="rounded-xl border border-dashed border-[#D6D6CF] bg-[#F6F6F4] p-4 text-center text-[12.5px] font-medium text-[#52525B]">
          {t("te.emptySlides")}
        </div>
      ) : null}
      {slides.map((slide, idx) => {
        const n = idx + 1;
        const fields: Array<{ key: "badge" | "name" | "text" | "ctaLabel" | "ctaHref"; label: string; aria: string; ph: string; max: number; ltr?: boolean; wide?: boolean }> = [
          { key: "badge", label: t("te.badgeLabel"), aria: t("te.badgeAria", { n }), ph: t("te.badgePlaceholder"), max: 60 },
          { key: "name", label: t("ed.lbl.mainTitle"), aria: t("te.slideNameAria", { n }), ph: t("te.slideNamePlaceholder"), max: 120 },
          { key: "text", label: t("te.slideTextLabel"), aria: t("te.slideTextAria", { n }), ph: t("te.slideTextPlaceholder"), max: 300, wide: true },
          { key: "ctaLabel", label: t("ed.lbl.buttonText"), aria: t("te.slideCtaAria", { n }), ph: t("te.slideCtaPlaceholder"), max: 80 },
          { key: "ctaHref", label: t("te.slideHrefLabel"), aria: t("te.slideHrefAria", { n }), ph: "#showcase-featured", max: 300, ltr: true },
        ];
        return (
          <div key={slide.id} className="space-y-2.5 rounded-xl border border-[#E6E6E1] bg-[#FAF9F7] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-black text-[#18181B]">
                {t("te.slideN", { n })}
              </span>
              <div className="flex items-center gap-1">
                <Button type="button" variant="outline" size="icon" disabled={idx === 0} onClick={() => moveSlide(idx, -1)} aria-label={t("te.moveSlideUp", { n })} className="size-8 rounded-lg border-[#E6E6E1]">
                  <ArrowUp className="size-3.5" />
                </Button>
                <Button type="button" variant="outline" size="icon" disabled={idx === slides.length - 1} onClick={() => moveSlide(idx, 1)} aria-label={t("te.moveSlideDown", { n })} className="size-8 rounded-lg border-[#E6E6E1]">
                  <ArrowDown className="size-3.5" />
                </Button>
                <Button type="button" variant="outline" size="icon" onClick={() => setSlides(slides.filter(s => s.id !== slide.id))} aria-label={t("te.deleteSlide", { n })} className="size-8 rounded-lg border-[#E6E6E1] text-[#b91c1c] hover:bg-red-50">
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
            <ImageUploadField label={t("te.desktopImage", { n })} value={slide.imageUrl ?? ""} busy={busyKey === `${slide.id}:imageUrl`} onUpload={f => void handleUpload(slide.id, "imageUrl", f)} onChangeUrl={v => updateSlide(slide.id, { imageUrl: v })} />
            <ImageUploadField label={t("te.mobileImage", { n })} value={slide.mobileImageUrl ?? ""} busy={busyKey === `${slide.id}:mobileImageUrl`} onUpload={f => void handleUpload(slide.id, "mobileImageUrl", f)} onChangeUrl={v => updateSlide(slide.id, { mobileImageUrl: v })} />
            <div className="grid gap-2 sm:grid-cols-2">
              {fields.map(f => (
                <div key={f.key} className={f.wide ? "space-y-1 sm:col-span-2" : "space-y-1"}>
                  <Label className="text-[12px] font-bold text-[#18181B]">{f.label}</Label>
                  <Input dir={f.ltr ? "ltr" : undefined} value={slide[f.key] ?? ""} maxLength={f.max} placeholder={f.ph} aria-label={f.aria} onChange={e => updateSlide(slide.id, { [f.key]: e.target.value })} className="min-h-10 rounded-lg border-[#E6E6E1] bg-white text-[12.5px]" />
                </div>
              ))}
            </div>
          </div>
        );
      })}
      <Button type="button" variant="outline" onClick={addSlide} className="min-h-10 w-full rounded-xl border-dashed border-[#0F5C54]/40 text-[13px] font-bold text-[#0F5C54] hover:bg-[#E6F2F0]">
        <Plus className="ms-1.5 size-4" /> {t("te.addSlide")}
      </Button>
    </div>
  );
}
