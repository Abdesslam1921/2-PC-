import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ColorField } from "@/storefront/editor/ColorField";
import { useLocation } from "wouter";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowRight,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Loader2,
  Monitor,
  Plus,
  Redo2,
  Rocket,
  Settings2,
  Smartphone,
  Trash2,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { trpc } from "@/lib/trpc";
import { useLanguage } from "@/i18n/LanguageContext";
import { localeToTag } from "@/i18n/locales";
import { editorLabel, sectionTypeLabel } from "@/i18n/editorLabels";
import {
  prepareImageForUpload,
  uploadResultMessage,
} from "@/lib/imageUpload";
import { ModernStorefront } from "@/storefront/ModernStorefront";
import { MinimalStorefront } from "@/storefront/MinimalStorefront";
import { BoldStorefront } from "@/storefront/BoldStorefront";
import { BoutiqueStorefront } from "@/storefront/BoutiqueStorefront";
import { ShowcaseStorefront } from "@/storefront/ShowcaseStorefront";
import { LuxuryMinimalStorefront } from "@/storefront/LuxuryMinimalStorefront";
import { useDraftHistory } from "@/storefront/builder/useDraftHistory";
import { BuilderSectionWrapper } from "@/storefront/builder/BuilderSectionWrapper";
import { resolveStorefrontTokens } from "@shared/storefront/themeResolve";
import {
  ADDABLE_SECTION_TYPES,
  COMMON_STYLE_FIELDS,
  SECTION_FIELDS,
  visibleSectionFields,
  SECTION_LABELS,
} from "@shared/storefront/sectionFields";
import {
  isStorefrontPreviewDemoEnabled,
  type StorefrontConfig,
  type StorefrontSection,
  type StorefrontSectionType,
} from "@shared/storefront/storefrontConfig";

const sortSections = (sections: StorefrontSection[]) =>
  [...sections].sort((a, b) => a.order - b.order);

function SortableRow({
  section,
  active,
  onSelect,
  onToggle,
  onDuplicate,
  onDelete,
}: {
  section: StorefrontSection;
  active: boolean;
  onSelect: () => void;
  onToggle: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const { t } = useLanguage();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: section.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex min-h-11 items-center gap-2 border-b border-[#f1f3f2] px-3 py-2.5 text-[13px] font-bold ${
        active ? "bg-[#e4f3ef] text-[#0B5D57]" : "text-[#2f433f]"
      }`}
    >
      <button
        type="button"
        className="grid size-11 shrink-0 touch-none place-items-center text-[#576B66]"
        aria-label={t("ed.content.dragAria")}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>
      <button type="button" onClick={onSelect} className="min-w-0 flex-1 truncate text-end">
        {sectionTypeLabel(t, section.type, SECTION_LABELS[section.type])}
      </button>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onToggle}
          title={section.enabled ? t("ed.content.hide") : t("ed.content.show")}
          className="grid size-11 place-items-center rounded-md text-[#576B66] hover:bg-white"
        >
          {section.enabled ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
        </button>
        <button
          type="button"
          onClick={onDuplicate}
          title={t("ed.content.duplicate")}
          className="grid size-11 place-items-center rounded-md text-[#576B66] hover:bg-white"
        >
          <Copy className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          title={t("ed.content.delete")}
          className="grid size-11 place-items-center rounded-md text-[#b03a2e] hover:bg-white"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

export default function BuilderPage() {
  const { t, locale } = useLanguage();
  const [, setLocation] = useLocation();
  const managed = trpc.storefront.managed.useQuery();
  const activeStore = trpc.stores.active.useQuery(undefined, { retry: false });
  const saveDraft = trpc.storefront.saveDraft.useMutation();
  const publish = trpc.storefront.publish.useMutation();
  const uploadAsset = trpc.storefront.uploadAsset.useMutation();
  const rollback = trpc.storefront.rollback.useMutation();
  const utils = trpc.useUtils();

  const {
    config,
    update,
    undo,
    redo,
    reset,
    dirty,
    markSaved,
    canUndo,
    canRedo,
  } = useDraftHistory(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [baseVersion, setBaseVersion] = useState(0);
  const [conflict, setConflict] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [addType, setAddType] = useState<StorefrontSectionType>("hero");
  const [hierarchyOpen, setHierarchyOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const initialized = useRef(false);
  const seededRef = useRef(false);

  const selectSection = (id: string) => {
    setSelectedId(id);
    setHierarchyOpen(false);
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        document
          .getElementById(`sf-sec-${id}`)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };

  const storeName =
    activeStore.data?.name ?? t("ed.page.storeFallback");

  // Paint instantly from the seed produced by `startEditing`, without waiting
  // for the (possibly cached/slow) `managed` query.
  useEffect(() => {
    if (initialized.current) return;
    try {
      const raw = sessionStorage.getItem("sf-builder-seed");
      if (!raw) return;
      const seed = JSON.parse(raw) as {
        config?: StorefrontConfig;
        version?: number;
      };
      sessionStorage.removeItem("sf-builder-seed");
      if (seed?.config) {
        reset(seed.config);
        setBaseVersion(seed.version ?? 0);
        setSelectedId(sortSections(seed.config.sections)[0]?.id ?? null);
        initialized.current = true;
        seededRef.current = true;
      }
    } catch {
      // ignore malformed seed
    }
  }, [reset]);

  useEffect(() => {
    if (!managed.data) return;
    const draft = managed.data.draft;
    if (!draft?.config) return;
    // Re-initialize when the server draft is for a different template, so
    // switching templates ("تعديل") never shows the previous template's draft.
    if (initialized.current && config?.templateKey === draft.config.templateKey) {
      return;
    }
    // A fresh seed is newer than any cached draft, so don't overwrite it.
    if (seededRef.current) return;
    reset(draft.config);
    setBaseVersion(draft.version ?? 0);
    setSelectedId(sortSections(draft.config.sections)[0]?.id ?? null);
    initialized.current = true;
  }, [managed.data, reset, config?.templateKey]);

  const sections = useMemo(
    () => (config ? sortSections(config.sections) : []),
    [config]
  );
  const selected = sections.find(s => s.id === selectedId) ?? null;

  const visibleFields = (type: StorefrontSectionType) =>
    visibleSectionFields(
      type,
      [...SECTION_FIELDS[type], ...COMMON_STYLE_FIELDS],
      config?.sections.find(s => s.id === selectedId)?.settings ?? {}
    ).filter(f => {
      // Minimal's hero is text-only; its content image is not rendered.
      if (f.key === "imageUrl" && config?.templateKey === "minimal") return false;
      return true;
    });

  const patchSection = (id: string, patch: Partial<StorefrontSection>) => {
    if (!config) return;
    update({
      ...config,
      sections: config.sections.map(s => (s.id === id ? { ...s, ...patch } : s)),
    });
  };

  const reindex = (list: StorefrontSection[]) =>
    list.map((s, i) => ({ ...s, order: i }));

  const moveById = (fromId: string, toId: string) => {
    if (!config) return;
    const list = sortSections(config.sections);
    const from = list.findIndex(s => s.id === fromId);
    const to = list.findIndex(s => s.id === toId);
    if (from < 0 || to < 0 || from === to) return;
    update({ ...config, sections: reindex(arrayMove(list, from, to)) });
  };

  const addSection = () => {
    if (!config) return;
    const id = `${addType}-${Date.now().toString(36)}`;
    const next: StorefrontSection = {
      id,
      type: addType,
      enabled: true,
      order: config.sections.length,
      settings: {},
    };
    update({ ...config, sections: reindex([...sortSections(config.sections), next]) });
    setSelectedId(id);
  };

  const duplicateSection = (id: string) => {
    if (!config) return;
    const list = sortSections(config.sections);
    const index = list.findIndex(s => s.id === id);
    if (index < 0) return;
    const clone: StorefrontSection = {
      ...list[index],
      id: `${list[index].type}-${Date.now().toString(36)}`,
    };
    list.splice(index + 1, 0, clone);
    update({ ...config, sections: reindex(list) });
    setSelectedId(clone.id);
  };

  const deleteSection = (id: string) => {
    if (!config) return;
    const list = sortSections(config.sections).filter(s => s.id !== id);
    update({ ...config, sections: reindex(list) });
    if (selectedId === id) setSelectedId(list[0]?.id ?? null);
  };

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } })
  );

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) moveById(String(active.id), String(over.id));
  };

  // Autosave (debounced) — pauses while a conflict is unresolved.
  useEffect(() => {
    if (!config || !dirty || conflict !== null) return;
    const handle = setTimeout(async () => {
      try {
        setSaving(true);
        const res = await saveDraft.mutateAsync({
          config,
          expectedVersion: baseVersion,
        });
        if (res.conflict) {
          setConflict(res.currentVersion ?? 0);
        } else {
          setBaseVersion(res.version ?? baseVersion);
          markSaved();
          setLastSavedAt(new Date());
        }
      } catch {
        // Silent: keep local changes; next debounce retries.
      } finally {
        setSaving(false);
      }
    }, 1000);
    return () => clearTimeout(handle);
  }, [config, dirty, conflict, baseVersion, saveDraft, markSaved]);

  const reloadLatest = async () => {
    const fresh = await managed.refetch();
    const draft = fresh.data?.draft;
    if (draft?.config) {
      reset(draft.config);
      setBaseVersion(draft.version ?? 0);
      setSelectedId(sortSections(draft.config.sections)[0]?.id ?? null);
    }
    setConflict(null);
  };

  const forceSave = async () => {
    if (!config || conflict === null) return;
    const res = await saveDraft.mutateAsync({
      config,
      expectedVersion: conflict,
      force: true,
    });
    if (res.conflict) {
      toast.error(t("ed.builder.conflictRetry"));
      return;
    }
    setBaseVersion(res.version ?? conflict);
    markSaved();
    setLastSavedAt(new Date());
    setConflict(null);
    toast.success(t("ed.builder.forcedSaved"));
  };

  const doPublish = async () => {
    if (!config) return;
    try {
      // Flush the draft first so Publish never publishes stale content.
      const saved = await saveDraft.mutateAsync({
        config,
        expectedVersion: baseVersion,
      });
      if (saved.conflict) {
        setConflict(saved.currentVersion ?? 0);
        toast.error(t("ed.builder.publishConflict"));
        return;
      }
      if (!saved.version) {
        toast.error(t("ed.builder.publishVersionError"));
        return;
      }
      setBaseVersion(saved.version);
      markSaved();
      const res = await publish.mutateAsync({
        // Publish exactly the draft version that was just flushed.
        expectedDraftVersion: saved.version,
      });
      toast.success(t("ed.draft.published", { version: res.versionNumber }));
      await utils.storefront.managed.invalidate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("ed.draft.publishError"));
    }
  };

  const doRollback = async (versionNumber: number) => {
    try {
      const res = await rollback.mutateAsync({ versionNumber });
      toast.success(t("ed.draft.rollbackDone", { version: res.versionNumber }));
      if (res.draftConflict) {
        toast.message(t("ed.builder.rollbackConflict"));
        await reloadLatest();
      } else {
        if (res.config) {
          reset(res.config);
          setSelectedId(sortSections(res.config.sections)[0]?.id ?? null);
        }
        setBaseVersion(res.draftVersion ?? baseVersion);
      }
      await utils.storefront.managed.invalidate();
      setHistoryOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("ed.draft.rollbackError"));
    }
  };

  const showPreviewDemo = isStorefrontPreviewDemoEnabled(config);

  const canvas = config ? (
    <div
      data-sf-root
      dir="rtl"
      style={
        {
          ...resolveStorefrontTokens(config.templateKey, config.theme ?? {}),
        } as CSSProperties
      }
      className={`overflow-hidden rounded-[18px] border border-[#e7e9e8] bg-white shadow-[0_24px_60px_-40px_rgba(12,42,38,0.5)] ${
        device === "mobile" ? "mx-auto max-w-[390px]" : "w-full"
      }`}
    >
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
      >
        <SortableContext
          items={sections.map(s => s.id)}
          strategy={verticalListSortingStrategy}
        >
          {config.templateKey === "minimal" ? (
            <MinimalStorefront
              config={config}
              storeName={storeName}
              SectionWrapper={BuilderSectionWrapper}
              highlightSectionId={selectedId}
              onSelectSection={selectSection}
            />
          ) : config.templateKey === "bold" ? (
            <BoldStorefront
              config={config}
              storeName={storeName}
              SectionWrapper={BuilderSectionWrapper}
              highlightSectionId={selectedId}
              onSelectSection={selectSection}
            />
          ) : config.templateKey === "boutique" ? (
            <BoutiqueStorefront
              config={config}
              storeName={storeName}
              SectionWrapper={BuilderSectionWrapper}
              highlightSectionId={selectedId}
              onSelectSection={selectSection}
            />
          ) : config.templateKey === "showcase" ? (
            <ShowcaseStorefront
              config={config}
              storeName={storeName}
              allowDemo
              SectionWrapper={BuilderSectionWrapper}
              highlightSectionId={selectedId}
              onSelectSection={selectSection}
            />
          ) : config.templateKey === "luxury-minimal" ? (
            <LuxuryMinimalStorefront
              config={config}
              storeName={storeName}
              allowDemo
              showDemo={showPreviewDemo}
              SectionWrapper={BuilderSectionWrapper}
              highlightSectionId={selectedId}
              onSelectSection={selectSection}
            />
          ) : (
            <ModernStorefront
              config={config}
              storeName={storeName}
              SectionWrapper={BuilderSectionWrapper}
              highlightSectionId={selectedId}
              onSelectSection={selectSection}
            />
          )}
        </SortableContext>
      </DndContext>
    </div>
  ) : null;

  const hierarchy = (
    <>
      <div className="flex items-center justify-between border-b border-[#e7e9e8] px-3.5 py-3">
        <span className="text-[13.5px] font-black">{t("ed.builder.sections")}</span>
        <span className="rounded-full bg-[#e4f3ef] px-2.5 py-0.5 text-[11px] font-bold text-[#0B5D57]">
          {sections.length}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={sections.map(s => s.id)} strategy={verticalListSortingStrategy}>
            {sections.map(section => (
              <SortableRow
                key={section.id}
                section={section}
                active={section.id === selectedId}
                onSelect={() => selectSection(section.id)}
                onToggle={() => patchSection(section.id, { enabled: !section.enabled })}
                onDuplicate={() => duplicateSection(section.id)}
                onDelete={() => deleteSection(section.id)}
              />
            ))}
          </SortableContext>
        </DndContext>
      </div>
      <div className="flex items-center gap-2 p-3">
        <select
          value={addType}
          onChange={e => setAddType(e.target.value as StorefrontSectionType)}
          className="h-11 flex-1 rounded-lg border border-[#e7e9e8] bg-white px-2 text-xs font-bold"
        >
          {ADDABLE_SECTION_TYPES.map(sectionType => (
            <option key={sectionType} value={sectionType}>
              {sectionTypeLabel(
                t,
                sectionType,
                SECTION_LABELS[sectionType]
              )}
            </option>
          ))}
        </select>
        <Button onClick={addSection} className="h-11 rounded-lg px-3 text-xs font-extrabold">
          <Plus className="ms-1 size-4" />
          {t("ed.content.add")}
        </Button>
      </div>
    </>
  );

  const settings = selected ? (
    <>
      <div className="flex items-center justify-between border-b border-[#e7e9e8] px-3.5 py-3">
        <span className="text-[13.5px] font-black">
          {t("ed.settings.title")}
        </span>
        <span className="rounded-full bg-[#e4f3ef] px-2.5 py-0.5 text-[11px] font-bold text-[#0B5D57]">
          {sectionTypeLabel(t, selected.type, SECTION_LABELS[selected.type])}
        </span>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5">
        <div className="flex items-center justify-between rounded-xl bg-[#f7faf9] p-3">
          <span className="text-[12.5px] font-bold">
            {t("ed.settings.sectionEnabled")}
          </span>
          <button
            type="button"
            onClick={() => patchSection(selected.id, { enabled: !selected.enabled })}
            className={`h-6 w-11 rounded-full transition ${selected.enabled ? "bg-[#0F766E]" : "bg-[#cbd5d1]"}`}
            aria-label={t("ed.builder.enableAria")}
          >
            <span
              className={`block size-5 rounded-full bg-white transition ${selected.enabled ? "ms-0.5" : "ms-[22px]"}`}
            />
          </button>
        </div>
        {visibleFields(selected.type).length === 0 ? (
          <p className="text-[12px] text-[#576B66]">
            {t("ed.builder.noTextSettings")}
          </p>
        ) : (
          visibleFields(selected.type).map(field => {
            const value = selected.settings[field.key];
            if (field.type === "image") {
              const url = typeof value === "string" ? value : "";
              return (
                <div key={field.key}>
                  <label className="mb-1.5 block text-[11.5px] font-bold text-[#576B66]">
                    {editorLabel(t, field.label)}
                  </label>
                  <div className="flex items-center gap-3">
                    <span
                      className="size-14 shrink-0 rounded-lg border border-[#e7e9e8] bg-[#f3f7f6] bg-cover bg-center"
                      style={url ? { backgroundImage: `url(${url})` } : undefined}
                    />
                    <label className="cursor-pointer rounded-lg border border-[#e7e9e8] px-3 py-2 text-xs font-bold hover:border-[#0F766E]">
                      {uploadAsset.isPending
                        ? t("ed.builder.uploading")
                        : t("ed.settings.image.change")}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async event => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          if (!file) return;
                          try {
                            const prepared = await prepareImageForUpload(file);
                            const out = await uploadAsset.mutateAsync({
                              fileName: prepared.fileName,
                              dataUrl: prepared.dataUrl,
                            });
                            patchSection(selected.id, {
                              settings: {
                                ...selected.settings,
                                [field.key]: out.url,
                              },
                            });
                            toast.success(
                              uploadResultMessage(
                                prepared.originalBytes,
                                out.optimizedBytes
                              )
                            );
                          } catch (error) {
                            toast.error(
                              error instanceof Error
                                ? error.message
                                : t("ed.settings.uploadError")
                            );
                          }
                        }}
                      />
                    </label>
                    {url ? (
                      <button
                        type="button"
                        onClick={() =>
                          patchSection(selected.id, {
                            settings: { ...selected.settings, [field.key]: "" },
                          })
                        }
                        className="text-xs font-bold text-[#b03a2e]"
                      >
                        {t("ed.settings.remove")}
                      </button>
                    ) : null}
                  </div>
                  <input
                    type="text"
                    value={url}
                    placeholder={t("ed.builder.imageUrlPlaceholder")}
                    onChange={e =>
                      patchSection(selected.id, {
                        settings: { ...selected.settings, [field.key]: e.target.value },
                      })
                    }
                    className="mt-2 w-full rounded-[10px] border border-[#e7e9e8] p-2.5 text-[12.5px] outline-none focus:border-[#0F766E]"
                  />
                </div>
              );
            }
            if (field.type === "color") {
              const current = typeof value === "string" ? value : "";
              const swatch = /^#[0-9a-fA-F]{6}$/.test(current)
                ? current
                : "#ffffff";
              return (
                <div key={field.key}>
                  <label className="mb-1.5 block text-[11.5px] font-bold text-[#576B66]">
                    {editorLabel(t, field.label)}
                  </label>
                  <ColorField
                    value={current}
                    onChange={next =>
                      patchSection(selected.id, {
                        settings: { ...selected.settings, [field.key]: next },
                      })
                    }
                    ariaLabel={editorLabel(t, field.label)}
                  />
                </div>
              );
            }
            if (field.type === "select") {
              const current = typeof value === "string" ? value : "";
              return (
                <div key={field.key}>
                  <label className="mb-1.5 block text-[11.5px] font-bold text-[#576B66]">
                    {editorLabel(t, field.label)}
                  </label>
                  <select
                    value={current}
                    onChange={e =>
                      patchSection(selected.id, {
                        settings: {
                          ...selected.settings,
                          [field.key]: e.target.value,
                        },
                      })
                    }
                    className="h-11 w-full rounded-[10px] border border-[#e7e9e8] bg-white px-2 text-[13px] font-bold outline-none focus:border-[#0F766E]"
                  >
                    <option value="">{t("ed.settings.defaultTemplate")}</option>
                    {(field.options ?? []).map(option => (
                      <option key={option.value} value={option.value}>
                        {editorLabel(t, option.label)}
                      </option>
                    ))}
                  </select>
                </div>
              );
            }
            if (field.type === "boolean") {
              return (
                <label
                  key={field.key}
                  className="flex items-center justify-between rounded-xl border border-[#e7e9e8] p-3 text-[12.5px] font-bold"
                >
                  {editorLabel(t, field.label)}
                  <input
                    type="checkbox"
                    checked={Boolean(value)}
                    onChange={e =>
                      patchSection(selected.id, {
                        settings: { ...selected.settings, [field.key]: e.target.checked },
                      })
                    }
                    className="size-4 accent-[#0F766E]"
                  />
                </label>
              );
            }
            return (
              <div key={field.key}>
                <label className="mb-1.5 block text-[11.5px] font-bold text-[#576B66]">
                  {editorLabel(t, field.label)}
                </label>
                {field.type === "textarea" ? (
                  <textarea
                    rows={3}
                    value={String(value ?? "")}
                    onChange={e =>
                      patchSection(selected.id, {
                        settings: { ...selected.settings, [field.key]: e.target.value },
                      })
                    }
                    className="w-full rounded-[10px] border border-[#e7e9e8] p-2.5 text-[13px] outline-none focus:border-[#0F766E]"
                  />
                ) : (
                  <input
                    type={field.type === "number" ? "number" : "text"}
                    value={String(value ?? "")}
                    onChange={e => {
                      const raw = e.target.value;
                      const next =
                        field.type === "number"
                          ? raw === ""
                            ? 0
                            : Number(raw)
                          : raw;
                      patchSection(selected.id, {
                        settings: { ...selected.settings, [field.key]: next },
                      });
                    }}
                    className="w-full rounded-[10px] border border-[#e7e9e8] p-2.5 text-[13px] outline-none focus:border-[#0F766E]"
                  />
                )}
              </div>
            );
          })
        )}
      </div>
    </>
  ) : (
    <p className="p-4 text-[12.5px] text-[#576B66]">
      {t("ed.builder.selectSectionHint")}
    </p>
  );

  if (managed.isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f4f1ea]">
        <Loader2 className="size-8 animate-spin text-[#0F766E]" />
      </div>
    );
  }

  if (managed.isError || !config) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f4f1ea] px-6 text-center">
        <div>
          <p className="text-[15px] font-black">{t("ed.builder.noDraft")}</p>
          <Button onClick={() => setLocation("/templates")} className="mt-4">
            {t("ed.page.openTemplates")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-[#f4f1ea] text-[#0C2A26]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e7e9e8] bg-white px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setLocation("/templates")}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-extrabold text-[#576B66]"
          >
            <ArrowRight
              className={`size-4 ${locale === "ar" ? "" : "rotate-180"}`}
            />{" "}
            {t("ed.page.back")}
          </button>
          <span className="text-[14px] font-black">{t("ed.builder.title")}</span>
          <span className="rounded-full bg-[#e4f3ef] px-2.5 py-1 text-[11px] font-bold text-[#0B5D57]">
            {t("ed.builder.templateBadge", { key: config.templateKey })}
          </span>
          {config.templateKey === "luxury-minimal" ? (
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#e7e9e8] bg-white px-2.5 text-[11.5px] font-bold text-[#0C2A26]">
              <Switch
                checked={showPreviewDemo}
                aria-label={t("ed.page.demoAria")}
                onCheckedChange={checked =>
                  update({
                    ...config,
                    sections: config.sections.map(s =>
                      s.type === "header"
                        ? {
                            ...s,
                            settings: { ...s.settings, previewDemo: checked },
                          }
                        : s
                    ),
                  })
                }
              />
              <span>{t("ed.page.demoLabel")}</span>
            </label>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            className="grid size-11 place-items-center rounded-lg border border-[#e7e9e8] bg-white disabled:opacity-40"
            title={t("ed.page.undo")}
          >
            <Undo2 className="size-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            className="grid size-11 place-items-center rounded-lg border border-[#e7e9e8] bg-white disabled:opacity-40"
            title={t("ed.page.redo")}
          >
            <Redo2 className="size-4" />
          </button>
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#576B66]">
            <span
              className={`size-2 rounded-full ${dirty ? "bg-[#d97706]" : "bg-[#0F766E]"}`}
            />
            {saving
              ? t("ed.page.saving")
              : dirty
                ? t("ed.builder.unsaved")
                : t("ed.page.saved")}
          </span>
          <span className="hidden text-[11.5px] text-[#576B66] sm:inline">
            {t("ed.builder.lastSaved", {
              time: lastSavedAt
                ? lastSavedAt.toLocaleTimeString(localeToTag(locale))
                : "—",
            })}
          </span>
          <Button
            variant="outline"
            onClick={() => setLocation("/store/theme")}
            className="h-11 rounded-lg px-3 text-xs font-extrabold"
          >
            {t("ed.page.theme")}
          </Button>
          <Button
            variant="outline"
            onClick={() => setHistoryOpen(true)}
            className="h-11 rounded-lg px-3 text-xs font-extrabold"
          >
            {t("ed.builder.history", {
              count: managed.data?.versions.length ?? 0,
            })}
          </Button>
          <Button
            variant="outline"
            onClick={() => window.open("/store", "_blank")}
            className="h-11 rounded-lg px-3 text-xs font-extrabold"
          >
            {t("ed.builder.preview")}
          </Button>
          <Button
            onClick={doPublish}
            disabled={publish.isPending || conflict !== null}
            className="h-11 rounded-lg px-3 text-xs font-extrabold"
          >
            <Rocket className="ms-1 size-4" /> {t("ed.page.publish")}
          </Button>
          {managed.data?.published ? (
            <span className="rounded-full bg-[#e4f3ef] px-2.5 py-1 text-[11px] font-bold text-[#0B5D57]">
              {t("ed.page.publishedVersion", {
                n: managed.data.published.versionNumber,
              })}
            </span>
          ) : null}
        </div>
      </div>

      {/* Conflict banner */}
      {conflict !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FEF3E2] px-3.5 py-2.5 text-[12.5px] font-bold text-[#8A4B00]">
          <span>
            {t("ed.builder.conflict", { version: conflict })}
          </span>
          <div className="flex gap-2">
            <Button onClick={reloadLatest} variant="outline" className="h-11 rounded-lg text-xs">
              {t("ed.page.reloadLatest")}
            </Button>
            <Button onClick={forceSave} className="h-11 rounded-lg text-xs">
              {t("ed.page.forceSave")}
            </Button>
          </div>
        </div>
      )}

      {/* Body */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[300px_1fr_320px]">
        <aside className="hidden h-full min-h-0 flex-col overflow-hidden border-inline-end border-[#e7e9e8] bg-white lg:flex">
          {hierarchy}
        </aside>

        <main className="min-h-0 overflow-auto p-4">
          <div className="mb-3 flex justify-center">
            <div className="inline-flex rounded-xl border border-[#e7e9e8] bg-white p-1">
              <button
                type="button"
                onClick={() => setDevice("desktop")}
                className={`grid min-h-11 place-items-center rounded-lg px-3 py-1.5 text-xs font-bold ${
                  device === "desktop" ? "bg-[#0C2A26] text-white" : "text-[#576B66]"
                }`}
              >
                <Monitor className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setDevice("mobile")}
                className={`grid min-h-11 place-items-center rounded-lg px-3 py-1.5 text-xs font-bold ${
                  device === "mobile" ? "bg-[#0C2A26] text-white" : "text-[#576B66]"
                }`}
              >
                <Smartphone className="size-4" />
              </button>
            </div>
          </div>
          {canvas}
        </main>

        <aside className="hidden h-full min-h-0 flex-col overflow-hidden border-inline-start border-[#e7e9e8] bg-white lg:flex">
          {settings}
        </aside>
      </div>

      {/* Version history + rollback */}
      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent
          side={locale === "ar" ? "left" : "right"}
          className="w-[340px] overflow-y-auto p-0"
        >
          <SheetHeader>
            <SheetTitle>{t("ed.builder.historyTitle")}</SheetTitle>
          </SheetHeader>
          <div className="p-4">
            {managed.data?.published ? (
              <p className="mb-3 text-[12px] font-bold text-[#0B5D57]">
                {t("ed.builder.currentPublished", {
                  version: managed.data.published.versionNumber,
                })}
              </p>
            ) : null}
            <div className="space-y-2">
              {(managed.data?.versions ?? []).map(version => (
                <div
                  key={version.id}
                  className="rounded-xl border border-[#e7e9e8] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <b className="text-[13px]">
                      {t("ed.builder.versionN", {
                        version: version.versionNumber,
                      })}
                    </b>
                    <span className="text-[11px] text-[#576B66]">
                      {new Date(
                        version.publishedAt as unknown as string
                      ).toLocaleString(localeToTag(locale))}
                    </span>
                  </div>
                  {version.note ? (
                    <p className="mt-1 text-[11.5px] text-[#576B66]">
                      {version.note}
                    </p>
                  ) : null}
                  <Button
                    variant="outline"
                    onClick={() => doRollback(version.versionNumber)}
                    disabled={rollback.isPending}
                    className="mt-2 h-11 rounded-lg text-xs font-extrabold"
                  >
                    {t("ed.builder.rollbackTo")}
                  </Button>
                </div>
              ))}
              {!managed.data?.versions.length ? (
                <p className="text-[12.5px] text-[#576B66]">
                  {t("ed.builder.noVersions")}
                </p>
              ) : null}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Mobile drawers */}
      <div className="flex gap-2 border-t border-[#e7e9e8] bg-white p-3 lg:hidden">
        <Sheet open={hierarchyOpen} onOpenChange={setHierarchyOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" className="flex-1 rounded-lg text-xs font-extrabold">
              {t("ed.builder.sections")}
            </Button>
          </SheetTrigger>
          <SheetContent
            side={locale === "ar" ? "right" : "left"}
            className="w-[320px] p-0"
          >
            <SheetHeader>
              <SheetTitle>{t("ed.builder.sections")}</SheetTitle>
            </SheetHeader>
            {hierarchy}
          </SheetContent>
        </Sheet>
        <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" className="flex-1 rounded-lg text-xs font-extrabold">
              <Settings2 className="ms-1 size-4" /> {t("ed.builder.settings")}
            </Button>
          </SheetTrigger>
          <SheetContent
            side={locale === "ar" ? "left" : "right"}
            className="w-[320px] p-0"
          >
            <SheetHeader>
              <SheetTitle>{t("ed.settings.title")}</SheetTitle>
            </SheetHeader>
            {settings}
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
}
