import type {
  ChapterRankingInput,
} from "../../../../agent/lib/chapter-ranking";

import type {
  studyPlanInputSchema,
} from "../../../../agent/lib/study-planner";

import type {
  ReplanInput,
} from "../../../../agent/lib/replanner";

import type { z } from "zod";

import type {
  RankingResult,
  StudyPlan,
  ReplanResult,
  PlanningMetadata,
} from "./planning-types";

type ApiSuccess = {
  ok: true;
  metadata: PlanningMetadata;
};

type RankingResponse = ApiSuccess & {
  ranking: RankingResult;
};

type PlanResponse = ApiSuccess & {
  plan: StudyPlan;
};

type ReplanResponse = ApiSuccess & {
  replan: ReplanResult;
};

async function postPlanning<T extends ApiSuccess>(
  endpoint: string,
  body: unknown,
  signal?: AbortSignal
): Promise<T> {
  const response = await fetch(
    `/api/planning/${endpoint}`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(body),
      signal,
    }
  );

  const result = await response.json();

  if (!response.ok || result.ok !== true) {
    throw new Error(
      result.error || "Planning request failed."
    );
  }

  if (result.metadata?.aiUsed !== false) {
    throw new Error(
      "Unexpected planning calculation mode."
    );
  }

  return result as T;
}

export function calculatePriorities(
  input: ChapterRankingInput,
  signal?: AbortSignal
) {
  return postPlanning<RankingResponse>(
    "rank",
    input,
    signal
  );
}

export function generateTimetable(
  input: z.input<typeof studyPlanInputSchema>,
  signal?: AbortSignal
) {
  return postPlanning<PlanResponse>(
    "generate",
    input,
    signal
  );
}

export function requestReplan(
  input: ReplanInput,
  signal?: AbortSignal
) {
  return postPlanning<ReplanResponse>(
    "replan",
    input,
    signal
  );
}