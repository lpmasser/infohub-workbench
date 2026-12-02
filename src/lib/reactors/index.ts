import { create_workspace_queries_reactor } from "./workspace_queries.reactor.svelte";
import { create_annotation_sync_reactor } from "./annotation_sync.reactor.svelte";
import type { InfoHubService, InfoHubStore } from "$lib/features/infohub";
import type {
  AnnotationService,
  AnnotationStore,
} from "$lib/features/annotation";
import type { DeepLinkService, DeepLinkStore } from "$lib/features/deep_link";
import { create_deep_link_sync_reactor } from "$lib/reactors/deep_link_sync.reactor.svelte";
import { create_filetree_follow_reactor } from "$lib/reactors/filetree_follow.reactor.svelte";
import { create_editor_sync_reactor } from "$lib/reactors/editor_sync.reactor.svelte";
import { create_editor_width_reactor } from "$lib/reactors/editor_width.reactor.svelte";
import { create_editor_zoom_reactor } from "$lib/reactors/editor_zoom.reactor.svelte";
import { create_theme_reactor } from "$lib/reactors/theme.reactor.svelte";
import { create_autosave_reactor } from "$lib/reactors/autosave.reactor.svelte";
import { create_op_toast_reactor } from "$lib/reactors/op_toast.reactor.svelte";
import { create_recent_notes_persist_reactor } from "$lib/reactors/recent_notes_persist.reactor.svelte";
import { create_starred_persist_reactor } from "$lib/reactors/starred_persist.reactor.svelte";
import { create_tab_dirty_sync_reactor } from "$lib/reactors/tab_dirty_sync.reactor.svelte";
import { create_session_persist_reactor } from "$lib/reactors/session_persist.reactor.svelte";
import { create_recent_commands_persist_reactor } from "$lib/reactors/recent_commands_persist.reactor.svelte";
import { create_find_in_file_reactor } from "$lib/reactors/find_in_file.reactor.svelte";
import { create_watcher_reactor } from "$lib/reactors/watcher.reactor.svelte";
import { create_window_title_reactor } from "$lib/reactors/window_title.reactor.svelte";
import { create_conflict_toast_reactor } from "$lib/reactors/conflict_toast.reactor.svelte";
import { ConflictToastManager } from "$lib/reactors/conflict_toast";
import type { EditorStore } from "$lib/features/editor";
import type { UIStore } from "$lib/app";
import type { OpStore } from "$lib/app";
import type { NotesStore } from "$lib/features/note";
import type { VaultStore } from "$lib/features/vault";
import type { TabStore } from "$lib/features/tab";
import type { EditorService } from "$lib/features/editor";
import type { NoteService } from "$lib/features/note";
import type { VaultService } from "$lib/features/vault";
import type { SettingsService } from "$lib/features/settings";
import type { SessionService } from "$lib/features/session";
import type { TabService } from "$lib/features/tab";
import type { SearchService, SearchStore } from "$lib/features/search";
import type { WatcherService } from "$lib/features/watcher";
import type { ActionRegistry } from "$lib/app/action_registry/action_registry";

export type ReactorContext = {
  infohub_service: InfoHubService;
  annotation_service: AnnotationService;
  annotation_store: AnnotationStore;
  deep_link_service: DeepLinkService;
  deep_link_store: DeepLinkStore;
  infohub_store: InfoHubStore;
  editor_store: EditorStore;
  ui_store: UIStore;
  op_store: OpStore;
  notes_store: NotesStore;
  search_store: SearchStore;
  search_service: SearchService;
  vault_store: VaultStore;
  tab_store: TabStore;
  editor_service: EditorService;
  note_service: NoteService;
  vault_service: VaultService;
  settings_service: SettingsService;
  session_service: SessionService;
  tab_service: TabService;
  watcher_service: WatcherService;
  action_registry: ActionRegistry;
};

export function mount_reactors(context: ReactorContext): () => void {
  const conflict_toast_manager = new ConflictToastManager();

  const unmounts = [
    create_workspace_queries_reactor(context),
    create_deep_link_sync_reactor(context),
    create_filetree_follow_reactor(context),
    create_editor_sync_reactor(
      context.editor_store,
      context.tab_store,
      context.vault_store,
      context.editor_service,
    ),
    create_annotation_sync_reactor(context),
    create_editor_width_reactor(context.ui_store),
    create_editor_zoom_reactor(context.ui_store),
    create_autosave_reactor(
      context.editor_store,
      context.tab_store,
      context.ui_store,
      context.note_service,
      context.tab_service,
      context.vault_store,
      context.editor_service,
    ),
    create_theme_reactor(context.ui_store),
    create_op_toast_reactor(context.op_store),
    create_recent_notes_persist_reactor(
      context.notes_store,
      context.vault_store,
      context.vault_service,
    ),
    create_starred_persist_reactor(
      context.notes_store,
      context.vault_store,
      context.vault_service,
    ),
    create_tab_dirty_sync_reactor(
      context.editor_store,
      context.tab_store,
      context.tab_service,
    ),
    create_conflict_toast_reactor(
      context.editor_store,
      context.tab_store,
      context.tab_service,
      context.note_service,
      conflict_toast_manager,
    ),
    create_session_persist_reactor(
      context.editor_store,
      context.tab_store,
      context.vault_store,
      context.session_service,
    ),
    create_recent_commands_persist_reactor(
      context.ui_store,
      context.settings_service,
    ),
    create_find_in_file_reactor(
      context.ui_store,
      context.editor_store,
      context.search_store,
      context.editor_service,
      context.search_service,
    ),
    create_window_title_reactor(
      context.vault_store,
      context.tab_store,
      (title) => {
        document.title = title;
      },
    ),
    create_watcher_reactor(
      context.vault_store,
      context.editor_store,
      context.tab_store,
      context.tab_service,
      context.note_service,
      context.watcher_service,
      context.action_registry,
    ),
  ];

  return () => {
    for (const unmount of unmounts) {
      unmount();
    }
    conflict_toast_manager.dismiss_all();
  };
}
