import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/i18n/LanguageContext";
import { formatNumber } from "@/i18n/format";
import { prepareImageForUpload, uploadResultMessage } from "@/lib/imageUpload";
import type {
  StorefrontSection,
  StorefrontSectionItem,
} from "@shared/storefront/storefrontConfig";
import { ImageUploadField } from "./HeroSlidesEditor";

const MAX_CATEGORIES = 24;

export function CategoryImagesEditor({
  section,
  onUpdateSection,
}: {
  section: StorefrontSection;
  onUpdateSection: (
    updater: (current: StorefrontSection) => StorefrontSection
  ) => void;
}) {
  const { t, locale } = useLanguage();
  const uploadAsset = trpc.storefront.uploadAsset.useMutation();
  const [busyId, setBusyId] = useState<string | null>(null);
  const items = section.items ?? [];

  const setItems = (next: StorefrontSectionItem[]) =>
    onUpdateSection(cur => ({ ...cur, items: next.length ? next : undefined }));

  const addItem = () => {
    if (items.length >= MAX_CATEGORIES) {
      return toast.error(
        t("te.maxCategories", { count: formatNumber(locale, MAX_CATEGORIES) })
      );
    }
    const id = `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    setItems([...items, { id, name: "فئة جديدة", imageUrl: "" }]);
  };

  const updateItem = (id: string, patch: Partial<StorefrontSectionItem>) =>
    setItems(items.map(item => (item.id === id ? { ...item, ...patch } : item)));

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setItems(copy);
  };

  const handleUpload = async (id: string, file: File) => {
    setBusyId(id);
    try {
      const prepared = await prepareImageForUpload(file);
      const uploaded = await uploadAsset.mutateAsync({
        fileName: prepared.fileName,
        dataUrl: prepared.dataUrl,
      });
      updateItem(id, { imageUrl: uploaded.url });
      toast.success(
        uploadResultMessage(uploaded.originalBytes, uploaded.optimizedBytes)
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("te.uploadError")
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-[12px] font-medium text-[#52525B]">
        {t("te.categoriesHint")}
      </p>
      {!items.length ? (
        <div className="rounded-xl border border-dashed border-[#D6D6CF] bg-[#F6F6F4] p-4 text-center text-[12.5px] font-medium text-[#52525B]">
          {t("te.emptyCategories")}
        </div>
      ) : null}
      {items.map((item, idx) => {
        const n = idx + 1;
        return (
          <div
            key={item.id}
            className="space-y-2.5 rounded-xl border border-[#E6E6E1] bg-[#FAF9F7] p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-black text-[#18181B]">
                {t("te.categoryN", { n })}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={idx === 0}
                  onClick={() => moveItem(idx, -1)}
                  aria-label={t("te.moveCategoryUp", { n })}
                  className="size-8 rounded-lg border-[#E6E6E1]"
                >
                  <ArrowUp className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={idx === items.length - 1}
                  onClick={() => moveItem(idx, 1)}
                  aria-label={t("te.moveCategoryDown", { n })}
                  className="size-8 rounded-lg border-[#E6E6E1]"
                >
                  <ArrowDown className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() =>
                    setItems(items.filter(entry => entry.id !== item.id))
                  }
                  aria-label={t("te.deleteCategory", { n })}
                  className="size-8 rounded-lg border-[#E6E6E1] text-[#b91c1c] hover:bg-red-50"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[12px] font-bold text-[#18181B]">
                {t("te.categoryName", { n })}
              </Label>
              <Input
                value={item.name}
                maxLength={120}
                placeholder={t("te.categoryNamePlaceholder")}
                aria-label={t("te.categoryName", { n })}
                onChange={e => updateItem(item.id, { name: e.target.value })}
                className="min-h-10 rounded-lg border-[#E6E6E1] bg-white text-[13px]"
              />
            </div>
            <ImageUploadField
              label={t("te.categoryImage", { n })}
              urlAriaLabel={t("te.categoryImageAria", { n })}
              value={item.imageUrl ?? ""}
              busy={busyId === item.id}
              onUpload={file => void handleUpload(item.id, file)}
              onChangeUrl={url => updateItem(item.id, { imageUrl: url })}
            />
          </div>
        );
      })}
      <Button
        type="button"
        variant="outline"
        onClick={addItem}
        className="min-h-10 w-full rounded-xl border-dashed border-[#0F5C54]/40 text-[13px] font-bold text-[#0F5C54] hover:bg-[#E6F2F0]"
      >
        <Plus className="ms-1.5 size-4" /> {t("te.addCategory")}
      </Button>
    </div>
  );
}
