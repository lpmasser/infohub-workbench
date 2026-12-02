import type { VaultId } from "$lib/shared/types/ids";
import type {
  AnnotationAnchor,
  AnnotationComposerState,
  AnnotationLayoutSnapshot,
  DocumentAnnotation,
} from "$lib/features/annotation/types/annotation";

export class AnnotationStore {
  source = $state<VaultId | null>(null);
  path = $state<string | null>(null);
  base = $state<string | null>(null);
  annotations = $state<DocumentAnnotation[]>([]);
  loading = $state(false);
  error = $state<string | null>(null);
  pending_notice = $state<string | null>(null);
  active_id = $state<string | null>(null);
  composer = $state<AnnotationComposerState | null>(null);
  deleting_ids = $state<string[]>([]);
  delete_errors = $state<Record<string, string>>({});
  // Local buffer ranges for annotations created on unsaved text (server
  // returns state: "missing" until the document is saved).
  local_anchors = $state<Record<string, AnnotationAnchor>>({});
  anchor_tops = $state<Record<string, number>>({});
  composer_top = $state<number | null>(null);
  editor_scroll_top = $state(0);
  editor_content_height = $state(0);
  sheet_open = $state(false);

  set_document(input: {
    source: VaultId;
    path: string;
    base: string;
    annotations: DocumentAnnotation[];
  }) {
    const same_doc = this.source === input.source && this.path === input.path;
    const same_base = same_doc && this.base === input.base;
    this.source = input.source;
    this.path = input.path;
    this.base = input.base;
    this.annotations = input.annotations;
    this.error = null;
    if (!same_base) {
      this.local_anchors = {};
    } else {
      const next_local: Record<string, AnnotationAnchor> = {};
      for (const item of input.annotations) {
        const saved = this.local_anchors[item.id];
        if (item.state === "missing" && saved) next_local[item.id] = saved;
      }
      this.local_anchors = next_local;
    }
    if (
      this.active_id &&
      !input.annotations.some((item) => item.id === this.active_id)
    ) {
      this.active_id = null;
    }
  }

  add_created(
    annotation: DocumentAnnotation,
    local_anchor?: AnnotationAnchor | null,
  ) {
    const exists = this.annotations.some((item) => item.id === annotation.id);
    this.annotations = exists
      ? this.annotations.map((item) =>
          item.id === annotation.id ? annotation : item,
        )
      : [...this.annotations, annotation];
    if (annotation.state === "missing" && local_anchor) {
      this.local_anchors = {
        ...this.local_anchors,
        [annotation.id]: local_anchor,
      };
    }
    this.active_id = annotation.id;
  }

  remove_annotation(id: string) {
    this.annotations = this.annotations.filter((item) => item.id !== id);
    if (Object.hasOwn(this.local_anchors, id)) {
      this.local_anchors = Object.fromEntries(
        Object.entries(this.local_anchors).filter(([key]) => key !== id),
      );
    }
    if (this.active_id === id) this.active_id = null;
    this.clear_delete_error(id);
  }

  set_deleting(id: string, deleting: boolean) {
    if (deleting) {
      if (!this.deleting_ids.includes(id))
        this.deleting_ids = [...this.deleting_ids, id];
    } else {
      this.deleting_ids = this.deleting_ids.filter((item) => item !== id);
    }
  }

  set_delete_error(id: string, message: string) {
    this.delete_errors = { ...this.delete_errors, [id]: message };
  }

  clear_delete_error(id: string) {
    if (!Object.hasOwn(this.delete_errors, id)) return;
    this.delete_errors = Object.fromEntries(
      Object.entries(this.delete_errors).filter(([key]) => key !== id),
    );
  }

  set_layout(snapshot: AnnotationLayoutSnapshot) {
    this.anchor_tops = snapshot.tops;
    this.composer_top = snapshot.composer_top;
    this.editor_content_height = snapshot.content_height;
  }

  set_scroll_top(scroll_top: number) {
    this.editor_scroll_top = scroll_top;
  }

  clear_document() {
    this.source = null;
    this.path = null;
    this.base = null;
    this.annotations = [];
    this.loading = false;
    this.error = null;
    this.pending_notice = null;
    this.active_id = null;
    this.composer = null;
    this.deleting_ids = [];
    this.delete_errors = {};
    this.local_anchors = {};
    this.anchor_tops = {};
    this.composer_top = null;
    this.sheet_open = false;
  }

  reset() {
    this.clear_document();
    this.editor_scroll_top = 0;
    this.editor_content_height = 0;
  }
}
