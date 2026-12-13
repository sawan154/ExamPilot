import test from "node:test";
import assert from "node:assert/strict";

import {
  evidenceInputSchema,
  type EvidenceInput,
} from "../agent/lib/evidence/evidence-schema.ts";

import {
  validateEvidenceProvenance,
  validateEvidenceBatchProvenance,
} from "../agent/lib/evidence/evidence-provenance.ts";

const validDocumentId = "a".repeat(64);

function createEvidence(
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
      sourceReference: "Synthetic source",
      ...source,
    },

    extractionMethod: "direct_text",
    confidence: 0.9,
    verificationStatus: "provisional",
    notes: [],
  });
}

test("accepts evidence without document metadata", () => {
  assert.doesNotThrow(() =>
    validateEvidenceProvenance(createEvidence()),
  );
});

test("accepts valid SHA-256 document ID", () => {
  assert.doesNotThrow(() =>
    validateEvidenceProvenance(
      createEvidence({
        documentId: validDocumentId,
      }),
    ),
  );
});

test("rejects fabricated textual document ID", () => {
  assert.throws(
    () =>
      validateEvidenceProvenance(
        createEvidence({
          documentId: "fake-document-id",
        }),
      ),
    /SHA-256/,
  );
});

test("rejects short hexadecimal identifier", () => {
  assert.throws(() =>
    validateEvidenceProvenance(
      createEvidence({
        documentId: "abcdef",
      }),
    ),
  );
});

test("rejects non-hexadecimal identifier", () => {
  assert.throws(() =>
    validateEvidenceProvenance(
      createEvidence({
        documentId: "z".repeat(64),
      }),
    ),
  );
});

test("rejects page number without document ID", () => {
  assert.throws(
    () =>
      validateEvidenceProvenance(
        createEvidence({
          pageNumber: 2,
        }),
      ),
    /Page references/,
  );
});

test("accepts page number with document ID", () => {
  assert.doesNotThrow(() =>
    validateEvidenceProvenance(
      createEvidence({
        documentId: validDocumentId,
        pageNumber: 2,
      }),
    ),
  );
});

test("rejects image region without document ID", () => {
  assert.throws(
    () =>
      validateEvidenceProvenance(
        createEvidence({
          sourceType: "handwritten_image",
          imageRegion: "top-right",
        }),
      ),
    /Image region/,
  );
});

test("accepts image region with document ID", () => {
  assert.doesNotThrow(() =>
    validateEvidenceProvenance(
      createEvidence({
        sourceType: "handwritten_image",
        documentId: validDocumentId,
        imageRegion: "top-right",
      }),
    ),
  );
});

test("rejects document metadata in student report", () => {
  assert.throws(() =>
    validateEvidenceProvenance(
      createEvidence({
        sourceType: "student_self_report",
        documentId: validDocumentId,
      }),
    ),
  );
});

test("rejects document metadata in class message", () => {
  assert.throws(() =>
    validateEvidenceProvenance(
      createEvidence({
        sourceType: "class_message",
        pageNumber: 1,
      }),
    ),
  );
});

test("rejects document metadata in quiz result", () => {
  assert.throws(() =>
    validateEvidenceProvenance(
      createEvidence({
        sourceType: "quiz_result",
        documentId: validDocumentId,
      }),
    ),
  );
});

test("accepts student report without document metadata", () => {
  assert.doesNotThrow(() =>
    validateEvidenceProvenance(
      createEvidence({
        sourceType: "student_self_report",
      }),
    ),
  );
});

test("accepts valid evidence batch", () => {
  assert.doesNotThrow(() =>
    validateEvidenceBatchProvenance([
      createEvidence(),
      createEvidence({
        documentId: validDocumentId,
        pageNumber: 1,
      }),
    ]),
  );
});

test("rejects batch containing invalid provenance", () => {
  assert.throws(() =>
    validateEvidenceBatchProvenance([
      createEvidence(),
      createEvidence({
        documentId: "invented-id",
      }),
    ]),
  );
});