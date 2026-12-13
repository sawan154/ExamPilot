import test from "node:test";
import assert from "node:assert/strict";

import {
  createEmptyProgress,
  recordProgressEvent,
  recordMasteryAssessment,
  summarizeProgress,
} from "../agent/lib/progress/progress-engine.ts";

import type {
  ProgressEvent,
  MasteryRecord,
} from "../agent/lib/progress/progress-schema.ts";

const event: ProgressEvent = {
  eventId: "study-001",
  chapterId: "root-locus",
  chapterTitle: "Root Locus",
  kind: "study",
  completedMinutes: 60,
  completedAt: "2025-01-01T10:00:00Z",
  confirmation: "student_report",
  notes: "",
};

const assessment: MasteryRecord = {
  assessmentId: "quiz-001",
  chapterId: "root-locus",
  chapterTitle: "Root Locus",
  updatedMastery: 0.5518,
  evidenceConfidence: 0.5,
  assessmentScore: 0.2545,
  weakConcepts: ["Angle criterion"],
  additionalPracticeMinutes: 45,
  assessedAt: "2025-01-01T11:00:00Z",
};

test("Creates empty progress ledger", () => {
  const ledger = createEmptyProgress();

  assert.equal(ledger.version, 1);
  assert.equal(ledger.events.length, 0);
  assert.equal(ledger.assessments.length, 0);
});

test("Records completed preparation", () => {
  const result = recordProgressEvent(
    createEmptyProgress(),
    event,
  );

  assert.equal(result.duplicate, false);
  assert.equal(result.ledger.events.length, 1);
});

test("Does not mutate original ledger", () => {
  const ledger = createEmptyProgress();

  recordProgressEvent(ledger, event);

  assert.equal(ledger.events.length, 0);
});

test("Prevents duplicate progress recording", () => {
  const first = recordProgressEvent(
    createEmptyProgress(),
    event,
  );

  const second = recordProgressEvent(
    first.ledger,
    event,
  );

  assert.equal(second.duplicate, true);
  assert.equal(second.ledger.events.length, 1);
});

test("Rejects conflicting event ID", () => {
  const first = recordProgressEvent(
    createEmptyProgress(),
    event,
  );

  assert.throws(() =>
    recordProgressEvent(first.ledger, {
      ...event,
      completedMinutes: 120,
    }),
  );
});

test("Rejects negative completed minutes", () => {
  assert.throws(() =>
    recordProgressEvent(
      createEmptyProgress(),
      {
        ...event,
        completedMinutes: -10,
      },
    ),
  );
});

test("Rejects zero completed minutes", () => {
  assert.throws(() =>
    recordProgressEvent(
      createEmptyProgress(),
      {
        ...event,
        completedMinutes: 0,
      },
    ),
  );
});

test("Rejects future completion", () => {
  assert.throws(() =>
    recordProgressEvent(
      createEmptyProgress(),
      {
        ...event,
        completedAt: "2099-01-01T10:00:00Z",
      },
    ),
  );
});

test("Records mastery assessment", () => {
  const result = recordMasteryAssessment(
    createEmptyProgress(),
    assessment,
  );

  assert.equal(result.duplicate, false);
  assert.equal(
    result.ledger.assessments.length,
    1,
  );
});

test("Prevents duplicate assessment", () => {
  const first = recordMasteryAssessment(
    createEmptyProgress(),
    assessment,
  );

  const second = recordMasteryAssessment(
    first.ledger,
    assessment,
  );

  assert.equal(second.duplicate, true);
  assert.equal(
    second.ledger.assessments.length,
    1,
  );
});

test("Rejects conflicting assessment ID", () => {
  const first = recordMasteryAssessment(
    createEmptyProgress(),
    assessment,
  );

  assert.throws(() =>
    recordMasteryAssessment(
      first.ledger,
      {
        ...assessment,
        updatedMastery: 0.9,
      },
    ),
  );
});

test("Rejects invalid mastery", () => {
  assert.throws(() =>
    recordMasteryAssessment(
      createEmptyProgress(),
      {
        ...assessment,
        updatedMastery: 1.5,
      },
    ),
  );
});

test("Rejects future assessment", () => {
  assert.throws(() =>
    recordMasteryAssessment(
      createEmptyProgress(),
      {
        ...assessment,
        assessedAt: "2099-01-01T10:00:00Z",
      },
    ),
  );
});

test("Summarizes completed learning time", () => {
  const result = recordProgressEvent(
    createEmptyProgress(),
    event,
  );

  const summary = summarizeProgress(
    result.ledger,
  );

  assert.equal(
    summary.totalCompletedMinutes,
    60,
  );

  assert.equal(
    summary.chapters[0].completedLearningMinutes,
    60,
  );
});

test("Study completion does not imply mastery", () => {
  const result = recordProgressEvent(
    createEmptyProgress(),
    event,
  );

  const summary = summarizeProgress(
    result.ledger,
  );

  assert.equal(
    summary.chapters[0].mastery,
    null,
  );
});

test("Preserves latest assessment mastery", () => {
  const result = recordMasteryAssessment(
    createEmptyProgress(),
    assessment,
  );

  const summary = summarizeProgress(
    result.ledger,
  );

  assert.equal(
    summary.chapters[0].mastery,
    0.5518,
  );
});

test("Separates learning and revision", () => {
  const first = recordProgressEvent(
    createEmptyProgress(),
    event,
  );

  const second = recordProgressEvent(
    first.ledger,
    {
      ...event,
      eventId: "revision-001",
      kind: "revision",
      completedMinutes: 30,
    },
  );

  const summary = summarizeProgress(
    second.ledger,
  );

  assert.equal(
    summary.chapters[0].completedLearningMinutes,
    60,
  );

  assert.equal(
    summary.chapters[0].completedRevisionMinutes,
    30,
  );

  assert.equal(
    summary.totalCompletedMinutes,
    90,
  );
});

test("Separates material recovery from learning", () => {
  const result = recordProgressEvent(
    createEmptyProgress(),
    {
      ...event,
      kind: "material_recovery",
      completedMinutes: 20,
    },
  );

  const summary = summarizeProgress(
    result.ledger,
  );

  assert.equal(
    summary.chapters[0].completedLearningMinutes,
    0,
  );

  assert.equal(
    summary.chapters[0].completedPreparationMinutes,
    20,
  );
});

test("Preserves zero mastery", () => {
  const result = recordMasteryAssessment(
    createEmptyProgress(),
    {
      ...assessment,
      updatedMastery: 0,
    },
  );

  assert.equal(
    summarizeProgress(result.ledger)
      .chapters[0].mastery,
    0,
  );
});

test("Uses newest assessment by timestamp", () => {
  const first = recordMasteryAssessment(
    createEmptyProgress(),
    assessment,
  );

  const second = recordMasteryAssessment(
    first.ledger,
    {
      ...assessment,
      assessmentId: "quiz-002",
      updatedMastery: 0.8,
      assessedAt: "2025-01-02T11:00:00Z",
    },
  );

  assert.equal(
    summarizeProgress(second.ledger)
      .chapters[0].mastery,
    0.8,
  );
});