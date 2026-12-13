import test from "node:test";
import assert from "node:assert/strict";

import {
  analyzePastPapers,
  type PastPaperInput,
} from "../agent/lib/documents/past-paper-analysis.ts";

function fixture(): PastPaperInput {
  return {
    examContext: "Control Systems",

    papers: [
      {
        paperId: "P2022",
        year: 2022,
        title: "Control Systems 2022",
        sourceReference: "Paper 2022",
        reviewStatus: "complete",
        maximumMarks: 70,
      },
      {
        paperId: "P2023",
        year: 2023,
        title: "Control Systems 2023",
        sourceReference: "Paper 2023",
        reviewStatus: "complete",
        maximumMarks: 70,
      },
    ],

    topics: [
      {
        topicId: "T1",
        title: "Bode plots",
      },
      {
        topicId: "T2",
        title: "State-space analysis",
      },
      {
        topicId: "T3",
        title: "Nyquist criterion",
      },
    ],

    observations: [
      {
        paperId: "P2022",
        topicId: "T1",
        status: "present",
        observedMarks: 10,
        evidenceIds: ["ev_1"],
      },
      {
        paperId: "P2023",
        topicId: "T1",
        status: "present",
        observedMarks: 10,
        evidenceIds: ["ev_2"],
      },
      {
        paperId: "P2022",
        topicId: "T2",
        status: "absent",
        observedMarks: 0,
        evidenceIds: ["ev_3"],
      },
      {
        paperId: "P2023",
        topicId: "T2",
        status: "absent",
        observedMarks: 0,
        evidenceIds: ["ev_4"],
      },
    ],
  };
}

test("Counts historical appearances", () => {
  const result = analyzePastPapers(fixture());

  assert.equal(
    result.topicAnalysis[0].appearances,
    2,
  );
});

test("Calculates historical appearance rate", () => {
  const result = analyzePastPapers(fixture());

  assert.equal(
    result.topicAnalysis[0].appearanceRate,
    100,
  );
});

test("Calculates average observed marks", () => {
  const result = analyzePastPapers(fixture());

  assert.equal(
    result.topicAnalysis[0].averageMarksWhenPresent,
    10,
  );
});

test("Calculates total historical marks", () => {
  const result = analyzePastPapers(fixture());

  assert.equal(
    result.topicAnalysis[0].totalObservedMarks,
    20,
  );
});

test("Identifies recurring topics", () => {
  const result = analyzePastPapers(fixture());

  assert.equal(
    result.topicAnalysis[0].historicalPattern,
    "recurring",
  );
});

test("Preserves confirmed historical absence", () => {
  const result = analyzePastPapers(fixture());

  assert.equal(
    result.topicAnalysis[1].absences,
    2,
  );

  assert.equal(
    result.topicAnalysis[1].appearanceRate,
    0,
  );
});

test("Distinguishes unknown from absent", () => {
  const result = analyzePastPapers(fixture());

  assert.equal(
    result.topicAnalysis[2].unknownPaperCount,
    2,
  );

  assert.equal(
    result.topicAnalysis[2].appearanceRate,
    null,
  );
});

test("Returns null ranking evidence for unknown topics", () => {
  const result = analyzePastPapers(fixture());

  assert.equal(
    result.topicAnalysis[2].rankingEvidence,
    null,
  );
});

test("Produces ranking-compatible evidence", () => {
  const result = analyzePastPapers(fixture());

  assert.deepEqual(
    result.topicAnalysis[0].rankingEvidence,
    {
      papersReviewed: 2,
      appearances: 2,
      observedMarks: [10, 10],
      sources: ["Paper 2022", "Paper 2023"],
    },
  );
});

test("Preserves historical examination years", () => {
  const result = analyzePastPapers(fixture());

  assert.deepEqual(
    result.topicAnalysis[0].yearsAppeared,
    [2022, 2023],
  );
});

test("Warns about small historical samples", () => {
  const result = analyzePastPapers(fixture());

  assert.ok(
    result.topicAnalysis[0].warnings.some(
      warning => warning.includes("Small historical")
    )
  );
});

test("Rejects duplicate paper IDs", () => {
  const input = fixture();

  input.papers.push(input.papers[0]);

  assert.throws(() => analyzePastPapers(input));
});

test("Rejects duplicate topic IDs", () => {
  const input = fixture();

  input.topics.push(input.topics[0]);

  assert.throws(() => analyzePastPapers(input));
});

test("Rejects duplicate paper-topic observations", () => {
  const input = fixture();

  input.observations.push(
    input.observations[0]
  );

  assert.throws(() => analyzePastPapers(input));
});

test("Rejects unknown paper references", () => {
  const input = fixture();

  input.observations[0].paperId = "UNKNOWN";

  assert.throws(() => analyzePastPapers(input));
});

test("Rejects unknown topic references", () => {
  const input = fixture();

  input.observations[0].topicId = "UNKNOWN";

  assert.throws(() => analyzePastPapers(input));
});

test("Rejects absence from partially reviewed papers", () => {
  const input = fixture();

  input.papers[0].reviewStatus = "partial";

  assert.throws(() => analyzePastPapers(input));
});

test("Rejects observations from unreviewed papers", () => {
  const input = fixture();

  input.papers[0].reviewStatus = "unreviewed";

  assert.throws(() => analyzePastPapers(input));
});

test("Rejects marks above paper maximum", () => {
  const input = fixture();

  input.observations[0].observedMarks = 100;

  assert.throws(() => analyzePastPapers(input));
});

test("Rejects positive marks for absent topics", () => {
  const input = fixture();

  input.observations[2].observedMarks = 10;

  assert.throws(() => analyzePastPapers(input));
});

test("Rejects known observations without evidence", () => {
  const input = fixture();

  input.observations[0].evidenceIds = [];

  assert.throws(() => analyzePastPapers(input));
});

test("Handles missing marks for present topics", () => {
  const input = fixture();

  input.observations[0].observedMarks = null;

  const result = analyzePastPapers(input);

  assert.equal(
    result.topicAnalysis[0].appearances,
    2,
  );

  assert.deepEqual(
    result.topicAnalysis[0].observedMarks,
    [10],
  );
});

test("Excludes unknown papers from appearance denominator", () => {
  const input = fixture();

  input.observations = input.observations.filter(
    item =>
      !(
        item.paperId === "P2023" &&
        item.topicId === "T1"
      )
  );

  const result = analyzePastPapers(input);

  assert.equal(
    result.topicAnalysis[0].knownPaperCount,
    1,
  );

  assert.equal(
    result.topicAnalysis[0].appearanceRate,
    100,
  );

  assert.equal(
    result.topicAnalysis[0].unknownPaperCount,
    1,
  );
});

test("Rejects marks attached to unknown observations", () => {
  const input = fixture();

  input.observations[0].status = "unknown";

  assert.throws(() => analyzePastPapers(input));
});