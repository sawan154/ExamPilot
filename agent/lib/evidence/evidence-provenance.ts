import type {
  EvidenceInput,
} from "./evidence-schema.ts";

const SHA256_PATTERN = /^[a-f0-9]{64}$/;

const NON_DOCUMENT_SOURCES = new Set([
  "student_self_report",
  "class_message",
  "quiz_result",
]);

export function validateEvidenceProvenance(
  evidence: EvidenceInput,
): void {
  const source = evidence.source;

  const hasDocumentMetadata =
    source.documentId !== undefined ||
    source.pageNumber !== undefined ||
    source.imageRegion !== undefined;

  if (
    NON_DOCUMENT_SOURCES.has(source.sourceType) &&
    hasDocumentMetadata
  ) {
    throw new Error(
      `Source type "${source.sourceType}" cannot contain document metadata.`,
    );
  }

  if (
    source.documentId !== undefined &&
    !SHA256_PATTERN.test(source.documentId)
  ) {
    throw new Error(
      "Document ID must be a valid lowercase SHA-256 identifier.",
    );
  }

  if (
    source.pageNumber !== undefined &&
    !source.documentId
  ) {
    throw new Error(
      "Page references require a document ID.",
    );
  }

  if (
    source.imageRegion !== undefined &&
    !source.documentId
  ) {
    throw new Error(
      "Image region references require a document ID.",
    );
  }
}

export function validateEvidenceBatchProvenance(
  records: EvidenceInput[],
): void {
  for (const record of records) {
    validateEvidenceProvenance(record);
  }
}