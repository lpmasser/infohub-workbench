import { untrack } from "svelte";
import type { ReactorContext } from "$lib/reactors";

export function create_annotation_sync_reactor(
  context: Pick<
    ReactorContext,
    | "annotation_service"
    | "annotation_store"
    | "editor_service"
    | "editor_store"
    | "vault_store"
  >,
): () => void {
  return $effect.root(() => {
    $effect(() => {
      void context.vault_store.vault?.id;
      return untrack(() => context.annotation_service.watch_events());
    });

    $effect(() => {
      const vault_id = context.vault_store.vault?.id ?? null;
      const open_note = context.editor_store.open_note;
      const note_path = open_note?.meta.path ?? null;
      const note_version = open_note?.meta.version ?? null;
      const buffer_id = open_note?.buffer_id ?? null;
      void vault_id;
      void note_path;
      void note_version;
      void buffer_id;
      untrack(() => {
        void context.annotation_service.refresh_current();
      });
    });

    $effect(() => {
      const vault_id = context.vault_store.vault?.id ?? null;
      const open_note = context.editor_store.open_note;
      const note_path = open_note?.meta.path ?? null;
      const note_version = open_note?.meta.version ?? null;
      const buffer_id = open_note?.buffer_id ?? null;
      const store = context.annotation_store;
      const matches_doc =
        vault_id !== null &&
        note_path !== null &&
        store.source === vault_id &&
        store.path === note_path;
      const base_matches =
        matches_doc &&
        store.base !== null &&
        note_version !== null &&
        store.base === note_version;

      const base_ranges = base_matches
        ? store.annotations
            .filter(
              (
                item,
              ): item is typeof item & {
                anchor: NonNullable<typeof item.anchor>;
              } => item.state === "anchored" && item.anchor !== null,
            )
            .map((item) => ({
              id: item.id,
              from: item.anchor.from,
              to: item.anchor.to,
            }))
        : [];

      const local_ranges = matches_doc
        ? Object.entries(store.local_anchors).map(([id, range]) => ({
            id,
            from: range.from,
            to: range.to,
          }))
        : [];

      const draft_range =
        matches_doc && store.composer?.kind === "selection"
          ? store.composer.range
          : null;
      const active_id = matches_doc ? store.active_id : null;
      void buffer_id;

      untrack(() => {
        context.editor_service.set_annotations({
          base_ranges,
          local_ranges,
          active_id,
          draft_range,
        });
      });
    });
  });
}
