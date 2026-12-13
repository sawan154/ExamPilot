import { defineTool } from "eve/tools";
import { z } from "zod";

import {
  evaluateQuiz,
  quizInputSchema,
} from "../lib/quiz-evaluator.ts";

import {
  recordMasteryAssessment,
} from "../lib/progress/progress-engine.ts";

import {
  progressState,
} from "../lib/progress/progress-state.ts";

const inputSchema = quizInputSchema.extend({
  assessmentId: z.string().trim().min(1).max(128),
});

export default defineTool({
  description:
    "Evaluate an actual completed student assessment " +
    "and persist the resulting mastery record. " +
    "Use a stable assessment ID and reuse it for retries. " +
    "Never fabricate student answers, awarded marks " +
    "or assistance history.",

  inputSchema,

  availableInSubagents: false,

  async execute(input) {
    const {
      assessmentId,
      ...quizInput
    } = input;

    const existing = progressState
      .get()
      .assessments.find(
        (item) =>
          item.assessmentId === assessmentId,
      );

    if (existing) {
      if (
        existing.chapterId !== quizInput.chapterId
      ) {
        throw new Error(
          "Assessment ID belongs to another chapter.",
        );
      }

      return {
        status: "already_recorded",
        assessmentId,
        assessment: existing,
        persistence: {
          recorded: false,
          duplicate: true,
          storage: "eve-session-state",
        },
        message:
          "This assessment ID has already been used. " +
          "The original mastery record was preserved.",
      };
    }

    const result = evaluateQuiz(quizInput);

    const assessment = {
      assessmentId,

      chapterId: result.chapterId,

      chapterTitle: result.chapterTitle,

      updatedMastery: result.updatedMastery,

      evidenceConfidence:
        result.evidenceConfidence,

      assessmentScore: result.assessmentScore,

      weakConcepts: result.weakConcepts.map(
  (item) => item.concept,
),

      additionalPracticeMinutes:
        result.replanRecommended ? 45 : 0,

      assessedAt: new Date().toISOString(),
    };

    progressState.update((current) => {
      const saved = recordMasteryAssessment(
        current,
        assessment,
      );

      if (saved.ledger.assessments.length > 500) {
        throw new Error(
          "Assessment storage limit reached.",
        );
      }

      if (
        Buffer.byteLength(
          JSON.stringify(saved.ledger),
          "utf8",
        ) > 1024 * 1024
      ) {
        throw new Error(
          "Progress storage size limit reached.",
        );
      }

      return saved.ledger;
    });

    return {
      ...result,

      status: "evaluated",

      assessmentId,

      persistence: {
        recorded: true,
        duplicate: false,
        storage: "eve-session-state",
      },

      remediationEstimateMinutes:
        assessment.additionalPracticeMinutes,

      remediationEstimateBasis:
        "Default planning heuristic, not measured learning time.",
    };
  },
});