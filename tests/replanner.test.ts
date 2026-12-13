
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  replanStudy,
  type ReplanInput,
} from "../agent/lib/replanner.ts";

const chapter: ReplanInput["chapters"][number] = {
  chapterId: "root-locus",
  title: "Root locus",
  syllabusStatus: "confirmed",
  mastery: 0.75,
  pastPaperEvidence: null,
  dependencyImportance: 0.5,
  evidenceConfidence: 0.8,
  materialStatus: "complete",
  estimatedStudyMinutes: 180,
  evidenceNotes: [],
};

const base: ReplanInput = {
  reason: "Student lost preparation time.",

  previousAvailableStudyMinutes: 720,

  remainingAvailableStudyMinutes: 600,

  reservedBufferMinutes: 180,

  freeWindows: [
    {
      start: "2026-12-15T06:00:00+05:30",
      end: "2026-12-15T14:00:00+05:30",
    },
    {
      start: "2026-12-15T18:00:00+05:30",
      end: "2026-12-15T23:00:00+05:30",
    },
  ],

  chapters: [chapter],

  progress: [],

  updates: [],
};

test("Reports reduced study budget", () => {
  const result = replanStudy(base);

  assert.equal(
    result.studyBudgetChangeMinutes,
    -120
  );
});

test("Preserves completed learning time", () => {
  const result = replanStudy({
    ...base,

    progress: [{
      chapterId: "root-locus",
      completedLearningMinutes: 60,
    }],
  });

  assert.equal(
    result.totalCompletedLearningMinutes,
    60
  );

  assert.equal(
    result.totalRemainingLearningMinutes,
    120
  );
});

test("Does not repeat fully completed chapters", () => {
  const result = replanStudy({
    ...base,

    progress: [{
      chapterId: "root-locus",
      completedLearningMinutes: 180,
    }],
  });

  assert.equal(result.completedTopics.length, 1);
  assert.equal(result.revisedPlan, null);
});

test("Updates mastery from assessment evidence", () => {
  const result = replanStudy({
    ...base,

    updates: [{
      chapterId: "root-locus",
      updatedMastery: 0.5518,
      reason: "Independent quiz assessment.",
    }],
  });

  assert.equal(
    result.updatedChapters[0].mastery,
    0.5518
  );
});

test("Preserves mastery when only time changes", () => {
  const result = replanStudy(base);

  assert.equal(
    result.updatedChapters[0].mastery,
    0.75
  );
});

test("Completed study does not increase mastery", () => {
  const result = replanStudy({
    ...base,

    progress: [{
      chapterId: "root-locus",
      completedLearningMinutes: 180,
    }],
  });

  assert.equal(
    result.updatedChapters[0].mastery,
    0.75
  );
});

test("Adds remediation after poor quiz performance", () => {
  const result = replanStudy({
    ...base,

    progress: [{
      chapterId: "root-locus",
      completedLearningMinutes: 60,
    }],

    updates: [{
      chapterId: "root-locus",
      updatedMastery: 0.5518,
      additionalPracticeMinutes: 45,
      reason: "Weak concepts require practice.",
    }],
  });

  assert.equal(
    result.totalRemainingLearningMinutes,
    165
  );
});

test("Reopens completed topics for remediation", () => {
  const result = replanStudy({
    ...base,

    progress: [{
      chapterId: "root-locus",
      completedLearningMinutes: 180,
    }],

    updates: [{
      chapterId: "root-locus",
      additionalPracticeMinutes: 45,
      reason: "Poor independent assessment.",
    }],
  });

  assert.equal(
    result.totalRemainingLearningMinutes,
    45
  );

  assert.ok(result.revisedPlan !== null);
});

test("Unlocks recovered study material", () => {
  const result = replanStudy({
    ...base,

    chapters: [{
      ...chapter,
      materialStatus: "missing",
    }],

    updates: [{
      chapterId: "root-locus",
      materialStatus: "complete",
      reason: "Student confirmed notes recovered.",
    }],
  });

  assert.equal(
    result.revisedPlan?.blockedTopics.length,
    0
  );

  assert.ok(
    result.revisedPlan?.sessions.some(
      s => s.kind === "study"
    )
  );
});

test("Unlocks verified syllabus topics", () => {
  const result = replanStudy({
    ...base,

    chapters: [{
      ...chapter,
      syllabusStatus: "unverified",
    }],

    updates: [{
      chapterId: "root-locus",
      syllabusStatus: "confirmed",
      reason: "Official syllabus verified.",
    }],
  });

  assert.ok(
    result.revisedPlan?.sessions.some(
      s => s.kind === "study"
    )
  );
});

test("Keeps unverified topics blocked", () => {
  const result = replanStudy({
    ...base,

    chapters: [{
      ...chapter,
      syllabusStatus: "unverified",
    }],
  });

  assert.equal(
    result.revisedPlan?.blockedTopics.length,
    1
  );
});

test("Rejects unknown progress chapters", () => {
  assert.throws(() =>
    replanStudy({
      ...base,

      progress: [{
        chapterId: "unknown",
        completedLearningMinutes: 20,
      }],
    })
  );
});

test("Rejects unknown updated chapters", () => {
  assert.throws(() =>
    replanStudy({
      ...base,

      updates: [{
        chapterId: "unknown",
        updatedMastery: 0.5,
        reason: "Invalid update.",
      }],
    })
  );
});

test("Rejects duplicate progress records", () => {
  const progress = {
    chapterId: "root-locus",
    completedLearningMinutes: 20,
  };

  assert.throws(() =>
    replanStudy({
      ...base,
      progress: [progress, progress],
    })
  );
});

test("Rejects duplicate chapter updates", () => {
  const update = {
    chapterId: "root-locus",
    updatedMastery: 0.5,
    reason: "Assessment.",
  };

  assert.throws(() =>
    replanStudy({
      ...base,
      updates: [update, update],
    })
  );
});

test("Never produces negative remaining learning time", () => {
  const result = replanStudy({
    ...base,

    progress: [{
      chapterId: "root-locus",
      completedLearningMinutes: 240,
    }],
  });

  assert.equal(
    result.totalRemainingLearningMinutes,
    0
  );
});

test("Respects the revised study budget", () => {
  const result = replanStudy(base);

  assert.ok(
    result.revisedPlan!.summary
      .scheduledStudyMinutes <= 600
  );
});

test("Handles exhausted study time", () => {
  const result = replanStudy({
    ...base,
    remainingAvailableStudyMinutes: 0,
  });

  assert.equal(
    result.revisedPlan?.summary
      .scheduledStudyMinutes,
    0
  );

  assert.ok(
    result.revisedPlan!.unscheduledTasks.length > 0
  );
});

test("Preserves zero mastery updates", () => {
  const result = replanStudy({
    ...base,

    updates: [{
      chapterId: "root-locus",
      updatedMastery: 0,
      reason: "No demonstrated understanding.",
    }],
  });

  assert.equal(
    result.updatedChapters[0].mastery,
    0
  );
});

test("Preserves fixed commitments through free windows", () => {
  const result = replanStudy(base);

  for (const session of result.revisedPlan!.sessions) {
    assert.ok(
      base.freeWindows.some(window =>
        Date.parse(session.start) >=
          Date.parse(window.start) &&
        Date.parse(session.end) <=
          Date.parse(window.end)
      )
    );
  }
});
