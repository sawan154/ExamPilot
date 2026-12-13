
import { z } from "zod";

const timestamp = z.iso.datetime({ offset: true });

const topicSchema = z.object({
  chapterId: z.string().min(1),
  title: z.string().min(1),
  priorityScore: z.number().min(0).max(100),

  syllabusStatus: z.enum([
    "confirmed",
    "unverified",
    "excluded",
  ]),

  materialStatus: z.enum([
    "complete",
    "partial",
    "missing",
    "unreadable",
    "unknown",
  ]),

  mastery: z.number().min(0).max(1).nullable(),

  estimatedStudyMinutes: z
    .number()
    .int()
    .positive()
    .nullable(),
});

export const studyPlanInputSchema = z.object({
  freeWindows: z.array(
    z.object({
      start: timestamp,
      end: timestamp,
    })
  ),

  availableStudyMinutes: z.number().int().nonnegative(),

  reservedBufferMinutes: z.number().int().nonnegative(),

  chapters: z.array(topicSchema).min(1),

  sessionMinutes: z
    .number().int().min(15).max(90).default(50),

  breakMinutes: z
    .number().int().min(5).max(30).default(10),

  revisionFraction: z
    .number().min(0).max(0.4).default(0.15),

  defaultChapterMinutes: z
    .number().int().positive().default(90),
});

export type StudyPlanInput = z.input<
  typeof studyPlanInputSchema
>;

type TaskKind =
  | "study"
  | "practice"
  | "diagnostic"
  | "material_recovery"
  | "syllabus_verification"
  | "revision"
  | "break"
  | "personal_buffer";

type Task = {
  chapterId: string | null;
  title: string;
  kind: TaskKind;
  minutes: number;
  priority: number;
  provisional: boolean;
};

type Session = {
  sessionId: string;
  chapterId: string | null;
  title: string;
  kind: TaskKind;
  start: string;
  end: string;
  durationMinutes: number;
  provisional: boolean;
};

const MINUTE = 60_000;

export function generateStudyPlan(
  rawInput: StudyPlanInput
) {
  const input = studyPlanInputSchema.parse(rawInput);

  const warnings: string[] = [];
  const blockedTopics: {
    chapterId: string;
    title: string;
    reason: string;
  }[] = [];

  const windows = input.freeWindows
    .map((window) => ({
      start: Date.parse(window.start),
      end: Date.parse(window.end),
    }))
    .sort((a, b) => a.start - b.start);

  for (let i = 0; i < windows.length; i++) {
    const window = windows[i];

    if (window.end <= window.start) {
      throw new Error("Invalid free-window duration.");
    }

    if (
      i > 0 &&
      window.start < windows[i - 1].end
    ) {
      throw new Error("Free windows must not overlap.");
    }
  }

  const totalWindowMinutes = windows.reduce(
    (sum, window) =>
      sum + Math.floor(
        (window.end - window.start) / MINUTE
      ),
    0
  );

  if (
    input.availableStudyMinutes +
      input.reservedBufferMinutes >
    totalWindowMinutes
  ) {
    throw new Error(
      "Study budget and buffer exceed free-window capacity."
    );
  }

  const ids = new Set<string>();

  for (const chapter of input.chapters) {
    if (ids.has(chapter.chapterId)) {
      throw new Error(
        `Duplicate chapter ID: ${chapter.chapterId}`
      );
    }

    ids.add(chapter.chapterId);
  }

  const chapters = [...input.chapters].sort(
    (a, b) =>
      b.priorityScore - a.priorityScore ||
      a.chapterId.localeCompare(b.chapterId)
  );

  const preparationTasks: Task[] = [];
  const learningTasks: Task[] = [];

  for (const chapter of chapters) {
    if (chapter.syllabusStatus === "excluded") {
      blockedTopics.push({
        chapterId: chapter.chapterId,
        title: chapter.title,
        reason: "Outside the confirmed syllabus.",
      });

      continue;
    }

    if (chapter.syllabusStatus === "unverified") {
      preparationTasks.push({
        chapterId: chapter.chapterId,
        title: `Verify syllabus: ${chapter.title}`,
        kind: "syllabus_verification",
        minutes: 10,
        priority: chapter.priorityScore,
        provisional: false,
      });

      blockedTopics.push({
        chapterId: chapter.chapterId,
        title: chapter.title,
        reason: "Syllabus verification required.",
      });

      continue;
    }

    if (
      chapter.materialStatus === "missing" ||
      chapter.materialStatus === "unreadable" ||
      chapter.materialStatus === "unknown"
    ) {
      preparationTasks.push({
        chapterId: chapter.chapterId,
        title: `Check or recover materials: ${chapter.title}`,
        kind: "material_recovery",
        minutes: 20,
        priority: chapter.priorityScore,
        provisional: false,
      });

      blockedTopics.push({
        chapterId: chapter.chapterId,
        title: chapter.title,
        reason: "Usable study materials not confirmed.",
      });

      continue;
    }

    if (chapter.materialStatus === "partial") {
      warnings.push(
        `${chapter.title}: study available sections only; ` +
        "recover missing sections separately."
      );
    }

    if (chapter.mastery === null) {
      preparationTasks.push({
        chapterId: chapter.chapterId,
        title: `Diagnostic assessment: ${chapter.title}`,
        kind: "diagnostic",
        minutes: 15,
        priority: chapter.priorityScore,
        provisional: false,
      });
    }

    const estimatedMinutes =
      chapter.estimatedStudyMinutes ??
      input.defaultChapterMinutes;

    if (chapter.estimatedStudyMinutes === null) {
      warnings.push(
        `${chapter.title}: provisional duration of ` +
        `${estimatedMinutes} minutes.`
      );
    }

    const practiceMinutes = Math.max(
      15,
      Math.round(estimatedMinutes * 0.35)
    );

    const actualPracticeMinutes = Math.min(
      practiceMinutes,
      estimatedMinutes
    );

    const studyMinutes =
      estimatedMinutes - actualPracticeMinutes;

    if (studyMinutes > 0) {
      learningTasks.push({
        chapterId: chapter.chapterId,
        title: `Learn and revise: ${chapter.title}`,
        kind: "study",
        minutes: studyMinutes,
        priority: chapter.priorityScore,
        provisional:
          chapter.estimatedStudyMinutes === null ||
          chapter.mastery === null ||
          chapter.materialStatus === "partial",
      });
    }

    learningTasks.push({
      chapterId: chapter.chapterId,
      title: `Independent practice: ${chapter.title}`,
      kind: "practice",
      minutes: actualPracticeMinutes,
      priority: chapter.priorityScore,
      provisional:
        chapter.estimatedStudyMinutes === null ||
        chapter.mastery === null ||
        chapter.materialStatus === "partial",
    });
  }

  const revisionMinutes = learningTasks.length > 0
    ? Math.floor(
        input.availableStudyMinutes *
        input.revisionFraction
      )
    : 0;

  const preparationBudget =
    input.availableStudyMinutes - revisionMinutes;

  const sessions: Session[] = [];

  let studyUsed = 0;
  let bufferUsed = 0;
  let windowIndex = 0;
  let cursor = windows[0]?.start ?? 0;
  let continuousWork = 0;

  // Distribute personal time across the free windows.
const estimatedBreakRequirement =
  Math.max(
    0,
    Math.ceil(
      input.availableStudyMinutes /
      input.sessionMinutes
    ) - 1
  ) * input.breakMinutes;

const minimumPersonalReserve = Math.ceil(
  input.reservedBufferMinutes * 0.50
);

const breakBudget = Math.min(
  estimatedBreakRequirement,
  input.reservedBufferMinutes -
    minimumPersonalReserve
);

const personalReserve =
  input.reservedBufferMinutes - breakBudget;

  const workWindows = windows.map((window) => ({
    ...window,
  }));

  let personalRemaining = personalReserve;

  for (let i = 0; i < workWindows.length; i++) {
    const window = workWindows[i];

    const capacity = Math.floor(
      (window.end - window.start) / MINUTE
    );

    const allocation = Math.min(
      capacity,
      personalRemaining,
      i === workWindows.length - 1
        ? personalRemaining
        : Math.floor(
            personalReserve *
            capacity /
            Math.max(1, totalWindowMinutes)
          )
    );

    if (allocation > 0) {
      const start =
        window.end - allocation * MINUTE;

      sessions.push({
        sessionId: "",
        chapterId: null,
        title: "Meals, travel or personal buffer",
        kind: "personal_buffer",
        start: new Date(start).toISOString(),
        end: new Date(window.end).toISOString(),
        durationMinutes: allocation,
        provisional: true,
      });

      window.end = start;

      personalRemaining -= allocation;
      bufferUsed += allocation;
    }
  }

  if (personalRemaining > 0) {
    warnings.push(
      "Some personal buffer could not be explicitly placed."
    );
  }

  function advanceWindow(): boolean {
    while (windowIndex < workWindows.length) {
      if (cursor < workWindows[windowIndex].end) {
        return true;
      }

      windowIndex++;
      continuousWork = 0;

      if (windowIndex < workWindows.length) {
        cursor = workWindows[windowIndex].start;
      }
    }

    return false;
  }

  function appendSession(
    task: Task,
    minutes: number
  ) {
    const end = cursor + minutes * MINUTE;

    sessions.push({
      sessionId: "",
      chapterId: task.chapterId,
      title: task.title,
      kind: task.kind,
      start: new Date(cursor).toISOString(),
      end: new Date(end).toISOString(),
      durationMinutes: minutes,
      provisional: task.provisional,
    });

    cursor = end;
  }

  let breakUsed = 0;

  function insertBreak(): boolean {
    if (!advanceWindow()) {
      return false;
    }

    if (continuousWork === 0) {
      return true;
    }

    const remainingWindow = Math.floor(
      (workWindows[windowIndex].end - cursor) /
      MINUTE
    );

    if (remainingWindow < input.breakMinutes) {
      cursor = workWindows[windowIndex].end;
      return advanceWindow();
    }

    if (
      breakUsed + input.breakMinutes >
      breakBudget
    ) {
      // Do not extend continuous study when
      // the break budget has been exhausted.
      cursor = workWindows[windowIndex].end;
      return advanceWindow();
    }

    appendSession({
      chapterId: null,
      title: "Rest break",
      kind: "break",
      minutes: input.breakMinutes,
      priority: 0,
      provisional: false,
    }, input.breakMinutes);

    breakUsed += input.breakMinutes;
    bufferUsed += input.breakMinutes;
    continuousWork = 0;

    return true;
  }

  function scheduleTask(
    task: Task,
    budgetLimit: number
  ): number {
    let remaining = task.minutes;

    while (
      remaining > 0 &&
      studyUsed < budgetLimit &&
      advanceWindow()
    ) {
      if (
        continuousWork >= input.sessionMinutes
      ) {
        if (!insertBreak()) {
          break;
        }

        continue;
      }

      const windowCapacity = Math.floor(
        (workWindows[windowIndex].end - cursor) /
        MINUTE
      );

      const duration = Math.min(
        remaining,
        budgetLimit - studyUsed,
        input.sessionMinutes - continuousWork,
        windowCapacity
      );

      if (duration <= 0) {
        cursor = workWindows[windowIndex].end;
        continue;
      }

      appendSession(task, duration);

      remaining -= duration;
      studyUsed += duration;
      continuousWork += duration;
    }

    return remaining;
  }

  const unscheduledTasks: {
    chapterId: string | null;
    title: string;
    remainingMinutes: number;
    reason: string;
  }[] = [];

  const tasks = [
    ...preparationTasks,
    ...learningTasks,
  ];

  for (const task of tasks) {
    const remaining = scheduleTask(
      task,
      preparationBudget
    );

    if (remaining > 0) {
      unscheduledTasks.push({
        chapterId: task.chapterId,
        title: task.title,
        remainingMinutes: remaining,
        reason:
          "Insufficient usable time or break capacity.",
      });
    }
  }

  const revisionTask: Task = {
    chapterId: null,
    title: "Active recall and final revision",
    kind: "revision",
    minutes: revisionMinutes,
    priority: 100,
    provisional: true,
  };

  const revisionRemaining = scheduleTask(
    revisionTask,
    input.availableStudyMinutes
  );

  if (revisionRemaining > 0) {
    unscheduledTasks.push({
      chapterId: null,
      title: revisionTask.title,
      remainingMinutes: revisionRemaining,
      reason: "Insufficient remaining time.",
    });
  }

  sessions.sort(
    (a, b) =>
      Date.parse(a.start) - Date.parse(b.start)
  );

  sessions.forEach((session, index) => {
    session.sessionId = `session-${index + 1}`;
  });

  if (blockedTopics.length > 0) {
    warnings.push(
      "Blocked topics require verification or material " +
      "recovery before learning sessions can be scheduled."
    );
  }

  if (unscheduledTasks.length > 0) {
    warnings.push(
      "The complete requested workload could not be scheduled."
    );
  }

  return {
    sessions,
    blockedTopics,
    unscheduledTasks,

    summary: {
      totalWindowMinutes,
      availableStudyMinutes:
        input.availableStudyMinutes,

      scheduledStudyMinutes: studyUsed,

      unusedStudyMinutes:
        input.availableStudyMinutes - studyUsed,

      unallocatedWindowMinutes:
       totalWindowMinutes -
       studyUsed -
       bufferUsed,

      reservedBufferMinutes:
        input.reservedBufferMinutes,

      scheduledBufferMinutes: bufferUsed,

      unusedBufferMinutes:
        input.reservedBufferMinutes - bufferUsed,

      scheduledRevisionMinutes:
        revisionMinutes - revisionRemaining,

      totalSessions: sessions.length,
    },

    warnings,

    assumptions: [
      "Free windows already exclude fixed commitments and sleep.",
      "Study budget includes diagnostics and material recovery.",
      "Unknown study durations are provisional estimates.",
      "Personal buffer placements require student confirmation.",
      "Blocked topics require replanning after resolution.",
      "Timestamps are returned in UTC.",
      "Priority scores are not predicted examination marks.",
    ],
  };
}
