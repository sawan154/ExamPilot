
import test from "node:test";
import assert from "node:assert/strict";

import {
  evidenceInputSchema,
  type EvidenceInput,
} from "../agent/lib/evidence/evidence-schema.ts";

import {
  createEmptyLedger,
  createClaimKey,
  addEvidence,
  addEvidenceBatch,
  queryEvidence,
  detectEvidenceConflicts,
  summarizeEvidence,
} from "../agent/lib/evidence/evidence-ledger.ts";

function makeEvidence(
  overrides: Partial<EvidenceInput> = {}
): EvidenceInput {
  return {
    category: "syllabus_membership",
    subject: "Chapter 13",
    predicate: "included_in_syllabus",
    value: false,
    context: "Control Systems 2026",

    source: {
      sourceType: "class_message",
      sourceName: "Class WhatsApp group",
      sourceReference: "Message 1",
    },

    extractionMethod: "student_report",
    confidence: 0.3,
    verificationStatus: "unverified",
    notes: [],

    ...overrides,
  };
}

function officialEvidence(): EvidenceInput {
  return makeEvidence({
    value: true,

    source: {
      sourceType: "official_syllabus",
      sourceName: "Official syllabus",
      documentId: "syllabus-test-001",
      pageNumber: 4,
      sourceReference: "Official syllabus, page 4",
    },

    extractionMethod: "direct_text",
    confidence: 0.95,
    verificationStatus: "verified",
    verificationBasis:
      "Manually checked against official syllabus.",
  });
}

test("Creates an empty evidence ledger", () => {
  const ledger = createEmptyLedger();

  assert.equal(ledger.version, 1);
  assert.equal(ledger.records.length, 0);
});

test("Adds an evidence record", () => {
  const result = addEvidence(
    createEmptyLedger(),
    makeEvidence()
  );

  assert.equal(result.ledger.records.length, 1);
  assert.equal(result.duplicate, false);
});

test("Generates stable evidence identifiers", () => {
  const a = addEvidence(
    createEmptyLedger(),
    makeEvidence()
  );

  const b = addEvidence(
    createEmptyLedger(),
    makeEvidence()
  );

  assert.equal(
    a.record.evidenceId,
    b.record.evidenceId
  );
});

test("Prevents duplicate evidence", () => {
  const first = addEvidence(
    createEmptyLedger(),
    makeEvidence()
  );

  const second = addEvidence(
    first.ledger,
    makeEvidence()
  );

  assert.equal(second.duplicate, true);
  assert.equal(second.ledger.records.length, 1);
});

test("Does not mutate the original ledger", () => {
  const ledger = createEmptyLedger();

  addEvidence(ledger, makeEvidence());

  assert.equal(ledger.records.length, 0);
});

test("Normalizes claim subjects", () => {
  assert.equal(
    createClaimKey(makeEvidence()),
    createClaimKey(
      makeEvidence({
        subject: "  CHAPTER   13  ",
      })
    )
  );
});

test("Preserves separate supporting sources", () => {
  const result = addEvidenceBatch(
    createEmptyLedger(),
    [
      makeEvidence(),
      makeEvidence({
        source: {
          sourceType: "class_message",
          sourceName: "Another class group",
          sourceReference: "Message 2",
        },
      }),
    ]
  );

  assert.equal(result.addedCount, 2);
  assert.equal(
    result.records[0].claimKey,
    result.records[1].claimKey
  );
});

test("Counts duplicates in batch ingestion", () => {
  const result = addEvidenceBatch(
    createEmptyLedger(),
    [makeEvidence(), makeEvidence()]
  );

  assert.equal(result.addedCount, 1);
  assert.equal(result.duplicateCount, 1);
});

test("Rejects invalid confidence scores", () => {
  assert.throws(() =>
    evidenceInputSchema.parse(
      makeEvidence({ confidence: 1.5 })
    )
  );
});

test("Rejects negative confidence scores", () => {
  assert.throws(() =>
    evidenceInputSchema.parse(
      makeEvidence({ confidence: -0.1 })
    )
  );
});

test("Requires a verification basis", () => {
  assert.throws(() =>
    evidenceInputSchema.parse({
      ...officialEvidence(),
      verificationBasis: undefined,
    })
  );
});

test("Prevents class rumours becoming verified", () => {
  assert.throws(() =>
    evidenceInputSchema.parse(
      makeEvidence({
        verificationStatus: "verified",
        verificationBasis: "Class message",
      })
    )
  );
});

test("Prevents verified inference", () => {
  assert.throws(() =>
    evidenceInputSchema.parse({
      ...officialEvidence(),
      extractionMethod: "inference",
    })
  );
});

test("Preserves verified official evidence", () => {
  const result = addEvidence(
    createEmptyLedger(),
    officialEvidence()
  );

  assert.equal(
    result.record.evidence.verificationStatus,
    "verified"
  );
});

test("Queries evidence by subject", () => {
  const result = addEvidenceBatch(
    createEmptyLedger(),
    [
      makeEvidence(),
      makeEvidence({
        subject: "Chapter 4",
      }),
    ]
  );

  assert.equal(
    queryEvidence(result.ledger, {
      subject: "chapter 13",
    }).length,
    1
  );
});

test("Queries evidence by verification status", () => {
  const result = addEvidenceBatch(
    createEmptyLedger(),
    [
      makeEvidence(),
      officialEvidence(),
    ]
  );

  assert.equal(
    queryEvidence(result.ledger, {
      verificationStatus: "verified",
    }).length,
    1
  );
});

test("Detects conflicting syllabus claims", () => {
  const result = addEvidenceBatch(
    createEmptyLedger(),
    [
      makeEvidence(),
      officialEvidence(),
    ]
  );

  const conflicts =
    detectEvidenceConflicts(result.ledger);

  assert.equal(conflicts.length, 1);

  assert.equal(
    conflicts[0].competingClaims.length,
    2
  );
});

test("Does not treat supporting claims as conflicts", () => {
  const result = addEvidenceBatch(
    createEmptyLedger(),
    [
      makeEvidence(),
      makeEvidence({
        source: {
          sourceType: "class_message",
          sourceName: "Second group",
          sourceReference: "Message 2",
        },
      }),
    ]
  );

  assert.equal(
    detectEvidenceConflicts(result.ledger).length,
    0
  );
});

test("Separates claims from different exam years", () => {
  const result = addEvidenceBatch(
    createEmptyLedger(),
    [
      makeEvidence({
        context: "2022 examination",
        value: true,
      }),
      makeEvidence({
        context: "2023 examination",
        value: false,
      }),
    ]
  );

  assert.equal(
    detectEvidenceConflicts(result.ledger).length,
    0
  );
});

test("Ignores rejected evidence during conflict detection", () => {
  const result = addEvidenceBatch(
    createEmptyLedger(),
    [
      makeEvidence({
        verificationStatus: "rejected",
      }),
      officialEvidence(),
    ]
  );

  assert.equal(
    detectEvidenceConflicts(result.ledger).length,
    0
  );
});

test("Preserves document page references", () => {
  const result = addEvidence(
    createEmptyLedger(),
    officialEvidence()
  );

  assert.equal(
    result.record.evidence.source.pageNumber,
    4
  );
});

test("Summarizes ledger statistics accurately", () => {
  const result = addEvidenceBatch(
    createEmptyLedger(),
    [
      makeEvidence(),
      officialEvidence(),
    ]
  );

  const summary =
    summarizeEvidence(result.ledger);

  assert.equal(summary.totalRecords, 2);
  assert.equal(summary.distinctClaims, 1);
  assert.equal(summary.byStatus.verified, 1);
  assert.equal(summary.byStatus.unverified, 1);
  assert.equal(summary.conflictCount, 1);
});
