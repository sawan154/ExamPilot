import { z } from "zod";

import type {
  SavedPlanVersion,
} from "./plan-types";

import type {
  ReplanPreview,
} from "./replan-types";

import {
  chapterSchema,
} from "../../../../agent/lib/chapter-ranking";

const minutesSchema = z.number().int().nonnegative();

export const replanContextSchema = z.object({
  schemaVersion: z.literal(1),

  parentPlanId: z.string().min(1),
  consumedAssessmentIds: z.array(
  z.string().min(1)
).max(2000).optional(),

assessmentTrackingStartedAt:
  z.iso.datetime().optional(),

  reason: z.string().trim().min(1),

  replanFrom: z.iso.datetime({ offset: true }),

  remainingAvailableStudyMinutes: minutesSchema,

  reservedBufferMinutes: minutesSchema,

  cumulativeFutureTimeLostMinutes: minutesSchema,

  freeWindows: z.array(
    z.object({
      start: z.iso.datetime({ offset: true }),
      end: z.iso.datetime({ offset: true }),
    })
  ),

  chapters: z.array(chapterSchema).min(1).max(100),

  progress: z.array(
    z.object({
      chapterId: z.string().min(1),
      completedLearningMinutes: minutesSchema,
      completedPreparationMinutes: minutesSchema,
      additionalPracticeMinutes: minutesSchema,
    })
  ).max(100),

}).superRefine((context, ctx) => {
  const chapterIds = new Set<string>();

  for (const chapter of context.chapters) {
    if (chapterIds.has(chapter.chapterId)) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate chapter identifier.",
        path: ["chapters"],
      });
    }

    chapterIds.add(chapter.chapterId);
  }

  const progressIds = new Set<string>();

  for (const item of context.progress) {
    if (!chapterIds.has(item.chapterId)) {
      ctx.addIssue({
        code: "custom",
        message: "Progress references an unknown chapter.",
        path: ["progress"],
      });
    }

    if (progressIds.has(item.chapterId)) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate chapter progress.",
        path: ["progress"],
      });
    }

    progressIds.add(item.chapterId);
  }

  const ordered = [...context.freeWindows].sort(
    (a, b) => Date.parse(a.start) - Date.parse(b.start)
  );

  let previousEnd = Date.parse(context.replanFrom);
  let totalMinutes = 0;

  for (const window of ordered) {
    const start = Date.parse(window.start);
    const end = Date.parse(window.end);

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      end <= start ||
      start < previousEnd
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Invalid or overlapping remaining free windows.",
        path: ["freeWindows"],
      });

      continue;
    }

    const duration = (end - start) / 60000;

    if (!Number.isInteger(duration)) {
      ctx.addIssue({
        code: "custom",
        message: "Free windows must use whole-minute durations.",
        path: ["freeWindows"],
      });
    }

    totalMinutes += duration;
    previousEnd = end;
  }

  if (
    context.remainingAvailableStudyMinutes +
    context.reservedBufferMinutes >
    totalMinutes
  ) {
    ctx.addIssue({
      code: "custom",
      message: "Remaining budget exceeds available free windows.",
      path: ["remainingAvailableStudyMinutes"],
    });
  }
});

export type ReplanContext = z.infer<
  typeof replanContextSchema
>;

export function validateReplanContext(
  value: unknown
): ReplanContext {
  return replanContextSchema.parse(value);
}

export function createReplanContext(
  sourcePlan: SavedPlanVersion,
  preview: ReplanPreview
): ReplanContext {
  if (preview.sourcePlanId !== sourcePlan.planId) {
    throw new Error(
      "This preview belongs to an outdated timetable."
    );
  }

  if (!preview.result.revisedPlan) {
    throw new Error(
      "No revised timetable is available to save."
    );
  }

  const previousContext = sourcePlan.replanContext;

  return validateReplanContext({
    schemaVersion: 1,

    parentPlanId: sourcePlan.planId,
    consumedAssessmentIds: [
  ...new Set([
    ...(previousContext?.consumedAssessmentIds ?? []),
    ...(preview.draft.importedAssessmentIds ?? []),
  ]),
],

assessmentTrackingStartedAt:
  previousContext?.assessmentTrackingStartedAt ??
  sourcePlan.createdAt,

    reason: preview.request.reason,

    replanFrom: new Date(
      preview.draft.effectiveFrom
    ).toISOString(),

    remainingAvailableStudyMinutes:
      preview.remainingTime.remainingAvailableStudyMinutes,

    reservedBufferMinutes:
      preview.remainingTime.reservedBufferMinutes,

    cumulativeFutureTimeLostMinutes:
      (previousContext?.cumulativeFutureTimeLostMinutes ?? 0) +
      preview.remainingTime.unexpectedLostMinutes,

    freeWindows:
      preview.remainingTime.freeWindows,

    chapters:
      preview.result.updatedChapters,

    progress: preview.draft.chapters.map(chapter => ({
      chapterId: chapter.chapterId,

      completedLearningMinutes:
        chapter.completedLearningMinutes,

      completedPreparationMinutes:
        chapter.completedPreparationMinutes,

      additionalPracticeMinutes:
        chapter.additionalPracticeMinutes,
    })),
  });
}