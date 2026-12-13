import type {
  RankingResult,
  StudyPlan,
} from "./planning-types";

import type {
  ReplanContext,
} from "./replan-persistence";

export type PlanPreferences = {
  sessionMinutes: number;
  breakMinutes: number;
  revisionPercent: number;
  defaultChapterMinutes: number;
};

export type SavedRanking = {
  inputSnapshot: string;
  ranking: RankingResult;
  calculatedAt: string;
};

export type SavedPlanVersion = {
  planId: string;
  version: number;
  profileKey: string;
  inputSnapshot: string;
  ranking: RankingResult;
  preferences: PlanPreferences;
  plan: StudyPlan;
  createdAt: string;
  updatedAt: string;
  reason: string;
  replanContext?: ReplanContext;
};

export type SavedPlanningState = {
  schemaVersion: 1;
  profileKey: string;
  ranking: SavedRanking | null;
  activePlanId: string | null;
  versions: SavedPlanVersion[];
  updatedAt: string;
};

export const DEFAULT_PLAN_PREFERENCES: PlanPreferences = {
  sessionMinutes: 50,
  breakMinutes: 10,
  revisionPercent: 15,
  defaultChapterMinutes: 90,
};