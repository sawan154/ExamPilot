import test from "node:test";
import assert from "node:assert/strict";

import {
  materialAuditInputSchema,
  materialAuditOutputSchema,
} from "../agent/lib/documents/material-audit-schema.ts";

function fixture() {
  return {
    summary: "Synthetic academic material audit.",

    syllabusTopics: [
      {
        unitLabel: "Unit 1",
        title: "Transfer functions",
        aliases: ["Transfer function"],
        source: {
          sourceReference: "Synthetic syllabus, page 1",
          documentId: "a".repeat(64),
          pageNumber: 1,
        },
      },
    ],

    studentTopics: [
      {
        title: "Root locus",
        concepts: ["Closed-loop stability"],
        materialStatus: "partial",
        source: {
          sourceReference: "Student inventory",
          documentId: null,
          pageNumber: null,
        },
      },
    ],

    historicalQuestions: [
      {
        year: 2022,
        questionReference: "Question 4",
        topic: "Bode plots",
        marks: 10,
        questionType: "unknown",
        source: {
          sourceReference: "Synthetic paper 2022",
          documentId: "b".repeat(64),
          pageNumber: 2,
        },
      },
    ],

    materialGaps: [
      {
        topic: "Chapter 4",
        status: "missing",
        reason: "Student reports missing notes.",
        recommendedAction: "Recover the missing notes.",
      },
    ],

    potentialConflicts: [
      {
        subject: "Chapter 13",
        competingClaims: [
          "Included in syllabus",
          "Excluded from syllabus",
        ],
        sourceReferences: [
          "Student statement",
          "Class message",
        ],
        recommendedAction:
          "Check the authoritative syllabus.",
      },
    ],

    proposedEvidence: [],

    clarificationRequests: [
      "Confirm the applicable syllabus version.",
    ],

    limitations: [
      "Synthetic fixture, not an authentic syllabus.",
    ],
  };
}

test("Accepts a valid audit input", () => {
  const result = materialAuditInputSchema.safeParse({
    examContext: "Control Systems",
    auditTask: "Identify syllabus topics",
    suppliedContent: "Unit 1: Transfer functions",
  });

  assert.equal(result.success, true);
});

test("Rejects empty supplied content", () => {
  const result = materialAuditInputSchema.safeParse({
    examContext: "Control Systems",
    auditTask: "Audit material",
    suppliedContent: "   ",
  });

  assert.equal(result.success, false);
});

test("Rejects oversized supplied content", () => {
  const result = materialAuditInputSchema.safeParse({
    examContext: "Control Systems",
    auditTask: "Audit material",
    suppliedContent: "a".repeat(40_001),
  });

  assert.equal(result.success, false);
});

test("Accepts a valid structured audit", () => {
  assert.equal(
    materialAuditOutputSchema.safeParse(
      fixture()
    ).success,
    true,
  );
});

test("Accepts empty finding categories", () => {
  const result = materialAuditOutputSchema.safeParse({
    summary: "No reliable findings.",
    syllabusTopics: [],
    studentTopics: [],
    historicalQuestions: [],
    materialGaps: [],
    potentialConflicts: [],
    proposedEvidence: [],
    clarificationRequests: [],
    limitations: ["Insufficient supplied information."],
  });

  assert.equal(result.success, true);
});

test("Rejects malformed document identifiers", () => {
  const input = fixture();

  input.syllabusTopics[0].source.documentId =
    "invalid-document-id";

  assert.equal(
    materialAuditOutputSchema.safeParse(input).success,
    false,
  );
});

test("Rejects invalid page numbers", () => {
  const input = fixture();

  input.syllabusTopics[0].source.pageNumber = 0;

  assert.equal(
    materialAuditOutputSchema.safeParse(input).success,
    false,
  );
});

test("Rejects negative historical marks", () => {
  const input = fixture();

  input.historicalQuestions[0].marks = -10;

  assert.equal(
    materialAuditOutputSchema.safeParse(input).success,
    false,
  );
});

test("Rejects invalid examination years", () => {
  const input = fixture();

  input.historicalQuestions[0].year = 1800;

  assert.equal(
    materialAuditOutputSchema.safeParse(input).success,
    false,
  );
});

test("Rejects unsupported material status", () => {
  const input = fixture();

  input.studentTopics[0].materialStatus = "perfect";

  assert.equal(
    materialAuditOutputSchema.safeParse(input).success,
    false,
  );
});

test("Rejects conflict with only one claim", () => {
  const input = fixture();

  input.potentialConflicts[0].competingClaims = [
    "Chapter 13 is included",
  ];

  assert.equal(
    materialAuditOutputSchema.safeParse(input).success,
    false,
  );
});

test("Rejects conflicts without source references", () => {
  const input = fixture();

  input.potentialConflicts[0].sourceReferences = [];

  assert.equal(
    materialAuditOutputSchema.safeParse(input).success,
    false,
  );
});

test("Preserves historical question marks", () => {
  const result =
    materialAuditOutputSchema.parse(fixture());

  assert.equal(
    result.historicalQuestions[0].marks,
    10,
  );
});

test("Preserves unknown document references", () => {
  const result =
    materialAuditOutputSchema.parse(fixture());

  assert.equal(
    result.studentTopics[0].source.documentId,
    null,
  );

  assert.equal(
    result.studentTopics[0].source.pageNumber,
    null,
  );
});

test("Preserves source provenance", () => {
  const result =
    materialAuditOutputSchema.parse(fixture());

  assert.equal(
    result.syllabusTopics[0].source.documentId,
    "a".repeat(64),
  );

  assert.equal(
    result.syllabusTopics[0].source.pageNumber,
    1,
  );
});

test("Rejects fabricated material gap status", () => {
  const input = fixture();

  input.materialGaps[0].status = "complete";

  assert.equal(
    materialAuditOutputSchema.safeParse(input).success,
    false,
  );
});