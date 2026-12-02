import type { AnnotationsPort } from "$lib/features/annotation/ports";
import {
  AnnotationNotFoundError,
  AnnotationPublishPendingError,
  type AnnotationAnchor,
  type AnnotationState,
  type CreateAnnotationInput,
  type CreateAnnotationResult,
  type DeleteAnnotationResult,
  type DocumentAnnotation,
  type DocumentAnnotations,
} from "$lib/features/annotation/types/annotation";
import {
  is_web_api_error,
  require_workspace,
  type WebApi,
} from "$lib/shared/adapters/web/web_api";
import type { WebEvents } from "$lib/shared/adapters/web/web_events";
import { as_vault_id, type VaultId } from "$lib/shared/types/ids";

type GetResponse = {
  version: 1;
  source: unknown;
  commit: unknown;
  path: unknown;
  base: unknown;
  annotations: unknown;
};

type CreateResponse = {
  version: 1;
  annotation: unknown;
  commit: unknown;
};

type DeleteResponse = {
  version: 1;
  id: unknown;
  commit: unknown;
};

const VALID_STATES = new Set<AnnotationState>([
  "anchored",
  "whole",
  "ambiguous",
  "missing",
]);

function invalid(): Error {
  return new Error("InfoHub 批注响应无效，请刷新页面或更新前端");
}

function is_record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parse_anchor(value: unknown): AnnotationAnchor | null {
  if (value === null || value === undefined) return null;
  if (
    !is_record(value) ||
    typeof value.from !== "number" ||
    typeof value.to !== "number"
  )
    throw invalid();
  return { from: value.from, to: value.to };
}

function parse_annotation(value: unknown): DocumentAnnotation {
  if (!is_record(value)) throw invalid();
  const { id, author, via, created, content, quote, state, anchor, deletable } =
    value;
  if (
    typeof id !== "string" ||
    typeof author !== "string" ||
    (via !== null && typeof via !== "string") ||
    typeof created !== "string" ||
    typeof content !== "string" ||
    (quote !== null && quote !== undefined && typeof quote !== "string") ||
    typeof state !== "string" ||
    !VALID_STATES.has(state as AnnotationState) ||
    typeof deletable !== "boolean"
  )
    throw invalid();
  return {
    id,
    author,
    via,
    created,
    content,
    quote: quote ?? null,
    state: state as AnnotationState,
    anchor: parse_anchor(anchor),
    deletable,
  };
}

export function create_annotations_web_adapter(
  api: WebApi,
  events: WebEvents,
): AnnotationsPort {
  return {
    async get(source: VaultId, path: string): Promise<DocumentAnnotations> {
      let response: GetResponse;
      try {
        response = await api.get_json<GetResponse>("/api/annotations", 1, {
          source,
          path,
        });
      } catch (error) {
        if (is_web_api_error(error, 404, "FILE_NOT_FOUND"))
          throw new AnnotationNotFoundError(error.message);
        throw error;
      }
      if (
        typeof response.source !== "string" ||
        (response.commit !== null && typeof response.commit !== "string") ||
        typeof response.path !== "string" ||
        typeof response.base !== "string" ||
        !Array.isArray(response.annotations)
      )
        throw invalid();
      return {
        source: as_vault_id(response.source),
        commit: response.commit,
        path: response.path,
        base: response.base,
        annotations: response.annotations.map(parse_annotation),
      };
    },

    async create(
      input: CreateAnnotationInput,
    ): Promise<CreateAnnotationResult> {
      require_workspace(input.source);
      const body: Record<string, string> = {
        path: input.path,
        content: input.content,
      };
      if (input.quote !== undefined) {
        body.quote = input.quote;
        if (input.prefix !== undefined) body.prefix = input.prefix;
        if (input.suffix !== undefined) body.suffix = input.suffix;
      }
      let response: CreateResponse;
      try {
        response = await api.post_json<CreateResponse>(
          "/api/annotations",
          1,
          body,
          { query: { source: input.source } },
        );
      } catch (error) {
        if (is_web_api_error(error, 504, "PUBLISH_PENDING"))
          throw new AnnotationPublishPendingError(error.message);
        throw error;
      }
      if (typeof response.commit !== "string") throw invalid();
      return {
        annotation: parse_annotation(response.annotation),
        commit: response.commit,
      };
    },

    async remove(source: VaultId, id: string): Promise<DeleteAnnotationResult> {
      require_workspace(source);
      let response: DeleteResponse;
      try {
        response = await api.delete_json<DeleteResponse>(
          "/api/annotations",
          1,
          { source, id },
        );
      } catch (error) {
        if (is_web_api_error(error, 504, "PUBLISH_PENDING"))
          throw new AnnotationPublishPendingError(error.message);
        throw error;
      }
      if (
        typeof response.id !== "string" ||
        (response.commit !== null && typeof response.commit !== "string")
      )
        throw invalid();
      return {
        id: response.id,
        commit: response.commit,
      };
    },

    subscribe(listener) {
      return events.subscribe((event) => {
        if (event.type === "annotations") listener("annotations");
        else if (event.type === "snapshot_lost") listener("snapshot_lost");
      });
    },
  };
}
