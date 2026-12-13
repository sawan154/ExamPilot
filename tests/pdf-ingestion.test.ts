
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ingestPdf,
  validatePdf,
  classifyPage,
  MAX_PDF_BYTES,
} from "../agent/lib/documents/pdf-ingestion.ts";

import {
  createTestPdf,
} from "./pdf-fixture.ts";

const syllabusPdf = createTestPdf([
  "Unit 1: Mathematical modelling of control systems.",
  "Unit 2: Root locus and stability analysis.",
  "Unit 3: Bode plots and Nyquist stability criterion.",
]);

test("Rejects empty PDF files", () => {
  assert.throws(() =>
    validatePdf(new Uint8Array())
  );
});

test("Rejects non-PDF content", () => {
  assert.throws(() =>
    validatePdf(
      new TextEncoder().encode("Not a PDF")
    )
  );
});

test("Rejects oversized PDF files", () => {
  assert.throws(() =>
    validatePdf(
      new Uint8Array(MAX_PDF_BYTES + 1)
    )
  );
});

test("Accepts valid PDF headers", () => {
  assert.doesNotThrow(() =>
    validatePdf(syllabusPdf)
  );
});

test("Classifies digital text pages", () => {
  assert.equal(
    classifyPage(100, 0),
    "digital_text"
  );
});

test("Classifies scanned pages", () => {
  assert.equal(
    classifyPage(5, 0.95),
    "scanned"
  );
});

test("Classifies mixed-content pages", () => {
  assert.equal(
    classifyPage(100, 0.5),
    "mixed"
  );
});

test("Classifies insufficient text pages", () => {
  assert.equal(
    classifyPage(5, 0),
    "insufficient_text"
  );
});

test("Extracts the correct PDF page count", async () => {
  const result = await ingestPdf(
    "syllabus.pdf",
    syllabusPdf
  );

  assert.equal(result.totalPages, 3);
  assert.equal(result.processedPageCount, 3);
  assert.equal(result.fullyProcessed, true);
});

test("Extracts academic content", async () => {
  const result = await ingestPdf(
    "syllabus.pdf",
    syllabusPdf
  );

  assert.match(
    result.pages[1].text,
    /Root locus/
  );

  assert.match(
    result.pages[2].text,
    /Nyquist/
  );
});

test("Preserves original page numbers", async () => {
  const result = await ingestPdf(
    "syllabus.pdf",
    syllabusPdf
  );

  assert.deepEqual(
    result.pages.map(p => p.pageNumber),
    [1, 2, 3]
  );
});

test("Preserves page-level source references", async () => {
  const result = await ingestPdf(
    "syllabus.pdf",
    syllabusPdf
  );

  assert.equal(
    result.pages[1].sourceReference,
    "syllabus.pdf, page 2"
  );
});

test("Generates stable document fingerprints", async () => {
  const first = await ingestPdf(
    "original.pdf",
    syllabusPdf
  );

  const second = await ingestPdf(
    "renamed.pdf",
    syllabusPdf
  );

  assert.equal(
    first.documentId,
    second.documentId
  );

  assert.equal(first.documentId.length, 64);
});

test("Distinguishes different documents", async () => {
  const first = await ingestPdf(
    "first.pdf",
    syllabusPdf
  );

  const second = await ingestPdf(
    "second.pdf",
    createTestPdf([
      "Different examination material."
    ])
  );

  assert.notEqual(
    first.documentId,
    second.documentId
  );
});

test("Detects blank pages", async () => {
  const result = await ingestPdf(
    "blank.pdf",
    createTestPdf([""])
  );

  assert.deepEqual(
    result.insufficientTextPages,
    [1]
  );

  assert.equal(
    result.pages[0].requiresVisualReview,
    true
  );
});

test("Reports extraction limitations", async () => {
  const result = await ingestPdf(
    "syllabus.pdf",
    syllabusPdf
  );

  assert.ok(result.limitations.length > 0);

  assert.equal(
    result.extractionMethod,
    "unpdf-local"
  );
});

test("Rejects malformed PDF documents", async () => {
  await assert.rejects(() =>
    ingestPdf(
      "broken.pdf",
      new TextEncoder().encode(
        "%PDF-1.4\nBroken content"
      )
    )
  );
});

test("Does not mutate original PDF bytes", async () => {
  const bytes = createTestPdf([
    "Control system examination syllabus."
  ]);

  const original = Uint8Array.from(bytes);

  await ingestPdf("test.pdf", bytes);

  assert.deepEqual(bytes, original);
});
