import type {
  ChapterRankingInput,
  rankChapters,
} from "../../../../agent/lib/chapter-ranking";

import type {
  generateStudyPlan,
} from "../../../../agent/lib/study-planner";

import type {
  replanStudy,
} from "../../../../agent/lib/replanner";

export type Chapter =
  ChapterRankingInput["chapters"][number];

export type RankingResult =
  ReturnType<typeof rankChapters>;

export type RankedChapter =
  RankingResult["rankedChapters"][number];

export type StudyPlan =
  ReturnType<typeof generateStudyPlan>;

export type ReplanResult =
  ReturnType<typeof replanStudy>;

export type SyllabusStatus =
  Chapter["syllabusStatus"];

export type MaterialStatus =
  Chapter["materialStatus"];

export type PastPaperEvidence =
  Chapter["pastPaperEvidence"];

export type PlanningMetadata = {
  calculationMode: "deterministic";
  aiUsed: false;
  calculatedAt: string;
};

export type SavedChapterCollection = {
  version: 1;
  profileKey: string;
  chapters: Chapter[];
  updatedAt: string;
};

export function createEmptyChapter(): Chapter {
  return {
    chapterId: crypto.randomUUID(),
    title: "",
    syllabusStatus: "unverified",
    mastery: null,
    pastPaperEvidence: null,
    dependencyImportance: null,
    evidenceConfidence: 0.3,
    materialStatus: "unknown",
    estimatedStudyMinutes: null,
    evidenceNotes: [],
  };
}

export function formatMinutes(minutes: number) {
  const safe = Math.max(0, Math.floor(minutes));

  return `${Math.floor(safe / 60)}h ${safe % 60}m`;
}

export function masteryLabel(
  mastery: number | null
): string {
  if (mastery === null) return "Not assessed";
  if (mastery === 0) return "No knowledge";
  if (mastery <= 0.3) return "Limited knowledge";
  if (mastery < 0.75) return "Partial understanding";
  if (mastery < 1) return "Strong self-reported understanding";

  return "Maximum self-reported mastery";
}