import type {
  AnnotationAnchor,
  DocumentAnnotation,
} from "$lib/features/annotation/types/annotation";

export type PartitionedAnnotations = {
  top: DocumentAnnotation[];
  anchored: DocumentAnnotation[];
};

export type PositionedCardInput = {
  id: string;
  desired_top: number;
  height: number;
};

export type PositionedCard = {
  id: string;
  top: number;
};

// Whole-document, missing, and ambiguous annotations have no highlight anchor
// and sit at the top of the right rail; anchored ones (including newly created
// annotations on unsaved buffer text with a live local range) align with text.
export function partition_annotations(
  annotations: readonly DocumentAnnotation[],
  local_anchors: Readonly<Record<string, AnnotationAnchor>> = {},
): PartitionedAnnotations {
  const top: DocumentAnnotation[] = [];
  const anchored: DocumentAnnotation[] = [];
  for (const item of annotations) {
    if (
      (item.state === "anchored" && item.anchor !== null) ||
      (item.state === "missing" && Object.hasOwn(local_anchors, item.id))
    ) {
      anchored.push(item);
    } else {
      top.push(item);
    }
  }
  return { top, anchored };
}

// Places anchored cards near their text vertically while stacking crowded cards
// downward so cards never overlap each other or the top section.
export function layout_anchored_cards(
  items: readonly PositionedCardInput[],
  min_top: number,
  gap: number,
): PositionedCard[] {
  const ordered = items
    .map((item, index) => ({ ...item, index }))
    .sort((a, b) => a.desired_top - b.desired_top || a.index - b.index);
  let cursor = min_top;
  const placed: PositionedCard[] = [];
  for (const item of ordered) {
    const top = Math.max(item.desired_top, cursor);
    placed.push({ id: item.id, top });
    cursor = top + item.height + gap;
  }
  return placed;
}

export function validate_annotation_content(content: string): string | null {
  if (!content.trim()) return "写点内容再提交";
  return null;
}

export function format_annotation_time(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
