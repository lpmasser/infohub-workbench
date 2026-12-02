import { ACTION_IDS } from "$lib/app/action_registry/action_ids";
import type { ActionRegistrationInput } from "$lib/app/action_registry/action_registration_input";
import type { SelectionQuote } from "$lib/features/annotation/types/annotation";
import { is_draft_note_path } from "$lib/features/note";

export function register_annotation_actions(input: ActionRegistrationInput) {
  const { registry, stores, services } = input;

  const can_annotate = () => {
    const note = stores.editor.open_note;
    return (
      Boolean(note) &&
      !stores.vault.vault?.read_only &&
      !is_draft_note_path(note?.meta.path ?? "")
    );
  };

  registry.register({
    id: ACTION_IDS.annotation_request,
    label: "批注",
    when: can_annotate,
    execute: (payload?: unknown) => {
      const selection =
        payload !== undefined
          ? (payload as SelectionQuote | null)
          : services.editor.get_selection_quote();
      if (services.annotation.start_create(selection)) {
        services.annotation.set_sheet_open(true);
      }
    },
  });

  registry.register({
    id: ACTION_IDS.annotation_request_whole,
    label: "批注整篇",
    when: can_annotate,
    execute: () => {
      if (services.annotation.start_create(null)) {
        services.annotation.set_sheet_open(true);
      }
    },
  });

  registry.register({
    id: ACTION_IDS.annotation_update_content,
    label: "Update Annotation Content",
    execute: (content: unknown) => {
      services.annotation.update_composer_content(String(content));
    },
  });

  registry.register({
    id: ACTION_IDS.annotation_submit,
    label: "Submit Annotation",
    when: can_annotate,
    execute: async () => {
      await services.annotation.submit_composer();
    },
  });

  registry.register({
    id: ACTION_IDS.annotation_cancel,
    label: "Cancel Annotation",
    execute: () => {
      services.annotation.cancel_composer();
    },
  });

  registry.register({
    id: ACTION_IDS.annotation_delete,
    label: "Delete Annotation",
    execute: async (id: unknown) => {
      await services.annotation.delete_annotation(String(id));
    },
  });

  registry.register({
    id: ACTION_IDS.annotation_select,
    label: "Select Annotation",
    execute: (payload: unknown) => {
      const { id, reveal, open_sheet } = payload as {
        id: string | null;
        reveal?: boolean;
        open_sheet?: boolean;
      };
      services.annotation.select_annotation(id);
      if (id && reveal) services.editor.reveal_annotation(id);
      if (open_sheet) services.annotation.set_sheet_open(true);
    },
  });

  registry.register({
    id: ACTION_IDS.annotation_set_sheet_open,
    label: "Toggle Annotation Sheet",
    execute: (open: unknown) => {
      services.annotation.set_sheet_open(Boolean(open));
    },
  });

  registry.register({
    id: ACTION_IDS.annotation_dismiss_notice,
    label: "Dismiss Annotation Notice",
    execute: () => {
      services.annotation.dismiss_pending_notice();
    },
  });

  registry.register({
    id: ACTION_IDS.annotation_refresh,
    label: "Refresh Annotations",
    execute: () => services.annotation.refresh_current(),
  });
}
