import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { SECTION_LABELS } from "@shared/storefront/sectionFields";
import type { StorefrontSection } from "@shared/storefront/storefrontConfig";
import { useLanguage } from "@/i18n/LanguageContext";
import { editorLabel } from "@/i18n/editorLabels";

function sortSections(sections: StorefrontSection[]) {
  return [...sections].sort((a, b) => a.order - b.order);
}

function reindex(sections: StorefrontSection[]) {
  return sections.map((section, index) => ({ ...section, order: index }));
}

function SortableSectionRow({
  section,
  index,
  total,
  onMove,
  onToggle,
}: {
  section: StorefrontSection;
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
  onToggle: (enabled: boolean) => void;
}) {
  const { t } = useLanguage();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: section.id });
  const label = editorLabel(t, SECTION_LABELS[section.type] ?? section.type);

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.65 : 1,
      }}
      data-testid={`section-order-row-${section.id}`}
      className="flex min-h-12 items-center gap-2 rounded-xl border border-[#E6E6E1] bg-white px-2.5 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      <button
        type="button"
        aria-label={t("te.dragSectionAria", { label })}
        className="grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-[#52525B] hover:bg-[#F2F2EE] active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={`truncate text-[13px] font-bold ${
            section.enabled ? "text-[#18181B]" : "text-[#52525B] line-through"
          }`}
        >
          {label}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={index === 0}
          onClick={() => onMove(-1)}
          aria-label={t("te.moveSectionUp", { label })}
          className="size-8 rounded-lg border-[#E6E6E1] text-[#18181B]"
        >
          <ArrowUp className="size-3.5" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={index === total - 1}
          onClick={() => onMove(1)}
          aria-label={t("te.moveSectionDown", { label })}
          className="size-8 rounded-lg border-[#E6E6E1] text-[#18181B]"
        >
          <ArrowDown className="size-3.5" />
        </Button>
        <div className="ms-1 flex items-center">
          <Switch
            checked={section.enabled}
            onCheckedChange={onToggle}
            aria-label={
              section.enabled
                ? t("te.hideSection", { label })
                : t("te.showSection", { label })
            }
          />
        </div>
      </div>
    </div>
  );
}

export function SectionsOrderEditor({
  sections,
  onChangeSections,
}: {
  sections: StorefrontSection[];
  onChangeSections: (next: StorefrontSection[]) => void;
}) {
  const { t } = useLanguage();
  const ordered = sortSections(sections);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = ordered.findIndex(s => s.id === active.id);
    const newIndex = ordered.findIndex(s => s.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onChangeSections(reindex(arrayMove(ordered, oldIndex, newIndex)));
  };

  const moveBy = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= ordered.length) return;
    onChangeSections(reindex(arrayMove(ordered, index, target)));
  };

  const toggleSection = (id: string, enabled: boolean) => {
    onChangeSections(
      reindex(ordered.map(s => (s.id === id ? { ...s, enabled } : s)))
    );
  };

  return (
    <div className="space-y-2">
      <p className="text-[12px] font-medium text-[#52525B]">
        {t("te.orderHint")}
      </p>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={ordered.map(s => s.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-2">
            {ordered.map((section, idx) => (
              <SortableSectionRow
                key={section.id}
                section={section}
                index={idx}
                total={ordered.length}
                onMove={delta => moveBy(idx, delta)}
                onToggle={enabled => toggleSection(section.id, enabled)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
