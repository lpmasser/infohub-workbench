import {
  StateEffect,
  StateField,
  type EditorState,
  type Extension,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  showTooltip,
  type DecorationSet,
  type Tooltip,
  type ViewUpdate,
} from "@codemirror/view";
import {
  surface_highlights,
  type SurfaceHighlight,
} from "@otterly/markdown-editor";
import type {
  AnnotationAnchor,
  AnnotationLayoutSnapshot,
  SelectionQuote,
} from "$lib/features/annotation";

export type MappedAnnotationRange = {
  id: string;
  from: number;
  to: number;
};

export type AnnotationHighlightState = {
  ranges: readonly MappedAnnotationRange[];
  active_id: string | null;
  draft_range: AnnotationAnchor | null;
};

export const set_annotation_highlights =
  StateEffect.define<AnnotationHighlightState>();

const EMPTY_STATE: AnnotationHighlightState = {
  ranges: [],
  active_id: null,
  draft_range: null,
};

function clamp_range(
  from: number,
  to: number,
  doc_length: number,
): AnnotationAnchor | null {
  const start = Math.max(0, Math.min(doc_length, from));
  const end = Math.max(start, Math.min(doc_length, to));
  return end > start ? { from: start, to: end } : null;
}

export const annotation_highlight_state =
  StateField.define<AnnotationHighlightState>({
    create: () => EMPTY_STATE,
    update(value, transaction) {
      let next = value;
      if (transaction.docChanged) {
        const doc_length = transaction.newDoc.length;
        const ranges: MappedAnnotationRange[] = [];
        for (const range of next.ranges) {
          const mapped = clamp_range(
            transaction.changes.mapPos(range.from, 1),
            transaction.changes.mapPos(range.to, -1),
            doc_length,
          );
          if (mapped) ranges.push({ id: range.id, ...mapped });
        }
        const draft_range = next.draft_range
          ? clamp_range(
              transaction.changes.mapPos(next.draft_range.from, 1),
              transaction.changes.mapPos(next.draft_range.to, -1),
              doc_length,
            )
          : null;
        next = { ...next, ranges, draft_range };
      }
      for (const effect of transaction.effects) {
        if (effect.is(set_annotation_highlights)) {
          const doc_length = transaction.newDoc.length;
          const ranges: MappedAnnotationRange[] = [];
          for (const range of effect.value.ranges) {
            const clamped = clamp_range(range.from, range.to, doc_length);
            if (clamped) ranges.push({ id: range.id, ...clamped });
          }
          const draft_range = effect.value.draft_range
            ? clamp_range(
                effect.value.draft_range.from,
                effect.value.draft_range.to,
                doc_length,
              )
            : null;
          next = {
            ranges,
            active_id: effect.value.active_id,
            draft_range,
          };
        }
      }
      return next;
    },
  });

class NarrowMarkerWidget extends WidgetType {
  constructor(
    readonly id: string,
    readonly active: boolean,
    readonly on_click: (id: string) => void,
  ) {
    super();
  }

  override eq(other: NarrowMarkerWidget): boolean {
    return this.id === other.id && this.active === other.active;
  }

  override toDOM(): HTMLElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = this.active
      ? "md-annotation-marker md-annotation-marker--active"
      : "md-annotation-marker";
    button.dataset.annotationId = this.id;
    button.dataset.annotationMarker = this.id;
    button.setAttribute("aria-label", "查看批注");
    button.textContent = "注";
    button.onmousedown = (event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    button.onclick = (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.on_click(this.id);
    };
    return button;
  }

  override ignoreEvent(): boolean {
    return true;
  }
}

const surface_cache = new WeakMap<
  AnnotationHighlightState,
  readonly SurfaceHighlight[]
>();

function to_surface_highlights(
  state: EditorState,
): readonly SurfaceHighlight[] {
  const field = state.field(annotation_highlight_state, false);
  if (!field) return [];
  let cached = surface_cache.get(field);
  if (!cached) {
    const items: SurfaceHighlight[] = field.ranges.map((range) => {
      const selected = range.id === field.active_id;
      return {
        from: range.from,
        to: range.to,
        class_name: selected
          ? "md-annotation-highlight md-annotation-highlight--active"
          : "md-annotation-highlight",
        selected,
      };
    });
    if (field.draft_range) {
      items.push({
        from: field.draft_range.from,
        to: field.draft_range.to,
        class_name: "md-annotation-draft",
      });
    }
    cached = items;
    surface_cache.set(field, cached);
  }
  return cached;
}

function build_decorations(
  value: AnnotationHighlightState,
  on_click: (id: string) => void,
): DecorationSet {
  const { ranges, active_id, draft_range } = value;
  const decorations = [];
  for (const range of ranges) {
    const active = range.id === active_id;
    decorations.push(
      Decoration.mark({
        class: active
          ? "md-annotation-highlight md-annotation-highlight--active"
          : "md-annotation-highlight",
        attributes: { "data-annotation-id": range.id },
      }).range(range.from, range.to),
      Decoration.widget({
        widget: new NarrowMarkerWidget(range.id, active, on_click),
        side: 1,
      }).range(range.to),
    );
  }
  if (draft_range) {
    decorations.push(
      Decoration.mark({
        class: "md-annotation-draft",
      }).range(draft_range.from, draft_range.to),
    );
  }
  return Decoration.set(decorations, true);
}

export function bom_prefix_length(state: EditorState): number {
  return state.doc.length > 0 && state.doc.sliceString(0, 1) === "\uFEFF"
    ? 1
    : 0;
}

export function measure_doc_top(view: EditorView, pos: number): number {
  const clamped = Math.max(0, Math.min(view.state.doc.length, pos));
  const scroller_rect = view.scrollDOM.getBoundingClientRect();
  const scroll_top = view.scrollDOM.scrollTop;
  try {
    const rect = view.coordsAtPos(clamped);
    if (rect) {
      return Math.max(0, Math.round(rect.top - scroller_rect.top + scroll_top));
    }
  } catch {
    // Unrendered offscreen line; fall back to line block measurement.
  }
  const block = view.lineBlockAt(clamped);
  const base_top = view.documentTop - scroller_rect.top + scroll_top;
  return Math.max(0, Math.round(base_top + block.top));
}

export function extract_selection_quote(
  view: EditorView,
): SelectionQuote | null {
  const { state } = view;
  const range = state.selection.main;
  if (range.empty) return null;
  const bom = bom_prefix_length(state);
  const from = Math.max(bom, range.from);
  const to = Math.max(from, range.to);
  if (to <= from) return null;
  const quote = state.doc.sliceString(from, to);
  const prefix = state.doc.sliceString(Math.max(bom, from - 32), from);
  const suffix = state.doc.sliceString(to, Math.min(state.doc.length, to + 32));
  return {
    from,
    to,
    quote,
    prefix,
    suffix,
    top: measure_doc_top(view, from),
  };
}

export function measure_annotation_layout(
  view: EditorView,
): AnnotationLayoutSnapshot {
  const { ranges, draft_range } = view.state.field(annotation_highlight_state);
  const tops: Record<string, number> = {};
  for (const range of ranges) {
    tops[range.id] = measure_doc_top(view, range.from);
  }
  return {
    tops,
    composer_top: draft_range ? measure_doc_top(view, draft_range.from) : null,
    content_height: view.scrollDOM.scrollHeight,
  };
}

export type AnnotationHighlightsOptions = {
  can_create: () => boolean;
  on_request: (selection: SelectionQuote) => void;
  on_click: (id: string) => void;
  on_layout: (snapshot: AnnotationLayoutSnapshot) => void;
  on_scroll: (scroll_top: number) => void;
};

export function annotation_highlights_extension(
  options: AnnotationHighlightsOptions,
): Extension {
  const selection_tooltip = StateField.define<Tooltip | null>({
    create: (state) => build_tooltip(state, options),
    update(value, transaction) {
      const draft_open =
        transaction.state.field(annotation_highlight_state).draft_range !==
        null;
      if (draft_open) return null;
      if (!transaction.selection && !transaction.docChanged) return value;
      return build_tooltip(transaction.state, options);
    },
    provide: (field) => showTooltip.from(field),
  });

  const layout_tracker = ViewPlugin.fromClass(
    class {
      private readonly handle_scroll = () => {
        options.on_scroll(this.view.scrollDOM.scrollTop);
      };

      constructor(private readonly view: EditorView) {
        view.scrollDOM.addEventListener("scroll", this.handle_scroll, {
          passive: true,
        });
        this.schedule_measure();
      }

      update(update: ViewUpdate) {
        const state_changed =
          update.startState.field(annotation_highlight_state) !==
          update.state.field(annotation_highlight_state);
        if (
          state_changed ||
          update.docChanged ||
          update.geometryChanged ||
          update.viewportChanged
        ) {
          this.schedule_measure();
        }
      }

      private schedule_measure() {
        this.view.requestMeasure({
          read: (view) => measure_annotation_layout(view),
          write: (snapshot) => {
            options.on_layout(snapshot);
          },
        });
      }

      destroy() {
        this.view.scrollDOM.removeEventListener("scroll", this.handle_scroll);
      }
    },
  );

  const click_handler = EditorView.domEventHandlers({
    click(event, view) {
      if (!view.state.selection.main.empty) return false;
      const target = event.target as HTMLElement | null;
      const marked = target?.closest<HTMLElement>("[data-annotation-id]");
      if (marked?.dataset.annotationId) {
        options.on_click(marked.dataset.annotationId);
        return false;
      }
      const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
      if (pos !== null) {
        const { ranges } = view.state.field(annotation_highlight_state);
        const hit = ranges.find(
          (range) => pos >= range.from && pos <= range.to,
        );
        if (hit) options.on_click(hit.id);
      }
      return false;
    },
  });

  return [
    annotation_highlight_state,
    EditorView.decorations.from(annotation_highlight_state, (value) =>
      build_decorations(value, options.on_click),
    ),
    surface_highlights.of(to_surface_highlights),
    selection_tooltip,
    layout_tracker,
    click_handler,
    annotation_highlight_theme,
  ];
}

function build_tooltip(
  state: EditorState,
  options: AnnotationHighlightsOptions,
): Tooltip | null {
  const range = state.selection.main;
  if (
    range.empty ||
    state.readOnly ||
    !options.can_create() ||
    state.field(annotation_highlight_state).draft_range !== null
  )
    return null;
  return {
    pos: range.head,
    above: range.head <= range.anchor,
    arrow: false,
    create(view) {
      const dom = document.createElement("div");
      dom.className = "md-annotation-button";
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "批注";
      button.onmousedown = (event) => {
        event.preventDefault();
      };
      button.onclick = () => {
        const quote = extract_selection_quote(view);
        if (quote) options.on_request(quote);
      };
      dom.append(button);
      return { dom };
    },
  };
}

const annotation_highlight_theme = EditorView.theme({
  ".md-annotation-highlight": {
    backgroundColor:
      "var(--annotation-highlight-bg, color-mix(in oklch, var(--warning, #f59e0b) 22%, transparent))",
    borderBottom:
      "2px solid var(--annotation-highlight-border, color-mix(in oklch, var(--warning, #d97706) 55%, transparent))",
    borderRadius: "2px",
    cursor: "pointer",
  },
  ".md-annotation-highlight--active": {
    backgroundColor:
      "var(--annotation-highlight-active-bg, color-mix(in oklch, var(--warning, #f59e0b) 42%, transparent))",
    borderBottom: "2px solid var(--warning, #d97706)",
  },
  ".md-annotation-draft": {
    backgroundColor:
      "var(--annotation-highlight-bg, color-mix(in oklch, var(--warning, #f59e0b) 28%, transparent))",
    outline: "1px dashed var(--warning, #d97706)",
    borderRadius: "2px",
  },
  ".md-annotation-marker": {
    display: "none",
  },
  ".cm-tooltip.md-annotation-button": {
    border: "1px solid var(--border, #ddd)",
    borderRadius: "0.3em",
    backgroundColor: "var(--popover, #fff)",
  },
  ".md-annotation-button button": {
    padding: "0.2em 0.7em",
    font: "inherit",
    fontSize: "0.85em",
    cursor: "pointer",
    border: "none",
    background: "transparent",
    color: "var(--popover-foreground, inherit)",
  },
});
