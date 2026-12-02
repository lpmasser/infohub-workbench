import type { VaultId } from "$lib/shared/types/ids";

export type AnnotationState = "anchored" | "whole" | "ambiguous" | "missing";

export type AnnotationAnchor = {
  from: number;
  to: number;
};

export type DocumentAnnotation = {
  id: string;
  author: string;
  via: string | null;
  created: string;
  content: string;
  quote: string | null;
  state: AnnotationState;
  anchor: AnnotationAnchor | null;
  deletable: boolean;
};

export type DocumentAnnotations = {
  source: VaultId;
  commit: string | null;
  path: string;
  base: string;
  annotations: DocumentAnnotation[];
};

export type CreateAnnotationInput = {
  source: VaultId;
  path: string;
  content: string;
  quote?: string;
  prefix?: string;
  suffix?: string;
};

export type CreateAnnotationResult = {
  annotation: DocumentAnnotation;
  commit: string;
};

export type DeleteAnnotationResult = {
  id: string;
  commit: string | null;
};

export type AnnotationEvent = "annotations" | "snapshot_lost";

export type SelectionQuote = {
  from: number;
  to: number;
  quote: string;
  prefix: string;
  suffix: string;
  top: number;
};

export type AnnotationComposerState =
  | {
      kind: "whole";
      source: VaultId;
      path: string;
      content: string;
      submitting: boolean;
      error: string | null;
    }
  | {
      kind: "selection";
      source: VaultId;
      path: string;
      quote: string;
      prefix: string;
      suffix: string;
      range: AnnotationAnchor;
      top: number;
      content: string;
      submitting: boolean;
      error: string | null;
    };

export type AnnotationLayoutSnapshot = {
  tops: Record<string, number>;
  composer_top: number | null;
  content_height: number;
};

export class AnnotationNotFoundError extends Error {
  constructor(message = "文档不存在") {
    super(message);
    this.name = "AnnotationNotFoundError";
  }
}

export class AnnotationPublishPendingError extends Error {
  constructor(message = "批注仍在排队发布") {
    super(message);
    this.name = "AnnotationPublishPendingError";
  }
}
