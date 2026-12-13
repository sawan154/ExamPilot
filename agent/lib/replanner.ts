
import { z } from "zod";

import {
  rankChapters,
  chapterRankingInputSchema,
} from "./chapter-ranking.ts";

import {
  generateStudyPlan,
  studyPlanInputSchema,
} from "./study-planner.ts";

const chapterSchema =
  chapterRankingInputSchema.shape.chapters.element;

const progressSchema = z.object({
  chapterId: z.string().min(1),

  completedLearningMinutes:
    z.number().int().nonnegative(),

  completedPreparationMinutes:
    z.number().int().nonnegative().default(0),
});

const updateSchema = z.object({
  chapterId: z.string().min(1),

  updatedMastery:
    z.number().min(0).max(1).optional(),

  materialStatus:
    chapterSchema.shape.materialStatus.optional(),

  syllabusStatus:
    chapterSchema.shape.syllabusStatus.optional(),

  evidenceConfidence:
    z.number().min(0).max(1).optional(),

  additionalPracticeMinutes:
    z.number().int().nonnegative().default(0),

  reason: z.string().min(1),
});

export const replanInputSchema = z.object({
  reason: z.string().min(1),

  previousAvailableStudyMinutes:
    z.number().int().nonnegative(),

  remainingAvailableStudyMinutes:
    z.number().int().nonnegative(),

  reservedBufferMinutes:
    z.number().int().nonnegative(),

  freeWindows:
    studyPlanInputSchema.shape.freeWindows,

  chapters: z.array(chapterSchema).min(1),

  progress: z.array(progressSchema),

  updates: z.array(updateSchema),

  defaultChapterMinutes:
    z.number().int().positive().default(90),

  sessionMinutes:
    z.number().int().min(15).max(90).default(50),

  breakMinutes:
    z.number().int().min(5).max(30).default(10),

  revisionFraction:
    z.number().min(0).max(0.4).default(0.15),
});

export type ReplanInput = z.input<
  typeof replanInputSchema
>;

export function replanStudy(rawInput: ReplanInput) {
  const input = replanInputSchema.parse(rawInput);

  const chapterIds = new Set(
    input.chapters.map(c => c.chapterId)
  );

  if (chapterIds.size !== input.chapters.length) {
    throw new Error("Duplicate chapter identifiers.");
  }

  const progressMap = new Map<
    string,
    typeof input.progress[number]
  >();

  for (const item of input.progress) {
    if (!chapterIds.has(item.chapterId)) {
      throw new Error(
        `Unknown progress chapter: ${item.chapterId}`
      );
    }

    if (progressMap.has(item.chapterId)) {
      throw new Error(
        `Duplicate progress record: ${item.chapterId}`
      );
    }

    progressMap.set(item.chapterId, item);
  }

  const updateMap = new Map<
    string,
    typeof input.updates[number]
  >();

  for (const update of input.updates) {
    if (!chapterIds.has(update.chapterId)) {
      throw new Error(
        `Unknown updated chapter: ${update.chapterId}`
      );
    }

    if (updateMap.has(update.chapterId)) {
      throw new Error(
        `Duplicate chapter update: ${update.chapterId}`
      );
    }

    updateMap.set(update.chapterId, update);
  }

  const warnings: string[] = [];

  const changes: {
    chapterId: string;
    title: string;
    previousMastery: number | null;
    updatedMastery: number | null;
    previousMaterialStatus: string;
    updatedMaterialStatus: string;
    previousSyllabusStatus: string;
    updatedSyllabusStatus: string;
    additionalPracticeMinutes: number;
    reason: string;
  }[] = [];

  const progressSummary = input.chapters.map(
    chapter => {
      const progress = progressMap.get(
        chapter.chapterId
      );

      const update = updateMap.get(
        chapter.chapterId
      );

      const originalDuration =
        chapter.estimatedStudyMinutes ??
        input.defaultChapterMinutes;

      const completedMinutes =
        progress?.completedLearningMinutes ?? 0;

      const additionalPracticeMinutes =
        update?.additionalPracticeMinutes ?? 0;

      if (chapter.estimatedStudyMinutes === null) {
        warnings.push(
          `${chapter.title}: original study duration ` +
          `is provisionally estimated at ` +
          `${originalDuration} minutes.`
        );
      }

      if (completedMinutes > originalDuration) {
        warnings.push(
          `${chapter.title}: recorded learning time ` +
          "exceeds its original duration estimate."
        );
      }

      const remainingMinutes =
        Math.max(
          0,
          originalDuration - completedMinutes
        ) + additionalPracticeMinutes;

      return {
        chapterId: chapter.chapterId,
        title: chapter.title,
        originalDuration,
        completedLearningMinutes: completedMinutes,
        completedPreparationMinutes:
          progress?.completedPreparationMinutes ?? 0,
        additionalPracticeMinutes,
        remainingLearningMinutes: remainingMinutes,
        durationProvisional:
          chapter.estimatedStudyMinutes === null,
      };
    }
  );

  const updatedChapters = input.chapters.map(
    chapter => {
      const update = updateMap.get(
        chapter.chapterId
      );

      if (!update) {
        return chapter;
      }

      const updated = {
        ...chapter,

        mastery:
          update.updatedMastery ?? chapter.mastery,

        materialStatus:
          update.materialStatus ??
          chapter.materialStatus,

        syllabusStatus:
          update.syllabusStatus ??
          chapter.syllabusStatus,

        evidenceConfidence:
          update.evidenceConfidence ??
          chapter.evidenceConfidence,

        evidenceNotes: [
          ...chapter.evidenceNotes,
          `Replanning update: ${update.reason}`,
        ],
      };

      changes.push({
        chapterId: chapter.chapterId,
        title: chapter.title,
        previousMastery: chapter.mastery,
        updatedMastery: updated.mastery,
        previousMaterialStatus:
          chapter.materialStatus,
        updatedMaterialStatus:
          updated.materialStatus,
        previousSyllabusStatus:
          chapter.syllabusStatus,
        updatedSyllabusStatus:
          updated.syllabusStatus,
        additionalPracticeMinutes:
          update.additionalPracticeMinutes,
        reason: update.reason,
      });

      return updated;
    }
  );

  const ranking = rankChapters({
    chapters: updatedChapters,

    availableStudyMinutes:
      input.remainingAvailableStudyMinutes,
  });

  const progressById = new Map(
    progressSummary.map(p => [
      p.chapterId,
      p,
    ])
  );

  const remainingChapters = ranking.rankedChapters
    .filter(chapter => {
      const progress = progressById.get(
        chapter.chapterId
      )!;

      return (
        progress.remainingLearningMinutes > 0 ||
        chapter.syllabusStatus === "unverified" ||
        chapter.materialStatus === "missing" ||
        chapter.materialStatus === "unreadable" ||
        chapter.materialStatus === "unknown"
      );
    })
    .map(chapter => {
      const progress = progressById.get(
        chapter.chapterId
      )!;

      return {
        chapterId: chapter.chapterId,
        title: chapter.title,
        priorityScore: chapter.priorityScore,
        syllabusStatus: chapter.syllabusStatus,
        materialStatus: chapter.materialStatus,
        mastery: chapter.mastery,

        estimatedStudyMinutes:
          Math.max(
            1,
            progress.remainingLearningMinutes
          ),
      };
    });

  const completedTopics = progressSummary.filter(
    progress =>
      progress.remainingLearningMinutes === 0
  );

  const totalCompletedLearningMinutes =
    progressSummary.reduce(
      (sum, progress) =>
        sum + progress.completedLearningMinutes,
      0
    );

  const totalRemainingLearningMinutes =
    progressSummary.reduce(
      (sum, progress) =>
        sum + progress.remainingLearningMinutes,
      0
    );

  const revisedPlan =
    remainingChapters.length > 0
      ? generateStudyPlan({
          freeWindows: input.freeWindows,

          availableStudyMinutes:
            input.remainingAvailableStudyMinutes,

          reservedBufferMinutes:
            input.reservedBufferMinutes,

          chapters: remainingChapters,

          sessionMinutes: input.sessionMinutes,
          breakMinutes: input.breakMinutes,
          revisionFraction: input.revisionFraction,

          defaultChapterMinutes:
            input.defaultChapterMinutes,
        })
      : null;

  if (revisedPlan === null) {
    warnings.push(
      "No remaining chapter-learning tasks. " +
      "Use remaining time for independent assessment " +
      "or final revision."
    );
  }

  if (input.updates.length === 0) {
    warnings.push(
      "No mastery or material updates were supplied. " +
      "Existing mastery estimates are preserved."
    );
  }

  return {
    reason: input.reason,

    previousAvailableStudyMinutes:
      input.previousAvailableStudyMinutes,

    remainingAvailableStudyMinutes:
      input.remainingAvailableStudyMinutes,

    studyBudgetChangeMinutes:
      input.remainingAvailableStudyMinutes -
      input.previousAvailableStudyMinutes,

    totalCompletedLearningMinutes,
    totalRemainingLearningMinutes,

    completedTopics,
    progressSummary,
    changes,

    updatedChapters,
    updatedRanking: ranking,

    revisedPlan,

    warnings,

    assumptions: [
      "Free windows and remaining budget must " +
      "be recalculated before replanning.",

      "Completed learning time does not establish mastery.",

      "Additional practice time is an explicit " +
      "planning estimate.",

      "Previous completed learning is preserved.",

      "Preparation tasks may be repeated when " +
      "their resolution remains unconfirmed.",

      "Unknown original study durations remain provisional.",
    ],
  };
}
