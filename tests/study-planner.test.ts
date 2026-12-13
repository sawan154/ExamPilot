
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  generateStudyPlan,
  type StudyPlanInput,
} from "../agent/lib/study-planner.ts";

type Chapter = StudyPlanInput["chapters"][number];

const chapter: Chapter = {
  chapterId: "bode",
  title: "Bode plots",
  priorityScore: 81.5,
  syllabusStatus: "confirmed",
  materialStatus: "complete",
  mastery: 0.25,
  estimatedStudyMinutes: 120,
};

const base: StudyPlanInput = {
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

  availableStudyMinutes: 600,
  reservedBufferMinutes: 180,
  chapters: [chapter],
};

test("Creates study and practice sessions", () => {
  const result = generateStudyPlan(base);

  assert.ok(
    result.sessions.some(s => s.kind === "study")
  );

  assert.ok(
    result.sessions.some(s => s.kind === "practice")
  );
});

test("Never exceeds study budget", () => {
  const result = generateStudyPlan(base);

  assert.ok(
    result.summary.scheduledStudyMinutes <= 600
  );
});

test("Never exceeds buffer budget", () => {
  const result = generateStudyPlan(base);

  assert.ok(
    result.summary.scheduledBufferMinutes <= 180
  );
});

test("Never creates overlapping sessions", () => {
  const { sessions } = generateStudyPlan(base);

  for (let i = 1; i < sessions.length; i++) {
    assert.ok(
      Date.parse(sessions[i].start) >=
      Date.parse(sessions[i - 1].end)
    );
  }
});

test("Keeps every session inside a free window", () => {
  const result = generateStudyPlan(base);

  for (const session of result.sessions) {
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

test("Limits continuous study session duration", () => {
  const result = generateStudyPlan(base);

  const learning = result.sessions.filter(
    s => s.kind !== "personal_buffer" &&
         s.kind !== "break"
  );

  for (const session of learning) {
    assert.ok(session.durationMinutes <= 50);
  }
});

test("Schedules material recovery for missing notes", () => {
  const result = generateStudyPlan({
    ...base,
    chapters: [{
      ...chapter,
      materialStatus: "missing",
    }],
  });

  assert.ok(
    result.sessions.some(
      s => s.kind === "material_recovery"
    )
  );

  assert.equal(result.blockedTopics.length, 1);

  assert.ok(
    !result.sessions.some(
      s => s.kind === "study"
    )
  );
});

test("Does not study unverified syllabus topics", () => {
  const result = generateStudyPlan({
    ...base,
    chapters: [{
      ...chapter,
      syllabusStatus: "unverified",
    }],
  });

  assert.ok(
    result.sessions.some(
      s => s.kind === "syllabus_verification"
    )
  );

  assert.ok(
    !result.sessions.some(
      s => s.kind === "study"
    )
  );
});

test("Excludes topics outside the syllabus", () => {
  const result = generateStudyPlan({
    ...base,
    chapters: [{
      ...chapter,
      syllabusStatus: "excluded",
    }],
  });

  assert.equal(
    result.summary.scheduledStudyMinutes,
    0
  );
});

test("Schedules diagnostic for unknown mastery", () => {
  const result = generateStudyPlan({
    ...base,
    chapters: [{
      ...chapter,
      mastery: null,
    }],
  });

  assert.ok(
    result.sessions.some(
      s => s.kind === "diagnostic"
    )
  );
});

test("Labels unknown duration as provisional", () => {
  const result = generateStudyPlan({
    ...base,
    chapters: [{
      ...chapter,
      estimatedStudyMinutes: null,
    }],
  });

  assert.ok(
    result.sessions.some(
      s => s.kind === "study" && s.provisional
    )
  );
});

test("Reports workload that cannot fit", () => {
  const result = generateStudyPlan({
    ...base,
    chapters: [{
      ...chapter,
      estimatedStudyMinutes: 2000,
    }],
  });

  assert.ok(result.unscheduledTasks.length > 0);
});

test("Rejects overlapping free windows", () => {
  assert.throws(() =>
    generateStudyPlan({
      ...base,
      freeWindows: [
        base.freeWindows[0],
        base.freeWindows[0],
      ],
    })
  );
});

test("Rejects excessive study budgets", () => {
  assert.throws(() =>
    generateStudyPlan({
      ...base,
      availableStudyMinutes: 2000,
    })
  );
});

test("Handles zero available study time", () => {
  const result = generateStudyPlan({
    ...base,
    availableStudyMinutes: 0,
  });

  assert.equal(
    result.summary.scheduledStudyMinutes,
    0
  );
});

test("Schedules higher priority learning first", () => {
  const result = generateStudyPlan({
    ...base,
    chapters: [
      {
        ...chapter,
        chapterId: "low",
        priorityScore: 40,
      },
      {
        ...chapter,
        chapterId: "high",
        priorityScore: 90,
      },
    ],
  });

  const firstStudy = result.sessions.find(
    s => s.kind === "study"
  );

  assert.equal(firstStudy?.chapterId, "high");
});

test("Reserves final revision", () => {
  const result = generateStudyPlan(base);

  assert.ok(
    result.summary.scheduledRevisionMinutes > 0
  );
});

test("Rejects duplicate chapter identifiers", () => {
  assert.throws(() =>
    generateStudyPlan({
      ...base,
      chapters: [chapter, chapter],
    })
  );
});


test("Schedules the full revision allocation for Sneha", () => {
  const result = generateStudyPlan({
    freeWindows: [
      {
        start: "2026-12-14T21:40:00+05:30",
        end: "2026-12-14T23:00:00+05:30",
      },
      {
        start: "2026-12-15T06:00:00+05:30",
        end: "2026-12-15T14:00:00+05:30",
      },
      {
        start: "2026-12-15T18:00:00+05:30",
        end: "2026-12-15T23:00:00+05:30",
      },
      {
        start: "2026-12-16T06:00:00+05:30",
        end: "2026-12-16T19:00:00+05:30",
      },
      {
        start: "2026-12-16T21:00:00+05:30",
        end: "2026-12-16T23:00:00+05:30",
      },
      {
        start: "2026-12-17T06:00:00+05:30",
        end: "2026-12-17T10:00:00+05:30",
      },
    ],

    availableStudyMinutes: 1520,
    reservedBufferMinutes: 480,

    chapters: [
      {
        ...chapter,
        chapterId: "bode",
        estimatedStudyMinutes: 240,
      },
      {
        ...chapter,
        chapterId: "nyquist",
        title: "Nyquist plots",
        mastery: 0,
        priorityScore: 78,
        estimatedStudyMinutes: 240,
      },
      {
        ...chapter,
        chapterId: "root-locus",
        title: "Root locus",
        priorityScore: 72,
        estimatedStudyMinutes: 180,
      },
      {
        ...chapter,
        chapterId: "state-space",
        title: "State-space",
        mastery: null,
        priorityScore: 62,
        estimatedStudyMinutes: 180,
      },
      {
        ...chapter,
        chapterId: "ch-04",
        title: "Chapter 4",
        materialStatus: "missing",
        priorityScore: 65,
        estimatedStudyMinutes: null,
      },
      {
        ...chapter,
        chapterId: "ch-13",
        title: "Chapter 13",
        syllabusStatus: "unverified",
        priorityScore: 47,
        estimatedStudyMinutes: null,
      },
    ],
  });

  assert.equal(
    result.summary.scheduledRevisionMinutes,
    228
  );

  assert.equal(
    result.summary.scheduledStudyMinutes,
    1113
  );

  assert.equal(
    result.unscheduledTasks.length,
    0
  );
});

test("Preserves exact chapter learning duration", () => {
  const result = generateStudyPlan(base);

  const learningMinutes = result.sessions
    .filter(
      s =>
        s.chapterId === chapter.chapterId &&
        (
          s.kind === "study" ||
          s.kind === "practice"
        )
    )
    .reduce(
      (sum, s) => sum + s.durationMinutes,
      0
    );

  assert.equal(learningMinutes, 120);
});

test("Accounts for every free-window minute", () => {
  const result = generateStudyPlan(base);

  const summary = result.summary;

  assert.equal(
    summary.scheduledStudyMinutes +
      summary.scheduledBufferMinutes +
      summary.unallocatedWindowMinutes,
    summary.totalWindowMinutes
  );
});

test("Enforces continuous work limits across tasks", () => {
  const result = generateStudyPlan(base);

  let continuous = 0;
  let previousEnd: number | null = null;

  for (const session of result.sessions) {
    const start = Date.parse(session.start);

    if (
      previousEnd !== null &&
      start > previousEnd
    ) {
      continuous = 0;
    }

    if (
      session.kind === "break" ||
      session.kind === "personal_buffer"
    ) {
      continuous = 0;
    } else {
      continuous += session.durationMinutes;

      assert.ok(
        continuous <= 50,
        "Continuous work exceeds 50 minutes"
      );
    }

    previousEnd = Date.parse(session.end);
  }
});
