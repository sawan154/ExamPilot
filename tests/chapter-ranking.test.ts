
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  rankChapters,
  type ChapterRankingInput,
} from "../agent/lib/chapter-ranking.ts";

type Chapter =
  ChapterRankingInput["chapters"][number];

const base: Chapter = {
  chapterId: "ch-01",
  title: "Test Chapter",
  syllabusStatus: "confirmed",
  mastery: 0.25,

  pastPaperEvidence: {
    papersReviewed: 2,
    appearances: 2,
    observedMarks: [10, 10],
    sources: ["2022 paper", "2023 paper"],
  },

  dependencyImportance: 0.5,
  evidenceConfidence: 0.9,
  materialStatus: "complete",
  estimatedStudyMinutes: 120,
  evidenceNotes: [],
};

function run(chapters: Chapter[]) {
  return rankChapters({
    chapters,
    availableStudyMinutes: 1520,
  });
}

test("Calculates weighted priority correctly", () => {
  const result = run([base]);

  assert.equal(
    result.rankedChapters[0].priorityScore,
    81.5
  );
});

test("Prioritizes larger mastery gaps", () => {
  const result = run([
    {
      ...base,
      chapterId: "weak",
      mastery: 0,
    },
    {
      ...base,
      chapterId: "strong",
      mastery: 1,
    },
  ]);

  assert.equal(
    result.rankedChapters[0].chapterId,
    "weak"
  );
});

test("Does not discard confirmed chapters absent from papers", () => {
  const result = run([
    {
      ...base,
      title: "State-space",
      pastPaperEvidence: {
        papersReviewed: 2,
        appearances: 0,
        observedMarks: [],
        sources: ["2022 paper", "2023 paper"],
      },
    },
  ]);

  assert.ok(
    result.rankedChapters[0].priorityScore > 0
  );

  assert.notEqual(
    result.rankedChapters[0].priorityBand,
    "excluded"
  );
});

test("Flags unverified syllabus claims", () => {
  const result = run([
    {
      ...base,
      syllabusStatus: "unverified",
    },
  ]);

  assert.equal(
    result.rankedChapters[0].priorityBand,
    "verify_first"
  );

  assert.equal(
    result.rankedChapters[0].studyReady,
    false
  );
});

test("Excludes officially excluded chapters", () => {
  const result = run([
    {
      ...base,
      syllabusStatus: "excluded",
    },
  ]);

  assert.equal(
    result.rankedChapters[0].priorityScore,
    0
  );
});

test("Missing material does not reduce academic priority", () => {
  const result = run([
    {
      ...base,
      chapterId: "complete",
    },
    {
      ...base,
      chapterId: "missing",
      materialStatus: "missing",
    },
  ]);

  assert.equal(
    result.rankedChapters[0].priorityScore,
    result.rankedChapters[1].priorityScore
  );

  const missing = result.rankedChapters.find(
    (chapter) =>
      chapter.chapterId === "missing"
  );

  assert.equal(missing?.studyReady, false);

  assert.ok(
    missing?.recommendedActions.includes(
      "Recover missing study material."
    )
  );
});

test("Flags unreadable notes", () => {
  const result = run([
    {
      ...base,
      materialStatus: "unreadable",
    },
  ]);

  assert.equal(
    result.rankedChapters[0].studyReady,
    false
  );
});

test("Handles unknown mastery and evidence", () => {
  const result = run([
    {
      ...base,
      mastery: null,
      pastPaperEvidence: null,
      dependencyImportance: null,
      estimatedStudyMinutes: null,
    },
  ]);

  assert.equal(
    result.rankedChapters[0]
      .scoreComponents.masteryGap,
    0.5
  );

  assert.equal(
    result.rankedChapters[0]
      .scoreComponents.examEvidence,
    0.5
  );

  assert.equal(result.unknownDurationCount, 1);
});

test("Warns about small past-paper samples", () => {
  const result = run([base]);

  assert.ok(
    result.rankedChapters[0].warnings.some(
      (warning) =>
        warning.includes("Small past-paper sample")
    )
  );
});

test("Rejects impossible past-paper appearances", () => {
  assert.throws(() =>
    run([
      {
        ...base,
        pastPaperEvidence: {
          papersReviewed: 2,
          appearances: 3,
          observedMarks: [],
          sources: [],
        },
      },
    ])
  );
});

test("Rejects duplicate chapter identifiers", () => {
  assert.throws(() => run([base, base]));
});

test("Rejects invalid mastery scores", () => {
  assert.throws(() =>
    run([
      {
        ...base,
        mastery: 1.5,
      },
    ])
  );
});

test("Detects insufficient study time", () => {
  const result = run([
    {
      ...base,
      estimatedStudyMinutes: 1800,
    },
  ]);

  assert.equal(
    result.knownTimeShortfallMinutes,
    280
  );
});

test("Confirmed chapters rank before rumours", () => {
  const result = run([
    {
      ...base,
      chapterId: "rumour",
      syllabusStatus: "unverified",
      mastery: 0,
    },
    {
      ...base,
      chapterId: "confirmed",
      mastery: 1,
    },
  ]);

  assert.equal(
    result.rankedChapters[0].chapterId,
    "confirmed"
  );
});

test("Priority scores remain within valid bounds", () => {
  const result = run([base]);

  const score =
    result.rankedChapters[0].priorityScore;

  assert.ok(score >= 0 && score <= 100);
});
