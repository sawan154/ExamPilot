import test from "node:test";
import assert from "node:assert/strict";

import {
  createEmptyLedger,
  addEvidenceBatch,
} from "../agent/lib/evidence/evidence-ledger.ts";

import {
  evidenceInputSchema,
  type EvidenceInput,
} from "../agent/lib/evidence/evidence-schema.ts";

import {
  resolveEvidenceConflicts,
} from "../agent/lib/evidence/conflict-resolution.ts";

function claim(
  value: boolean,

  sourceType:
    EvidenceInput["source"]["sourceType"],

  verificationStatus:
    EvidenceInput["verificationStatus"],

  overrides: Partial<EvidenceInput> = {},
): EvidenceInput {
  return evidenceInputSchema.parse({
    category: "syllabus_membership",

    subject: "Chapter 13",

    predicate: "included_in_syllabus",

    value,

    context: "Control Systems 2026",

    source: {
      sourceType,
      sourceName: sourceType,
      sourceReference: `Fixture ${sourceType}`,
    },

    extractionMethod: "student_report",

    confidence: 0.8,

    verificationStatus,

    verificationBasis:
      verificationStatus === "verified"
        ? "Controlled synthetic test fixture"
        : undefined,

    notes: [],

    ...overrides,
  });
}

function ledger(
  ...records: EvidenceInput[]
) {
  return addEvidenceBatch(
    createEmptyLedger(),
    records,
  ).ledger;
}

test("Returns no conflicts for empty ledger", () => {
  const result = resolveEvidenceConflicts(
    createEmptyLedger()
  );

  assert.equal(result.totalConflicts, 0);
});

test("Does not treat agreement as conflict", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "official_syllabus", "verified"),
      claim(true, "student_self_report", "provisional"),
    )
  );

  assert.equal(result.totalConflicts, 0);
});

test("Detects contradictory syllabus claims", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "official_syllabus", "verified"),
      claim(false, "class_message", "unverified"),
    )
  );

  assert.equal(result.totalConflicts, 1);
});

test("Prefers verified official syllabus over rumour", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "official_syllabus", "verified"),
      claim(false, "class_message", "unverified"),
    )
  );

  assert.equal(result.resolvedCount, 1);

  assert.equal(
    result.conflicts[0].preferredValue,
    true,
  );
});

test("Preserves false as a resolved value", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(false, "official_syllabus", "verified"),
      claim(true, "class_message", "unverified"),
    )
  );

  assert.equal(
    result.conflicts[0].preferredValue,
    false,
  );
});

test("Confidence alone cannot override authority", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(
        true,
        "official_syllabus",
        "verified",
        { confidence: 0.5 },
      ),

      claim(
        false,
        "class_message",
        "unverified",
        { confidence: 0.99 },
      ),
    )
  );

  assert.equal(
    result.conflicts[0].preferredValue,
    true,
  );
});

test("Keeps unverified conflicts unresolved", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "student_self_report", "unverified"),
      claim(false, "class_message", "unverified"),
    )
  );

  assert.equal(result.unresolvedCount, 1);

  assert.equal(
    result.conflicts[0].preferredValue,
    null,
  );
});

test("Treats provisional preference as tentative", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "student_self_report", "provisional"),
      claim(false, "class_message", "unverified"),
    )
  );

  assert.equal(result.provisionalCount, 1);
});

test("Does not resolve conflicting verified sources", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "official_syllabus", "verified"),
      claim(false, "teacher_material", "verified"),
    )
  );

  assert.equal(result.unresolvedCount, 1);
});

test("Does not resolve equally ranked contradictions", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "official_syllabus", "verified"),
      claim(false, "official_syllabus", "verified"),
    )
  );

  assert.equal(result.unresolvedCount, 1);
});

test("Ignores rejected evidence", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "official_syllabus", "verified"),
      claim(false, "class_message", "rejected"),
    )
  );

  assert.equal(result.totalConflicts, 0);
});

test("Separates different examination contexts", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "official_syllabus", "verified"),

      claim(
        false,
        "official_syllabus",
        "verified",
        { context: "Control Systems 2025" },
      ),
    )
  );

  assert.equal(result.totalConflicts, 0);
});

test("Supports subject filtering", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "official_syllabus", "verified"),
      claim(false, "class_message", "unverified"),
    ),

    { subject: "Bode plots" },
  );

  assert.equal(result.totalConflicts, 0);
});

test("Supports normalized subject filtering", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "official_syllabus", "verified"),
      claim(false, "class_message", "unverified"),
    ),

    { subject: " CHAPTER 13 " },
  );

  assert.equal(result.totalConflicts, 1);
});

test("Supports context filtering", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "official_syllabus", "verified"),
      claim(false, "class_message", "unverified"),
    ),

    { context: "Control Systems 2025" },
  );

  assert.equal(result.totalConflicts, 0);
});

test("Preserves competing evidence", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "official_syllabus", "verified"),
      claim(false, "class_message", "unverified"),
    )
  );

  assert.equal(
    result.conflicts[0].competingEvidence.length,
    2,
  );
});

test("Does not mutate evidence ledger", () => {
  const original = ledger(
    claim(true, "official_syllabus", "verified"),
    claim(false, "class_message", "unverified"),
  );

  const snapshot = JSON.stringify(original);

  resolveEvidenceConflicts(original);

  assert.equal(
    JSON.stringify(original),
    snapshot,
  );
});

test("Preserves supporting evidence identifiers", () => {
  const original = ledger(
    claim(true, "official_syllabus", "verified"),
    claim(false, "class_message", "unverified"),
  );

  const result =
    resolveEvidenceConflicts(original);

  assert.ok(
    result.conflicts[0]
      .supportingEvidenceIds.includes(
        original.records[0].evidenceId
      )
  );
});

test("Prefers relevant quiz evidence over self-report", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(
        false,
        "quiz_result",
        "verified",
        {
          category: "student_mastery",
          subject: "Root locus",
          predicate: "independent_mastery",
        },
      ),

      claim(
        true,
        "student_self_report",
        "provisional",
        {
          category: "student_mastery",
          subject: "Root locus",
          predicate: "independent_mastery",
        },
      ),
    )
  );

  assert.equal(result.resolvedCount, 1);

  assert.equal(
    result.conflicts[0].preferredValue,
    false,
  );
});

test("Keeps disputed opposing evidence unresolved", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "official_syllabus", "verified"),
      claim(false, "teacher_material", "disputed"),
    )
  );

  assert.equal(result.unresolvedCount, 1);
});

test("Prefers verified past-paper marks over reports", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(
        true,
        "past_paper",
        "verified",
        {
          category: "exam_marks",
          subject: "Bode plots",
          predicate: "observed_marks",
          value: 10,
          context: "Control Systems 2022",
        },
      ),

      claim(
        true,
        "student_self_report",
        "provisional",
        {
          category: "exam_marks",
          subject: "Bode plots",
          predicate: "observed_marks",
          value: 15,
          context: "Control Systems 2022",
        },
      ),
    )
  );

  assert.equal(
    result.conflicts[0].preferredValue,
    10,
  );
});

test("Does not count repeated rumours as authority", () => {
  const result = resolveEvidenceConflicts(
    ledger(
      claim(true, "official_syllabus", "verified"),

      ...Array.from(
        { length: 10 },
        (_, index) =>
          claim(
            false,
            "class_message",
            "unverified",
            {
              source: {
                sourceType: "class_message",
                sourceName: `Classmate ${index}`,
                sourceReference: `Message ${index}`,
              },
            },
          ),
      ),
    )
  );

  assert.equal(
    result.conflicts[0].preferredValue,
    true,
  );
});