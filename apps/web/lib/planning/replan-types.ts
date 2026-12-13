import type {
  ReplanInput,
} from "../../../../agent/lib/replanner";

import type {
  Chapter,
  ReplanResult,
} from "./planning-types";

export type ChapterProgress =
  ReplanInput["progress"][number];

export type ChapterUpdate =
  ReplanInput["updates"][number];

export type FreeWindow =
  ReplanInput["freeWindows"][number];

export type ChapterReplanDraft = {
  chapterId: string;
  completedLearningMinutes: number;
  completedPreparationMinutes: number;
  mastery: number | null;
  materialStatus: Chapter["materialStatus"];
  syllabusStatus: Chapter["syllabusStatus"];
  additionalPracticeMinutes: number;
};

export type ReplanDraft = {
  reason: string;
  effectiveFrom: string;
  unexpectedLostMinutes: number;
  chapters: ChapterReplanDraft[];
  importedAssessmentIds?: string[];
};

export type RemainingTimeResult = {
  originalWindowMinutes: number;
  elapsedWindowMinutes: number;
  unexpectedLostMinutes: number;
  remainingWindowMinutes: number;
  reservedBufferMinutes: number;
  remainingAvailableStudyMinutes: number;
  freeWindows: FreeWindow[];
  warnings: string[];
};

export type ReplanPreview = {
  sourcePlanId: string;
  draft: ReplanDraft;
  remainingTime: RemainingTimeResult;
  request: ReplanInput;
  result: ReplanResult;
  calculatedAt: string;
};

export function createReplanDraft(
  chapters: Chapter[],
  effectiveFrom: string
): ReplanDraft {
  return {
    reason: "",
    effectiveFrom,
    unexpectedLostMinutes: 0,
    importedAssessmentIds: [],

    chapters: chapters.map(chapter => ({
      chapterId: chapter.chapterId,
      completedLearningMinutes: 0,
      completedPreparationMinutes: 0,
      mastery: chapter.mastery,
      materialStatus: chapter.materialStatus,
      syllabusStatus: chapter.syllabusStatus,
      additionalPracticeMinutes: 0,
    })),
  };
}