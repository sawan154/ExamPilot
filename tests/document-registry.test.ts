import test from "node:test";
import assert from "node:assert/strict";

import {
  createEmptyDocumentRegistry,
  registerDocument,
  findRegisteredDocument,
  type RegisteredDocument,
} from "../agent/lib/documents/document-registry.ts";

import {
  evidenceInputSchema,
  type EvidenceInput,
} from "../agent/lib/evidence/evidence-schema.ts";

import {
  validateDocumentReference,
  validateDocumentReferences,
} from "../agent/lib/evidence/document-reference.ts";

const PDF_ID = "a".repeat(64);
const IMAGE_ID = "b".repeat(64);
const UNKNOWN_ID = "c".repeat(64);

function pdf(
  overrides: Partial<
    Omit<RegisteredDocument, "registeredAt">
  > = {},
): Omit<RegisteredDocument, "registeredAt"> {
  return {
    documentId: PDF_ID,
    fileName: "syllabus.pdf",
    kind: "pdf",
    sizeBytes: 2000,
    totalPages: 5,
    processedPages: [1, 2],
    ...overrides,
  };
}

function image():
  Omit<RegisteredDocument, "registeredAt"> {
  return {
    documentId: IMAGE_ID,
    fileName: "notes.jpg",
    kind: "image",
    sizeBytes: 1000,
    totalPages: 1,
    processedPages: [1],
  };
}

function evidence(
  source: Partial<EvidenceInput["source"]> = {},
): EvidenceInput {
  return evidenceInputSchema.parse({
    category: "syllabus_membership",
    subject: "Root locus",
    predicate: "included_in_syllabus",
    value: true,
    context: "Control Systems 2026",

    source: {
      sourceType: "official_syllabus",
      sourceName: "Synthetic syllabus",
      sourceReference: "Page 1",
      documentId: PDF_ID,
      pageNumber: 1,
      ...source,
    },

    extractionMethod: "direct_text",
    confidence: 0.9,
    verificationStatus: "provisional",
    notes: [],
  });
}

function registryWithPdf() {
  return registerDocument(
    createEmptyDocumentRegistry(),
    pdf(),
  );
}

test("Creates empty document registry", () => {
  const registry = createEmptyDocumentRegistry();

  assert.equal(registry.version, 1);
  assert.equal(registry.documents.length, 0);
});

test("Registers a PDF document", () => {
  const registry = registryWithPdf();

  assert.equal(registry.documents.length, 1);
  assert.equal(
    registry.documents[0].documentId,
    PDF_ID,
  );
});

test("Registers an image document", () => {
  const registry = registerDocument(
    createEmptyDocumentRegistry(),
    image(),
  );

  assert.equal(registry.documents[0].kind, "image");
});

test("Deduplicates identical documents", () => {
  const registry = registerDocument(
    registryWithPdf(),
    pdf(),
  );

  assert.equal(registry.documents.length, 1);
});

test("Merges processed pages across batches", () => {
  const registry = registerDocument(
    registryWithPdf(),
    pdf({ processedPages: [2, 3, 4] }),
  );

  assert.deepEqual(
    registry.documents[0].processedPages,
    [1, 2, 3, 4],
  );
});

test("Removes duplicate processed pages", () => {
  const registry = registerDocument(
    createEmptyDocumentRegistry(),
    pdf({ processedPages: [2, 1, 2, 1] }),
  );

  assert.deepEqual(
    registry.documents[0].processedPages,
    [1, 2],
  );
});

test("Rejects conflicting document metadata", () => {
  assert.throws(() =>
    registerDocument(
      registryWithPdf(),
      pdf({ totalPages: 8 }),
    )
  );
});

test("Rejects invalid document identifiers", () => {
  assert.throws(() =>
    registerDocument(
      createEmptyDocumentRegistry(),
      pdf({ documentId: "fake-document" }),
    )
  );
});

test("Rejects processed pages outside document", () => {
  assert.throws(() =>
    registerDocument(
      createEmptyDocumentRegistry(),
      pdf({ processedPages: [6] }),
    )
  );
});

test("Rejects multi-page image metadata", () => {
  assert.throws(() =>
    registerDocument(
      createEmptyDocumentRegistry(),
      {
        ...image(),
        totalPages: 2,
      },
    )
  );
});

test("Does not mutate original registry", () => {
  const original = createEmptyDocumentRegistry();

  const updated = registerDocument(
    original,
    pdf(),
  );

  assert.equal(original.documents.length, 0);
  assert.equal(updated.documents.length, 1);
});

test("Finds registered document by identifier", () => {
  const document = findRegisteredDocument(
    registryWithPdf(),
    PDF_ID,
  );

  assert.equal(document?.fileName, "syllabus.pdf");
});

test("Returns undefined for unknown document", () => {
  assert.equal(
    findRegisteredDocument(
      registryWithPdf(),
      UNKNOWN_ID,
    ),
    undefined,
  );
});

test("Accepts registered document evidence", () => {
  assert.doesNotThrow(() =>
    validateDocumentReference(
      evidence(),
      registryWithPdf(),
    )
  );
});

test("Rejects unknown but valid SHA-256 identifier", () => {
  assert.throws(() =>
    validateDocumentReference(
      evidence({ documentId: UNKNOWN_ID }),
      registryWithPdf(),
    )
  );
});

test("Rejects page outside document length", () => {
  assert.throws(() =>
    validateDocumentReference(
      evidence({ pageNumber: 6 }),
      registryWithPdf(),
    )
  );
});

test("Rejects page not returned by ingestion", () => {
  assert.throws(() =>
    validateDocumentReference(
      evidence({ pageNumber: 4 }),
      registryWithPdf(),
    )
  );
});

test("Accepts page after subsequent ingestion", () => {
  const registry = registerDocument(
    registryWithPdf(),
    pdf({ processedPages: [4] }),
  );

  assert.doesNotThrow(() =>
    validateDocumentReference(
      evidence({ pageNumber: 4 }),
      registry,
    )
  );
});

test("Rejects image region on PDF reference", () => {
  assert.throws(() =>
    validateDocumentReference(
      evidence({ imageRegion: "top-left" }),
      registryWithPdf(),
    )
  );
});

test("Accepts registered image region", () => {
  const registry = registerDocument(
    createEmptyDocumentRegistry(),
    image(),
  );

  assert.doesNotThrow(() =>
    validateDocumentReference(
      evidence({
        sourceType: "handwritten_image",
        documentId: IMAGE_ID,
        pageNumber: 1,
        imageRegion: "top-left",
      }),
      registry,
    )
  );
});

test("Rejects handwritten image evidence on PDF", () => {
  assert.throws(() =>
    validateDocumentReference(
      evidence({
        sourceType: "handwritten_image",
      }),
      registryWithPdf(),
    )
  );
});

test("Accepts non-document student evidence", () => {
  assert.doesNotThrow(() =>
    validateDocumentReference(
      evidence({
        sourceType: "student_self_report",
        documentId: undefined,
        pageNumber: undefined,
      }),
      createEmptyDocumentRegistry(),
    )
  );
});

test("Rejects batch containing unknown document", () => {
  assert.throws(() =>
    validateDocumentReferences(
      [
        evidence(),
        evidence({ documentId: UNKNOWN_ID }),
      ],
      registryWithPdf(),
    )
  );
});

test("Keeps independent registries isolated", () => {
  const first = registryWithPdf();
  const second = createEmptyDocumentRegistry();

  assert.ok(
    findRegisteredDocument(first, PDF_ID)
  );

  assert.equal(
    findRegisteredDocument(second, PDF_ID),
    undefined,
  );
});