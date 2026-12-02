import type { VaultId } from "$lib/shared/types/ids";
import type {
  AnnotationEvent,
  CreateAnnotationInput,
  CreateAnnotationResult,
  DeleteAnnotationResult,
  DocumentAnnotations,
} from "$lib/features/annotation/types/annotation";

export interface AnnotationsPort {
  get(source: VaultId, path: string): Promise<DocumentAnnotations>;
  create(input: CreateAnnotationInput): Promise<CreateAnnotationResult>;
  remove(source: VaultId, id: string): Promise<DeleteAnnotationResult>;
  subscribe(listener: (event: AnnotationEvent) => void): () => void;
}
