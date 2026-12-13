import type {
  EvidenceInput,
} from "./evidence-schema.ts";

import {
  findRegisteredDocument,
  type DocumentRegistry,
} from "../documents/document-registry.ts";

export function validateDocumentReference(
  evidence: EvidenceInput,
  registry: DocumentRegistry,
): void {
  const source = evidence.source;

  if (!source.documentId) {
    return;
  }

  const document = findRegisteredDocument(
    registry,
    source.documentId,
  );

  if (!document) {
    throw new Error(
      "Document is not registered in the current " +
      "session. Ingest the attachment before " +
      "recording document-based evidence."
    );
  }

  if (source.pageNumber !== undefined) {
    if (source.pageNumber > document.totalPages) {
      throw new Error(
        "Evidence page exceeds document length."
      );
    }

    if (
      !document.processedPages.includes(
        source.pageNumber
      )
    ) {
      throw new Error(
        "Referenced page has not been returned " +
        "by the ingestion tool."
      );
    }
  }

  if (
    source.imageRegion !== undefined &&
    document.kind !== "image"
  ) {
    throw new Error(
      "Image region references require a " +
      "registered image."
    );
  }

  if (
    source.sourceType === "handwritten_image" &&
    document.kind !== "image"
  ) {
    throw new Error(
      "Handwritten image evidence must reference " +
      "a registered image."
    );
  }

}

export function validateDocumentReferences(
  records: EvidenceInput[],
  registry: DocumentRegistry,
): void {
  for (const record of records) {
    validateDocumentReference(
      record,
      registry,
    );
  }
}